import sqlite3
import pytest
from pathlib import Path
import tempfile

from db import (
    get_db,
    init_db,
    create_user,
    create_board,
    seed_board,
    load_board,
    list_boards,
    verify_board_access,
    log_activity,
    verify_password,
    get_schema_version,
)


@pytest.fixture
def test_db():
    """Create a temporary test database."""
    with tempfile.NamedTemporaryFile(delete=False, suffix=".db") as f:
        db_path = Path(f.name)

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    init_db(conn)

    yield conn

    conn.close()
    db_path.unlink()


def test_schema_initialization(test_db):
    """Test that database schema is initialized correctly."""
    # Check schema version
    version = get_schema_version(test_db)
    assert version >= 1

    # Check all required tables exist
    tables = test_db.execute(
        "SELECT name FROM sqlite_master WHERE type='table'"
    ).fetchall()
    table_names = {row["name"] for row in tables}

    required_tables = {
        "schema_version",
        "users",
        "boards",
        "columns",
        "cards",
        "tags",
        "card_tags",
        "comments",
        "chat_messages",
        "activity_logs",
    }
    assert required_tables.issubset(table_names)


def test_create_user(test_db):
    """Test user creation with password hashing."""
    user_id = create_user(test_db, "testuser", "password123")
    assert user_id > 0

    # Verify user was created
    row = test_db.execute(
        "SELECT id, username, password FROM users WHERE id = ?", (user_id,)
    ).fetchone()
    assert row is not None
    assert row["username"] == "testuser"
    assert row["password"] != "password123"  # Should be hashed

    # Verify password verification works
    assert verify_password("password123", row["password"])
    assert not verify_password("wrongpassword", row["password"])

    test_db.commit()


def test_duplicate_username(test_db):
    """Test that duplicate usernames are rejected."""
    create_user(test_db, "testuser", "password123")
    test_db.commit()

    with pytest.raises(sqlite3.IntegrityError):
        create_user(test_db, "testuser", "different_password")


def test_create_board(test_db):
    """Test board creation."""
    user_id = create_user(test_db, "testuser", "password123")
    test_db.commit()

    board_id = create_board(test_db, user_id, "My Board", "Test description")
    assert board_id > 0

    # Verify board was created
    row = test_db.execute(
        "SELECT id, user_id, title, description FROM boards WHERE id = ?", (board_id,)
    ).fetchone()
    assert row is not None
    assert row["user_id"] == user_id
    assert row["title"] == "My Board"
    assert row["description"] == "Test description"

    test_db.commit()


def test_seed_board(test_db):
    """Test board seeding with default columns and cards."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")
    seed_board(test_db, board_id)
    test_db.commit()

    # Verify columns were created
    columns = test_db.execute(
        "SELECT id, title, position FROM columns WHERE board_id = ? ORDER BY position",
        (board_id,)
    ).fetchall()
    assert len(columns) == 5
    assert columns[0]["title"] == "Backlog"
    assert columns[4]["title"] == "Done"

    # Verify cards were created
    cards = test_db.execute(
        "SELECT id, title FROM cards WHERE column_id IN (SELECT id FROM columns WHERE board_id = ?)",
        (board_id,)
    ).fetchall()
    assert len(cards) == 8  # Total seed cards across all columns


def test_load_board(test_db):
    """Test loading board data with columns and cards."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board", "Test board")
    seed_board(test_db, board_id)
    test_db.commit()

    board_data = load_board(test_db, board_id, user_id)

    # Check board metadata
    assert "board" in board_data
    assert board_data["board"]["id"] == board_id
    assert board_data["board"]["title"] == "My Board"

    # Check columns
    assert "columns" in board_data
    assert len(board_data["columns"]) == 5
    assert board_data["columns"][0]["title"] == "Backlog"

    # Check cards
    backlog_column = board_data["columns"][0]
    assert len(backlog_column["cards"]) > 0
    first_card = backlog_column["cards"][0]
    assert "id" in first_card
    assert "title" in first_card
    assert "priority" in first_card
    assert first_card["priority"] in ["low", "medium", "high", "urgent"]


