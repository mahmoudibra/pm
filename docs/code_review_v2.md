# Code Review - Post-Refactoring

Review of the Kanban Studio codebase after the clean architecture refactoring. Focused on readability, scalability, and actionable improvements.

---

## Architecture

### A-1: [FIXED] Duplicated card/column CRUD logic between usecases/ and board_updates.py

`board_updates.py` now delegates to the usecase classes (`CreateCard`, `UpdateCard`, `DeleteCard`, `MoveCard`, `CreateColumn`, `DeleteColumn`, `MoveColumn`) and catches `HTTPException` to convert to error strings. Single source of truth for all CRUD logic.

### A-2: [FIXED] Connection boilerplate repeated in every route handler

Created `deps.py` with `get_connection()` FastAPI dependency. All route handlers now use `conn: sqlite3.Connection = Depends(get_connection)`.

### A-3: [FIXED] Session auth check repeated in every protected endpoint

Created `get_current_user_id()` FastAPI dependency in `deps.py`. All protected endpoints now use `user_id: int = Depends(get_current_user_id)`.

### A-4: [FIXED] Inconsistent error response pattern across usecases

All usecases now raise `HTTPException` consistently. Removed all `JSONResponse` returns from auth usecases. Register endpoint uses `status_code=201` on the route decorator instead of returning `JSONResponse(status_code=201)`.

### A-5: [FIXED] Inconsistent commit conventions in db.py

`create_user()` and `seed_board()` no longer commit internally. All commits are now caller-controlled. `RegisterUser` usecase commits after both operations complete.

### A-6: [FIXED] `GetCurrentUser` usecase reimplements session validation

`GetCurrentUser.execute()` now delegates to `get_user_id()` (imported as `validate_session`) and catches `HTTPException` to re-raise consistently.

---

## Backend Bugs and Logic Issues

### B-1: [FIXED] AI update errors silently dropped

`ChatWithAI.execute()` now returns `update_errors` as a separate key in the result dict when errors occur.

### B-2: [FIXED] board_updates.py commits partial changes on mixed success/failure

Each usecase now commits individually. Partial success is the intended behavior -- if action 1 succeeds but action 2 fails, action 1's changes persist. This is correct for AI-generated updates since each action is independent.

### B-3: [FIXED] `_create_column` in board_updates.py missing errors parameter

`board_updates.py` was rewritten to delegate to usecase classes. All error reporting is handled uniformly via `HTTPException` catch.

### B-4: [FIXED] Stale sessions leak memory

Added `cleanup_expired_sessions()` function in `auth.py` with `_MAX_SESSIONS = 10000` cap.

### B-5: [FIXED] N+1 query in load_board

`load_board()` now uses a single `LEFT JOIN` query with Python-side grouping via `columns_map` dict. 1 query instead of N+1.

### B-6: [FIXED] LoginUser does not strip username

`LoginUser.execute()` now strips username before querying.

### B-7: [FIXED] No min_length validation on title fields

Added `min_length=1` to `ColumnCreateRequest.title`, `ColumnUpdateRequest.title`, `CardCreateRequest.title`, `CardUpdateRequest.title`, and `ChatRequest.message`.

---

## Frontend Bugs and Logic Issues

### F-1: [FIXED] Floating promise in page.tsx

Replaced nested `.then()` chain with async IIFE using `await`. `res.json()` is now properly awaited.

### F-2: [FIXED] Multiple concurrent window.location.reload() on 401

Added `let reloading = false` module-level flag in `api.ts`. Only the first 401 triggers a reload.

### F-3: [FIXED] CardDetailModal Escape handler re-registers on every keystroke

Added `titleValueRef` and `detailsValueRef` refs synced via effect. The Escape handler reads from refs with a stable dependency array (no `title`/`details` in deps).

### F-4: [FIXED] Silent error swallowing in mutation handlers

Replaced `// ignore` catch blocks: `handleAddCard` and `handleAddColumn` now call `fetchBoard()` on error. `handleDeleteCard` and `handleDeleteColumn` always call `fetchBoard()` after the try/catch.

### F-5: [FIXED] Hardcoded grid column cap at 7

