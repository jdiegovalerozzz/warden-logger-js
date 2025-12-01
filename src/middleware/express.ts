// src/middleware/express.ts
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { UAParser } from 'ua-parser-js';
import { ILogStorage, LogEntry } from '../storage/interfaces';

// Definimos una interfaz básica para la config (luego la haremos más robusta)
interface MiddlewareConfig {
  capture_body?: boolean;
  exclude_paths?: string[];
  mask_fields?: string[];
}

export const expressMiddleware = (storage: ILogStorage, config: MiddlewareConfig = {}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    // 1. Verificar si debemos ignorar este path (ej: health-check o el mismo dashboard)
    if (config.exclude_paths?.some(p => req.path.startsWith(p))) {
      return next();
    }

    // 2. Preparar datos iniciales (RF-02)
    const startTime = Date.now();
    const requestId = uuidv4();
    const parser = new UAParser(req.headers['user-agent']);
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || '';

    // Inyectamos el ID en el header de respuesta (útil para debugging)
    res.setHeader('X-Request-ID', requestId);

    // ---------------------------------------------------------
    // TRUCO TÉCNICO: Interceptar el Body de la Respuesta
    // ---------------------------------------------------------
    // Express no guarda el body de salida por defecto. 
    // Sobrescribimos 'res.write' y 'res.end' para robar una copia de los datos.
    
    let responseBody: any = null;
    let chunks: Buffer[] = [];

    // Guardamos las funciones originales
    const originalWrite = res.write;
    const originalEnd = res.end;

    // Sobrescribimos res.write (para streams/chunks)
    // @ts-ignore
    res.write = function (chunk: any, ...args: any[]) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      // @ts-ignore
      return originalWrite.apply(res, [chunk, ...args]);
    };

    // Sobrescribimos res.end (cuando termina la respuesta)
    // @ts-ignore
    res.end = function (chunk: any, ...args: any[]) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      
      // Intentamos reconstruir el body
      try {
        const bodyStr = Buffer.concat(chunks).toString('utf8');
        // Si es JSON, lo parseamos
        if (res.getHeader('content-type')?.toString().includes('application/json')) {
          responseBody = JSON.parse(bodyStr);
        } else {
          responseBody = bodyStr;
        }
      } catch (e) {
        responseBody = '[Error capturing body]';
      }

      // @ts-ignore
      return originalEnd.apply(res, [chunk, ...args]);
    };

    // ---------------------------------------------------------
    // 3. Escuchar el evento 'finish' para guardar el log
    // ---------------------------------------------------------
    res.on('finish', () => {
      try {
        const latency = Date.now() - startTime;

        // Construir el objeto LogEntry completo
        const logEntry: LogEntry = {
          id: requestId,
          timestamp: new Date(startTime),
          
          method: req.method,
          path: req.path,
          full_url: req.originalUrl || req.url,
          query_params: req.query,
          request_headers: req.headers,
          request_body: req.body, // Requiere que el usuario use express.json() antes
          client_ip: clientIp,
          user_agent: `${parser.getBrowser().name} / ${parser.getOS().name}`,

          status_code: res.statusCode,
          response_headers: res.getHeaders(),
          response_body: config.capture_body ? responseBody : undefined,
          latency_ms: latency,
          
          // Detección simple de error basada en status code
          error_message: res.statusCode >= 400 ? (responseBody?.error || responseBody?.message || 'HTTP Error') : undefined
        };

        // Guardar asíncronamente (Fire and forget)
        // No usamos 'await' para no retrasar la respuesta al usuario más de lo necesario
        storage.saveLog(logEntry).catch(err => {
          console.error('[Warden Logger] Failed to save log:', err);
        });

      } catch (error) {
        console.error('[Warden Logger] Middleware error:', error);
      }
    });

    next();
  };
};