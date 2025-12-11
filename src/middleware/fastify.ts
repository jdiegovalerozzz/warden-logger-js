import { ILogStorage, LogEntry } from "../storage/interfaces";
import { generateRequestId } from "../utils/id-generator";
import { sanitizeData } from "../utils/sanitizer";
import { truncateBody } from "./response-capture";

// User must provide Fastify instance, storage implementation, and config

export const fastifyPlugin = (
  fastifyInstance: any,
  storage: ILogStorage,
  config: any
) => {
  fastifyInstance.addHook("onRequest", async (request: any, reply: any) => {
    request.wardenStartTime = Date.now();
    request.wardenId = generateRequestId();
    reply.header("X-Request-ID", request.wardenId);
  });

  fastifyInstance.addHook(
    "onSend",
    async (request: any, reply: any, payload: any) => {
      request.wardenResponseBody = payload;
      return payload;
    }
  );

  fastifyInstance.addHook("onResponse", async (request: any, reply: any) => {
    try {
      const latency = Date.now() - request.wardenStartTime;

      let parsedBody = request.wardenResponseBody;
      try {
        if (typeof parsedBody === "string") {
          parsedBody = JSON.parse(parsedBody);
        }
      } catch {}

      const safeReqBody = sanitizeData(request.body, config.mask_fields);
      const safeResBody = sanitizeData(parsedBody, config.mask_fields);

      const logEntry: LogEntry = {
        id: request.wardenId,
        timestamp: new Date(request.wardenStartTime),
        level:
          reply.statusCode >= 400
            ? reply.statusCode >= 500
              ? "error"
              : "warn"
            : "http",
        message: `HTTP ${request.method} ${request.url}`,

        method: request.method,
        path: request.url,
        full_url: request.url,

        status_code: reply.statusCode,
        latency_ms: latency,

        request_body: truncateBody(safeReqBody, config.max_body_size_kb),
        response_body: truncateBody(safeResBody, config.max_body_size_kb),

        client_ip: request.ip,
        user_agent: request.headers["user-agent"] || "",

        request_headers: request.headers,
        response_headers: reply.getHeaders(),

        error_message:
          reply.statusCode >= 400 ? "Fastify Request Error" : undefined,
      };

      storage
        .saveLog(logEntry)
        .catch((err: any) => console.error("Warden Fastify Log Error:", err));
    } catch (error) {
      console.error("Warden Fastify Hook Error:", error);
    }
  });
};
