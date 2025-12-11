import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import {
  ILogStorage,
  LogEntry,
  LogFilter,
  PaginatedResult,
  DashboardMetrics,
} from "./interfaces";

export class SqliteStorage implements ILogStorage {
  private db: Database.Database | null = null;
  private dbPath: string;

  private buffer: LogEntry[] = [];
  private readonly BATCH_SIZE = 50;
  private readonly FLUSH_INTERVAL = 2000;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(config: { db_path?: string } = {}) {
    const defaultPath = path.join(process.cwd(), "logs", "warden.db");
    this.dbPath = config.db_path || defaultPath;
  }

  async connect(): Promise<void> {
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    this.db = new Database(this.dbPath);

    this.db.pragma("journal_mode = WAL");
    console.log(`[Warden] SQLite connected (WAL mode) at: ${this.dbPath}`);

    this.initSchema();
    this.startBatchTimer();
  }

  private startBatchTimer() {
    this.flushTimer = setInterval(() => {
      if (this.buffer.length > 0) {
        this.flush();
      }
    }, this.FLUSH_INTERVAL);
  }

  private initSchema() {
    if (!this.db) return;

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS requests (
        id TEXT PRIMARY KEY,
        timestamp DATETIME NOT NULL,
        level TEXT DEFAULT 'http',
        message TEXT,
        method TEXT NOT NULL,
        path TEXT NOT NULL,
        full_url TEXT NOT NULL,
        status_code INTEGER NOT NULL,
        latency_ms INTEGER NOT NULL,
        client_ip TEXT,
        user_agent TEXT,
        request_headers TEXT,
        request_query TEXT,
        request_body TEXT,
        response_headers TEXT,
        response_body TEXT,
        error_message TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    this.db.exec(
      `CREATE INDEX IF NOT EXISTS idx_timestamp ON requests(timestamp DESC)`
    );
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_method ON requests(method)`);
    this.db.exec(
      `CREATE INDEX IF NOT EXISTS idx_status ON requests(status_code)`
    );
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_level ON requests(level)`);
  }

