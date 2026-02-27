import logging
import sqlite3

from fastapi import HTTPException

from db import verify_board_access, log_activity

logger = logging.getLogger(__name__)


class BulkUpdateCards:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(
        self,
        user_id: int,
        board_id: int,
        card_ids: list[int],
        priority: str | None = None,
        due_date: str | None = None,
        assigned_user_id: int | None = None,
    ) -> dict:
        """Bulk update multiple cards."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        if not card_ids:
            raise HTTPException(status_code=400, detail="No cards specified")

        # Verify all cards belong to this board
        verified_cards = self.conn.execute(
            f"""SELECT k.id FROM cards k
                JOIN columns c ON k.column_id = c.id
                WHERE c.board_id = ? AND k.id IN ({','.join('?' * len(card_ids))})""",
            [board_id] + card_ids
        ).fetchall()

        verified_ids = [row["id"] for row in verified_cards]
        if len(verified_ids) != len(card_ids):
            raise HTTPException(status_code=404, detail="Some cards not found")

        # Build update query
        updates = []
        params = []
        changes = {}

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

        if not updates:
            raise HTTPException(status_code=400, detail="No updates specified")

        updates.append("updated_at = datetime('now')")

        # Execute bulk update
        placeholders = ','.join('?' * len(verified_ids))
        self.conn.execute(
            f"UPDATE cards SET {', '.join(updates)} WHERE id IN ({placeholders})",
            params + verified_ids
        )

        # Log activity for bulk operation
        log_activity(self.conn, board_id, user_id, "bulk_update", "card", len(verified_ids), {
            "card_ids": verified_ids,
            "changes": changes,
            "count": len(verified_ids)
        })
        self.conn.commit()

        logger.info("Bulk updated %d cards in board %s", len(verified_ids), board_id)
        return {"updated": len(verified_ids), "changes": changes}


class BulkDeleteCards:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, card_ids: list[int]) -> dict:
        """Bulk delete multiple cards."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        if not card_ids:
            raise HTTPException(status_code=400, detail="No cards specified")

        # Verify all cards belong to this board
        verified_cards = self.conn.execute(
            f"""SELECT k.id, k.column_id, k.position FROM cards k
                JOIN columns c ON k.column_id = c.id
                WHERE c.board_id = ? AND k.id IN ({','.join('?' * len(card_ids))})""",
            [board_id] + card_ids
        ).fetchall()

        if len(verified_cards) != len(card_ids):
            raise HTTPException(status_code=404, detail="Some cards not found")

        # Delete cards
        placeholders = ','.join('?' * len(card_ids))
        self.conn.execute(f"DELETE FROM cards WHERE id IN ({placeholders})", card_ids)

        # Reorder remaining cards in affected columns
        affected_columns = set(row["column_id"] for row in verified_cards)
        for column_id in affected_columns:
            self.conn.execute(
                """UPDATE cards SET position = (
                    SELECT COUNT(*) FROM cards c2
                    WHERE c2.column_id = cards.column_id AND c2.id < cards.id
                ), updated_at = datetime('now')
                WHERE column_id = ?""",
                (column_id,)
            )

        # Log activity
        log_activity(self.conn, board_id, user_id, "bulk_delete", "card", len(card_ids), {
            "card_ids": card_ids,
            "count": len(card_ids)
        })
        self.conn.commit()

        logger.info("Bulk deleted %d cards in board %s", len(card_ids), board_id)
        return {"deleted": len(card_ids)}


class BulkMoveCards:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, card_ids: list[int], target_column_id: int) -> dict:
        """Bulk move multiple cards to a target column."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        if not card_ids:
            raise HTTPException(status_code=400, detail="No cards specified")

        # Verify target column exists in this board
        target_col = self.conn.execute(
            "SELECT id FROM columns WHERE id = ? AND board_id = ?",
            (target_column_id, board_id)
        ).fetchone()
        if not target_col:
            raise HTTPException(status_code=404, detail="Target column not found")

        # Verify all cards belong to this board
        verified_cards = self.conn.execute(
            f"""SELECT k.id FROM cards k
                JOIN columns c ON k.column_id = c.id
                WHERE c.board_id = ? AND k.id IN ({','.join('?' * len(card_ids))})""",
            [board_id] + card_ids
        ).fetchall()

        if len(verified_cards) != len(card_ids):
            raise HTTPException(status_code=404, detail="Some cards not found")

        # Get max position in target column
        max_pos = self.conn.execute(
            "SELECT COALESCE(MAX(position), -1) as max_pos FROM cards WHERE column_id = ?",
            (target_column_id,)
        ).fetchone()["max_pos"]

        # Move cards
        placeholders = ','.join('?' * len(card_ids))
        for i, card_id in enumerate(card_ids):
            self.conn.execute(
                "UPDATE cards SET column_id = ?, position = ?, updated_at = datetime('now') WHERE id = ?",
                (target_column_id, max_pos + 1 + i, card_id)
            )

        # Log activity
        log_activity(self.conn, board_id, user_id, "bulk_move", "card", len(card_ids), {
            "card_ids": card_ids,
            "target_column_id": target_column_id,
            "count": len(card_ids)
        })
        self.conn.commit()

        logger.info("Bulk moved %d cards to column %s", len(card_ids), target_column_id)
        return {"moved": len(card_ids), "target_column_id": target_column_id}
