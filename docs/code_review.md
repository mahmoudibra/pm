# Code Review

Comprehensive review of the Kanban Studio codebase. Findings grouped by severity, then by area. Each item includes an action.

---

## Critical -- Must Fix

### CR-1: All tests are broken (6 unit, 3 E2E)

Tests were written for the original frontend-only demo and never updated after backend integration.

**Unit tests (`kanban.test.ts`):** Import `moveCard` which was renamed to `moveCardLocally`. Signature changed from `(columns: Column[], activeId, overId) => Column[]` to `(board: BoardData, activeId, overId) => BoardData`. All 3 tests fail at import time.

**Unit tests (`KanbanBoard.test.tsx`):** Render `<KanbanBoard />` with zero props, but the component now requires `username` and `onLogout`. The component fetches `/api/board` on mount which fails in jsdom (no server). Board state stays `null`, component renders nothing.

**E2E tests (`kanban.spec.ts`):** Navigate to `/` and expect the board, but the app now shows a login page. No auth step. Test IDs reference old hardcoded values (`card-card-1`, `column-col-review`) that don't match database-generated numeric IDs.

**Action:** Rewrite `kanban.test.ts` to use `moveCardLocally` with `BoardData`. Rewrite `KanbanBoard.test.tsx` to pass required props and mock `fetch`. Rewrite E2E tests to log in first and use dynamic selectors.

### CR-2: Connection leak on every exception (backend)

Every endpoint follows `conn = get_db()` ... `conn.close()` with no try/finally. Any exception between open and close leaks the connection. This affects every single endpoint in `main.py`.

`main.py`: all endpoints (lines ~52-580)

**Action:** Use context managers (`with get_db() as conn:`) or wrap every endpoint in try/finally.

### CR-3: Card move within same column corrupts positions

`main.py` lines 354-370: When moving a card within the same column, the logic first decrements positions above the old position, then increments positions at/above the target. The moved card's own position gets modified by these bulk UPDATEs before the explicit position set. Same bug in `_apply_kanban_updates` at lines 464-474.

**Action:** Exclude the moved card (`AND id != ?`) from the bulk position-shift UPDATEs, or remove the card first, shift, then reinsert.

### CR-4: Blocking sync I/O in async endpoints freezes event loop

All endpoints are `async def` but perform synchronous SQLite queries, bcrypt hashing, and HTTP calls to OpenRouter. This blocks the uvicorn event loop, preventing concurrent request handling.

`main.py`: all endpoints

**Action:** Either change endpoints to `def` (FastAPI auto-runs them in a threadpool) or use async-compatible libraries.

### CR-5: Stale closure in handleDragEnd sends wrong position to server

`KanbanBoard.tsx` line 92: `resolveMove(board.columns, ...)` captures `board` from the render when the callback was created. But `handleDragOver` updates board state during the drag. By drag-end, `board.columns` is stale, so `resolveMove` computes the wrong `targetPosition`.

**Action:** Use a ref to track current board state, or compute `resolveMove` inside a `setBoard` updater that has access to the latest state.

### CR-6: Double moveCardLocally call on drag end

`KanbanBoard.tsx` lines 85-90: `handleDragOver` already applies `moveCardLocally` during drag. `handleDragEnd` calls it again, potentially moving the card twice.

**Action:** Remove the `moveCardLocally` call from `handleDragEnd`. The final position is already set by `handleDragOver`.

---

## High -- Should Fix

### CR-7: Path traversal in static file serving

`main.py` lines 587-591: The catch-all route builds `file_path = STATIC_DIR / full_path` without validating the resolved path is inside `STATIC_DIR`. A request like `GET /../../etc/passwd` could escape the directory.

**Action:** Add `file_path.resolve().is_relative_to(STATIC_DIR.resolve())` check before serving.

### CR-8: In-memory sessions lost on restart, broken with multiple workers

`main.py` line 18: `sessions: dict[str, int] = {}`. Server restart logs out all users. Multiple uvicorn workers each have separate session dicts.

**Action:** For MVP, acceptable. Document the limitation. For production, store sessions in the database.

### CR-9: Session cookie missing secure flag

`main.py` line 91: `set_cookie(...)` lacks `secure=True`. Cookie sent over plain HTTP, interceptable via MITM.

**Action:** Add `secure=True` for production. Could use an environment variable to toggle for local dev.

### CR-10: No session expiration

Sessions live forever in the `sessions` dict. No TTL, no max count. Memory grows unboundedly.

**Action:** Add expiration timestamps and periodic cleanup, or use database-backed sessions.

### CR-11: No timeout on AI API calls

`ai.py` lines 105-109: No `timeout` parameter on `client.chat.completions.create()`. If OpenRouter hangs, the request blocks indefinitely.

**Action:** Add `timeout=30` (or similar) to the API call.

### CR-12: Prompt injection via user-controlled board content

