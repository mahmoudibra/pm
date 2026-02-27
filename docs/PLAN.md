# High level steps for project

## Testing Frameworks

- Backend: pytest
- Frontend: Jest + React Testing Library

## Part 1: Plan [DONE]

Enrich this document to plan out each of these parts in detail, with substeps listed out as a checklist to be checked off by the agent, and with tests and success criteria for each. Also create an AGENTS.md file inside the frontend directory that describes the existing code there. Ensure the user checks and approves the plan.

Actions:
- [x] Review existing frontend code and document findings
- [x] Create frontend/AGENTS.md describing all components, libs, and test setup
- [x] Expand each Part in this document with substeps, checklists, and success criteria
- [x] Get user approval on the enriched plan

Success criteria: User has approved the detailed plan and frontend/AGENTS.md exists.

## Part 2: Scaffolding [DONE]

Set up the Docker infrastructure, the backend in backend/ with FastAPI, and write the start and stop scripts in the scripts/ directory. This should serve example static HTML to confirm that a 'hello world' example works running locally and also make an API call. The Docker setup should pass .env from the project root via --env-file so that OPENROUTER_API_KEY and other secrets are available inside the container. Use a Docker volume mount for the SQLite database so data persists across container restarts.

Actions:
- [x] Create backend/main.py with a minimal FastAPI app serving a hello world HTML page at /
- [x] Add a GET /api/health endpoint returning {"status": "ok"}
- [x] Create backend/pyproject.toml with fastapi, uvicorn, pytest, httpx
- [x] Create Dockerfile: Python 3.12-slim base, install uv, install deps, copy backend, expose port 8000
- [x] Create docker-compose.yml with .env-file passthrough and a named volume (db-data) for SQLite
- [x] Create scripts/start.sh (Mac/Linux) to build and run the container
- [x] Create scripts/stop.sh (Mac/Linux) to stop the container
- [x] Create scripts/start.bat and scripts/stop.bat (Windows equivalents)
- [x] Create .dockerignore to exclude node_modules, .git, docs, etc.
- [x] Verify: docker compose up serves hello world at http://localhost:8000
- [x] Verify: GET /api/health returns 200

Success criteria: Running scripts/start.sh builds the container, serves a hello world page at /, and /api/health returns JSON. scripts/stop.sh stops it cleanly.

## Part 3: Add in Frontend [DONE]

Now update so that the frontend is statically built and served, so that the app has the demo Kanban board displayed at /.

Actions:
- [x] Update next.config.ts to enable static export (output: 'export')
- [x] Attempt multi-stage Docker build for frontend -- npm ci/install fails inside Docker due to npm bug
- [x] Adopt alternative: build frontend locally, copy pre-built out/ directory into Docker image
- [x] Update Dockerfile to copy frontend/out into /app/static (single-stage, no Node in Docker)
- [x] Update start scripts (start.sh, start.bat) to run npm run build before docker compose up
- [x] Update FastAPI to serve static frontend at / using StaticFiles mount for /_next and catch-all FileResponse
- [x] Ensure client-side routing works (catch-all fallback to index.html)
- [x] Verify: docker compose up shows the full Kanban board at http://localhost:8000

Success criteria: The Kanban demo board renders at / when served from Docker.

## Part 4: Add in a fake user sign in experience [DONE]

Now update so that on first hitting /, you need to log in with dummy credentials ("user", "password") in order to see the Kanban, and you can log out.

Actions:
- [x] Add POST /api/login endpoint accepting {"username", "password"}, returning a session cookie on success
- [x] Add POST /api/logout endpoint that clears the session cookie
- [x] Add GET /api/me endpoint that returns the current user if authenticated, 401 otherwise
- [x] Implement in-memory session storage (dict mapping session_id -> username)
- [x] Create LoginPage component in the frontend with username/password form and error display
- [x] Create lib/api.ts with apiGet and apiPost fetch wrappers (credentials: 'include')
- [x] Update page.tsx: check /api/me on load, show LoginPage or KanbanBoard accordingly
- [x] Add username display and logout button to the Kanban board header
- [x] Verified auth flow via curl: login success, login failure (401), /api/me with/without session, logout

