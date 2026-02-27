# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Kanban Studio -- a project management MVP. Next.js 16 static frontend served by a Python FastAPI backend, packaged in Docker. SQLite database, AI chat sidebar via OpenRouter, drag-and-drop with dnd-kit.

## Commands

### Frontend (run from `frontend/`)

```bash
npm install                 # install dependencies
npm run dev                 # dev server at localhost:3000
npm run build               # static export to ./out
npm run lint                # ESLint
npm run test:unit           # vitest (unit tests)
npm run test:unit -- --run src/lib/kanban.test.ts   # single test file
npm run test:unit:watch     # vitest watch mode
npm run test:e2e            # playwright (requires dev server)
npm run test:all            # unit + e2e
```

### Docker (run from project root)

```bash
./scripts/start.sh          # builds frontend, then docker compose up --build -d
./scripts/stop.sh           # docker compose down
```

The start script runs `npm run build` in `frontend/` first, then Docker copies `frontend/out/` into the image as static files.

### Backend

Python deps managed with `uv`. No standalone backend dev server command -- run via Docker or `uvicorn main:app` from `backend/`.

## Architecture

**Frontend** (`frontend/src/`): Next.js 16 with `output: "export"` (static site). React 19, TypeScript, Tailwind CSS v4. Path alias `@/*` maps to `./src/*`.

**Backend** (`backend/`): FastAPI. Three modules:
- `main.py` -- all API routes, static file serving, session management (in-memory dict)
- `db.py` -- SQLite connection, schema auto-creation, seed data, auth helpers
- `ai.py` -- OpenRouter integration using `openai/gpt-4.1-nano`

**Database**: SQLite at `/app/data/pm.db` (Docker volume). Tables: `users`, `columns`, `cards`, `chat_messages`. Foreign keys enforced. Cascade deletes.

**Deployment**: Single-stage Docker image (python:3.12-slim). Frontend pre-built as static files, served by FastAPI at `/`. Database persisted via Docker volume.

### Frontend State

All board state lives in `KanbanBoard.tsx` via `useState`. No external state library. The board fetches from `/api/board` on mount. Card moves are applied optimistically via `moveCardLocally()` in `lib/kanban.ts`, then synced to the backend.

### API

Auth: `/api/register`, `/api/login`, `/api/logout`, `/api/me`
Board: `/api/board`, `/api/columns`, `/api/columns/{id}`, `/api/columns/move`
Cards: `/api/cards`, `/api/cards/{id}`, `/api/cards/move`
AI: `/api/ai/chat`, `/api/ai/history`, `/api/ai/test`
Health: `/api/health`

API client wrappers are in `frontend/src/lib/api.ts`.

### AI Integration

The AI receives the full board state as JSON context and returns structured JSON with a message and optional `kanban_updates` array. Supported actions: create, update, delete, move (cards), create_column, delete_column, move_column.

## Testing

- **Unit**: Vitest + React Testing Library, jsdom environment. Tests in `src/**/*.test.{ts,tsx}`.
- **E2E**: Playwright (Chromium). Tests in `frontend/tests/`. Base URL `http://127.0.0.1:3000`.
- **Backend**: pytest + httpx (dev dependencies in `pyproject.toml`).

## Coding Standards

1. Use latest library versions and idiomatic approaches
2. Keep it simple -- never over-engineer, always simplify, no unnecessary defensive programming
3. Be concise. No emojis ever
4. When hitting issues, identify root cause with evidence before fixing -- do not guess
5. Tests: only write necessary tests, focus on critical paths and core logic, skip trivial cases

## Key Technical Details

- Next.js static export (`output: "export"`) -- no server-side rendering
- Session auth via cookies mapping to in-memory session dict (not persistent across restarts)
- Passwords hashed with bcrypt
- `.env` in project root contains `OPENROUTER_API_KEY`
- Color scheme defined as CSS variables in `frontend/src/app/globals.css`
- Fonts: Space Grotesk (display), Manrope (body) via Google Fonts
