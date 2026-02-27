import logging
import sqlite3

from fastapi import HTTPException

from db import load_board, log_activity

logger = logging.getLogger(__name__)


class GetBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int | None = None) -> dict:
        """Load board data. If board_id not provided, load user's first board."""
        if board_id is None:
            # Get user's first non-archived board
            row = self.conn.execute(
                "SELECT id FROM boards WHERE user_id = ? AND is_archived = 0 ORDER BY created_at LIMIT 1",
                (user_id,)
            ).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="No boards found")
            board_id = row["id"]

        try:
            return load_board(self.conn, board_id, user_id)
        except ValueError as e:
            if "not found" in str(e):
                raise HTTPException(status_code=404, detail="Board not found")
            if "Access denied" in str(e):
                raise HTTPException(status_code=403, detail="Access denied")
            raise


class CreateColumn:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, title: str) -> dict:
        # Verify board access
        board_row = self.conn.execute(
            "SELECT id FROM boards WHERE id = ? AND user_id = ?",
            (board_id, user_id)
        ).fetchone()
        if not board_row:
            raise HTTPException(status_code=404, detail="Board not found")

        max_pos = self.conn.execute(
            "SELECT COALESCE(MAX(position), -1) as max_pos FROM columns WHERE board_id = ?",
            (board_id,),
        ).fetchone()["max_pos"]

        cur = self.conn.execute(
            "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
            (board_id, title, max_pos + 1),
        )
        col_id = cur.lastrowid

        log_activity(self.conn, board_id, user_id, "create", "column", col_id, {"title": title})
        self.conn.commit()

        logger.info("Column created: id=%s board_id=%s title=%s", col_id, board_id, title)
        return {"id": col_id, "title": title, "position": max_pos + 1}


class RenameColumn:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, column_id: int, title: str) -> dict:
        # Verify user owns the board containing this column
        row = self.conn.execute(
            """SELECT c.id, c.board_id FROM columns c
               JOIN boards b ON c.board_id = b.id
               WHERE c.id = ? AND b.user_id = ?""",
            (column_id, user_id)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Column not found")

        board_id = row["board_id"]

        self.conn.execute(
            "UPDATE columns SET title = ?, updated_at = datetime('now') WHERE id = ?",
            (title, column_id),
        )

        log_activity(self.conn, board_id, user_id, "update", "column", column_id, {"title": title})
        self.conn.commit()

        return {"id": column_id, "title": title}


class DeleteColumn:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, column_id: int) -> dict:
        # Verify user owns the board containing this column
        row = self.conn.execute(
            """SELECT c.id, c.position, c.board_id FROM columns c
               JOIN boards b ON c.board_id = b.id
               WHERE c.id = ? AND b.user_id = ?""",
            (column_id, user_id)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Column not found")

        board_id = row["board_id"]
        position = row["position"]

        self.conn.execute("DELETE FROM columns WHERE id = ?", (column_id,))
        self.conn.execute(
            "UPDATE columns SET position = position - 1, updated_at = datetime('now') WHERE board_id = ? AND position > ?",
            (board_id, position),
        )

        log_activity(self.conn, board_id, user_id, "delete", "column", column_id, {})
        self.conn.commit()

        logger.info("Column deleted: id=%s board_id=%s", column_id, board_id)
        return {"detail": "Deleted"}


class MoveColumn:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, column_id: int, target_position: int) -> dict:
        # Verify user owns the board containing this column
        col = self.conn.execute(
            """SELECT c.id, c.position, c.board_id FROM columns c
               JOIN boards b ON c.board_id = b.id
               WHERE c.id = ? AND b.user_id = ?""",
            (column_id, user_id)
        ).fetchone()
        if not col:
            raise HTTPException(status_code=404, detail="Column not found")

        board_id = col["board_id"]

        col_count = self.conn.execute(
            "SELECT COUNT(*) as cnt FROM columns WHERE board_id = ?",
            (board_id,),
        ).fetchone()["cnt"]
        new_pos = max(0, min(target_position, col_count - 1))

        old_pos = col["position"]
        if old_pos == new_pos:
            return {"detail": "No change"}
        if old_pos < new_pos:
            self.conn.execute(
                "UPDATE columns SET position = position - 1, updated_at = datetime('now') WHERE board_id = ? AND position > ? AND position <= ?",
                (board_id, old_pos, new_pos),
            )
        else:
            self.conn.execute(
                "UPDATE columns SET position = position + 1, updated_at = datetime('now') WHERE board_id = ? AND position >= ? AND position < ?",
                (board_id, new_pos, old_pos),
            )
        self.conn.execute(
            "UPDATE columns SET position = ?, updated_at = datetime('now') WHERE id = ?",
            (new_pos, column_id),
        )

        log_activity(self.conn, board_id, user_id, "move", "column", column_id, {
            "from_position": old_pos,
            "to_position": new_pos
        })
        self.conn.commit()

        return {"detail": "Moved"}