  async disconnect(): Promise<void> {
    if (this.flushTimer) clearInterval(this.flushTimer);
    await this.flush();

    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  async saveLog(entry: LogEntry): Promise<void> {
    this.buffer.push(entry);

    if (this.buffer.length >= this.BATCH_SIZE) {
      await this.flush();
    }
  }

  private async flush(): Promise<void> {
    if (!this.db || this.buffer.length === 0) return;

    const chunk = [...this.buffer];
    this.buffer = [];

    try {
      const insert = this.db.prepare(`
        INSERT INTO requests (
          id, timestamp, level, message, method, path, full_url, status_code, latency_ms,
          client_ip, user_agent, request_headers, request_query, request_body,
          response_headers, response_body, error_message
        ) VALUES (
          @id, @timestamp, @level, @message, @method, @path, @full_url, @status_code, @latency_ms,
          @client_ip, @user_agent, @request_headers, @request_query, @request_body,
          @response_headers, @response_body, @error_message
        )
      `);

      const transaction = this.db.transaction((logs: LogEntry[]) => {
        for (const entry of logs) {
          insert.run({
            id: entry.id,
            timestamp: entry.timestamp.toISOString(),
            level: entry.level || "http",
            message: entry.message || null,
            method: entry.method,
            path: entry.path,
            full_url: entry.full_url || "",
            status_code: entry.status_code || 0,
            latency_ms: entry.latency_ms || 0,

            client_ip: entry.client_ip || null,
            user_agent: entry.user_agent || null,
            error_message: entry.error_message || null,

            request_headers: JSON.stringify(entry.request_headers || {}),
            request_query: JSON.stringify(entry.query_params || {}),
            request_body: JSON.stringify(entry.request_body || {}),
            response_headers: JSON.stringify(entry.response_headers || {}),
            response_body: JSON.stringify(entry.response_body || {}),
          });
        }
      });

      transaction(chunk);
    } catch (error) {
      console.error("[Warden] Error flushing batch:", error);
    }
  }

  async getLogs(
    filter: LogFilter,
    limit: number = 50,
    cursor?: string
  ): Promise<PaginatedResult<LogEntry>> {
    if (!this.db) throw new Error("DB not initialized");

    let query = "SELECT * FROM requests WHERE 1=1";
    const params: any[] = [];

    if (filter.method && filter.method.length > 0) {
      query += ` AND method IN (${filter.method.map(() => "?").join(",")})`;
      params.push(...filter.method);
    }
    if (filter.has_error) {
      query += ` AND status_code >= 400`;
    }
    if (filter.path) {
      query += ` AND path LIKE ?`;
      params.push(`%${filter.path}%`);
    }

    const offset = cursor
      ? parseInt(Buffer.from(cursor, "base64").toString("ascii"))
      : 0;

    query += ` ORDER BY timestamp DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const rows = this.db.prepare(query).all(...params) as any[];

    const data = rows.map((row) => ({
      ...row,
      timestamp: new Date(row.timestamp),
      request_headers: JSON.parse(row.request_headers || "{}"),
      query_params: JSON.parse(row.request_query || "{}"),
      request_body: JSON.parse(row.request_body || "null"),
      response_headers: JSON.parse(row.response_headers || "{}"),
      response_body: JSON.parse(row.response_body || "null"),
    }));

    const hasMore = rows.length === limit;
    const nextCursor = hasMore
      ? Buffer.from((offset + limit).toString()).toString("base64")
      : undefined;

    const countRes = this.db
      .prepare("SELECT COUNT(*) as count FROM requests")
      .get() as { count: number };

    return {
      data,
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor,
        total_count: countRes.count,
      },
    };
  }

  async getMetrics(timeRangeMinutes: number = 60): Promise<DashboardMetrics> {
    if (!this.db) throw new Error("DB not initialized");

    const cutoff = new Date(
      Date.now() - timeRangeMinutes * 60 * 1000
    ).toISOString();

    const totalReq = this.db
      .prepare(
        "SELECT COUNT(*) as c, AVG(latency_ms) as l FROM requests WHERE timestamp > ?"
      )
      .get(cutoff) as any;
    const errorReq = this.db
      .prepare(
        "SELECT COUNT(*) as c FROM requests WHERE timestamp > ? AND status_code >= 400"
      )
      .get(cutoff) as any;

    const methods = this.db
      .prepare(
        "SELECT method, COUNT(*) as c FROM requests WHERE timestamp > ? GROUP BY method"
      )
      .all(cutoff) as any[];
    const methodDist: Record<string, number> = {};
    methods.forEach((m) => (methodDist[m.method] = m.c));

    const statuses = this.db
      .prepare(
        "SELECT status_code, COUNT(*) as c FROM requests WHERE timestamp > ? GROUP BY status_code"
      )
      .all(cutoff) as any[];
    const statusDist: Record<string, number> = {};
    statuses.forEach((s) => (statusDist[s.status_code] = s.c));

    return {
      total_requests: totalReq.c || 0,
      average_latency: Math.round(totalReq.l || 0),
      error_rate: totalReq.c ? (errorReq.c / totalReq.c) * 100 : 0,
      requests_per_minute: Math.round((totalReq.c || 0) / timeRangeMinutes),
      method_distribution: methodDist,
      status_distribution: statusDist,
    };
  }

  async cleanup(retentionHours: number): Promise<number> {
    if (!this.db) return 0;
    try {
      const cutoffDate = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
      const cutoffISO = cutoffDate.toISOString();
      const stmt = this.db.prepare("DELETE FROM requests WHERE timestamp < ?");
      const info = stmt.run(cutoffISO);
      return info.changes;
    } catch (error) {
      console.error("[Warden] Cleanup failed:", error);
      return 0;
    }
  }
}
