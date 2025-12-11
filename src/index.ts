import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { StorageFactory } from './storage/StorageFactory';
import { expressMiddleware } from './middleware/express';
import { fastifyPlugin } from './middleware/fastify';
import { registerFastifyDashboard } from './monitoring/fastify-routes'; 
import { ILogStorage, LogEntry } from './storage/interfaces';
import { createMonitoringRouter } from './monitoring/routes';
import { ConfigManager, WardenConfigInput } from './config/ConfigManager'; 

export { WardenConfigInput as WardenConfig };

export class Warden {
  private storage: ILogStorage;
  private configManager: ConfigManager;

  constructor(config?: WardenConfigInput) {
    this.configManager = new ConfigManager(config);
    const finalConfig = this.configManager.get();
    
    this.storage = StorageFactory.create(
      finalConfig.storage?.strategy, 
      finalConfig.storage?.config
    );
    this.storage.connect();

    const retention = finalConfig.storage?.retention_hours ?? 24;
    const intervalMinutes = finalConfig.storage?.cleanup_interval_minutes ?? 60;

    if (retention > 0 && intervalMinutes > 0) {
      const intervalMs = intervalMinutes * 60 * 1000;
      
      // console.log(`[Warden] Auto-cleanup enabled. Keeping last ${retention}h.`);

      setInterval(() => {
        this.storage.cleanup(retention)
          .catch(err => console.error('[Warden] Auto-cleanup failed:', err));
      }, intervalMs);
    }
  }

  // --- EXPRESS ---
  public middleware() {
    const config = this.configManager.get();
    return expressMiddleware(this.storage, config.capture);
  }

  public router(): Router {
    const currentConfig = this.configManager.get();
    return createMonitoringRouter(this.storage, currentConfig.monitoring);
  }

  // --- FASTIFY ---
  public registerFastify(fastifyInstance: any) {
    const config = this.configManager.get();
    
    fastifyPlugin(fastifyInstance, this.storage, config.capture);

    if (config.monitoring?.enabled) {
      fastifyInstance.register(async (instance: any) => {
        await registerFastifyDashboard(instance, this.storage, config.monitoring);
      }, { prefix: config.monitoring.endpoint || '/warden' });
    }
  }

  // --- MANUAL LOGGING ---
  public log(level: 'info' | 'warn' | 'error' | 'debug', message: string, metadata: any = {}) {
    const entry: LogEntry = {
      id: uuidv4(),
      timestamp: new Date(),
      level: level,
      message: message,
      method: 'MANUAL',
      path: metadata.context || 'server',
      full_url: '',
      status_code: 0,
      latency_ms: 0,
      request_body: metadata,
      client_ip: undefined,
      user_agent: undefined,
      error_message: undefined
    };

    this.storage.saveLog(entry).catch(err => console.error('Warden log error:', err));
  }

  public info(message: string, metadata?: any) { this.log('info', message, metadata); }
  public warn(message: string, metadata?: any) { this.log('warn', message, metadata); }
  public debug(message: string, metadata?: any) { this.log('debug', message, metadata); }
  public error(message: string, errorObj?: any) {
    this.log('error', message, { 
      error: errorObj?.message || errorObj, 
      stack: errorObj?.stack 
    });
  }
}

export default Warden;