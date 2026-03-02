# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Kanban Studio** - A comprehensive multi-board project management application. Next.js 16 static frontend served by a Python FastAPI backend, packaged in Docker. SQLite database (PostgreSQL-ready), AI chat via OpenRouter, drag-and-drop with dnd-kit.

## Key Features

- **Multi-board system** - Unlimited boards per user with seamless switching
- **Enhanced cards** - Priorities, due dates, assignments, tags, comments
- **Collaboration** - Comments, activity feed, user assignments
- **Organization** - Tags with colors, search, filtering
- **AI Assistant** - Natural language board operations
- **Data Portability** - Export/Import boards as JSON
- **Power User** - Keyboard shortcuts, advanced search
- **Mobile Ready** - Responsive design, touch-optimized

## Commands

For detailed frontend and backend-specific information, see `frontend/CLAUDE.md` and `backend/CLAUDE.md`.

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

Python deps managed with `uv`. Backend testing: `cd backend && uv run pytest` (requires dev dependencies). Run via Docker or `uvicorn main:app` from `backend/` for standalone development.

## Architecture

**Frontend** (`frontend/src/`): Next.js 16 with `output: "export"` (static site). React 19, TypeScript, Tailwind CSS v4. Path alias `@/*` maps to `./src/*`.

**Backend** (`backend/`): FastAPI with modular structure:
- `main.py` -- App setup, routing, static file serving
- `db.py` -- Database functions, migrations (v1 → v2), queries
- `auth.py` -- Session management
- `board_updates.py` -- AI action handler
- `routes/` -- API endpoint definitions (11 modules: activity, ai, auth, board, boards, bulk, comments, export, search, stats, tags)
- `usecases/` -- Business logic layer (12 modules: activity, ai, auth, board, boards, bulk, cards, comments, export, search, stats, tags)

**Database**: SQLite at `/app/data/pm.db` (Docker volume). Schema v2 with 10 tables: `users`, `boards`, `columns`, `cards`, `tags`, `card_tags`, `comments`, `chat_messages`, `activity_logs`, `schema_version`. Foreign keys enforced. Cascade deletes. Automatic migration from v1.

**Deployment**: Single-stage Docker image (python:3.12-slim). Frontend pre-built as static files, served by FastAPI at `/`. Database persisted via Docker volume. Application runs on port 8000.

### Frontend State

All board state lives in `KanbanBoard.tsx` via `useState`. Board data fetched from `/api/board?board_id={id}`. Card moves are applied optimistically via `moveCardLocally()` in `lib/kanban.ts`, then synced to backend. Board switching updates current board state.

### API

**Auth:** `/api/register`, `/api/login`, `/api/logout`, `/api/me`, `/api/health`

**Boards:** `/api/boards`, `/api/boards/{id}`, `/api/boards/{id}/duplicate`, `/api/boards/{id}/export`, `/api/boards/import`, `/api/boards/{id}/activity`, `/api/boards/{id}/search`, `/api/boards/{id}/tags`

**Board Operations:** `/api/board`, `/api/columns`, `/api/columns/{id}`, `/api/columns/move`

**Cards:** `/api/cards`, `/api/cards/{id}`, `/api/cards/move`, `/api/cards/{id}/comments`, `/api/cards/{id}/tags/{tag_id}`

**Comments:** `/api/comments/{id}`

**Tags:** `/api/tags/{id}`

**AI:** `/api/ai/chat`, `/api/ai/history`, `/api/ai/test`

API client wrappers in `frontend/src/lib/api.ts`.

### AI Integration

The AI receives full board state as JSON context including priorities, due dates, assignments, and tags. Returns structured JSON with optional `kanban_updates` array. Supported actions: create, update, delete, move (cards), set_priority, set_due_date, create_column, delete_column, move_column.

### New Features Summary

**Cards:** priority (4 levels), due_date (ISO 8601), assigned_user, tags (many-to-many), comments (threaded)

**Boards:** Multiple boards per user, archive/delete, duplicate, export/import

**Organization:** Tags with colors, search (text + filters), activity feed

**UX:** Keyboard shortcuts (6), mobile responsive, visual indicators

## Testing

- **Unit:** Vitest + React Testing Library, jsdom. Tests in `src/**/*.test.{ts,tsx}`.
- **E2E:** Playwright (Chromium). Tests in `frontend/tests/`. Base URL `http://127.0.0.1:3000`.
- **Backend:** pytest + httpx configured in pyproject.toml (dev dependencies).
- **Coverage:** Comprehensive test suite across frontend features.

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
- Schema versioning: Current version 2, migration system in `db.py`
- Activity logging: All operations logged to `activity_logs` table
- Board-scoped: All operations check board ownership

## Database Schema (v2)

**users** - id, username, password, email, full_name, timestamps
**boards** - id, user_id, title, description, is_archived, timestamps
**columns** - id, board_id, title, position, timestamps
**cards** - id, column_id, title, details, position, priority, due_date, assigned_user_id, timestamps
**tags** - id, board_id, name, color, created_at
**card_tags** - card_id, tag_id, created_at (junction table)
**comments** - id, card_id, user_id, content, timestamps
**chat_messages** - id, user_id, board_id, role, content, timestamps
**activity_logs** - id, board_id, user_id, action_type, entity_type, entity_id, details, created_at
**schema_version** - id, version, created_at

All tables use ON DELETE CASCADE where appropriate. Comprehensive indexing for performance.

## Keyboard Shortcuts

- `Cmd/Ctrl + K` - Focus search
- `Cmd/Ctrl + N` - Create new card
- `Cmd/Ctrl + B` - Open board selector
- `Cmd/Ctrl + /` - Open AI chat
- `Cmd/Ctrl + E` - Open activity feed
- `?` - Show keyboard shortcuts

## Mobile Support

Responsive breakpoints at 768px and 640px. Touch-optimized tap targets (44px min). Mobile menu for navigation. Adaptive layouts and typography.
