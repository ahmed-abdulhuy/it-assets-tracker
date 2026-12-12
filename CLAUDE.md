# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

IT asset register: track employees, devices, device↔employee assignments, and device status lifecycle. Monorepo with a FastAPI + SQLModel + PostgreSQL backend (`backend/`) and a Next.js 16 / React 19 / TanStack Query / Tailwind 4 frontend (`frontend/`). Everything runs via Docker Compose.

`frontend/CLAUDE.md` (→ `frontend/AGENTS.md`) applies when working in the frontend: this Next.js version has breaking changes vs. training data — read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing frontend code.

## Commands

All commands run from the repo root unless noted. Env vars come from `.env` (dev) and `.env.test` (tests); the backend fails at import time if any `Settings` field in `backend/app/env_settings.py` is missing.

```bash
# Dev stack: postgres :5432, backend :8000 (debugpy :5678), frontend :3000 (node inspector :9229)
docker compose up --build
# Backend startup (scripts/start-dev.sh): alembic upgrade head -> seed_all -> uvicorn --reload

# Integration tests (spins up isolated postgres-test + backend-test, runs migrations, seeds, pytest)
./scripts/test.sh

# Single test file / test (must run inside the test container: DB host is `postgres-test`)
docker compose -f docker-compose.test.yml run --rm backend-test sh -c \
  "alembic upgrade head && python -m app.scripts.seeding.seed_all && pytest tests/integration/test_device.py::test_name"

# Migrations (inside the backend container, cwd /app)
docker compose exec backend alembic revision --autogenerate -m "msg"
docker compose exec backend alembic upgrade head

# Frontend lint / build (in frontend/)
npm run lint
npm run build
```

Production: `docker-compose.prod.yml` with nginx in front (published on host port 8081 → container 80) (`/` → frontend, `/api/` → backend with the prefix stripped). See `README.prod.md`, but note it references scripts (`deploy.ps1`, `update.ps1`, `.env.prod.example`) that don't exist in the repo; the actual scripts are `scripts/deploy.sh` and `scripts/backup-db.sh`.

## Backend architecture

Layering: `routers/` (FastAPI endpoints, thin) → `crud/` (business logic + validation, raises `HTTPException` directly, commits the session) → `models.py` (SQLModel tables). `schemas.py` holds request/response models. `database.get_db` is the session dependency that tests override.

**Device status is a data-driven state machine** — the core concept spanning several files:
- `device_statuses` and `device_status_transitions` tables define valid statuses and allowed transitions. They are populated by idempotent seeders in `app/scripts/seeding/` (run on every startup and before tests). To change the rules, edit the seed data, not code. Human-readable rules: `Docs/device status transition rules.md`.
- `crud/status.change_device_status` is the single path for manual status changes: validates the transition against the table, closes the active assignment when `requires_return` is set, updates `Device.status`, and writes a `DeviceStatusLog` audit row.
- `crud/device.update_device` strips `status` from PATCH payloads; `delete_device` is a soft delete that transitions to `retired`.
- Assignment flow (`crud/assignment`) sets `available → assigned` on assign and `assigned → available` on return directly, bypassing the transition table. `assigned → available` is intentionally *not* a manual transition so assignment records stay consistent.
- An active assignment is one with `returned_at IS NULL`; at most one per device (enforced in code and via a DB constraint whose `IntegrityError` is mapped to 409).

Schema is managed by Alembic (`backend/alembic/`, `env.py` builds the URL from `ENV_VARS` and uses `SQLModel.metadata`). `backend/migrations/migration_status.sql` is a legacy hand-written SQL migration.

## Tests

`backend/tests/integration/` hits the API through `TestClient` against a real Postgres. `conftest.py` wraps each test in a connection-level transaction that is rolled back, and overrides `get_db`, so tests rely on seeded status/transition data but leave no rows behind. Only `test_*.py` files are collected. `tests/factories/` holds model factories for direct DB setup.

## Frontend architecture

App Router pages under `frontend/app/{employees,devices,assignments}/`, with components in `frontend/components/`. All backend calls go through `frontend/lib/api.ts` (typed per-resource API objects; errors surface the FastAPI `detail` message), with types in `lib/types.ts` mirroring backend schemas. Base URL is `NEXT_PUBLIC_API_URL` (dev: `http://localhost:8000`), falling back to `/api` for the nginx setup. Backend CORS only allows `http://localhost:3000`.
