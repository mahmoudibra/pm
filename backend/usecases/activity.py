import logging
import sqlite3

from fastapi import HTTPException

from db import verify_board_access

logger = logging.getLogger(__name__)


class GetActivityFeed:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, limit: int = 50, offset: int = 0) -> dict:
        """Get activity feed for a board."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        rows = self.conn.execute(
            """SELECT
                a.id,
                a.action_type,
                a.entity_type,
                a.entity_id,
                a.details,
                a.created_at,
                u.username
               FROM activity_logs a
               JOIN users u ON a.user_id = u.id
               WHERE a.board_id = ?
               ORDER BY a.created_at DESC
               LIMIT ? OFFSET ?""",
            (board_id, limit, offset)
        ).fetchall()

        total_count = self.conn.execute(
            "SELECT COUNT(*) as cnt FROM activity_logs WHERE board_id = ?",
            (board_id,)
        ).fetchone()["cnt"]

        return {
            "activities": [
                {
                    "id": r["id"],
                    "action_type": r["action_type"],
                    "entity_type": r["entity_type"],
                    "entity_id": r["entity_id"],
                    "details": r["details"],
                    "username": r["username"],
                    "created_at": r["created_at"]
                }
                for r in rows
            ],
            "total": total_count,
            "limit": limit,
            "offset": offset
        }