Success criteria: Unauthenticated users see the login page. Logging in with "user"/"password" shows the Kanban. Logout returns to login. Wrong credentials show an error.

## Part 5: Database modeling [DONE]

Now propose a database schema for the Kanban, saving it as a schema design document in docs/. The schema should also include a chat history table to store AI conversation history per user (needed by Part 9). Document the database approach in docs/ and get user sign off.

Actions:
- [x] Design tables: users, columns, cards, chat_messages (boards table dropped -- columns reference user_id directly since MVP is 1 board per user)
- [x] Define relationships: user has columns, column has cards, user has chat_messages (all with ON DELETE CASCADE)
- [x] Include column ordering (position field) and card ordering (position field)
- [x] Include timestamps (created_at, updated_at) on all tables
- [x] Add PRAGMA foreign_keys = ON enforcement on every connection
- [x] Write docs/DATABASE.md with the full schema, SQL, and seed data
- [x] Include example seed data matching the current demo board (5 columns, 8 cards)
- [x] Get user sign off on the schema

Success criteria: docs/DATABASE.md exists with a complete schema covering all entities including chat history. User has approved.

## Part 6: Backend API [DONE]

Now add API routes to allow the backend to read and change the Kanban for a given user. The database should be created if it doesn't exist.

Actions:
- [x] Create backend/db.py: get_db(), init_db(), ensure_user(), seed_board()
- [x] SQLite database auto-creates tables on startup if they don't exist
- [x] Seed default user ("user"/"password") and board (5 columns, 8 demo cards) on startup
- [x] Update session storage to map session_id -> user_id (integer) instead of username
- [x] Add GET /api/board - return the authenticated user's board with columns and cards
- [x] Add PUT /api/columns/{id} - rename a column
- [x] Add POST /api/cards - create a new card in a column
- [x] Add PUT /api/cards/{id} - update a card's title and/or details
- [x] Add DELETE /api/cards/{id} - delete a card and reorder remaining positions
- [x] Add PATCH /api/cards/move - move a card (column + position), reorder affected cards
- [x] All endpoints require authentication (check session cookie)
- [x] Verified all endpoints via curl: CRUD operations, auth protection (401 without session)

Success criteria: All CRUD operations work via API. Database auto-creates on first run.

## Part 7: Frontend + Backend integration [DONE]

Now have the frontend actually use the backend API, so that the app is a proper persistent Kanban board.

