import logging
import sqlite3

from fastapi import HTTPException

from db import verify_board_access, log_activity

logger = logging.getLogger(__name__)


class ListTags:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int) -> dict:
        """List all tags for a board."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        rows = self.conn.execute(
            """SELECT id, name, color, created_at
               FROM tags
               WHERE board_id = ?
               ORDER BY name""",
            (board_id,)
        ).fetchall()

        return {
            "tags": [
                {
                    "id": r["id"],
                    "name": r["name"],
                    "color": r["color"],
                    "created_at": r["created_at"]
                }
                for r in rows
            ]
        }


class CreateTag:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, name: str, color: str = "#888888") -> dict:
        """Create a new tag for a board."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        if not name.strip():
            raise HTTPException(status_code=400, detail="Tag name cannot be empty")

        # Check for duplicate
        existing = self.conn.execute(
            "SELECT id FROM tags WHERE board_id = ? AND name = ?",
            (board_id, name.strip())
        ).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="Tag already exists")

        cursor = self.conn.execute(
            "INSERT INTO tags (board_id, name, color) VALUES (?, ?, ?)",
            (board_id, name.strip(), color)
        )
        tag_id = cursor.lastrowid

        log_activity(self.conn, board_id, user_id, "create", "tag", tag_id, {
            "name": name.strip(),
            "color": color
        })
        self.conn.commit()

        logger.info("Tag created: id=%s board=%s name=%s", tag_id, board_id, name)
        return {"id": tag_id, "name": name.strip(), "color": color}


class UpdateTag:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, tag_id: int, name: str | None = None, color: str | None = None) -> dict:
        """Update a tag's name and/or color."""
        # Verify tag and board access
        row = self.conn.execute(
            """SELECT t.id, t.board_id FROM tags t
               JOIN boards b ON t.board_id = b.id
               WHERE t.id = ? AND b.user_id = ?""",
            (tag_id, user_id)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Tag not found")

        board_id = row["board_id"]
        updates = []
        params = []
        changes = {}

        if name is not None:
            if not name.strip():
                raise HTTPException(status_code=400, detail="Tag name cannot be empty")
            updates.append("name = ?")
            params.append(name.strip())
            changes["name"] = name.strip()

        if color is not None:
            updates.append("color = ?")
            params.append(color)
            changes["color"] = color

        if not updates:
            raise HTTPException(status_code=400, detail="Nothing to update")

        params.append(tag_id)
        self.conn.execute(
            f"UPDATE tags SET {', '.join(updates)} WHERE id = ?",
            params
        )

        log_activity(self.conn, board_id, user_id, "update", "tag", tag_id, changes)
        self.conn.commit()

        logger.info("Tag updated: id=%s changes=%s", tag_id, changes)
        return {"detail": "Tag updated"}


class DeleteTag:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, tag_id: int) -> dict:
        """Delete a tag. Removes all card associations."""
        # Verify tag and board access
        row = self.conn.execute(
            """SELECT t.id, t.name, t.board_id FROM tags t
               JOIN boards b ON t.board_id = b.id
               WHERE t.id = ? AND b.user_id = ?""",
            (tag_id, user_id)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Tag not found")

        board_id = row["board_id"]
        tag_name = row["name"]

        self.conn.execute("DELETE FROM tags WHERE id = ?", (tag_id,))

        log_activity(self.conn, board_id, user_id, "delete", "tag", tag_id, {"name": tag_name})
        self.conn.commit()

        logger.info("Tag deleted: id=%s board=%s", tag_id, board_id)
        return {"detail": "Tag deleted"}


class AddTagToCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int, tag_id: int) -> dict:
        """Add a tag to a card."""
        # Verify card access
        card_row = self.conn.execute(
            """SELECT k.id, c.board_id FROM cards k
               JOIN columns c ON k.column_id = c.id
               JOIN boards b ON c.board_id = b.id
               WHERE k.id = ? AND b.user_id = ?""",
            (card_id, user_id)
        ).fetchone()
        if not card_row:
            raise HTTPException(status_code=404, detail="Card not found")

        board_id = card_row["board_id"]

        # Verify tag belongs to same board
        tag_row = self.conn.execute(
            "SELECT id, name FROM tags WHERE id = ? AND board_id = ?",
            (tag_id, board_id)
        ).fetchone()
        if not tag_row:
            raise HTTPException(status_code=404, detail="Tag not found")

        # Check if already associated
        existing = self.conn.execute(
            "SELECT 1 FROM card_tags WHERE card_id = ? AND tag_id = ?",
            (card_id, tag_id)
        ).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="Tag already added to card")

        self.conn.execute(
            "INSERT INTO card_tags (card_id, tag_id) VALUES (?, ?)",
            (card_id, tag_id)
        )

        log_activity(self.conn, board_id, user_id, "add_tag", "card", card_id, {
            "tag_id": tag_id,
            "tag_name": tag_row["name"]
        })
        self.conn.commit()

        logger.info("Tag added to card: card=%s tag=%s", card_id, tag_id)
        return {"detail": "Tag added"}


class RemoveTagFromCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int, tag_id: int) -> dict:
        """Remove a tag from a card."""
        # Verify card access
        card_row = self.conn.execute(
            """SELECT k.id, c.board_id FROM cards k
               JOIN columns c ON k.column_id = c.id
               JOIN boards b ON c.board_id = b.id
               WHERE k.id = ? AND b.user_id = ?""",
            (card_id, user_id)
        ).fetchone()
        if not card_row:
            raise HTTPException(status_code=404, detail="Card not found")

        board_id = card_row["board_id"]

        # Get tag name for logging
        tag_row = self.conn.execute(
            "SELECT name FROM tags WHERE id = ?",
            (tag_id,)
        ).fetchone()

        result = self.conn.execute(
            "DELETE FROM card_tags WHERE card_id = ? AND tag_id = ?",
            (card_id, tag_id)
        )

        if result.rowcount == 0:
            raise HTTPException(status_code=404, detail="Tag not found on card")

        if tag_row:
            log_activity(self.conn, board_id, user_id, "remove_tag", "card", card_id, {
                "tag_id": tag_id,
                "tag_name": tag_row["name"]
            })

        self.conn.commit()

        logger.info("Tag removed from card: card=%s tag=%s", card_id, tag_id)
        return {"detail": "Tag removed"}
