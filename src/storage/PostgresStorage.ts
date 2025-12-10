import { Pool } from 'pg';
import { 
  ILogStorage, 
  LogEntry, 
  LogFilter, 
  PaginatedResult, 
  DashboardMetrics 
} from './interfaces';

export class PostgresStorage implements ILogStorage {
  private pool: Pool;
  private tableName = 'warden_requests'; 

  constructor(config: { connection_string?: string; host?: string; user?: string; password?: string; database?: string; port?: number }) {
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
      console.log('✅ [Warden] Connected to PostgreSQL');
      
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

      await client.query(`CREATE INDEX IF NOT EXISTS idx_warden_time ON ${this.tableName} (timestamp DESC);`);
      await client.query(`CREATE INDEX IF NOT EXISTS idx_warden_method ON ${this.tableName} (method);`);
      await client.query(`CREATE INDEX IF NOT EXISTS idx_warden_status ON ${this.tableName} (status_code);`);
      
      client.release();
    } catch (err) {
      console.error('❌ [Warden] Postgres Connection Failed:', err);
    }
  }

  async disconnect(): Promise<void> {
    await this.pool.end();
  }

  async saveLog(entry: LogEntry): Promise<void> {
    const query = `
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

    const values = [
      entry.id,
      entry.timestamp, 
      entry.level || 'http',
      entry.message || null,
      entry.method,
      entry.path,
      entry.full_url || '',
      entry.status_code || 0,
      entry.latency_ms || 0,
      entry.client_ip || null,
      entry.user_agent || null,
      entry.request_headers || {}, 
      entry.query_params || {},
      entry.request_body || {},
      entry.response_headers || {},
      entry.response_body || {},
      entry.error_message || null
    ];

    this.pool.query(query, values).catch(err => console.error('[Warden] PG Save Error:', err));
  }

  async getLogs(filter: LogFilter, limit: number = 50, cursor?: string): Promise<PaginatedResult<LogEntry>> {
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

    const offset = cursor ? parseInt(Buffer.from(cursor, 'base64').toString('ascii')) : 0;
    
    query += ` ORDER BY timestamp DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);

    const res = await this.pool.query(query, params);
    
    const data = res.rows.map(row => ({
      ...row,
      // Mapeamos snake_case de la DB a camelCase de la interfaz si fuera necesario,
      // pero aquí coinciden mayormente. Solo aseguramos tipos.
      query_params: row.request_query 
    }));

    const hasMore = res.rows.length === limit;
    const nextCursor = hasMore ? Buffer.from((offset + limit).toString()).toString('base64') : undefined;

    return {
      data: data as any, 
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor,
        total_count: 0 // Calcular count(*) real es lento en PG grande, lo omitimos por ahora
      }
    };
  }

  async getMetrics(timeRangeMinutes: number = 60): Promise<DashboardMetrics> {
    const cutoff = new Date(Date.now() - timeRangeMinutes * 60 * 1000);
    
    const query = `
      SELECT 
        COUNT(*) as total_requests,
        COALESCE(AVG(latency_ms), 0) as average_latency,
        SUM(CASE WHEN status_code >= 400 THEN 1 ELSE 0 END) as error_count
      FROM ${this.tableName}
      WHERE timestamp > $1
    `;

    const res = await this.pool.query(query, [cutoff]);
    const row = res.rows[0];
    const total = parseInt(row.total_requests);

    return {
      total_requests: total,
      average_latency: Math.round(row.average_latency),
      error_rate: total > 0 ? (parseInt(row.error_count) / total) * 100 : 0,
      requests_per_minute: Math.round(total / timeRangeMinutes),
      method_distribution: {}, 
      status_distribution: {}
    };
  }

  async cleanup(retentionHours: number): Promise<number> {
    const cutoff = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
    const res = await this.pool.query(`DELETE FROM ${this.tableName} WHERE timestamp < $1`, [cutoff]);
    return res.rowCount || 0;
  }
}