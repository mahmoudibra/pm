# Project Enhancement Plan - Comprehensive Project Management Application

## Overview

Transform Kanban Studio from a single-board MVP into a full-featured project management application with multiple boards, enhanced user management, and comprehensive collaboration features.

## Phase 1: Database Schema Enhancement

### Objectives
- Support multiple boards per user
- Add comprehensive card metadata (priority, due dates, assignments, tags)
- Implement comments system
- Add activity logging for audit trail

### Schema Changes

#### New Tables

**boards**
```sql
CREATE TABLE boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    is_archived BOOLEAN DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_boards_user ON boards(user_id, is_archived);
```

**tags**
```sql
CREATE TABLE tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#888888',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(board_id, name)
);
CREATE INDEX idx_tags_board ON tags(board_id);
```

**card_tags**
```sql
CREATE TABLE card_tags (
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (card_id, tag_id)
);
CREATE INDEX idx_card_tags_card ON card_tags(card_id);
CREATE INDEX idx_card_tags_tag ON card_tags(tag_id);
```

**comments**
```sql
CREATE TABLE comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_comments_card ON comments(card_id, created_at);
```

**activity_logs**
```sql
CREATE TABLE activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,  -- 'create', 'update', 'delete', 'move'
    entity_type TEXT NOT NULL,  -- 'board', 'column', 'card', 'comment'
    entity_id INTEGER NOT NULL,
    details TEXT DEFAULT '',    -- JSON string with change details
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_activity_board ON activity_logs(board_id, created_at DESC);
```

#### Updated Tables

**columns** (add board_id, remove user_id)
```sql
-- Migration: Add board_id column, create default board for each user, update columns
ALTER TABLE columns ADD COLUMN board_id INTEGER REFERENCES boards(id) ON DELETE CASCADE;
-- Then: UPDATE columns SET board_id = (default board for user) WHERE user_id = ?
-- Then: ALTER TABLE columns DROP COLUMN user_id; (SQLite limitation - requires table recreation)
```

**cards** (add metadata fields)
```sql
ALTER TABLE cards ADD COLUMN priority TEXT DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent'));
ALTER TABLE cards ADD COLUMN due_date TEXT;  -- ISO 8601 format
ALTER TABLE cards ADD COLUMN assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX idx_cards_assigned ON cards(assigned_user_id);
CREATE INDEX idx_cards_due_date ON cards(due_date);
```

### Migration Strategy

1. Create new tables (boards, tags, card_tags, comments, activity_logs)
2. For existing users with columns:
   - Create a default board titled "My Board"
   - Migrate columns to reference the new board
3. Add new columns to cards table with default values
4. Update init_db() to handle schema versioning

### Success Criteria
- All new tables created successfully
- Existing data migrated without loss
- Foreign key relationships enforced
- Indexes created for performance

---

## Phase 2: Backend API Enhancement

### Board Management Endpoints

```
GET    /api/boards                 - List all boards for current user
POST   /api/boards                 - Create new board
GET    /api/boards/{id}            - Get board details with columns and cards
PUT    /api/boards/{id}            - Update board title/description
DELETE /api/boards/{id}            - Delete board (archive)
POST   /api/boards/{id}/duplicate  - Duplicate board structure
```

### Enhanced Card Endpoints

```
PATCH  /api/cards/{id}/priority    - Update card priority
PATCH  /api/cards/{id}/due-date    - Update card due date
PATCH  /api/cards/{id}/assign      - Assign/unassign user to card
```

### Tag Management Endpoints

```
GET    /api/boards/{id}/tags       - List tags for board
POST   /api/boards/{id}/tags       - Create tag
PUT    /api/tags/{id}              - Update tag
DELETE /api/tags/{id}              - Delete tag
POST   /api/cards/{id}/tags        - Add tag to card
DELETE /api/cards/{id}/tags/{tag_id} - Remove tag from card
```

### Comments Endpoints

```
GET    /api/cards/{id}/comments    - List comments for card
POST   /api/cards/{id}/comments    - Create comment
PUT    /api/comments/{id}          - Update comment
DELETE /api/comments/{id}          - Delete comment
```

### Activity Log Endpoints

```
GET    /api/boards/{id}/activity   - Get activity feed for board (paginated)
```

### Update Existing Endpoints

All column and card endpoints need board_id validation:
- Ensure user has access to the board
- Scope queries to board_id
- Update load_board() to be board-specific

### Success Criteria
- All endpoints properly authenticated
- Board ownership validated on all operations
- Activity logging on all mutations
- Comprehensive error handling with appropriate HTTP status codes