Replaced the ternary chain with inline style: `gridTemplateColumns: repeat(${colCount + 1}, minmax(260px, 1fr))`. Supports any number of columns dynamically.

### F-6: [FIXED] KanbanCardPreview renders empty paragraph when details is empty

Added `{card.details && (...)}` conditional guard, matching `KanbanCard.tsx` behavior.

### F-7: [FIXED] LoginPage setTimeout not cleaned on unmount

Added `switchTimerRef` ref and cleanup `useEffect` that clears the timeout on unmount.

### F-8: ID type confusion (string vs number) scattered across files

**Deferred.** The current approach (string IDs in frontend, number conversion at API boundary) works correctly. Centralizing the conversion would be a larger refactor with limited benefit for the MVP.

---

## Scalability and Readability

### S-1: [FIXED] No logging anywhere in the backend

Added `logging.getLogger(__name__)` to all usecase modules and `board_updates.py`. Logs user registration, login, card/column creation and deletion, and AI update errors.

### S-2: [FIXED] No type annotations on usecase execute() return types

Added `: dict` return type annotations to all `execute()` methods across all usecase classes.

### S-3: [FIXED] CORS origins hardcoded

`main.py` now reads from `CORS_ORIGINS` environment variable with fallback: `os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")`.

### S-4: [FIXED] AI model hardcoded

`ai.py` now reads from `OPENROUTER_MODEL` environment variable: `os.environ.get("OPENROUTER_MODEL", "openai/gpt-4.1-nano")`.

### S-5: [FIXED] No token budget management for AI context

`ChatWithAI` now truncates chat history if total character count exceeds `_MAX_HISTORY_CHARS = 40000` (roughly 10k tokens), removing oldest messages first.

### S-6: [FIXED] Global AI client singleton without thread safety

Added `threading.Lock` with double-checked locking pattern around `_client` initialization in `ai.py`.

### S-7: Duplicated SVG icons across components

**Deferred.** The icons are small (3-4 lines each) and only used in 2-3 places. Extracting them adds a file and imports for minimal deduplication benefit at MVP scale.

### S-8: Duplicated card styling between KanbanCard and KanbanCardPreview

**Deferred.** Same reasoning as S-7. The two components have slightly different styling (drag overlay has a stronger shadow). Extracting would over-abstract for the current codebase size.

### S-9: [FIXED] findColumnId is O(columns * cards) on every drag event

Added `buildCardColumnMap()` in `kanban.ts` that builds a `Map<string, string>` in O(n) time. Both `moveCardLocally()` and `resolveMove()` now build the map once and pass it to `findColumnId()` for O(1) lookups.

---

## Documentation Staleness

### D-1: CLAUDE.md backend section is outdated

Still references the old 3-file architecture. Needs update to reflect `auth.py`, `deps.py`, `board_updates.py`, `routes/`, `usecases/` structure.

### D-2: frontend/AGENTS.md says "standalone demo (no backend integration)"

Stale. Should list `CardDetailModal.tsx`, `ChatSidebar.tsx`, `LoginPage.tsx`, `api.ts` and describe backend integration.

### D-3: docs/code_review.md references old main.py line numbers

The original code_review.md is obsolete. This document (code_review_v2.md) is the current source of truth.

### D-4: docs/PLAN.md says "Jest + React Testing Library"

Should say "Vitest + React Testing Library".

---

## Summary

| Category | Total | Fixed | Deferred | Open |
|----------|-------|-------|----------|------|
| Architecture | 6 | 6 | 0 | 0 |
| Backend bugs | 7 | 7 | 0 | 0 |
| Frontend bugs | 8 | 7 | 1 | 0 |
| Scalability | 9 | 7 | 2 | 0 |
| Documentation | 4 | 0 | 0 | 4 |
| **Total** | **34** | **27** | **3** | **4** |

### Remaining items

**Deferred (low impact for MVP):**
- F-8: ID type centralization
- S-7: SVG icon deduplication
- S-8: Card styling deduplication

**Open (documentation only):**
- D-1: Update CLAUDE.md backend section
- D-2: Update frontend/AGENTS.md
- D-3: Mark original code_review.md as superseded
- D-4: Fix PLAN.md testing framework name
