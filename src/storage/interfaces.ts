// 1. (RF-02)
export interface LogEntry {
  // Identificadores y Tiempos
  id: string;               // UUID v4
  timestamp: Date;          // ISO 8601
  
  // Request Info
  method: string;           // GET, POST, etc.
  path: string;             // /api/users
  full_url: string;         // https://api.com/users?id=1
  query_params?: Record<string, any>;
  request_headers?: Record<string, any>;
  request_body?: any;       // Puede ser objeto o string
  client_ip?: string;
  user_agent?: string;

  // Response Info
  status_code: number;      // 200, 404, 500
  response_headers?: Record<string, any>;
  response_body?: any;      // Opcional según config
  response_size_bytes?: number;
  latency_ms: number;       // Tiempo de respuesta
  
  // Error Info (si aplica)
  error_message?: string;
  stack_trace?: string;
}

// 2. Estructura para filtros de búsqueda (RF-03)
export interface LogFilter {
  method?: string[];        // Filtro múltiple
  status_code?: number[];   // Filtro múltiple
  path?: string;            // Búsqueda parcial
  date_from?: Date;
  date_to?: Date;
  min_latency?: number;
  has_error?: boolean;
}

// 3. Respuesta paginada para el Dashboard (RF-03)
export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    has_more: boolean;
    next_cursor?: string;   // Cursor para la siguiente página
    total_count: number;    // Estimado total
  };
}

// 4. Métricas para las gráficas (RF-03)
export interface DashboardMetrics {
  total_requests: number;
  error_rate: number;       // Porcentaje de errores
  average_latency: number;
  requests_per_minute: number;
  status_distribution: Record<string, number>; // { "200": 150, "500": 2 }
  method_distribution: Record<string, number>; // { "GET": 100, "POST": 50 }
}

// 5. (RF-04)
// Cualquier base de datos (Memory, SQLite, Postgres) DEBE implementar esto
export interface ILogStorage {
  // Inicialización (conectar a BD, crear tablas, etc)
  connect(): Promise<void>;
  
  // Cerrar conexión (limpieza)
  disconnect(): Promise<void>;

  // Guardar un log nuevo
  saveLog(entry: LogEntry): Promise<void>;

  // Obtener logs para la tabla del dashboard
  getLogs(
    filter: LogFilter, 
    limit?: number, 
    cursor?: string
  ): Promise<PaginatedResult<LogEntry>>;

  // Obtener estadísticas
  getMetrics(timeRangeMinutes?: number): Promise<DashboardMetrics>;
  
  // Limpieza de datos antiguos (Retention Policy)
  cleanup(retentionHours: number): Promise<number>;
}