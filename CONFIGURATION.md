# Configuration Guide

Warden Logger is configured via a `logger.config.json` file located in the project root. Use this file to choose a storage strategy, adjust capture/security rules, and enable the embedded dashboard.

## Storage Strategies

Warden supports three storage mechanisms. Choose one by setting the `storage.strategy` field.

### A. SQLite (recommended for local / single-server)

Ideal for general use. It creates a local file and Warden enables WAL mode for better concurrency.

```json
{
  "storage": {
    "strategy": "sqlite",
    "config": {
      "db_path": "./logs/warden.db"
    }
  }
}
```

### B. PostgreSQL (recommended for production)

Recommended for high-traffic or distributed deployments. Supports connection pooling and JSONB columns.

Option 1 — using a connection string:

```json
{
  "storage": {
    "strategy": "postgres",
    "config": {
      "connection_string": "postgresql://user:password@localhost:5432/my_database",
      "pool_size": 10
    }
  }
}
```

Option 2 — using individual connection parameters:

```json
{
  "storage": {
    "strategy": "postgres",
    "config": {
      "host": "localhost",
      "port": 5432,
      "user": "postgres",
      "password": "secure_password",
      "database": "warden_logs",
      "ssl": false
    }
  }
}
```

### C. Memory (dev / testing)

Stores logs in RAM — useful for local development and tests. Data is lost on restart.

```json
{
  "storage": {
    "strategy": "memory",
    "config": {
      "max_records": 1000
    }
  }
}
```

## Data capture & security

Control what information is recorded and mask or exclude sensitive data.

```json
{
  "capture": {
    "capture_body": true,
    "max_body_size_kb": 50,
    "mask_fields": ["password", "token", "credit_card", "authorization"],
    "exclude_paths": ["/health", "/favicon.ico", "/.well-known"]
  }
}
```

Notes:
- `capture_body`: set to `false` to save storage and privacy.
- `mask_fields`: sensitive keys to redact from captured JSON bodies.
- `max_body_size_kb`: truncate bodies larger than this value.

## Monitoring dashboard

Configure the embedded web UI and optional basic auth protection.

```json
{
  "monitoring": {
    "enabled": true,
    "endpoint": "/warden",
    "auth": {
      "enabled": true,
      "username": "admin",
      "password": "change_me_123"
    }
  }
}
```

Access the dashboard at `http://localhost:<port><endpoint>` (example: `http://localhost:3000/warden`). If `auth.enabled` is true, the dashboard is protected with the configured username/password.

## Full configuration example

Complete example combining SQLite storage, capture rules and dashboard config:

```json
{
  "storage": {
    "strategy": "postgres",
    "retention_hours": 48,
    "cleanup_interval_minutes": 60,
    "config": {
      "connection_string": "postgresql://admin:secret@db-host:5432/logs"
    }
  },
  "capture": {
    "capture_body": true,
    "mask_fields": ["password", "secret", "token", "authorization"],
    "exclude_paths": ["/public", "/assets", "/warden"]
  },
  "monitoring": {
    "enabled": true,
    "endpoint": "/warden",
    "auth": {
      "enabled": true,
      "username": "devops",
      "password": "super_secure_password"
    }
  }
}
```
---

## Auto-Cleanup & Retention

Control how long logs are kept to save disk space. The auto-cleanup feature is available for SQLite and PostgreSQL storages.

| Option | Type | Default | Description |
|---|---:|---:|---|
| `retention_hours` | number | `24` | Delete logs older than this number of hours. Set to `0` to disable automatic cleanup. |
| `cleanup_interval_minutes` | number | `60` | How often (in minutes) Warden runs the cleanup job. |

Example: Keep logs for 7 days and run cleanup every hour:

```json
{
  "storage": {
    "strategy": "sqlite",
    "retention_hours": 168,
    "cleanup_interval_minutes": 60,
    "config": {
      "db_path": "./logs/prod.db"
    }
  }
}
```

To disable automatic cleanup, set `retention_hours` to `0`:

```json
{
  "storage": {
    "strategy": "sqlite",
    "retention_hours": 0,
    "config": {
      "db_path": "./logs/prod.db"
    }
  }
}
```

Notes:
- Automatic cleanup runs on the configured interval and will permanently delete records older than `retention_hours`.
- Use retention and cleanup settings carefully in production to avoid data loss.
