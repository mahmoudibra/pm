# Frontend

Next.js 16 app with React 19, TypeScript, Tailwind CSS v4, and dnd-kit for drag-and-drop. Statically exported and served by the FastAPI backend.

## Directory Structure

```
src/
  app/
    layout.tsx          - Root layout. Imports Space Grotesk + Manrope fonts. Sets "Kanban Studio" metadata.
    page.tsx            - Entry point. Checks /api/me on load, routes to LoginPage or KanbanBoard.
    globals.css         - CSS variables (color scheme), Tailwind imports, typography tokens.
  components/
    KanbanBoard.tsx     - Top-level board. Owns all state. Orchestrates drag-and-drop, column/card CRUD, chat sidebar, card modal.
    KanbanColumn.tsx    - Single column. Editable title, card count, delete button with two-step confirmation, droppable zone.
    KanbanCard.tsx      - Single card. Title, details preview, delete button. Draggable via useSortable. Click opens detail modal.
    KanbanCardPreview.tsx - Drag overlay shown while dragging a card.
    NewCardForm.tsx     - Expandable form at bottom of each column. Title (required) + details (optional).
    CardDetailModal.tsx - Overlay modal for editing card title and details. Saves on blur/Enter. Closes on Escape/click-outside.
    ChatSidebar.tsx     - Collapsible right-side panel (400px). AI chat with message history. Calls POST /api/ai/chat.
    LoginPage.tsx       - Sign-in/Register tabs. Register validates confirm password match. Calls /api/register and /api/login.
  lib/
    api.ts              - Fetch wrappers: apiGet, apiPost, apiPut, apiPatch, apiDelete (all with credentials: 'include').
    kanban.ts           - Types (Card, Column, BoardData), apiBoardToBoardData(), moveCardLocally(), resolveMove().
    kanban.test.ts      - Unit tests for moveCard (reorder, cross-column move, drop to end).
  test/
    setup.ts            - Test setup, imports @testing-library/jest-dom.
    vitest.d.ts         - TypeScript declarations for vitest globals.
tests/
  kanban.spec.ts        - Playwright E2E tests (board load, add card, drag card).
```

## Component Hierarchy

```
page.tsx
  LoginPage (if unauthenticated)
    Sign-in form / Register form (tabbed)
  KanbanBoard (if authenticated)
    Header (board title, column pills, AI Chat button, username, Logout)
    DndContext
      KanbanColumn (per column)
        Column header (editable title, card count, delete button)
        SortableContext
          KanbanCard (per card) -> click opens CardDetailModal
        NewCardForm
      "Add column" button/form
      DragOverlay
        KanbanCardPreview
    CardDetailModal (when a card is selected)
    ChatSidebar (toggleable)
```

## State Management

All state lives in KanbanBoard via useState. BoardData contains a columns array and a cards record keyed by card ID. All mutations call the backend API then refresh from server via fetchBoard(). Optimistic local updates are used for drag-and-drop (moveCardLocally) and delete operations.

## Key Libraries

- next 16.1.6
- react 19.2.3
- @dnd-kit/core 6.3.1, @dnd-kit/sortable 10.0.0
- tailwindcss 4 (via PostCSS plugin)
- clsx 2.1.1

## API Integration

All API calls go through lib/api.ts wrappers with `credentials: "include"` for session cookies. The frontend is built as a static export (`output: "export"` in next.config.ts) and served by FastAPI at /. API calls use relative paths (e.g., `/api/board`).

## Test Setup

- Unit: vitest + @testing-library/react (jsdom environment)
- E2E: Playwright (Chromium)
- Scripts: `npm run test:unit`, `npm run test:e2e`, `npm run test:all`

## Color Scheme (CSS variables in globals.css)

- --accent-yellow: #ecad0a
- --primary-blue: #209dd7
- --secondary-purple: #753991
- --navy-dark: #032147
- --gray-text: #888888
