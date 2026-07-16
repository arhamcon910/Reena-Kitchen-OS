# REENA API

**Sprint S001** | PKG-0003 · Security Foundation | Auth + Users + Prisma | PostgreSQL

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set DATABASE_URL and JWT_SECRET

# 3. Run database migration
npx prisma migrate dev --name init

# 4. Start development server
npm run start:dev
```

---

## Environment Variables

All environment variables are validated at startup using Joi. The app will
fail fast with a clear error message if a required variable is missing or
invalid.

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP port |
| `NODE_ENV` | No | `development` | `development` \| `production` \| `test` |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string |
| `JWT_SECRET` | **Yes** | — | JWT signing secret |
| `JWT_EXPIRES_IN` | No | `7d` | Token expiry |
| `CORS_ORIGIN` | No | `*` | Comma-separated allowed origins, or `*` for all (dev only) |
| `THROTTLE_TTL` | No | `60` | Rate limit window, in seconds |
| `THROTTLE_LIMIT` | No | `100` | Max requests per client per window |

---

## Security Foundation (PKG-0003)

- **Helmet** — sets secure HTTP headers on every response.
- **Global rate limiting** — via `@nestjs/throttler`, configurable through
  `THROTTLE_TTL` / `THROTTLE_LIMIT`.
- **Global exception filter** — every error (validation, HTTP, or unhandled)
  returns a consistent JSON shape:
```json
  {
    "statusCode": 400,
    "timestamp": "2026-07-15T10:00:00.000Z",
    "path": "/auth/login",
    "method": "POST",
    "requestId": "b3f1c2a0-...-...",
    "message": "Invalid credentials"
  }
```
- **Request ID middleware** — every request is tagged with a unique ID
  (`X-Request-Id` header, generated or forwarded), logged for traceability,
  and included in error responses.
- **CORS** — configured from `CORS_ORIGIN`; supports a comma-separated
  origin list in production instead of `*`.
- **Environment validation** — Joi schema in `src/config/env.validation.ts`
  checks required variables at boot.

---

## API Endpoints

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | None | Register new user |
| `POST` | `/auth/login` | None | Login ? access token |
| `GET` | `/auth/me` | JWT | Get current user |

### Users
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/users/me` | JWT | Get profile |
| `PATCH` | `/users/me` | JWT | Update profile |
| `DELETE` | `/users/me` | JWT | Delete account |
| `GET` | `/users/:id` | JWT | Get user by ID |

### System
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | None | Health check |
| `GET` | `/api/docs` | None | Swagger UI |

---

## Database

```bash
# Create migration
npx prisma migrate dev --name <migration-name>

# View data in Prisma Studio
npx prisma studio

# Reset database
npx prisma migrate reset

# Generate Prisma client after schema change
npx prisma generate
```

---

## Testing Auth Flow

```bash
# Register
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@reena.ai","password":"Password123!","name":"Test User"}'

# Login
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@reena.ai","password":"Password123!"}'

# Get profile (replace TOKEN with the accessToken from login)
curl http://localhost:3001/auth/me \
  -H "Authorization: Bearer TOKEN"
```

---

*REENA AI Kitchen · API · Sprint S001 · PKG-0003 · 2026-07-15*

