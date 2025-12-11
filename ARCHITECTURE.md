# 🏗️ Architecture & Design

Warden is built for low overhead, modularity and resilience. The architecture separates responsibilities into clear layers so traffic interception, sanitization, buffering, persistence and visualization remain independent and testable.

## 1. High-level overview

The system follows a simple pipeline: Capture → Sanitize → Buffer → Persist → Monitor


```text
+-------------+      HTTP       +-------------+
|   Client    | --------------> |  Node.js    |
+-------------+      Req        |    App      |
                                +------+------+
                                       |
                                       v
                                +------+------+
                                | Middleware  | (Interceptors/Hooks)
                                +------+------+
                                       |
                                       v
                                +------+------+
                                |  Sanitizer  | (Masks sensitive data)
                                +------+------+
                                       |
                                       v
                                +------+------+
                                |   Buffer    | (In-Memory Batching)
                                +------+------+
                                       |
                        (Flushes every 2s or 50 items)
                                       |
            +--------------------------+--------------------------+
            |                          |                          |
    +-------v-------+          +-------v-------+          +-------v-------+
    |    SQLite     |          |   PostgreSQL  |          |    Memory     |
    |  (WAL Mode)   |          |    (Pool)     |          |    (Array)    |
    +---------------+          +---------------+          +---------------+
            ^                          ^                          ^
            |                          |                          |
            +-------------+------------+--------------------------+
                          |
                  (Read for Dashboard)
                          |
                  +-------+-------+
                  |  Monitoring   |
                  |  Controller   |
                  +-------+-------+
```

## 2. Core components

### A. Interceptor layer (middleware)

- Goal: capture request and response metadata (method, path, headers, query, body) and the response body/size.
- Express: monkey-patches `res.write`/`res.end` (or `res.send`) to capture outgoing payloads.
- Fastify: uses native lifecycle hooks (`onSend`, `onResponse`) for reliable capture.
- Latency: measured with `process.hrtime()` for high-resolution timing and converted to milliseconds.

### B. Sanitizer

- Runs before storing data. Masks or removes sensitive fields based on the configured `mask_fields` (e.g. `password`, `token`).
- Performs deep traversal of JSON objects and headers with safe handling for circular references.

### C. Buffer (batching)

- Warden buffers logs in memory and flushes them to the storage backend in batches to reduce I/O.
- Default flush triggers:
  - Buffer reaches `BATCH_SIZE` (default 50)
  - Interval timer elapses (default ~2000 ms)
- Benefits: significantly reduces DB write pressure and improves throughput under load.

### D. Storage layer (strategy pattern)

- The core interacts with a single `ILogStorage` interface; concrete strategies implement persistence details:
  - `SQLite`: optimized with `PRAGMA journal_mode = WAL` for concurrent reads and writes.
  - `Postgres`: connection pooling and JSONB columns for structured storage.
  - `Memory`: FIFO array useful for tests/dev—bounded to avoid memory leaks.

### E. Auto-cleanup service

- Background job that enforces retention policies by deleting records older than `retention_hours`.
- Runs at `cleanup_interval_minutes` and keeps DB size predictable.

## 3. Database schema (conceptual)

Warden uses a unified schema across storages. Example columns:

| Column | Type | Description |
|---|---|---|
| `id` | UUID / TEXT | Unique identifier for the log entry |
| `timestamp` | DATETIME / TIMESTAMPTZ | Event time (indexed for range queries) |
| `level` | VARCHAR | Log level (`http`, `error`, etc.) |
| `method` | VARCHAR | HTTP method (GET, POST, ...) |
| `path` | TEXT | Request path (e.g. `/api/users`) |
| `status_code` | INT | HTTP status code (indexed) |
| `latency_ms` | INT | Execution time in milliseconds |
| `request_body` | JSON / TEXT | Masked request payload |
| `response_body` | JSON / TEXT | Masked response payload |

Indexes are created for `timestamp`, `method` and `status_code` to make dashboard queries efficient.

## 4. Monitoring dashboard (frontend)

- Single-file UI injected into the host application.
- Tech: HTML + Vue.js (CDN) + TailwindCSS (CDN).
- Architecture: client-side rendering; the UI calls internal endpoints (e.g. `/warden/api/requests`, `/warden/api/metrics`).
- Security: dashboard endpoints are protected by basic auth middleware when configured.

---

If you want, I can:

- Add a sequence diagram or PlantUML file for the capture/flush flow.
- Produce a small README or code comments that map each component to its implementation file in `src/`.
