import sqlite3
import json
import logging
from pathlib import Path

import bcrypt

logger = logging.getLogger(__name__)

DB_PATH = Path(__file__).parent / "data" / "pm.db"
SCHEMA_VERSION = 2  # Increment when schema changes

DEFAULT_COLUMNS = [
    (0, "Backlog"),
    (1, "Discovery"),
    (2, "In Progress"),
    (3, "Review"),
    (4, "Done"),
]

SEED_CARDS = {
    "Backlog": [
        ("Align roadmap themes", "Draft quarterly themes with impact statements and metrics.", "medium", None),
        ("Gather customer signals", "Review support tags, sales notes, and churn feedback.", "low", None),
    ],
    "Discovery": [
        ("Prototype analytics view", "Sketch initial dashboard layout and key drill-downs.", "high", "2026-03-15"),
    ],
    "In Progress": [
        ("Refine status language", "Standardize column labels and tone across the board.", "medium", "2026-03-05"),
        ("Design card layout", "Add hierarchy and spacing for scanning dense lists.", "high", "2026-03-10"),
    ],
    "Review": [
        ("QA micro-interactions", "Verify hover, focus, and loading states.", "medium", None),
    ],
    "Done": [
        ("Ship marketing page", "Final copy approved and asset pack delivered.", "low", None),
        ("Close onboarding sprint", "Document release notes and share internally.", "low", None),
    ],
}


def get_db(db_path: Path = DB_PATH) -> sqlite3.Connection:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def get_schema_version(conn: sqlite3.Connection) -> int:
    """Get current schema version from database."""
    try:
        result = conn.execute("SELECT version FROM schema_version ORDER BY id DESC LIMIT 1").fetchone()
        return result["version"] if result else 0
    except sqlite3.OperationalError:
        return 0


def set_schema_version(conn: sqlite3.Connection, version: int) -> None:
    """Set schema version in database."""
    conn.execute("INSERT INTO schema_version (version) VALUES (?)", (version,))


