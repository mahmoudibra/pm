# Backend

Python FastAPI app serving both the REST API and the static Next.js frontend.

## Files

```
main.py          - FastAPI app with all endpoints, session management, static file serving
ai.py            - OpenRouter AI client, system prompt builder, structured JSON response parser
db.py            - SQLite database helpers: schema init, user CRUD, board/column/card queries, chat history
pyproject.toml   - Dependencies and project metadata
data/pm.db       - SQLite database file (auto-created, Docker volume mounted)
```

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

All foreign keys use ON DELETE CASCADE. Tables are auto-created on startup via init_db(). Database path: `backend/data/pm.db` (volume mounted in Docker).

## Authentication

- In-memory session store: `dict[str, int]` mapping session_id -> user_id
- Sessions created on login via `secrets.token_hex(16)`, stored in httponly cookie
- All protected endpoints extract session_id from cookie and look up user_id
- Passwords hashed with bcrypt on registration, verified with bcrypt on login
- Registration validates: username 3-30 chars, password 6+ chars, unique username

## AI Integration

- Uses OpenRouter (base_url=https://openrouter.ai/api/v1) via the OpenAI Python SDK
- Model: `openai/gpt-4.1-nano`
- OPENROUTER_API_KEY read from environment
- System prompt includes full board JSON and instructions for card/column actions
- Response format: `{"type": "json_object"}` for structured output
- AI can return kanban_updates array with actions: create, update, delete, move (cards), create_column, delete_column, move_column (columns)
- Chat history: last 50 messages loaded from DB, ordered by id DESC then reversed

## Static File Serving

FastAPI mounts `/_next` as StaticFiles from the `static/_next` directory. A catch-all route serves `static/index.html` for client-side routing. The static directory is populated by copying `frontend/out/` during Docker build.

## Running

Started via uvicorn inside Docker:
```
uvicorn main:app --host 0.0.0.0 --port 8000
```
