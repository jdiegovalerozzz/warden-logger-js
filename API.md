# 📡 Internal API Reference

Warden exposes a small internal REST API used by the embedded dashboard and optionally by external tools (alerts, Prometheus exporters, admin panels).




## Base URL & Access

Warden exposes two main paths based on your `monitoring.endpoint` configuration (default: `/warden`).

| Component | URL Path | Content-Type | Description |
| :--- | :--- | :--- | :--- |
| **UI** | `/warden` | `text/html` | The embedded Vue.js Dashboard interface. |
| **API** | `/warden/api` | `application/json` | The REST API used by the dashboard to fetch data. |

> **Note:** All endpoints documented below are relative to the **API** path (e.g., `/warden/api/metrics`).

---

## 🔐 Authentication

If `monitoring.auth.enabled` is `true` in `logger.config.json`, all API requests must include HTTP Basic Auth:

- Header: `Authorization: Basic <base64_credentials>`

---

## Endpoints

### 1) GET /metrics

Returns aggregated dashboard metrics (cards). The server may cache this response briefly (default cache window: 30s) to reduce DB load.

- Method: `GET`
- Path: `/metrics`
- Response header: `X-Warden-Cache: HIT|MISS`

Response example:

```json
{
  "total_requests": 1540,
  "average_latency": 45,
  "error_rate": 2.5,
  "requests_per_minute": 120,
  "method_distribution": { "GET": 1200, "POST": 300, "DELETE": 40 },
  "status_distribution": { "200": 1400, "500": 10, "404": 130 }
}
```

---

### 2) GET /requests

Paginated list of recorded HTTP requests.

- Method: `GET`
- Path: `/requests`
- Query parameters:
  - `limit` (number, default `50`) — max items to return.
  - `cursor` (string, optional) — base64-encoded cursor from previous page.
  - `has_error` (boolean, optional) — if `true`, return only entries with status >= 400.

Example request:

```
GET /requests?limit=50&has_error=true
```

Response example:

```json
{
  "data": [
    {
      "id": "a1b2c3d4-...",
      "timestamp": "2023-10-25T10:00:00.000Z",
      "method": "POST",
      "path": "/api/login",
      "status_code": 200,
      "latency_ms": 120,
      "level": "http",
      "client_ip": "127.0.0.1",
      "request_body": { "username": "admin", "password": "*****" }
    }
  ],
  "pagination": {
    "has_more": true,
    "next_cursor": "eyJ0aW1lc3RhbX..."
  }
}
```

Notes on pagination: the `next_cursor` is an opaque base64 string. Pass it as `cursor` in the next request to continue.

---

## Error codes

| Status | Meaning |
|---:|---|
| `200` | Success |
| `401` | Unauthorized — check Basic Auth credentials |
| `500` | Internal Server Error — e.g. database connection or query failure |

---
