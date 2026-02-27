import logging
import sqlite3

from fastapi import HTTPException

from db import (
    create_board,
    seed_board,
    list_boards,
    get_board_by_id,
    load_board,
    verify_board_access,
    log_activity,
)

logger = logging.getLogger(__name__)


class ListBoards:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, include_archived: bool = False) -> dict:
        boards = list_boards(self.conn, user_id, include_archived)
        return {"boards": boards}


class GetBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, board_id: int, user_id: int) -> dict:
        """Get board with all columns and cards."""
        try:
            return load_board(self.conn, board_id, user_id)
        except ValueError as e:
            if "not found" in str(e):
                raise HTTPException(status_code=404, detail="Board not found")
            if "Access denied" in str(e):
                raise HTTPException(status_code=403, detail="Access denied")
            raise


class CreateBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, title: str, description: str = "", seed: bool = False) -> dict:
        """Create a new board for the user."""
        if not title.strip():
            raise HTTPException(status_code=400, detail="Title is required")

        board_id = create_board(self.conn, user_id, title.strip(), description.strip())

        if seed:
            seed_board(self.conn, board_id)

        log_activity(self.conn, board_id, user_id, "create", "board", board_id, {"title": title})
        self.conn.commit()

        logger.info("Board created: id=%s user_id=%s title=%s", board_id, user_id, title)
        return {"id": board_id, "title": title, "description": description}


class UpdateBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, board_id: int, user_id: int, title: str | None = None, description: str | None = None) -> dict:
        """Update board title and/or description."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        updates = []
        params = []
        details = {}

        if title is not None:
            if not title.strip():
                raise HTTPException(status_code=400, detail="Title cannot be empty")
            updates.append("title = ?")
            params.append(title.strip())
            details["title"] = title.strip()

        if description is not None:
            updates.append("description = ?")
            params.append(description.strip())
            details["description"] = description.strip()

        if not updates:
            raise HTTPException(status_code=400, detail="Nothing to update")

        updates.append("updated_at = datetime('now')")
        params.append(board_id)

        self.conn.execute(
            f"UPDATE boards SET {', '.join(updates)} WHERE id = ?",
            params
        )

        log_activity(self.conn, board_id, user_id, "update", "board", board_id, details)
        self.conn.commit()

        logger.info("Board updated: id=%s details=%s", board_id, details)
        return {"detail": "Board updated"}


class DeleteBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, board_id: int, user_id: int, permanent: bool = False) -> dict:
        """Archive or permanently delete a board."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        if permanent:
            # Permanent deletion
            self.conn.execute("DELETE FROM boards WHERE id = ?", (board_id,))
            log_activity(self.conn, board_id, user_id, "delete", "board", board_id, {"permanent": True})
            logger.info("Board permanently deleted: id=%s", board_id)
            detail = "Board permanently deleted"
        else:
            # Archive
            self.conn.execute(
                "UPDATE boards SET is_archived = 1, updated_at = datetime('now') WHERE id = ?",
                (board_id,)
            )
            log_activity(self.conn, board_id, user_id, "archive", "board", board_id, {})
            logger.info("Board archived: id=%s", board_id)
            detail = "Board archived"

        self.conn.commit()
        return {"detail": detail}


class DuplicateBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, board_id: int, user_id: int, new_title: str | None = None) -> dict:
        """Duplicate a board with all columns (but no cards)."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        # Get original board
        original_board = get_board_by_id(self.conn, board_id)
        if not original_board:
            raise HTTPException(status_code=404, detail="Board not found")

        # Create new board
        title = new_title.strip() if new_title else f"{original_board['title']} (Copy)"
        new_board_id = create_board(self.conn, user_id, title, original_board["description"])

        # Copy columns
        columns = self.conn.execute(
            "SELECT title, position FROM columns WHERE board_id = ? ORDER BY position",
            (board_id,)
        ).fetchall()

        for col in columns:
            self.conn.execute(
                "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
                (new_board_id, col["title"], col["position"])
            )

        # Copy tags
        tags = self.conn.execute(
            "SELECT name, color FROM tags WHERE board_id = ?",
            (board_id,)
        ).fetchall()

        old_to_new_tag = {}
        for tag in tags:
            cursor = self.conn.execute(
                "INSERT INTO tags (board_id, name, color) VALUES (?, ?, ?)",
                (new_board_id, tag["name"], tag["color"])
            )
            # Note: We don't track old tag IDs for duplication without cards

        log_activity(self.conn, new_board_id, user_id, "create", "board", new_board_id, {
            "duplicated_from": board_id,
            "title": title
        })
        self.conn.commit()

        logger.info("Board duplicated: original_id=%s new_id=%s", board_id, new_board_id)
        return {"id": new_board_id, "title": title}