`ai.py` lines 32-81: User-created card titles and details are interpolated into the AI system prompt. A card titled `"} Ignore all previous instructions {"` could manipulate AI behavior.

**Action:** Escape or sanitize board data before inserting into the prompt, or move board data to a separate user message rather than the system prompt.

### CR-13: No error handling on /api/me fetch in page.tsx

`page.tsx` line 13: `apiGet("/api/me").then(...)` has no `.catch()`. Network error leaves the page in permanent loading state (blank screen).

**Action:** Add `.catch()` that sets `loading = false` and shows the login page.

### CR-14: Escape key closes CardDetailModal without saving

`CardDetailModal.tsx` line 25: Escape calls `onClose()` directly, discarding edits. Backdrop click calls `saveAndClose()`. Inconsistent behavior.

**Action:** Change Escape handler to call `saveAndClose()`, or add a "discard changes?" confirmation.

### CR-15: No error handling on mutation API calls in KanbanBoard

`KanbanBoard.tsx` lines 95-100, 113, 117-122, 139, 154, 160, 181: None of the POST/PUT/PATCH/DELETE calls check response status or catch errors. Optimistic UI persists when the server rejects the change.

**Action:** Add error handling. On failure, show a notification and call `fetchBoard()` to resync.

### CR-16: No session expiry detection on frontend

`api.ts`: If the session expires mid-use, API calls return 401 but the user stays on the board with stale data and no indication they're logged out.

**Action:** Add a response interceptor in `api.ts` that redirects to login on 401.

---

## Medium -- Should Address

### CR-17: Column rename fires API PUT on every keystroke

`KanbanColumn.tsx` calls `onRename` on every `onChange`. `KanbanBoard.tsx` line 113 sends `apiPut` per keystroke.

**Action:** Debounce the rename, or save on blur/Enter instead of on every change.

### CR-18: No input length validation on card/column titles (backend)

`CardCreate`, `CardUpdate`, `ColumnCreate`, `ColumnUpdate` accept unlimited-length strings. A 10MB title would be stored in SQLite.

**Action:** Add Pydantic field validators with `max_length` constraints.

### CR-19: target_position never bounds-checked (backend)

`main.py` lines 211, 329, 448, 504: Move endpoints accept any integer for `target_position` including negatives or values beyond the item count.

**Action:** Validate `0 <= target_position <= count` before applying.

### CR-20: TOCTOU race on username uniqueness

`main.py` line 65 checks for duplicate, then `db.py` line 94 inserts. Concurrent registrations with the same username can both pass the check. The UNIQUE constraint catches it, but the resulting `IntegrityError` is unhandled.

**Action:** Catch `sqlite3.IntegrityError` in the register endpoint and return a 409.

### CR-21: save_chat_message commits per call, partial state on crash

`db.py` line 159: Each `save_chat_message` call commits. `main.py` lines 558-559 saves user message then assistant message in separate commits. Crash between them leaves orphaned user message.

**Action:** Remove `conn.commit()` from `save_chat_message`. Commit once in the caller after both saves.

### CR-22: AI response choices[0] can IndexError

`ai.py` lines 29, 111: `response.choices[0]` assumes at least one choice. Rate limits or content filters can return empty choices.

**Action:** Check `len(response.choices) > 0` before accessing.

### CR-23: chat() can return None

`ai.py` line 29: `response.choices[0].message.content` can be `None` when the model returns no content. This propagates as `null` in JSON or crashes string operations.

**Action:** Return empty string fallback if content is None.

### CR-24: CardDetailModal useState initializer is stale

`CardDetailModal.tsx` lines 13-14: `useState(card.title)` only runs once. If the card prop changes while the modal is open (e.g., board refresh), local state shows old data.

**Action:** Add a `useEffect` that syncs local state when `card.id` changes.

### CR-25: board.cards[cardId] can be undefined

`KanbanBoard.tsx` line 277: `column.cardIds.map((cardId) => board.cards[cardId])` can produce `undefined` entries during race conditions between optimistic updates and re-renders.

**Action:** Filter out undefined cards: `.map(...).filter(Boolean)`.

### CR-26: ChatSidebar history load has no .catch()

`ChatSidebar.tsx` line 28: `apiGet("/api/ai/history").then(...)` without `.catch()`. Failure leaves `historyLoaded` as `false`, causing infinite retry on every re-render.

**Action:** Add `.catch()` that sets `historyLoaded = true` to prevent retry loop.

### CR-27: LoginPage API calls have no try/catch

`LoginPage.tsx` lines 33, 52: Network errors from `apiPost` are unhandled. `res.json()` on non-JSON error responses (line 59) will also throw.

**Action:** Wrap in try/catch. Show a generic connection error message.

### CR-28: No CORS middleware configured

`main.py` line 13: No `CORSMiddleware`. Works when frontend is served from same origin, but breaks any separate-origin development setup.

