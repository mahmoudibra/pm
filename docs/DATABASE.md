# Database Schema

SQLite database stored at `/app/data/pm.db` (Docker volume-mounted for persistence).

Foreign keys enforced via `PRAGMA foreign_keys = ON` on every connection.

## Tables

### users

| Column     | Type    | Constraints              |
|------------|---------|--------------------------|
| id         | INTEGER | PRIMARY KEY AUTOINCREMENT |
| username   | TEXT    | NOT NULL UNIQUE          |
| password   | TEXT    | NOT NULL                 |
| created_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |
| updated_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |

### columns

| Column     | Type    | Constraints              |
|------------|---------|--------------------------|
| id         | INTEGER | PRIMARY KEY AUTOINCREMENT |
| user_id    | INTEGER | NOT NULL REFERENCES users(id) ON DELETE CASCADE |
| title      | TEXT    | NOT NULL                 |
| position   | INTEGER | NOT NULL                 |
| created_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |
| updated_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |

### cards

| Column     | Type    | Constraints              |
|------------|---------|--------------------------|
| id         | INTEGER | PRIMARY KEY AUTOINCREMENT |
| column_id  | INTEGER | NOT NULL REFERENCES columns(id) ON DELETE CASCADE |
| title      | TEXT    | NOT NULL                 |
| details    | TEXT    | NOT NULL DEFAULT ''      |
| position   | INTEGER | NOT NULL                 |
| created_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |
| updated_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |

### chat_messages

| Column     | Type    | Constraints              |
|------------|---------|--------------------------|
| id         | INTEGER | PRIMARY KEY AUTOINCREMENT |
| user_id    | INTEGER | NOT NULL REFERENCES users(id) ON DELETE CASCADE |
| role       | TEXT    | NOT NULL                 |
| content    | TEXT    | NOT NULL                 |
| created_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |
| updated_at | TEXT    | NOT NULL DEFAULT (datetime('now')) |

`role` is either `"user"` or `"assistant"`.

## Relationships

- A user has many columns (one board per user in MVP, columns belong directly to user)
- A column has many cards (ordered by `position`)
- A user has many chat_messages (ordered by `created_at`)

## Seed Data

On first login, a user gets 5 default columns with 8 demo cards matching the current frontend demo:

### Columns

| position | title       |
|----------|-------------|
| 0        | Backlog     |
| 1        | Discovery   |
| 2        | In Progress |
| 3        | Review      |
| 4        | Done        |

### Cards

| column    | position | title                    | details                                                    |
|-----------|----------|--------------------------|------------------------------------------------------------|
| Backlog   | 0        | Align roadmap themes     | Draft quarterly themes with impact statements and metrics. |
| Backlog   | 1        | Gather customer signals  | Review support tags, sales notes, and churn feedback.      |
| Discovery | 0        | Prototype analytics view | Sketch initial dashboard layout and key drill-downs.       |
| In Progress | 0      | Refine status language   | Standardize column labels and tone across the board.       |
| In Progress | 1      | Design card layout       | Add hierarchy and spacing for scanning dense lists.        |
| Review    | 0        | QA micro-interactions    | Verify hover, focus, and loading states.                   |
| Done      | 0        | Ship marketing page      | Final copy approved and asset pack delivered.              |
| Done      | 1        | Close onboarding sprint  | Document release notes and share internally.               |

## SQL

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS columns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    column_id INTEGER NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```
