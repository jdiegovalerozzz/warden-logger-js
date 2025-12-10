export interface LogEntry {
  id: string;               // UUID v4
  timestamp: Date;          // ISO 8601
  
  // Request Info
  method: string;           // GET, POST, etc.
  path: string;             // /api/users
  full_url: string;         // https://api.com/users?id=1
  query_params?: Record<string, any>;
  request_headers?: Record<string, any>;
  request_body?: any;       
  client_ip?: string;
  user_agent?: string;

  status_code: number;      
  response_headers?: Record<string, any>;
  response_body?: any;      
  response_size_bytes?: number;
  latency_ms: number;      
  
  error_message?: string;
  stack_trace?: string;
}

export interface LogFilter {
  method?: string[];       
  status_code?: number[];   
  path?: string;            
  date_from?: Date;
  date_to?: Date;
  min_latency?: number;
  has_error?: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    has_more: boolean;
    next_cursor?: string;   
    total_count: number;    
  };
}

export interface DashboardMetrics {
  total_requests: number;
  error_rate: number;       
  average_latency: number;
  requests_per_minute: number;
  status_distribution: Record<string, number>; // { "200": 150, "500": 2 }
  method_distribution: Record<string, number>; // { "GET": 100, "POST": 50 }
}

export interface ILogStorage {
  connect(): Promise<void>;
  
  disconnect(): Promise<void>;

  saveLog(entry: LogEntry): Promise<void>;

  getLogs(
    filter: LogFilter, 
    limit?: number, 
    cursor?: string
  ): Promise<PaginatedResult<LogEntry>>;

  getMetrics(timeRangeMinutes?: number): Promise<DashboardMetrics>;
  
  cleanup(retentionHours: number): Promise<number>;

  
}

export interface LogEntry {
  id: string;
  timestamp: Date;
  
  level: 'info' | 'warn' | 'error' | 'debug' | 'http'; 
  message?: string;       

  method: string;
  path: string;
  full_url: string;
  
  query_params?: Record<string, any>;
  request_headers?: Record<string, any>;
  request_body?: any;
  client_ip?: string;
  user_agent?: string;

  status_code: number; 
  latency_ms: number;  

  response_headers?: Record<string, any>;
  response_body?: any;
  response_size_bytes?: number;
  
  error_message?: string;
  stack_trace?: string;
}