# The Project Management MVP web app

## Business Requirements

This project is building a Project Management App. Key features:
- A user can register, sign in, and sign out
- When signed in, the user sees a Kanban board representing their project
- The Kanban board has columns that can be added, renamed, deleted, and reordered
- The cards on the Kanban board can be moved with drag and drop, and edited
- There is an AI chat feature in a sidebar; the AI is able to create / edit / move one or more cards

## Limitations

For the MVP, there will only be 1 Kanban board per signed in user.

For the MVP, this will run locally (in a docker container).

Sessions are in-memory (lost on container restart).

## Technical Decisions

- NextJS frontend (static export served by FastAPI)
- Python FastAPI backend, including serving the static NextJS site at /
- Everything packaged into a Docker container
- Use "uv" as the package manager for python in the Docker container
- Use OpenRouter for the AI calls. An OPENROUTER_API_KEY is in .env in the project root
- Use `openai/gpt-4.1-nano` as the model
- Use SQLite local database for the database, creating a new db if it doesn't exist
- Start and Stop server scripts for Mac, PC, Linux in scripts/

## Color Scheme

- Accent Yellow: `#ecad0a` - accent lines, highlights
- Blue Primary: `#209dd7` - links, key sections
- Purple Secondary: `#753991` - submit buttons, important actions
- Dark Navy: `#032147` - main headings
- Gray Text: `#888888` - supporting text, labels

## Coding Standards

1. Use latest versions of libraries and idiomatic approaches as of today
2. Keep it simple - NEVER over-engineer, ALWAYS simplify, NO unnecessary defensive programming. No extra features - focus on simplicity.
3. Be concise. Keep README minimal. IMPORTANT: no emojis ever
4. When hitting issues, always identify root cause before trying a fix. Do not guess. Prove with evidence, then fix the root cause.
5. Tests: only write necessary tests. Do not test everything. Focus on critical paths and core logic. Skip trivial or obvious cases.

## Backend Architecture (SOLID Principles)

The backend follows clean architecture with single-responsibility modules. When adding new code, follow these rules:

### File Responsibilities

| File | Responsibility | What goes here |
|------|---------------|----------------|
| `main.py` | App assembly only | Lifespan, CORS, `include_router()` calls, static file serving. No route handlers, no business logic. |
| `auth.py` | Session infrastructure | Session store, `get_user_id()`. Shared by all route modules. |
| `db.py` | Data access | SQLite connection, schema, individual queries (user CRUD, board loading, chat history). |
| `ai.py` | AI client | OpenRouter client, prompt building, response parsing. No DB access, no HTTP handling. |
| `board_updates.py` | AI-to-DB bridge | Translates AI action dicts into SQL mutations. Pure DB logic, no HTTP. |
| `usecases/auth.py` | Auth use cases | RegisterUser, LoginUser, LogoutUser, GetCurrentUser. |
| `usecases/board.py` | Board use cases | GetBoard, CreateColumn, RenameColumn, DeleteColumn, MoveColumn. |
| `usecases/cards.py` | Card use cases | CreateCard, UpdateCard, DeleteCard, MoveCard. |
| `usecases/ai.py` | AI use cases | TestAI, ChatWithAI, GetChatHistory. |
| `routes/auth.py` | Auth HTTP layer | Thin handlers: parse request, call use case, return response. |
| `routes/board.py` | Board HTTP layer | Thin handlers for board, column, and card endpoints. |
| `routes/ai.py` | AI HTTP layer | Thin handlers for AI chat endpoints. |

### Dependency Rules

- Route modules import from `usecases/`, `auth.py`, `db.py`. Never from other route modules.
- Use case modules import from `auth.py`, `db.py`, `ai.py`, `board_updates.py`. Never from routes or `main.py`.
- `auth.py`, `db.py`, `ai.py`, `board_updates.py` never import from routes, use cases, or `main.py`.
- `main.py` imports route modules and `db.py` only for lifespan. It never contains route handlers.
- No circular dependencies. All arrows point "downward": routes -> usecases -> shared modules.

### When Adding a New Endpoint

1. Identify which domain it belongs to (auth, board, or AI).
2. Create a use case class in the corresponding `usecases/*.py` file with an `execute()` method containing all business logic.
3. Add a thin route handler in the corresponding `routes/*.py` file that gets the DB connection, creates the use case, calls `execute()`, and returns the result.
4. If it needs a new Pydantic request model, define it inline in the route file (not in a separate schemas file) unless shared.
5. If it needs new database queries, add them to `db.py`.

### Use Case Class Pattern

Every use case is a class with a single `execute()` method:

```python
class RenameColumn:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, column_id: int, title: str):
        # all business logic: queries, validation, mutations
        return {"id": column_id, "title": title}
```

Route handlers are thin HTTP wrappers:

```python
@router.put("/columns/{column_id}")
def rename_column(column_id: int, body: ColumnUpdateRequest, session_id: str = Cookie(default=None)):
    user_id = get_user_id(session_id)
    conn = get_db()
    try:
        return RenameColumn(conn).execute(user_id, column_id, body.title)
    finally:
        conn.close()
```

Rules:
- Constructor takes dependencies (DB connection, etc.). Use cases without DB access take no constructor args.
- `execute()` takes the use-case-specific inputs (not Pydantic models, not Request objects).
- Business logic (queries, validation, side effects) lives in `execute()`, never in route handlers.
- Route handlers only do: auth check, get connection, call use case, return result.

### When Adding a New Domain

1. Create `routes/new_domain.py` with its own `APIRouter`.
2. Add `app.include_router()` in `main.py` (before the static file catch-all).
3. Keep the router prefix consistent: `APIRouter(prefix="/api/...")`.

### Patterns to Follow

- **All endpoints are `def` (not `async def`)**: SQLite and bcrypt are blocking. FastAPI runs sync endpoints in a threadpool automatically.
- **All DB connections use try/finally**: `conn = get_db()` followed by `try: ... finally: conn.close()`.
- **Auth check first**: Protected endpoints start with `user_id = get_user_id(session_id)`.
- **Pydantic `Field` for validation**: Use `Field(max_length=...)` on string inputs.
- **Position bounds checking**: Clamp `target_position` to valid range before applying.

### What NOT to Add

- No repository pattern or abstract base classes (MVP scale, direct SQL is fine)
- No dependency injection framework (Python module singletons are sufficient)
- No separate `schemas.py` unless models are shared across route files
- No `config.py` (only 3 config values, they live where they are used)
- No business logic in route handlers (it belongs in use case classes)

## Working Documentation

All documents for planning and executing this project will be in the docs/ directory.
Please review the docs/PLAN.md document before proceeding.
