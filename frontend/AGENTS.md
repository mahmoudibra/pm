# Frontend

Next.js 16 app with React 19, TypeScript, Tailwind CSS v4, and dnd-kit for drag-and-drop. Currently a standalone demo (no backend integration).

## Directory Structure

```
src/
  app/
    layout.tsx       - Root layout. Imports Space Grotesk + Manrope fonts. Sets "Kanban Studio" metadata.
    page.tsx         - Main page, renders <KanbanBoard />.
    globals.css      - CSS variables (color scheme), Tailwind imports, typography tokens.
  components/
    KanbanBoard.tsx  - Top-level board. Owns all state (columns, cards). Orchestrates drag-and-drop via DndContext.
    KanbanColumn.tsx - Single column. Editable title, card count, droppable zone via useDroppable. Renders cards in SortableContext.
    KanbanCard.tsx   - Single card. Title, details, delete button. Draggable via useSortable.
    KanbanCardPreview.tsx - Drag overlay shown while dragging a card.
    NewCardForm.tsx  - Expandable form at bottom of each column. Title (required) + details (optional).
  lib/
    kanban.ts        - Types (Card, Column, BoardData), initialData (5 columns, 8 cards), moveCard() logic, createId().
    kanban.test.ts   - Unit tests for moveCard (reorder, cross-column move, drop to end).
  test/
    setup.ts         - Test setup, imports @testing-library/jest-dom.
    vitest.d.ts      - TypeScript declarations for vitest globals.
tests/
  kanban.spec.ts     - Playwright E2E tests (board load, add card, drag card).
```

## Component Hierarchy

```
KanbanBoard
  Header (board title, column name pills)
  DndContext
    KanbanColumn (x5)
      Column header (editable title, card count)
      SortableContext
        KanbanCard (per card)
      NewCardForm
    DragOverlay
      KanbanCardPreview
```

## State Management

All state lives in KanbanBoard via useState. BoardData contains a columns array and a cards record keyed by column ID. All updates are immutable (new objects). No external state library.

## Key Libraries

- next 16.1.6
- react 19.2.3
- @dnd-kit/core 6.3.1, @dnd-kit/sortable 10.0.0
- tailwindcss 4 (via PostCSS plugin)
- clsx 2.1.1

## Test Setup

- Unit: vitest + @testing-library/react (jsdom environment)
- E2E: Playwright (Chromium)
- Scripts: `npm run test:unit`, `npm run test:e2e`, `npm run test:all`

## Default Board Data

5 columns: Backlog, Discovery, In Progress, Review, Done
8 sample cards distributed across columns (defined in src/lib/kanban.ts initialData).

## Color Scheme (CSS variables in globals.css)

- --accent-yellow: #ecad0a
- --primary-blue: #209dd7
- --secondary-purple: #753991
- --navy-dark: #032147
- --gray-text: #888888