def test_load_board_unauthorized(test_db):
    """Test that loading board fails for unauthorized user."""
    user1_id = create_user(test_db, "user1", "password123")
    user2_id = create_user(test_db, "user2", "password456")
    board_id = create_board(test_db, user1_id, "User 1 Board")
    test_db.commit()

    with pytest.raises(ValueError, match="Access denied"):
        load_board(test_db, board_id, user2_id)


def test_list_boards(test_db):
    """Test listing boards for a user."""
    user_id = create_user(test_db, "testuser", "password123")
    board1_id = create_board(test_db, user_id, "Board 1", "First board")
    board2_id = create_board(test_db, user_id, "Board 2", "Second board")
    test_db.commit()

    boards = list_boards(test_db, user_id)
    assert len(boards) == 2
    assert boards[0]["title"] in ["Board 1", "Board 2"]
    assert boards[1]["title"] in ["Board 1", "Board 2"]
    assert all("card_count" in b for b in boards)
    assert all("column_count" in b for b in boards)


def test_list_boards_with_archived(test_db):
    """Test listing boards excludes archived by default."""
    user_id = create_user(test_db, "testuser", "password123")
    board1_id = create_board(test_db, user_id, "Active Board")
    board2_id = create_board(test_db, user_id, "Archived Board")

    # Archive board2
    test_db.execute("UPDATE boards SET is_archived = 1 WHERE id = ?", (board2_id,))
    test_db.commit()

    # Default: exclude archived
    boards = list_boards(test_db, user_id, include_archived=False)
    assert len(boards) == 1
    assert boards[0]["title"] == "Active Board"

    # Include archived
    boards_with_archived = list_boards(test_db, user_id, include_archived=True)
    assert len(boards_with_archived) == 2


def test_verify_board_access(test_db):
    """Test board access verification."""
    user1_id = create_user(test_db, "user1", "password123")
    user2_id = create_user(test_db, "user2", "password456")
    board_id = create_board(test_db, user1_id, "User 1 Board")
    test_db.commit()

    assert verify_board_access(test_db, board_id, user1_id) is True
    assert verify_board_access(test_db, board_id, user2_id) is False
    assert verify_board_access(test_db, 99999, user1_id) is False


def test_log_activity(test_db):
    """Test activity logging."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")
    test_db.commit()

    log_activity(test_db, board_id, user_id, "create", "card", 1, {"title": "New Card"})
    test_db.commit()

    # Verify activity was logged
    rows = test_db.execute(
        "SELECT * FROM activity_logs WHERE board_id = ?", (board_id,)
    ).fetchall()
    assert len(rows) == 1
    assert rows[0]["action_type"] == "create"
    assert rows[0]["entity_type"] == "card"
    assert rows[0]["entity_id"] == 1


def test_card_with_metadata(test_db):
    """Test creating cards with priority, due_date, and assignment."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")

    # Create a column
    col_cursor = test_db.execute(
        "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
        (board_id, "To Do", 0)
    )
    col_id = col_cursor.lastrowid

    # Create card with metadata
    card_cursor = test_db.execute(
        """INSERT INTO cards (column_id, title, details, position, priority, due_date, assigned_user_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (col_id, "Test Card", "Details here", 0, "high", "2026-03-15", user_id)
    )
    card_id = card_cursor.lastrowid
    test_db.commit()

    # Verify card was created with metadata
    row = test_db.execute(
        "SELECT * FROM cards WHERE id = ?", (card_id,)
    ).fetchone()
    assert row["priority"] == "high"
    assert row["due_date"] == "2026-03-15"
    assert row["assigned_user_id"] == user_id


def test_foreign_key_cascade(test_db):
    """Test that cascading deletes work correctly."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")
    seed_board(test_db, board_id)
    test_db.commit()

    # Count columns and cards before deletion
    col_count_before = test_db.execute(
        "SELECT COUNT(*) as cnt FROM columns WHERE board_id = ?", (board_id,)
    ).fetchone()["cnt"]
    card_count_before = test_db.execute(
        "SELECT COUNT(*) as cnt FROM cards WHERE column_id IN (SELECT id FROM columns WHERE board_id = ?)",
        (board_id,)
    ).fetchone()["cnt"]

    assert col_count_before > 0
    assert card_count_before > 0

    # Delete board
    test_db.execute("DELETE FROM boards WHERE id = ?", (board_id,))
    test_db.commit()

    # Verify columns and cards were also deleted (CASCADE)
    col_count_after = test_db.execute(
        "SELECT COUNT(*) as cnt FROM columns WHERE board_id = ?", (board_id,)
    ).fetchone()["cnt"]
    card_count_after = test_db.execute(
        "SELECT COUNT(*) as cnt FROM cards WHERE column_id IN (SELECT id FROM columns WHERE board_id = ?)",
        (board_id,)
    ).fetchone()["cnt"]

    assert col_count_after == 0
    assert card_count_after == 0