---

## Phase 3: Frontend Enhancements

### Board Management UI

**Board Switcher**
- Dropdown in header to switch between boards
- Shows board title and card count
- Quick create new board option

**Board List Page**
- Grid/list view of all boards
- Search and filter (active/archived)
- Board creation modal
- Board settings (rename, delete, duplicate)

### Enhanced Card UI

**Card Component Updates**
- Priority badge (color-coded: red=urgent, orange=high, blue=medium, gray=low)
- Due date display with warning states (overdue=red, due soon=yellow)
- Assigned user avatar/initial
- Tag chips at bottom

**Card Detail Modal Enhancements**
- Priority selector dropdown
- Due date picker (date input)
- User assignment dropdown
- Tag multi-select
- Comments section with add/edit/delete

### Tag Management UI

- Tag creation inline in card detail modal
- Tag color picker
- Tag filtering in board view (click tag to filter)

### Comments UI

- Threaded comment list in card detail modal
- Comment input with markdown support
- Edit/delete own comments
- User attribution and timestamps

### Activity Feed

- Side panel or dedicated page
- Grouped by date
- Filter by action type or entity type
- Real-time updates (optional future enhancement)

### Success Criteria
- Intuitive board switching
- Visual priority and due date indicators
- Smooth tag and assignment workflows
- Responsive comments UI
- All changes persist correctly

---

## Phase 4: Testing Strategy

### Unit Tests

**Backend (pytest)**
- Database functions for all new tables
- Use case classes for all new operations
- Migration script validation
- Activity logging verification

**Frontend (Vitest + React Testing Library)**
- Board switcher component
- Enhanced card component with priority, due dates, tags
- Comments component
- Tag management
- Form validations

### Integration Tests

**API Tests (pytest + httpx)**
- Full board lifecycle (create, read, update, delete)
- Card operations with all metadata
- Tag operations
- Comments CRUD
- Activity log accuracy
- Authorization checks (user can only access own boards)

### E2E Tests (Playwright)**
- Create new board flow
- Switch between boards
- Add card with priority and due date
- Assign card to self
- Add tags to card
- Add comments to card
- Filter by tags
- View activity feed

### Test Coverage Goals
- Backend: 85%+ coverage
- Frontend critical paths: 80%+ coverage
- All API endpoints tested
- All user flows tested end-to-end

---

## Phase 5: AI Integration Updates

### Enhanced System Prompt

Update AI context to include:
- Multiple boards (current board context)
- Card priorities, due dates, assignments
- Available tags
- Comment history

### New AI Actions

```json
{
  "kanban_updates": [
    {"action": "set_priority", "card_id": 1, "priority": "high"},
    {"action": "set_due_date", "card_id": 1, "due_date": "2026-03-15"},
    {"action": "assign_card", "card_id": 1, "user_id": 1},
    {"action": "add_tag", "card_id": 1, "tag_name": "bug"},
    {"action": "add_comment", "card_id": 1, "content": "..."}
  ]
}
```

### AI Capabilities

- Create boards
- Set priorities based on conversation context
- Suggest due dates for tasks
- Assign tasks
- Tag cards automatically
- Add comments with insights

### Success Criteria
- AI understands full board context
- AI can manipulate all new features
- Natural language commands work (e.g., "mark this as urgent")

---

## Phase 6: Performance & Polish

### Performance Optimizations

- Lazy load activity logs (pagination)
- Optimize board loading (single query with JOINs)
- Cache board list
- Debounce card updates

### UI Polish

- Loading skeletons for async operations
- Success/error toasts for all operations
- Keyboard shortcuts (create card, search, etc.)
- Drag-and-drop improvements
- Mobile responsiveness

### Documentation

- Update CLAUDE.md with new architecture
- Document API endpoints in docs/
- Add migration guide for existing users
- Update README with new features

---

## Implementation Order

1. **Phase 1** - Database Schema (foundation)
2. **Phase 2** - Backend APIs (functionality)
3. **Phase 3** - Frontend UI (user experience)
4. **Phase 4** - Testing (quality assurance)
5. **Phase 5** - AI Integration (intelligent assistance)
6. **Phase 6** - Polish (production readiness)

## Success Metrics

- User can manage 10+ boards
- Cards have rich metadata (priority, due dates, assignments, tags)
- Comments enable team collaboration
- Activity feed provides full audit trail
- AI assistant handles complex multi-board scenarios
- Test coverage >80%
- No regressions in existing functionality