Actions:
- [x] Extend lib/api.ts with apiPut, apiPatch, apiDelete methods
- [x] Update lib/kanban.ts: remove initialData, add apiBoardToBoardData() to convert API response to frontend BoardData format (integer IDs to string IDs)
- [x] Add resolveMove() to compute target_column_id and target_position from dnd-kit drag events
- [x] Update KanbanBoard to load board data from GET /api/board on mount via fetchBoard()
- [x] Replace all local state mutations with API calls: rename -> apiPut, add -> apiPost, delete -> apiDelete, move -> apiPatch
- [x] Each handler calls API then refreshes board from server via fetchBoard()
- [x] Add optimistic local updates: moveCardLocally() for drag-and-drop, instant UI for rename and delete
- [x] Add onDragOver handler for real-time cross-column card movement during drag
- [x] Improve column drop target visual feedback: background color changes to light yellow (#ecad0a/10) with yellow border when dragging over
- [x] Verified persistence: changes survive page refresh, API round-trips work correctly

Success criteria: All Kanban operations persist to the database. Page refresh retains state. Drag-and-drop works with visual feedback.

## Part 8: AI connectivity [DONE]

Now allow the backend to make an AI call via OpenRouter. Test connectivity with a simple "2+2" test and ensure the AI call is working.

Actions:
- [x] Add openai Python package to dependencies (OpenRouter is OpenAI-compatible)
- [x] Create backend/ai.py module with a function to call OpenRouter (base_url=https://openrouter.ai/api/v1, model=openai/gpt-4.1-nano)
- [x] Read OPENROUTER_API_KEY from environment
- [x] Add POST /api/ai/test endpoint that sends "What is 2+2?" and returns the response
- [x] Manual verification: call /api/ai/test and confirm a valid response

Success criteria: /api/ai/test returns a coherent AI response.

## Part 9: AI-powered Kanban updates [DONE]

Now extend the backend call so that it always calls the AI with the JSON of the Kanban board, plus the user's question (and conversation history). The AI should respond with Structured Outputs that includes the response to the user and optionally an update to the Kanban. Test thoroughly.

Actions:
- [x] Define a response schema: {"message": str, "kanban_updates": [{"action": "create|update|delete|move", ...}] | null}
- [x] Build system prompt that instructs the AI about the Kanban board structure and available actions
- [x] Create POST /api/ai/chat endpoint accepting {"message": str}
- [x] On each call: load the user's board as JSON, load chat history, send to AI with the user's message
- [x] Parse the AI structured response; apply any kanban_updates to the database
- [x] Save both the user message and AI response to the chat_messages table
- [x] Return the AI's message and the updated board state to the frontend
- [x] If structured output is not supported by the model, fall back to prompt-based JSON parsing

Success criteria: AI can answer questions about the board and make changes to it. Chat history persists. All updates are applied correctly.

## Part 10: AI chat sidebar UI [DONE]

Now add a sidebar widget to the UI supporting full AI chat, and allowing the LLM (as it determines) to update the Kanban based on its Structured Outputs. If the AI updates the Kanban, then the UI should refresh automatically.

Actions:
- [x] Create ChatSidebar component: collapsible panel on the right side of the board
- [x] Add a toggle button to open/close the sidebar
- [x] Implement chat message list (user messages right-aligned, AI messages left-aligned)
- [x] Add message input with send button at the bottom
- [x] On send: call POST /api/ai/chat, display AI response in the chat
- [x] If the response includes kanban_updates, refresh the board state from the API
- [x] Add loading indicator while waiting for AI response
- [x] Load chat history from the backend on sidebar open
- [x] Style the sidebar to match the existing color scheme

Success criteria: Chat sidebar opens/closes. Messages send and display. AI responses that include Kanban updates are reflected on the board in real-time. Chat history persists across page refreshes.

## Part 11: Real user registration and authentication [DONE]

Replace the hardcoded test user with a proper registration and login system. Any visitor can register a new account, sign in, and get their own independent Kanban board. The old dummy user ("user"/"password") and its startup seeding should be removed. Passwords must be hashed — never stored in plaintext.

Actions:

### Backend — password hashing
- [x] Add `bcrypt` to backend/pyproject.toml dependencies
- [x] Replace `ensure_user()` in db.py with `create_user()` that hashes the password with bcrypt on insert
- [x] Add a `verify_password(plain, hashed)` helper in db.py using bcrypt

### Backend — registration endpoint
- [x] Add POST /api/register accepting {"username": str, "password": str}
- [x] Validate: username is non-empty and 3-30 characters, password is at least 6 characters
- [x] If the username already exists, return 409 Conflict with a clear error message
- [x] On success: create the user (hashed password), seed a default board for them, and return 201 with {"username": ...}
- [x] Do NOT auto-login on register — the user should be redirected to sign in after registering

### Backend — update login to use database credentials
- [x] Remove the hardcoded VALID_USER / VALID_PASSWORD constants from main.py
- [x] Update POST /api/login to look up the user in the database by username and verify the hashed password with bcrypt
- [x] Return 401 with {"detail": "Invalid username or password"} on failure (same message for wrong user or wrong password to avoid user enumeration)

### Backend — remove test user seeding
- [x] Remove the `ensure_user()` and `seed_board()` calls from the startup event in main.py
- [x] Keep `init_db()` on startup so tables are still auto-created
- [x] Board seeding should now happen only inside POST /api/register after creating a new user

### Frontend — update LoginPage to support registration
- [x] Add a "Sign in / Register" toggle (tab or link) to the LoginPage component
- [x] In register mode: show username, password, and confirm password fields
- [x] Validate that password and confirm password match on the client side before submitting
- [x] On register submit: call POST /api/register; on success show a success message and switch to the sign-in form
- [x] On register failure (409 username taken, validation errors): display the error from the backend
- [x] Keep the existing sign-in form and behavior unchanged

### Verification
- [x] Verify: registering a new user works and they get a seeded default board on first login
- [x] Verify: logging in with the new user shows their own independent board
- [x] Verify: registering a duplicate username returns 409
- [x] Verify: the old hardcoded "user"/"password" login no longer works on a fresh database
- [x] Verify: two different users have completely independent boards and chat histories

Success criteria: Users can register new accounts and sign in with their own credentials. Each user gets an independent board seeded with the default columns and cards. Passwords are bcrypt-hashed. The hardcoded test user is removed. Registration validates input and rejects duplicates.

## Part 12: Card details and column management [DONE]

Round out the core Kanban experience by letting users view/edit card details, add and delete columns, reorder columns via drag-and-drop, and teach the AI about column-level actions.

Actions:

### Backend — column CRUD endpoints
- [x] Add POST /api/columns accepting {"title": str} — create a new column at the end (max position + 1)
- [x] Add DELETE /api/columns/{id} — delete a column and all its cards, reorder remaining column positions
- [x] Add PATCH /api/columns/move accepting {"column_id": int, "target_position": int} — reorder a column

### Frontend — card detail modal
- [x] Create CardDetailModal component: overlay modal that shows card title and details
- [x] Title and details are editable inline (input for title, textarea for details)
- [x] Save on blur or Enter (title), save on blur (details) — call PUT /api/cards/{id}
- [x] Close button and click-outside-to-close (and Escape key)
- [x] Open the modal when a card is clicked (not during drag)
- [x] Style to match existing color scheme (rounded corners, borders, shadow)

### Frontend — column add and delete
- [x] Add a "+" button after the last column to create a new column
- [x] Prompt for the column title (inline input form)
- [x] Add a delete button to each column header
- [x] If the column has cards, show a confirmation before deleting
- [x] Wire both to the new backend endpoints and refresh the board
- [x] Dynamic grid layout adjusts to column count (3-7 columns)

### Frontend — column drag-and-drop reordering
- [ ] Make columns draggable (deferred — columns can be reordered via AI chat or future drag implementation)

### AI — teach the AI about column actions
- [x] Add create_column, delete_column, and move_column to the AI system prompt and response schema
- [x] create_column: requires title
- [x] delete_column: requires column_id
- [x] move_column: requires column_id and target_position
- [x] Update _apply_kanban_updates in main.py to handle the three new column actions
- [x] Verified: AI can create, delete, and reorder columns via chat

### Verification
- [x] Verify: clicking a card opens the detail modal with correct title and details
- [x] Verify: editing title/details in the modal persists to the database
- [x] Verify: adding a new column works and appears at the end
- [x] Verify: deleting an empty column works; deleting a column with cards prompts confirmation
- [x] Verify: column move endpoint works (reorders and persists)
- [x] Verify: AI can create, delete, and reorder columns via chat
- [x] Verify: all new endpoints reject unauthenticated requests (401)

Success criteria: Cards are clickable to view/edit details. Columns can be added, deleted, and reordered. The AI understands all column-level actions. All changes persist to the database.