def test_tags(test_db):
    """Test tag creation and association with cards."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")

    # Create column and card
    col_cursor = test_db.execute(
        "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
        (board_id, "To Do", 0)
    )
    col_id = col_cursor.lastrowid

    card_cursor = test_db.execute(
        "INSERT INTO cards (column_id, title, details, position) VALUES (?, ?, ?, ?)",
        (col_id, "Test Card", "Details", 0)
    )
    card_id = card_cursor.lastrowid

    # Create tags
    tag1_cursor = test_db.execute(
        "INSERT INTO tags (board_id, name, color) VALUES (?, ?, ?)",
        (board_id, "bug", "#ff0000")
    )
    tag1_id = tag1_cursor.lastrowid

    tag2_cursor = test_db.execute(
        "INSERT INTO tags (board_id, name, color) VALUES (?, ?, ?)",
        (board_id, "urgent", "#ffa500")
    )
    tag2_id = tag2_cursor.lastrowid

    # Associate tags with card
    test_db.execute(
        "INSERT INTO card_tags (card_id, tag_id) VALUES (?, ?)",
        (card_id, tag1_id)
    )
    test_db.execute(
        "INSERT INTO card_tags (card_id, tag_id) VALUES (?, ?)",
        (card_id, tag2_id)
    )
    test_db.commit()

    # Verify associations
    tags = test_db.execute(
        """SELECT t.name, t.color FROM tags t
           JOIN card_tags ct ON t.id = ct.tag_id
           WHERE ct.card_id = ?""",
        (card_id,)
    ).fetchall()

    assert len(tags) == 2
    tag_names = {t["name"] for t in tags}
    assert "bug" in tag_names
    assert "urgent" in tag_names


def test_comments(test_db):
    """Test comment creation on cards."""
    user_id = create_user(test_db, "testuser", "password123")
    board_id = create_board(test_db, user_id, "My Board")

    # Create column and card
    col_cursor = test_db.execute(
        "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
        (board_id, "To Do", 0)
    )
    col_id = col_cursor.lastrowid

    card_cursor = test_db.execute(
        "INSERT INTO cards (column_id, title, details, position) VALUES (?, ?, ?, ?)",
        (col_id, "Test Card", "Details", 0)
    )
    card_id = card_cursor.lastrowid

    # Add comments
    test_db.execute(
        "INSERT INTO comments (card_id, user_id, content) VALUES (?, ?, ?)",
        (card_id, user_id, "First comment")
    )
    test_db.execute(
        "INSERT INTO comments (card_id, user_id, content) VALUES (?, ?, ?)",
        (card_id, user_id, "Second comment")
    )
    test_db.commit()

    # Verify comments
    comments = test_db.execute(
        "SELECT content FROM comments WHERE card_id = ? ORDER BY created_at",
        (card_id,)
    ).fetchall()

    assert len(comments) == 2
    assert comments[0]["content"] == "First comment"
    assert comments[1]["content"] == "Second comment"
