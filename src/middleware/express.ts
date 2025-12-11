import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";
import { UAParser } from "ua-parser-js";
import { ILogStorage, LogEntry } from "../storage/interfaces";

interface MiddlewareConfig {
  capture_body?: boolean;
  exclude_paths?: string[];
  mask_fields?: string[];
  max_body_size_kb?: number;
}

const truncateBody = (body: any, maxKb: number = 50): any => {
  if (!body) return body;

  try {
    const str = JSON.stringify(body);
    const maxBytes = maxKb * 1024;

    if (Buffer.byteLength(str) > maxBytes) {
      return {
        _truncated: true,
        message: `Body too large (> ${maxKb}KB). Truncated by Warden.`,
        preview: str.substring(0, 100) + "...",
      };
    }
    return body;
  } catch (e) {
    return "[Error analyzing body size]";
  }
};

export const expressMiddleware = (
  storage: ILogStorage,
  config: MiddlewareConfig = {}
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (config.exclude_paths?.some((p) => req.path.startsWith(p))) {
      return next();
    }

    // Ignore warden own endpoints
    if (
      req.path.includes("/warden") ||
      req.path.includes("/api/metrics") ||
      req.path.includes("/api/requests")
    ) {
      return next();
    }

    const startTime = Date.now();
    const requestId = uuidv4();

    const userAgent = (req.headers["user-agent"] as string) || "";
    const parser = new UAParser(userAgent);
    const clientIp =
      (req.headers["x-forwarded-for"] as string) ||
      req.socket.remoteAddress ||
      "";

    res.setHeader("X-Request-ID", requestId);

    let responseBody: any = null;
    let chunks: Buffer[] = [];
    const originalWrite = res.write;
    const originalEnd = res.end;

    // @ts-ignore
    res.write = function (chunk: any, ...args: any[]) {
      if (chunk)
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      // @ts-ignore
      return originalWrite.apply(res, [chunk, ...args]);
    };

    // @ts-ignore
    res.end = function (chunk: any, ...args: any[]) {
      if (chunk)
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));

      try {
        const bodyStr = Buffer.concat(chunks).toString("utf8");
        if (
          res.getHeader("content-type")?.toString().includes("application/json")
        ) {
          responseBody = JSON.parse(bodyStr);
        } else {
          responseBody = bodyStr;
        }
      } catch (e) {
        responseBody = "[Error capturing body]";
      }

      // @ts-ignore
      return originalEnd.apply(res, [chunk, ...args]);
    };

    res.on("finish", () => {
      try {
        const latency = Date.now() - startTime;
        const browser = parser.getBrowser();
        const os = parser.getOS();

        const safeLimit = config.max_body_size_kb || 50; // Default 50KB MAX (if not set)
        const safeRequestBody = config.capture_body
          ? truncateBody(req.body, safeLimit)
          : undefined;
        const safeResponseBody = config.capture_body
          ? truncateBody(responseBody, safeLimit)
          : undefined;

        const logEntry: LogEntry = {
          id: requestId,
          timestamp: new Date(startTime),

          level:
            res.statusCode >= 500
              ? "error"
              : res.statusCode >= 400
              ? "warn"
              : "http",
          message: `HTTP ${req.method} ${req.path}`,

          method: req.method,
          path: req.path,
          full_url: req.originalUrl || req.url,
          query_params: req.query,
          request_headers: req.headers,

          request_body: safeRequestBody,

          client_ip: clientIp,
          user_agent: `${browser.name || "Unknown"} / ${os.name || "Unknown"}`,

          status_code: res.statusCode,
          response_headers: res.getHeaders(),

          response_body: safeResponseBody,

          latency_ms: latency,
          error_message:
            res.statusCode >= 400
              ? responseBody?.error || responseBody?.message || "HTTP Error"
              : undefined,
        };

        storage.saveLog(logEntry).catch((err) => {
          console.error("[Warden Logger] Failed to save log:", err);
        });
      } catch (error) {
        console.error("[Warden Logger] Middleware error:", error);
      }
    });

    next();
  };
};
