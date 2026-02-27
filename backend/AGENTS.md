# Backend

Python FastAPI app serving both the REST API and the static Next.js frontend.

## Architecture

```
main.py              App assembly: lifespan, CORS, router inclusion, static file serving
auth.py              Session store (in-memory dict), get_user_id() helper, SESSION_MAX_AGE
db.py                SQLite connection, schema init, user CRUD, board/column/card queries, chat history
ai.py                OpenRouter AI client, system prompt builder, structured JSON response parser
board_updates.py     Translates AI kanban_updates actions into SQL mutations
usecases/
  auth.py            Use cases: RegisterUser, LoginUser, LogoutUser, GetCurrentUser
  board.py           Use cases: GetBoard, CreateColumn, RenameColumn, DeleteColumn, MoveColumn
  cards.py           Use cases: CreateCard, UpdateCard, DeleteCard, MoveCard
  ai.py              Use cases: TestAI, ChatWithAI, GetChatHistory
routes/
  auth.py            Thin HTTP handlers for auth endpoints
  board.py           Thin HTTP handlers for board, column, card endpoints
  ai.py              Thin HTTP handlers for AI endpoints
```

Layers: `routes/` (HTTP) -> `usecases/` (business logic) -> `db.py`, `ai.py`, `auth.py` (infrastructure).

## Dependencies (pyproject.toml)

- fastapi >= 0.115
- uvicorn[standard] >= 0.34
- openai >= 1.0 (used for OpenRouter, which is OpenAI-compatible)
- bcrypt >= 4.0
- Dev: pytest >= 8, httpx >= 0.28

## Database

SQLite with PRAGMA foreign_keys = ON enforced on every connection. Tables:
- **users**: id, username (unique), password (bcrypt hash), created_at, updated_at
- **columns**: id, user_id (FK -> users), title, position, created_at, updated_at
- **cards**: id, column_id (FK -> columns), title, details, position, created_at, updated_at
- **chat_messages**: id, user_id (FK -> users), role, content, created_at, updated_at

All foreign keys use ON DELETE CASCADE. Indexes on columns(user_id, position), cards(column_id, position), chat_messages(user_id, id). Database path: `backend/data/pm.db` (volume mounted in Docker).

## Authentication

- In-memory session store in `auth.py`: `dict[str, tuple[int, float]]` mapping session_id -> (user_id, created_at)
- Sessions expire after 24 hours (SESSION_MAX_AGE)
- Sessions created on login via `secrets.token_hex(16)`, stored in httponly cookie
- All protected endpoints call `get_user_id(session_id)` which validates and returns user_id

## AI Integration

- Uses OpenRouter (base_url=https://openrouter.ai/api/v1) via the OpenAI Python SDK
- Model: `openai/gpt-4.1-nano`
- OPENROUTER_API_KEY read from environment
- System prompt includes full board JSON and instructions for card/column actions
- AI returns `kanban_updates` array processed by `board_updates.apply_kanban_updates()`
- Supported actions: create, update, delete, move (cards), create_column, delete_column, move_column (columns)

## Static File Serving

FastAPI mounts `/_next` as StaticFiles from the `static/_next` directory. A catch-all route serves `static/index.html` for client-side routing. Path traversal protection via `is_relative_to()` check.

## Running

Started via uvicorn inside Docker:
```
uvicorn main:app --host 0.0.0.0 --port 8000
```
