import { FastifyInstance } from "fastify";
import { ILogStorage, LogEntry } from "../storage/interfaces";
import { v4 as uuidv4 } from "uuid";
import { sanitizeData } from "../utils/sanitizer";

export const fastifyPlugin = (
  fastify: FastifyInstance,
  storage: ILogStorage,
  config: any
) => {
  fastify.addHook("onSend", (request, reply, payload, next) => {
    if (config.exclude_paths?.some((p: string) => request.url.startsWith(p))) {
      return next();
    }

    if (config.capture_body) {
      (reply as any)._warden_body = payload;
    }
    next();
  });

  fastify.addHook("onResponse", async (request, reply) => {
    if (config.exclude_paths?.some((p: string) => request.url.startsWith(p))) {
      return;
    }

    const latency = reply.elapsedTime || 0;

    let responseBody = null;
    if ((reply as any)._warden_body) {
      try {
        responseBody = JSON.parse((reply as any)._warden_body);
      } catch {
        responseBody = (reply as any)._warden_body;
      }
    }

    const genericPath = (request as any).routerPath || request.url;

    const entry: LogEntry = {
      id: uuidv4(),
      timestamp: new Date(),
      level: reply.statusCode >= 400 ? "error" : "http",
      message: `${request.method} ${genericPath}`,
      method: request.method,
      path: genericPath,
      full_url: request.url,
      status_code: reply.statusCode,
      latency_ms: latency,
      client_ip: request.ip,
      user_agent: (request.headers["user-agent"] as string) || "",

      request_headers: request.headers as any,
      query_params: request.query as any,
      request_body: request.body,

      response_headers: reply.getHeaders(),
      response_body: responseBody,
    };

    const sanitizedEntry = sanitizeData(entry, config.mask_fields || []);

    storage
      .saveLog(sanitizedEntry)
      .catch((err) => console.error("[Warden] Save Error:", err));
  });
};
