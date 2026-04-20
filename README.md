# Express API Skeleton

Production-ready, cloneable REST API skeleton — reusable for every backend project.

## Stack

| Package | Role |
|---|---|
| **Express** | HTTP framework |
| **TypeScript** | Static typing (strict mode) |
| **Supabase JS** | Database + Auth client |
| **Zod** | Schema validation → auto 422 |
| **Pino** | Structured JSON logger |
| **Helmet** | Secure HTTP headers |
| **CORS** | Cross-origin resource sharing |
| **express-rate-limit** | Global rate limiting |
| **express-slow-down** | Progressive request throttling |
| **Vitest + Supertest** | Unit + integration testing |
| **ESLint + Prettier** | Linting and formatting |
| **swagger-ui-express** | Auto-served API docs |
| **dotenv** | Environment variable loading |
| **tsx** | TypeScript dev runner (no build step) |

---

## Quick Start

```bash
# 1. Clone and rename
git clone <repo-url> my-api
cd my-api

# 2. Install dependencies
pnpm install

# 3. Copy and fill in environment variables
cp .env.example .env

# 4. Start development server
pnpm dev

# 5. Verify the API is running
curl http://localhost:3000/health
```

**Swagger UI** (development only): `http://localhost:3000/api/v1/docs`

---

## Project Structure

```
express-api-skeleton/
├── src/
│   ├── config/
│   │   ├── env.ts              # Zod validation of env vars at startup — exits on failure
│   │   ├── logger.ts           # Pino logger instance (pino-pretty in dev)
│   │   └── supabase.ts         # Supabase clients: anon (RLS) + service role (admin)
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.middleware.ts   # requireAuth, requireAdmin, optionalAuth
│   │   │   └── auth.types.ts        # AuthenticatedRequest, UserRole
│   │   ├── health/
│   │   │   ├── health.router.ts     # GET /health
│   │   │   └── health.handler.ts    # Checks DB and returns status
│   │   ├── docs/
│   │   │   ├── docs.router.ts       # GET /api/v1/docs (Swagger UI)
│   │   │   └── openapi.spec.ts      # OpenAPI 3.0 spec definition
│   │   └── example/
│   │       ├── example.router.ts    # CRUD routes
│   │       ├── example.handler.ts   # Handlers — calls Supabase
│   │       ├── example.schema.ts    # Zod schemas for validation
│   │       └── example.types.ts     # Module-specific TypeScript types
│   ├── middlewares/
│   │   ├── security.ts      # Helmet + CORS + rate limit + slow down
│   │   ├── logger.ts        # pino-http middleware + logger re-export
│   │   └── error.ts         # 404 handler + global error handler
│   ├── utils/
│   │   ├── response.ts      # success(), error(), ApiErrors, created(), noContent()
│   │   └── validate.ts      # Zod validation middleware → 422 on failure
│   ├── types/
│   │   ├── index.ts              # Global types: ApiResponse, PaginationParams
│   │   └── database.types.ts     # Supabase DB types (auto-generated)
│   ├── app.ts               # Express app setup: middlewares + routes
│   └── server.ts            # Entry point: listen + graceful shutdown
├── tests/
│   ├── setup.ts             # Test env vars setup (loaded before all tests)
│   ├── health.test.ts       # Integration tests for /health
│   └── utils/
│       ├── response.test.ts # Unit tests for response helpers
│       └── validate.test.ts # Unit tests for validate middleware
├── scripts/
│   └── generate-module.ts   # CLI scaffold: pnpm generate:module <name>
├── Dockerfile
├── .dockerignore
├── .env.example
├── .prettierrc
├── eslint.config.js
├── vitest.config.ts
├── tsconfig.json
└── package.json
```

---

## Environment Variables

| Variable | Description | Required | Default |
|---|---|---|---|
| `NODE_ENV` | Runtime environment | No | `development` |
| `PORT` | Server port | No | `3000` |
| `API_VERSION` | API version prefix | No | `v1` |
| `CORS_ORIGINS` | Comma-separated allowed origins | **Yes** | — |
| `SUPABASE_URL` | Supabase project URL | **Yes** | — |
| `SUPABASE_ANON_KEY` | Supabase anon (public) key | **Yes** | — |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | **Yes** | — |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in ms | No | `900000` (15 min) |
| `RATE_LIMIT_MAX` | Max requests per window | No | `100` |
| `SLOW_DOWN_DELAY_AFTER` | Start slowing after N requests | No | `50` |
| `SLOW_DOWN_DELAY_MS` | Delay added per extra request (ms) | No | `500` |

