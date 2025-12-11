# 📥 Installation Guide

This guide covers installation for **Warden Logger**, including prerequisites, optional database drivers, and recommended TypeScript settings.

## 1. Prerequisites

Before installing Warden, ensure your environment meets the following requirements:

- **Node.js**: version 16.x or higher
- **Package manager**: npm, yarn, or pnpm
- **TypeScript**: version 4.x or higher (recommended)

## 2. Core installation

Install the package with your preferred package manager:

```bash
# Using npm
npm install warden-logger

# Using yarn
yarn add warden-logger

# Using pnpm
pnpm add warden-logger
```

## 3. Database drivers (optional)

Warden supports multiple storage backends. Depending on the `storage.strategy` you choose in `logger.config.json`, you may need to install additional drivers.

### A. SQLite (default / local)

The SQLite driver is often bundled or installed automatically. If you need to install it manually:

```bash
npm install sqlite3
```

Alternatively you may use `better-sqlite3` depending on the storage implementation.

### B. PostgreSQL (production)

For Postgres support install the `pg` client and the type definitions for development:

```bash
npm install pg
npm install -D @types/pg
```

### C. In-memory

No additional drivers are required for the in-memory storage strategy.

## 4. TypeScript configuration

Warden ships with type definitions. For best compatibility, we recommend adding or verifying the following in your `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "es2016",
    "module": "commonjs",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "strict": true
  }
}
```

Notes:
- `esModuleInterop: true` Helps with compatibility for some CommonJS modules.
- `skipLibCheck: true` Speeds up compilation during development.
- `target: es2016` Or newer.
- `module: commonjs` Recommended for Node.js.
- `strict: true` Recommended for type safety.

## 5. Verification

Create a small test script `test-warden.ts`:

```ts
import { Warden } from 'warden-logger';

const warden = new Warden();
console.log('Warden installed successfully!');
```

Run it with `ts-node` (or compile with `tsc` and run with `node`):

```bash
npx ts-node test-warden.ts
```

If you prefer not to install `ts-node`, compile and run:

```bash
npx tsc test-warden.ts
node test-warden.js
```

---

