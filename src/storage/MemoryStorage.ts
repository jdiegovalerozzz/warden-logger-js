// src/storage/MemoryStorage.ts
import { 
  ILogStorage, 
  LogEntry, 
  LogFilter, 
  PaginatedResult, 
  DashboardMetrics 
} from './interfaces';

export class MemoryStorage implements ILogStorage {
  private logs: LogEntry[] = [];
  private maxRecords: number;

  constructor(config: { max_records?: number } = {}) {
    // Por defecto guardamos 5000 registros en RAM (RF-04.1)
    this.maxRecords = config.max_records || 5000;
  }

  async connect(): Promise<void> {
    // En memoria no hay conexión real, pero cumplimos la interfaz
    console.log(`[Warden] Memory Storage initialized (Max: ${this.maxRecords})`);
  }

  async disconnect(): Promise<void> {
    this.logs = [];
  }

  async saveLog(entry: LogEntry): Promise<void> {
    // Agregamos al principio para que los más recientes estén primero

    console.log(`📝 [Warden Log] ${entry.method} ${entry.path} -> ${entry.status_code} (${entry.latency_ms}ms)`);
    this.logs.unshift(entry);

    // Mantenemos el límite del buffer (FIFO)
    if (this.logs.length > this.maxRecords) {
      this.logs.pop(); // Eliminar el más antiguo
    }
  }

  async getLogs(
    filter: LogFilter, 
    limit: number = 50, 
    cursor?: string
  ): Promise<PaginatedResult<LogEntry>> {
    // 1. Aplicar filtros
    let filtered = this.logs.filter(log => {
      if (filter.method && filter.method.length > 0 && !filter.method.includes(log.method)) return false;
      if (filter.status_code && filter.status_code.length > 0 && !filter.status_code.includes(log.status_code)) return false;
      if (filter.path && !log.path.includes(filter.path)) return false;
      if (filter.date_from && log.timestamp < filter.date_from) return false;
      if (filter.date_to && log.timestamp > filter.date_to) return false;
      if (filter.min_latency && log.latency_ms < filter.min_latency) return false;
      if (filter.has_error && log.status_code < 400) return false;
      return true;
    });

    // 2. Paginación por cursor (Simulada con índices)
    // El "cursor" en memoria será simplemente el índice del array
    const startIndex = cursor ? parseInt(Buffer.from(cursor, 'base64').toString('ascii')) : 0;
    const data = filtered.slice(startIndex, startIndex + limit);
    
    // 3. Preparar siguiente cursor
    const nextIndex = startIndex + limit;
    const hasMore = nextIndex < filtered.length;
    const nextCursor = hasMore ? Buffer.from(nextIndex.toString()).toString('base64') : undefined;

    return {
      data,
      pagination: {
        has_more: hasMore,
        next_cursor: nextCursor,
        total_count: filtered.length
      }
    };
  }

  async getMetrics(timeRangeMinutes: number = 60): Promise<DashboardMetrics> {
    const now = new Date();
    const rangeStart = new Date(now.getTime() - timeRangeMinutes * 60 * 1000);
    
    // Filtramos solo los recientes para las métricas
    const recentLogs = this.logs.filter(l => l.timestamp >= rangeStart);

    const total = recentLogs.length;
    if (total === 0) {
      return {
        total_requests: 0,
        error_rate: 0,
        average_latency: 0,
        requests_per_minute: 0,
        status_distribution: {},
        method_distribution: {}
      };
    }

    // Cálculos manuales (Agregaciones)
    let totalLatency = 0;
    let errorCount = 0;
    const statusDist: Record<string, number> = {};
    const methodDist: Record<string, number> = {};

    for (const log of recentLogs) {
      totalLatency += log.latency_ms;
      
      // Status Count
      const statusKey = log.status_code.toString();
      statusDist[statusKey] = (statusDist[statusKey] || 0) + 1;
      
      // Method Count
      methodDist[log.method] = (methodDist[log.method] || 0) + 1;

      // Error Count
      if (log.status_code >= 400) errorCount++;
    }

    return {
      total_requests: total,
      error_rate: (errorCount / total) * 100,
      average_latency: Math.round(totalLatency / total),
      requests_per_minute: Math.round(total / timeRangeMinutes), // Aprox
      status_distribution: statusDist,
      method_distribution: methodDist
    };
  }

  async cleanup(retentionHours: number): Promise<number> {
    const cutoff = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
    const initialSize = this.logs.length;
    this.logs = this.logs.filter(l => l.timestamp >= cutoff);
    return initialSize - this.logs.length;
  }
}