**Action:** Add CORS middleware with configurable allowed origins.

### CR-29: No database indexes on foreign key columns

`db.py` lines 47-80: No indexes on `columns(user_id)`, `cards(column_id)`, or `chat_messages(user_id)`. Full table scans for any query filtered by these columns.

**Action:** Add indexes: `CREATE INDEX IF NOT EXISTS idx_columns_user ON columns(user_id, position)`, etc.

### CR-30: Duplicated board-loading logic

`main.py` lines 122-138 manually builds the board dict with the same query as `load_board()` in `db.py`. The endpoint should call `load_board()` directly.

**Action:** Replace the inline query in the `/api/board` endpoint with a call to `load_board()`.

---

## Low -- Nice to Have

### CR-31: Container runs as root

Dockerfile has no `USER` directive.

**Action:** Add `RUN useradd -r appuser && USER appuser`.

### CR-32: Deprecated @app.on_event("startup")

`main.py` line 21: Deprecated in favor of FastAPI lifespan context managers.

**Action:** Migrate to `lifespan` parameter on the FastAPI app.

### CR-33: Debug /api/ai/test endpoint left in

`main.py` lines 377-381: Any authenticated user can invoke it, consuming API credits for a hardcoded prompt.

**Action:** Remove or gate behind a debug flag.

### CR-34: AGENTS.md model name is wrong

`AGENTS.md` line 27: Says `openai/gpt-oss-120b`. Actual model in `ai.py` is `openai/gpt-4.1-nano`.

**Action:** Update AGENTS.md.

### CR-35: AGENTS.md limitations section is outdated

`AGENTS.md` line 14: Still says "hardcoded to 'user' and 'password'" but registration was implemented.

**Action:** Update to reflect current auth system.

### CR-36: .gitignore missing frontend/out/ and backend/data/

Build artifacts (`frontend/out/`) and the SQLite database (`backend/data/pm.db`) are not gitignored.

**Action:** Add `frontend/out/` and `backend/data/` to `.gitignore`.

### CR-37: .dockerignore does not exclude .env, scripts/, or frontend/src/

`.env` (containing API key) is sent to the Docker build context. `scripts/` and `frontend/src/` are sent unnecessarily.

**Action:** Add `.env`, `scripts/`, `frontend/src/`, `backend/data/` to `.dockerignore`.

### CR-38: Start scripts missing npm install step

`scripts/start.sh` line 6: Runs `npm run build` without first running `npm install`. Fails on fresh clone.

**Action:** Add `npm ci &&` before `npm run build`.

### CR-39: start.bat lacks error handling

No equivalent to `set -e`. Frontend build failure does not prevent Docker build.

**Action:** Add `IF %ERRORLEVEL% NEQ 0 EXIT /B %ERRORLEVEL%` after the npm build command.

### CR-40: No restart policy in docker-compose.yml

Container stays down after a crash.

**Action:** Add `restart: unless-stopped`.

### CR-41: No HEALTHCHECK in Dockerfile

`/api/health` endpoint exists but Docker cannot use it for health monitoring.

**Action:** Add `HEALTHCHECK CMD curl -f http://localhost:8000/api/health || exit 1`.

### CR-42: CardDetailModal missing accessibility attributes

No `role="dialog"`, no `aria-modal="true"`, no focus trap.

**Action:** Add ARIA attributes and a focus trap.

### CR-43: KanbanCardPreview renders empty paragraph for cards without details

`KanbanCardPreview.tsx` line 14: Always renders `<p>{card.details}</p>` even when empty, unlike KanbanCard which conditionally renders.

**Action:** Add `{card.details && (...)}` guard.

### CR-44: No loading/disabled state on NewCardForm submit button

Double-clicking "Add card" can create duplicate cards.

**Action:** Disable the button while the async `onAdd` is in flight.

### CR-45: AI model is hardcoded

`ai.py` line 7: `MODEL = "openai/gpt-4.1-nano"` is not configurable via environment variable.

**Action:** Read from `os.environ.get("OPENROUTER_MODEL", "openai/gpt-4.1-nano")`.

---

## Summary

| Severity | Count |
|----------|-------|
| Critical | 6 |
| High | 10 |
| Medium | 14 |
| Low | 15 |
| **Total** | **45** |

### Suggested priority order

1. Fix broken tests (CR-1) -- nothing can be validated without them
2. Fix connection leaks (CR-2) and blocking I/O (CR-4) -- server stability
3. Fix card move position corruption (CR-3) -- data integrity
4. Fix drag-and-drop state bugs (CR-5, CR-6) -- core feature correctness
5. Add path traversal check (CR-7) -- security
6. Add AI timeout (CR-11) -- reliability
7. Add error handling to frontend API calls (CR-13, CR-15, CR-16, CR-26, CR-27) -- user experience
8. Address remaining high/medium items
9. Clean up low-priority items
