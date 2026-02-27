import logging
import sqlite3

from fastapi import HTTPException

logger = logging.getLogger(__name__)


def _get_card_and_board(conn: sqlite3.Connection, card_id: int, user_id: int) -> tuple[int, int]:
    """Get board_id and card_id, verifying user has access."""
    row = conn.execute(
        """SELECT c.board_id, k.id FROM cards k
           JOIN columns c ON k.column_id = c.id
           JOIN boards b ON c.board_id = b.id
           WHERE k.id = ? AND b.user_id = ?""",
        (card_id, user_id)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Card not found")
    return row["board_id"], row["id"]


class ListComments:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int) -> dict:
        """List all comments for a card."""
        board_id, _ = _get_card_and_board(self.conn, card_id, user_id)

        rows = self.conn.execute(
            """SELECT
                cm.id,
                cm.content,
                cm.created_at,
                cm.updated_at,
                u.id as user_id,
                u.username
               FROM comments cm
               JOIN users u ON cm.user_id = u.id
               WHERE cm.card_id = ?
               ORDER BY cm.created_at ASC""",
            (card_id,)
        ).fetchall()

        return {
            "comments": [
                {
                    "id": r["id"],
                    "content": r["content"],
                    "user": {
                        "id": r["user_id"],
                        "username": r["username"]
                    },
                    "created_at": r["created_at"],
                    "updated_at": r["updated_at"]
                }
                for r in rows
            ]
        }


class CreateComment:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int, content: str) -> dict:
        """Create a new comment on a card."""
        from db import log_activity

        board_id, _ = _get_card_and_board(self.conn, card_id, user_id)

        if not content.strip():
            raise HTTPException(status_code=400, detail="Comment content cannot be empty")

        cursor = self.conn.execute(
            "INSERT INTO comments (card_id, user_id, content) VALUES (?, ?, ?)",
            (card_id, user_id, content.strip())
        )
        comment_id = cursor.lastrowid

        log_activity(self.conn, board_id, user_id, "create", "comment", comment_id, {
            "card_id": card_id,
            "content_preview": content.strip()[:50]
        })
        self.conn.commit()

        # Fetch the created comment with user info
        row = self.conn.execute(
            """SELECT
                cm.id,
                cm.content,
                cm.created_at,
                cm.updated_at,
                u.id as user_id,
                u.username
               FROM comments cm
               JOIN users u ON cm.user_id = u.id
               WHERE cm.id = ?""",
            (comment_id,)
        ).fetchone()

        logger.info("Comment created: id=%s card=%s user=%s", comment_id, card_id, user_id)
        return {
            "id": row["id"],
            "content": row["content"],
            "user": {
                "id": row["user_id"],
                "username": row["username"]
            },
            "created_at": row["created_at"],
            "updated_at": row["updated_at"]
        }


class UpdateComment:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, comment_id: int, content: str) -> dict:
        """Update a comment. Only the author can update their own comments."""
        from db import log_activity

        # Verify comment exists and user is the author
        row = self.conn.execute(
            """SELECT cm.id, cm.card_id, c.board_id
               FROM comments cm
               JOIN cards k ON cm.card_id = k.id
               JOIN columns c ON k.column_id = c.id
               JOIN boards b ON c.board_id = b.id
               WHERE cm.id = ? AND cm.user_id = ? AND b.user_id = ?""",
            (comment_id, user_id, user_id)
        ).fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Comment not found or access denied")

        if not content.strip():
            raise HTTPException(status_code=400, detail="Comment content cannot be empty")

        self.conn.execute(
            "UPDATE comments SET content = ?, updated_at = datetime('now') WHERE id = ?",
            (content.strip(), comment_id)
        )

        log_activity(self.conn, row["board_id"], user_id, "update", "comment", comment_id, {
            "card_id": row["card_id"],
            "content_preview": content.strip()[:50]
        })
        self.conn.commit()

        logger.info("Comment updated: id=%s user=%s", comment_id, user_id)
        return {"detail": "Comment updated"}


class DeleteComment:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, comment_id: int) -> dict:
        """Delete a comment. Only the author can delete their own comments."""
        from db import log_activity

        # Verify comment exists and user is the author
        row = self.conn.execute(
            """SELECT cm.id, cm.card_id, c.board_id
               FROM comments cm
               JOIN cards k ON cm.card_id = k.id
               JOIN columns c ON k.column_id = c.id
               JOIN boards b ON c.board_id = b.id
               WHERE cm.id = ? AND cm.user_id = ? AND b.user_id = ?""",
            (comment_id, user_id, user_id)
        ).fetchone()

        if not row:
            raise HTTPException(status_code=404, detail="Comment not found or access denied")

        self.conn.execute("DELETE FROM comments WHERE id = ?", (comment_id,))

        log_activity(self.conn, row["board_id"], user_id, "delete", "comment", comment_id, {
            "card_id": row["card_id"]
        })
        self.conn.commit()

        logger.info("Comment deleted: id=%s user=%s", comment_id, user_id)
        return {"detail": "Comment deleted"}