> If a required variable is missing, the server **refuses to start** and prints the exact errors.

---

## Architecture

The project follows a **NestJS-inspired modular pattern** — each business domain is isolated in its own folder under `src/modules/`.

Each module contains:
- **`*.router.ts`** — defines Express routes and applies middlewares
- **`*.handler.ts`** — business logic, calls Supabase
- **`*.schema.ts`** — Zod schemas for input validation
- **`*.types.ts`** — module-specific TypeScript types

Modules are **registered in `app.ts`** under the `/api/v1/<module-name>` prefix.

---

## Adding a New Module

### Option A — Generator (recommended)

```bash
pnpm generate:module orders
```

This scaffolds all 4 files pre-filled for the `orders` domain and prints the registration snippet.

### Option B — Manual

```bash
# 1. Copy the example module
cp -r src/modules/example src/modules/orders

# 2. Rename every file and symbol (Example → Order)

# 3. Register the router in src/app.ts
```

```typescript
// src/app.ts
import ordersRouter from './modules/orders/orders.router'
app.use(`${API_PREFIX}/orders`, ordersRouter)
```

---

## API Response Format

### Success

```json
{
  "success": true,
  "data": { "id": "uuid", "name": "My item" },
  "meta": { "total": 42, "page": 1, "limit": 20 }
}
```

### Error

```json
{
  "success": false,
  "error": "Invalid data",
  "details": [{ "field": "name", "message": "Name is required" }]
}
```

---

## Available Middlewares

### Auth middlewares

```typescript
import { requireAuth, requireAdmin, optionalAuth } from './modules/auth/auth.middleware'

router.get('/protected', requireAuth, handler)    // 401 if no valid token
router.delete('/admin', requireAdmin, handler)    // 401 / 403 if not admin
router.get('/public', optionalAuth, handler)      // req.user set if token valid
```

### Validation middleware

```typescript
import { validate } from './utils/validate'

router.post('/', validate({ body: createSchema }), handler)
router.get('/:id', validate({ params: idParamSchema, query: paginationQuerySchema }), handler)
```

### Per-route rate limiter

```typescript
import { createRateLimiter } from './middlewares/security'

router.post('/upload', createRateLimiter(10, 60_000), handler)  // max 10/min
```

### Response helpers

```typescript
import { success, created, noContent, error, ApiErrors } from './utils/response'

success(res, data)                          // 200
success(res, data, 200, { total: 42 })      // 200 + meta
created(res, data)                          // 201
noContent(res)                              // 204
error(res, 'Message', 400)                  // 400
ApiErrors.notFound(res, 'User')             // 404 "User not found"
ApiErrors.unauthorized(res)                 // 401
ApiErrors.forbidden(res)                    // 403
ApiErrors.internal(res)                     // 500
```

### Logger

```typescript
import { logger } from './middlewares/logger'

logger.info('Server started')
logger.error({ err }, 'Something failed')
```

---

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start dev server with hot reload |
| `pnpm build` | Compile TypeScript → `dist/` |
| `pnpm start` | Run compiled build |
| `pnpm test` | Run test suite once |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm test:coverage` | Run tests with coverage report |
| `pnpm lint` | Lint with ESLint |
| `pnpm lint:fix` | Auto-fix lint issues |
| `pnpm format` | Format with Prettier |
| `pnpm typecheck` | Type-check without emitting |
| `pnpm generate:module <name>` | Scaffold a new module |
| `pnpm db:types` | Generate Supabase TypeScript types |

---

## Supabase Database Types

After setting up your schema, generate typed clients:

```bash
pnpm db:types   # outputs to src/types/database.types.ts
```

Then use them in `src/config/supabase.ts`:

```typescript
import type { Database } from '../types/database.types'
createClient<Database>(url, key)
```

---

## Docker

```bash
# Build
docker build -t my-api .

# Run
docker run -p 3000:3000 --env-file .env my-api
```

---

## Railway Deployment

### Environment variables to set in Railway

```
NODE_ENV=production
PORT=3000
API_VERSION=v1
CORS_ORIGINS=https://my-frontend.com
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
SLOW_DOWN_DELAY_AFTER=50
SLOW_DOWN_DELAY_MS=500
```

### Build commands

Railway auto-detects `package.json`:
- **Build**: `pnpm build` — compiles TypeScript → `dist/`
- **Start**: `pnpm start` — runs `node dist/server.js`

Graceful shutdown on `SIGTERM` is already handled in `src/server.ts`.
