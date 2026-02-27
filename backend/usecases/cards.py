import logging
import sqlite3
from typing import Optional

from fastapi import HTTPException

from db import log_activity

logger = logging.getLogger(__name__)


def _get_board_id_for_column(conn: sqlite3.Connection, column_id: int, user_id: int) -> int:
    """Get board_id for a column, verifying user access."""
    row = conn.execute(
        """SELECT c.board_id FROM columns c
           JOIN boards b ON c.board_id = b.id
           WHERE c.id = ? AND b.user_id = ?""",
        (column_id, user_id)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Column not found")
    return row["board_id"]


def _get_board_id_for_card(conn: sqlite3.Connection, card_id: int, user_id: int) -> int:
    """Get board_id for a card, verifying user access."""
    row = conn.execute(
        """SELECT c.board_id FROM cards k
           JOIN columns c ON k.column_id = c.id
           JOIN boards b ON c.board_id = b.id
           WHERE k.id = ? AND b.user_id = ?""",
        (card_id, user_id)
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Card not found")
    return row["board_id"]


class CreateCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(
        self,
        user_id: int,
        column_id: int,
        title: str,
        details: str = "",
        priority: str = "medium",
        due_date: str | None = None,
        assigned_user_id: int | None = None
    ) -> dict:
        board_id = _get_board_id_for_column(self.conn, column_id, user_id)

        max_pos = self.conn.execute(
            "SELECT COALESCE(MAX(position), -1) as max_pos FROM cards WHERE column_id = ?",
            (column_id,),
        ).fetchone()["max_pos"]

        cur = self.conn.execute(
            """INSERT INTO cards (column_id, title, details, position, priority, due_date, assigned_user_id)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (column_id, title, details, max_pos + 1, priority, due_date, assigned_user_id),
        )
        card_id = cur.lastrowid

        log_activity(self.conn, board_id, user_id, "create", "card", card_id, {
            "title": title,
            "column_id": column_id,
            "priority": priority
        })
        self.conn.commit()

        logger.info("Card created: id=%s column=%s board=%s", card_id, column_id, board_id)
        return {
            "id": card_id,
            "column_id": column_id,
            "title": title,
            "details": details,
            "position": max_pos + 1,
            "priority": priority,
            "due_date": due_date,
            "assigned_user_id": assigned_user_id
        }


class UpdateCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(
        self,
        user_id: int,
        card_id: int,
        title: Optional[str] = None,
        details: Optional[str] = None,
        priority: Optional[str] = None,
        due_date: Optional[str] = None,
        assigned_user_id: Optional[int] = None
    ) -> dict:
        board_id = _get_board_id_for_card(self.conn, card_id, user_id)

        row = self.conn.execute(
            "SELECT title, details, priority, due_date, assigned_user_id FROM cards WHERE id = ?",
            (card_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Card not found")

        # Build update query
        updates = []
        params = []
        changes = {}

        if title is not None:
            updates.append("title = ?")
            params.append(title)
            changes["title"] = title

        if details is not None:
            updates.append("details = ?")
            params.append(details)
            changes["details"] = details

        if priority is not None:
            if priority not in ["low", "medium", "high", "urgent"]:
                raise HTTPException(status_code=400, detail="Invalid priority")
            updates.append("priority = ?")
            params.append(priority)
            changes["priority"] = priority

        if due_date is not None:
            updates.append("due_date = ?")
            params.append(due_date if due_date else None)
            changes["due_date"] = due_date

        if assigned_user_id is not None:
            updates.append("assigned_user_id = ?")
            params.append(assigned_user_id if assigned_user_id else None)
            changes["assigned_user_id"] = assigned_user_id

        if updates:
            updates.append("updated_at = datetime('now')")
            params.append(card_id)
            self.conn.execute(
                f"UPDATE cards SET {', '.join(updates)} WHERE id = ?",
                params
            )
            log_activity(self.conn, board_id, user_id, "update", "card", card_id, changes)
            self.conn.commit()

        # Return updated card data
        updated_row = self.conn.execute(
            "SELECT title, details, priority, due_date, assigned_user_id FROM cards WHERE id = ?",
            (card_id,)
        ).fetchone()

        return {
            "id": card_id,
            "title": updated_row["title"],
            "details": updated_row["details"],
            "priority": updated_row["priority"],
            "due_date": updated_row["due_date"],
            "assigned_user_id": updated_row["assigned_user_id"]
        }


class DeleteCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int) -> dict:
        board_id = _get_board_id_for_card(self.conn, card_id, user_id)

        row = self.conn.execute(
            "SELECT column_id, position, title FROM cards WHERE id = ?",
            (card_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Card not found")

        self.conn.execute("DELETE FROM cards WHERE id = ?", (card_id,))
        self.conn.execute(
            "UPDATE cards SET position = position - 1, updated_at = datetime('now') WHERE column_id = ? AND position > ?",
            (row["column_id"], row["position"]),
        )

        log_activity(self.conn, board_id, user_id, "delete", "card", card_id, {"title": row["title"]})
        self.conn.commit()

        logger.info("Card deleted: id=%s board=%s", card_id, board_id)
        return {"detail": "Deleted"}


class MoveCard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, card_id: int, target_column_id: int, target_position: int) -> dict:
        board_id = _get_board_id_for_card(self.conn, card_id, user_id)

        card = self.conn.execute(
            "SELECT column_id, position FROM cards WHERE id = ?",
            (card_id,)
        ).fetchone()
        if not card:
            raise HTTPException(status_code=404, detail="Card not found")

        # Verify target column is in the same board
        target_col_board = self.conn.execute(
            """SELECT c.board_id FROM columns c
               JOIN boards b ON c.board_id = b.id
               WHERE c.id = ? AND b.user_id = ?""",
            (target_column_id, user_id)
        ).fetchone()
        if not target_col_board or target_col_board["board_id"] != board_id:
            raise HTTPException(status_code=404, detail="Target column not found")

        card_count = self.conn.execute(
            "SELECT COUNT(*) as cnt FROM cards WHERE column_id = ? AND id != ?",
            (target_column_id, card_id),
        ).fetchone()["cnt"]
        target_pos = max(0, min(target_position, card_count))

        old_col_id = card["column_id"]
        old_pos = card["position"]

        self.conn.execute(
            "UPDATE cards SET position = position - 1, updated_at = datetime('now') WHERE column_id = ? AND position > ? AND id != ?",
            (old_col_id, old_pos, card_id),
        )
        self.conn.execute(
            "UPDATE cards SET position = position + 1, updated_at = datetime('now') WHERE column_id = ? AND position >= ? AND id != ?",
            (target_column_id, target_pos, card_id),
        )
        self.conn.execute(
            "UPDATE cards SET column_id = ?, position = ?, updated_at = datetime('now') WHERE id = ?",
            (target_column_id, target_pos, card_id),
        )

        log_activity(self.conn, board_id, user_id, "move", "card", card_id, {
            "from_column": old_col_id,
            "to_column": target_column_id,
            "from_position": old_pos,
            "to_position": target_pos
        })
        self.conn.commit()

        return {"detail": "Moved"}