def init_db(conn: sqlite3.Connection) -> None:
    """Initialize or migrate database schema."""
    # First, create schema_version table if it doesn't exist
    conn.execute("""
        CREATE TABLE IF NOT EXISTS schema_version (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            version INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)

    current_version = get_schema_version(conn)

    # Check if this is a legacy database (has users/columns but no schema_version)
    if current_version == 0:
        # Check if users table exists (legacy database)
        tables = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='users'"
        ).fetchone()

        if tables:
            # This is a legacy database, needs migration
            logger.info("Detected legacy database, starting migration to v2...")
            set_schema_version(conn, 1)  # Mark as v1 first
            current_version = 1
        else:
            # Fresh database - create all tables at v2
            _create_initial_schema_v2(conn)
            set_schema_version(conn, 2)
            logger.info(f"Database initialized at version 2")
            return

    if current_version < 2:
        # Migrate from v1 to v2 (add boards, enhance cards, add new features)
        _migrate_v1_to_v2(conn)
        set_schema_version(conn, 2)
        current_version = 2

    logger.info(f"Database schema at version {current_version}")


def _create_initial_schema_v2(conn: sqlite3.Connection) -> None:
    """Create initial database schema at v2 (multi-board support)."""
    conn.executescript("""
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            email TEXT DEFAULT '',
            full_name TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE boards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            is_archived INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE columns (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            position INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE cards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            column_id INTEGER NOT NULL REFERENCES columns(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            details TEXT NOT NULL DEFAULT '',
            position INTEGER NOT NULL,
            priority TEXT DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent')),
            due_date TEXT,
            assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '#888888',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(board_id, name)
        );

        CREATE TABLE card_tags (
            card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
            tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (card_id, tag_id)
        );

        CREATE TABLE comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            board_id INTEGER REFERENCES boards(id) ON DELETE CASCADE,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action_type TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id INTEGER NOT NULL,
            details TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        -- Indexes
        CREATE INDEX idx_boards_user ON boards(user_id, is_archived);
        CREATE INDEX idx_columns_board ON columns(board_id, position);
        CREATE INDEX idx_cards_column ON cards(column_id, position);
        CREATE INDEX idx_cards_assigned ON cards(assigned_user_id);
        CREATE INDEX idx_cards_due_date ON cards(due_date);
        CREATE INDEX idx_tags_board ON tags(board_id);
        CREATE INDEX idx_card_tags_card ON card_tags(card_id);
        CREATE INDEX idx_card_tags_tag ON card_tags(tag_id);
        CREATE INDEX idx_comments_card ON comments(card_id, created_at);
        CREATE INDEX idx_chat_user ON chat_messages(user_id, id);
        CREATE INDEX idx_chat_board ON chat_messages(board_id, id);
        CREATE INDEX idx_activity_board ON activity_logs(board_id, created_at DESC);
    """)


def _migrate_v1_to_v2(conn: sqlite3.Connection) -> None:
    """Migrate from v1 (single board per user) to v2 (multi-board support)."""
    logger.info("Starting migration from v1 to v2...")

    # Check if columns table has user_id (old schema)
    columns_info = conn.execute("PRAGMA table_info(columns)").fetchall()
    has_user_id = any(col["name"] == "user_id" for col in columns_info)

    if not has_user_id:
        logger.info("Schema already migrated or is v2")
        set_schema_version(conn, 2)
        return

    # Create boards table if it doesn't exist
    conn.execute("""
        CREATE TABLE IF NOT EXISTS boards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            is_archived INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    """)

    # Add board_id column to columns table
    conn.execute("ALTER TABLE columns ADD COLUMN board_id INTEGER")

    # For each user with columns, create a default board
    users_with_columns = conn.execute("""
        SELECT DISTINCT user_id FROM columns
    """).fetchall()

    for user_row in users_with_columns:
        user_id = user_row["user_id"]
        # Create default board
        cursor = conn.execute("""
            INSERT INTO boards (user_id, title, description)
            VALUES (?, 'My Board', 'Default board')
        """, (user_id,))
        board_id = cursor.lastrowid

        # Update columns to reference the new board
        conn.execute("""
            UPDATE columns SET board_id = ? WHERE user_id = ?
        """, (board_id, user_id))

        logger.info(f"Migrated user {user_id} columns to board {board_id}")

    # Recreate columns table without user_id (SQLite doesn't support DROP COLUMN)
    conn.executescript("""
        CREATE TABLE columns_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            position INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        INSERT INTO columns_new (id, board_id, title, position, created_at, updated_at)
        SELECT id, board_id, title, position, created_at, updated_at FROM columns;

        DROP TABLE columns;
        ALTER TABLE columns_new RENAME TO columns;

        CREATE INDEX idx_columns_board ON columns(board_id, position);
    """)

    # Add new card fields if they don't exist
    cards_info = conn.execute("PRAGMA table_info(cards)").fetchall()
    existing_columns = {col["name"] for col in cards_info}

    if "priority" not in existing_columns:
        conn.execute("ALTER TABLE cards ADD COLUMN priority TEXT DEFAULT 'medium' CHECK(priority IN ('low', 'medium', 'high', 'urgent'))")
    if "due_date" not in existing_columns:
        conn.execute("ALTER TABLE cards ADD COLUMN due_date TEXT")
    if "assigned_user_id" not in existing_columns:
        conn.execute("ALTER TABLE cards ADD COLUMN assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL")

    # Create new tables if they don't exist
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT '#888888',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(board_id, name)
        );

        CREATE TABLE IF NOT EXISTS card_tags (
            card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
            tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (card_id, tag_id)
        );

        CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            action_type TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id INTEGER NOT NULL,
            details TEXT DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        -- Indexes
        CREATE INDEX IF NOT EXISTS idx_boards_user ON boards(user_id, is_archived);
        CREATE INDEX IF NOT EXISTS idx_cards_assigned ON cards(assigned_user_id);
        CREATE INDEX IF NOT EXISTS idx_cards_due_date ON cards(due_date);
        CREATE INDEX IF NOT EXISTS idx_tags_board ON tags(board_id);
        CREATE INDEX IF NOT EXISTS idx_card_tags_card ON card_tags(card_id);
        CREATE INDEX IF NOT EXISTS idx_card_tags_tag ON card_tags(tag_id);
        CREATE INDEX IF NOT EXISTS idx_comments_card ON comments(card_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_activity_board ON activity_logs(board_id, created_at DESC);
    """)

    # Add board_id to chat_messages if it doesn't exist
    chat_info = conn.execute("PRAGMA table_info(chat_messages)").fetchall()
    if not any(col["name"] == "board_id" for col in chat_info):
        conn.execute("ALTER TABLE chat_messages ADD COLUMN board_id INTEGER REFERENCES boards(id) ON DELETE CASCADE")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_chat_board ON chat_messages(board_id, id)")

    # Add email and full_name to users if they don't exist
    users_info = conn.execute("PRAGMA table_info(users)").fetchall()
    if not any(col["name"] == "email" for col in users_info):
        conn.execute("ALTER TABLE users ADD COLUMN email TEXT DEFAULT ''")
    if not any(col["name"] == "full_name" for col in users_info):
        conn.execute("ALTER TABLE users ADD COLUMN full_name TEXT DEFAULT ''")

    conn.commit()
    set_schema_version(conn, 2)
    logger.info("Migration to v2 complete")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


def create_user(conn: sqlite3.Connection, username: str, password: str) -> int:
    """Create a new user with a hashed password. Returns the new user's id."""
    hashed = hash_password(password)
    cur = conn.execute(
        "INSERT INTO users (username, password) VALUES (?, ?)", (username, hashed)
    )
    return cur.lastrowid


def create_board(conn: sqlite3.Connection, user_id: int, title: str, description: str = "") -> int:
    """Create a new board for a user. Returns the new board's id."""
    cur = conn.execute(
        "INSERT INTO boards (user_id, title, description) VALUES (?, ?, ?)",
        (user_id, title, description)
    )
    return cur.lastrowid


def seed_board(conn: sqlite3.Connection, board_id: int) -> None:
    """Seed a board with default columns and cards."""
    # Check if board already has columns
    existing = conn.execute("SELECT id FROM columns WHERE board_id = ?", (board_id,)).fetchone()
    if existing:
        return

    for position, title in DEFAULT_COLUMNS:
        cur = conn.execute(
            "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
            (board_id, title, position),
        )
        col_id = cur.lastrowid
        for card_pos, (card_title, card_details, priority, due_date) in enumerate(SEED_CARDS.get(title, [])):
            conn.execute(
                "INSERT INTO cards (column_id, title, details, position, priority, due_date) VALUES (?, ?, ?, ?, ?, ?)",
                (col_id, card_title, card_details, card_pos, priority, due_date),
            )


def load_board(conn: sqlite3.Connection, board_id: int, user_id: int | None = None) -> dict:
    """Load a board as a JSON-serializable dict using a single JOIN query.

    Args:
        board_id: The board ID to load
        user_id: Optional user ID for authorization check

    Returns:
        dict with 'board' metadata, 'columns' array, and 'tags' array

    Raises:
        ValueError: If board not found or user doesn't own the board
    """
    # Verify board ownership if user_id provided
    if user_id is not None:
        board_row = conn.execute(
            "SELECT id, user_id, title, description FROM boards WHERE id = ?",
            (board_id,)
        ).fetchone()
        if not board_row:
            raise ValueError("Board not found")
        if board_row["user_id"] != user_id:
            raise ValueError("Access denied")
    else:
        board_row = conn.execute(
            "SELECT id, user_id, title, description FROM boards WHERE id = ?",
            (board_id,)
        ).fetchone()
        if not board_row:
            raise ValueError("Board not found")

    # Load columns and cards with all metadata
    rows = conn.execute(
        """SELECT
            c.id as col_id,
            c.title as col_title,
            c.position as col_position,
            k.id as card_id,
            k.title as card_title,
            k.details as card_details,
            k.position as card_position,
            k.priority,
            k.due_date,
            k.assigned_user_id,
            u.username as assigned_username
           FROM columns c
           LEFT JOIN cards k ON k.column_id = c.id
           LEFT JOIN users u ON k.assigned_user_id = u.id
           WHERE c.board_id = ?
           ORDER BY c.position, k.position""",
        (board_id,),
    ).fetchall()

    columns_map: dict[int, dict] = {}
    card_ids = []

    for row in rows:
        col_id = row["col_id"]
        if col_id not in columns_map:
            columns_map[col_id] = {
                "id": col_id,
                "title": row["col_title"],
                "position": row["col_position"],
                "cards": [],
            }
        if row["card_id"] is not None:
            card_ids.append(row["card_id"])
            card = {
                "id": row["card_id"],
                "title": row["card_title"],
                "details": row["card_details"],
                "position": row["card_position"],
                "priority": row["priority"],
                "due_date": row["due_date"],
            }
            if row["assigned_user_id"]:
                card["assigned_user"] = {
                    "id": row["assigned_user_id"],
                    "username": row["assigned_username"]
                }
            columns_map[col_id]["cards"].append(card)

    # Load tags for all cards
    if card_ids:
        tag_rows = conn.execute(
            f"""SELECT ct.card_id, t.id as tag_id, t.name, t.color
                FROM card_tags ct
                JOIN tags t ON ct.tag_id = t.id
                WHERE ct.card_id IN ({','.join('?' * len(card_ids))})""",
            card_ids
        ).fetchall()

        # Organize tags by card_id
        card_tags: dict[int, list] = {}
        for tag_row in tag_rows:
            card_id = tag_row["card_id"]
            if card_id not in card_tags:
                card_tags[card_id] = []
            card_tags[card_id].append({
                "id": tag_row["tag_id"],
                "name": tag_row["name"],
                "color": tag_row["color"]
            })

        # Add tags to cards
        for col in columns_map.values():
            for card in col["cards"]:
                card["tags"] = card_tags.get(card["id"], [])

    # Load all tags for the board
    all_tags = conn.execute(
        "SELECT id, name, color FROM tags WHERE board_id = ? ORDER BY name",
        (board_id,)
    ).fetchall()

    return {
        "board": {
            "id": board_row["id"],
            "title": board_row["title"],
            "description": board_row["description"]
        },
        "columns": list(columns_map.values()),
        "tags": [{"id": t["id"], "name": t["name"], "color": t["color"]} for t in all_tags]
    }


def list_boards(conn: sqlite3.Connection, user_id: int, include_archived: bool = False) -> list[dict]:
    """List all boards for a user.

    Args:
        user_id: The user ID
        include_archived: Whether to include archived boards

    Returns:
        List of board dicts with id, title, description, card_count, created_at
    """
    where_clause = "WHERE user_id = ?"
    params: tuple = (user_id,)

    if not include_archived:
        where_clause += " AND is_archived = 0"

    rows = conn.execute(f"""
        SELECT
            b.id,
            b.title,
            b.description,
            b.is_archived,
            b.created_at,
            b.updated_at,
            COUNT(DISTINCT c.id) as column_count,
            COUNT(k.id) as card_count
        FROM boards b
        LEFT JOIN columns c ON c.board_id = b.id
        LEFT JOIN cards k ON k.column_id = c.id
        {where_clause}
        GROUP BY b.id
        ORDER BY b.updated_at DESC
    """, params).fetchall()

    return [
        {
            "id": r["id"],
            "title": r["title"],
            "description": r["description"],
            "is_archived": bool(r["is_archived"]),
            "column_count": r["column_count"],
            "card_count": r["card_count"],
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]


def get_board_by_id(conn: sqlite3.Connection, board_id: int) -> dict | None:
    """Get board metadata by ID."""
    row = conn.execute(
        "SELECT id, user_id, title, description, is_archived, created_at, updated_at FROM boards WHERE id = ?",
        (board_id,)
    ).fetchone()
    if not row:
        return None
    return dict(row)


def verify_board_access(conn: sqlite3.Connection, board_id: int, user_id: int) -> bool:
    """Verify that a user has access to a board."""
    row = conn.execute(
        "SELECT id FROM boards WHERE id = ? AND user_id = ?",
        (board_id, user_id)
    ).fetchone()
    return row is not None


def log_activity(conn: sqlite3.Connection, board_id: int, user_id: int, action_type: str, entity_type: str, entity_id: int, details: dict | None = None) -> None:
    """Log an activity to the activity_logs table."""
    details_json = json.dumps(details) if details else ""
    conn.execute(
        "INSERT INTO activity_logs (board_id, user_id, action_type, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
        (board_id, user_id, action_type, entity_type, entity_id, details_json)
    )


def load_chat_history(conn: sqlite3.Connection, user_id: int, board_id: int | None = None, limit: int = 50) -> list[dict]:
    """Load recent chat messages for the user, optionally scoped to a board, ordered oldest first."""
    if board_id is not None:
        rows = conn.execute(
            "SELECT role, content FROM chat_messages WHERE user_id = ? AND board_id = ? ORDER BY id DESC LIMIT ?",
            (user_id, board_id, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT ?",
            (user_id, limit),
        ).fetchall()
    # Reverse so oldest comes first (conversation order)
    return [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]


def save_chat_message(conn: sqlite3.Connection, user_id: int, role: str, content: str, board_id: int | None = None) -> None:
    """Save a chat message to the database. Caller is responsible for committing."""
    conn.execute(
        "INSERT INTO chat_messages (user_id, board_id, role, content) VALUES (?, ?, ?, ?)",
        (user_id, board_id, role, content),
    )
