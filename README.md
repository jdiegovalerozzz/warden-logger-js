# Warden Logger

Warden is a high-performance observability library for Node.js that captures, stores and visualizes HTTP traffic. It is framework-agnostic and works with both Express and Fastify.

Key capabilities:

- Real-time dashboard (single-file Vue UI)
- Intercepts requests/responses and captures metadata and bodies 
- Multiple storage backends: `memory`, `sqlite`, `postgres`
- Batch writes and optimizations (SQLite WAL mode, Postgres JSONB)
- Config-driven with `logger.config.json`

---

## Installation

Install from npm (when published) or use the repository as a local package during development:

```bash
npm install warden-logger
```

## Quick Start

Below are minimal examples for Express and Fastify. These assume you have a `logger.config.json` in your project root.

### Express

```ts
import express from 'express';
import { Warden } from 'warden-logger';

const app = express();
const warden = new Warden();

// Capture HTTP traffic
app.use(warden.middleware());

// Serve the dashboard at /warden
app.use('/warden', warden.router());

app.listen(3000, () => console.log('Server running on port 3000'));
```

### Fastify

```ts
import Fastify from 'fastify';
import { Warden } from 'warden-logger';

const fastify = Fastify();
const warden = new Warden();

// Registers capture hooks and dashboard
warden.registerFastify(fastify);

fastify.listen({ port: 3000 }, () => console.log('Server running on port 3000'));
```

## Basic Configuration

Create `logger.config.json` in your project root. Example:

```json
{
  "storage": {
    "strategy": "sqlite",
    "config": { "db_path": "./logs/warden.db" }
  },
  "capture": {
    "capture_body": true,
    "mask_fields": ["password", "token", "secret"],
    "exclude_paths": ["/favicon.ico"]
  },
  "monitoring": {
    "enabled": true,
    "endpoint": "/warden",
    "auth": { "enabled": false }
  }
}
```

See `CONFIGURATION.md` for more options (retention, cleanup, postgres connection, etc.).

---


