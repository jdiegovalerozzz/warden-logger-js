import { Pool } from "pg";
import {
  ILogStorage,
  LogEntry,
  LogFilter,
  PaginatedResult,
  DashboardMetrics,
} from "./interfaces";

export class PostgresStorage implements ILogStorage {
  private pool: Pool;
  private tableName = "warden_requests";

  // --- BATCHING CONFIG ---
  private buffer: LogEntry[] = [];
  private readonly BATCH_SIZE = 50;
  private readonly FLUSH_INTERVAL = 2000;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(config: {
    connection_string?: string;
    host?: string;
    user?: string;
    password?: string;
    database?: string;
    port?: number;
  }) {
    if (config.connection_string) {
      this.pool = new Pool({ connectionString: config.connection_string });
    } else {
      this.pool = new Pool({
        host: config.host,
        user: config.user,
        password: config.password,
        database: config.database,
        port: config.port || 5432,
      });
    }
  }

  async connect(): Promise<void> {
    try {
      const client = await this.pool.connect();
      console.log("✅ [Warden] Connected to PostgreSQL");

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${this.tableName} (
          id UUID PRIMARY KEY,
          timestamp TIMESTAMPTZ NOT NULL,
          level VARCHAR(20) DEFAULT 'http',
          message TEXT,
          method VARCHAR(10) NOT NULL,
          path TEXT NOT NULL,
          full_url TEXT NOT NULL,
          status_code INTEGER NOT NULL,
          latency_ms INTEGER NOT NULL,
          client_ip VARCHAR(45),
          user_agent TEXT,
          request_headers JSONB,
          request_query JSONB,
          request_body JSONB,
          response_headers JSONB,
          response_body JSONB,
          error_message TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);

      // Indexes
      await client.query(
        `CREATE INDEX IF NOT EXISTS idx_warden_time ON ${this.tableName} (timestamp DESC);`
      );
      await client.query(
        `CREATE INDEX IF NOT EXISTS idx_warden_method ON ${this.tableName} (method);`
      );
      await client.query(
        `CREATE INDEX IF NOT EXISTS idx_warden_status ON ${this.tableName} (status_code);`
      );
      await client.query(
        `CREATE INDEX IF NOT EXISTS idx_warden_level ON ${this.tableName} (level);`
      );

      client.release();
      this.startBatchTimer();
    } catch (err) {
      console.error("[Warden] Postgres Connection Failed:", err);
    }
  }

  private startBatchTimer() {
    this.flushTimer = setInterval(() => {
      if (this.buffer.length > 0) this.flush();
    }, this.FLUSH_INTERVAL);
  }

  async disconnect(): Promise<void> {
    if (this.flushTimer) clearInterval(this.flushTimer);
    await this.flush();
    await this.pool.end();
  }

  // --- WRITE (BATCHING) ---

  async saveLog(entry: LogEntry): Promise<void> {
    this.buffer.push(entry);
    if (this.buffer.length >= this.BATCH_SIZE) {
      await this.flush();
    }
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const chunk = [...this.buffer];
    this.buffer = [];
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");

      const queryText = `
        INSERT INTO ${this.tableName} (
          id, timestamp, level, message, method, path, full_url, status_code, latency_ms,
          client_ip, user_agent, request_headers, request_query, request_body,
          response_headers, response_body, error_message
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, 
          $10, $11, $12, $13, $14, 
          $15, $16, $17
        )
      `;

      for (const entry of chunk) {
        await client.query(queryText, [
          entry.id,
          entry.timestamp,
          entry.level || "http",
          entry.message || null,
          entry.method,
          entry.path,
          entry.full_url || "",
          entry.status_code || 0,
          entry.latency_ms || 0,
          entry.client_ip || null,
          entry.user_agent || null,
          entry.request_headers || {},
          entry.query_params || {},
          entry.request_body || {},
          entry.response_headers || {},
          entry.response_body || {},
          entry.error_message || null,
        ]);
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("[Warden] PG Batch Error:", err);
    } finally {
      client.release();
    }
  }

  // --- READ ---

  async getLogs(
    filter: LogFilter,
    limit: number = 50,
    cursor?: string
  ): Promise<PaginatedResult<LogEntry>> {
    let query = `SELECT * FROM ${this.tableName} WHERE 1=1`;
    const params: any[] = [];
    let paramIndex = 1;

    if (filter.method && filter.method.length > 0) {
      query += ` AND method = ANY($${paramIndex++})`;
      params.push(filter.method);
    }
    if (filter.has_error) {
      query += ` AND status_code >= 400`;
    }
    if (filter.level) {
    }

    const offset = cursor
      ? parseInt(Buffer.from(cursor, "base64").toString("ascii"))
      : 0;

    query += ` ORDER BY timestamp DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);

    const res = await this.pool.query(query, params);

    const data = res.rows.map((row) => ({
      ...row,
      query_params: row.request_query, // Mapping
    }));

    const hasMore = res.rows.length === limit;
    const nextCursor = hasMore
      ? Buffer.from((offset + limit).toString()).toString("base64")
      : undefined;

    return {
      data: data as any,
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor,
        total_count: 0,
      },
    };
  }

  async getMetrics(timeRangeMinutes: number = 60): Promise<DashboardMetrics> {
    const cutoffGeneral = new Date(Date.now() - timeRangeMinutes * 60 * 1000);
    const cutoff1min = new Date(Date.now() - 60 * 1000);

    const qGeneral = `
      SELECT 
        COUNT(*) as total,
        COALESCE(AVG(latency_ms), 0) as latency,
        SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as errors
      FROM ${this.tableName} WHERE timestamp > $1
    `;

    const qRpm = `SELECT COUNT(*) as rpm FROM ${this.tableName} WHERE timestamp > $1`;

    const [resGen, resRpm] = await Promise.all([
      this.pool.query(qGeneral, [cutoffGeneral]),
      this.pool.query(qRpm, [cutoff1min]),
    ]);

    const row = resGen.rows[0];
    const total = parseInt(row.total);
    const rpm = parseInt(resRpm.rows[0].rpm);

    return {
      total_requests: total,
      average_latency: Math.round(row.latency),
      error_rate: total > 0 ? (parseInt(row.errors) / total) * 100 : 0,
      requests_per_minute: rpm,
      method_distribution: {},
      status_distribution: {},
    };
  }

  async cleanup(retentionHours: number): Promise<number> {
    const cutoff = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
    const res = await this.pool.query(
      `DELETE FROM ${this.tableName} WHERE timestamp < $1`,
      [cutoff]
    );
    return res.rowCount || 0;
  }
}
