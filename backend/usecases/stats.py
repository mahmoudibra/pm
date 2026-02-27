import logging
import sqlite3
from datetime import datetime, timedelta

from fastapi import HTTPException

from db import verify_board_access

logger = logging.getLogger(__name__)


class GetBoardStats:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int) -> dict:
        """Get comprehensive statistics for a board."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        # Total cards
        total_cards = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM cards k
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ?""",
            (board_id,)
        ).fetchone()["cnt"]

        # Cards by priority
        priority_counts = {}
        priority_rows = self.conn.execute(
            """SELECT k.priority, COUNT(*) as cnt FROM cards k
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ?
               GROUP BY k.priority""",
            (board_id,)
        ).fetchall()
        for row in priority_rows:
            priority_counts[row["priority"]] = row["cnt"]

        # Cards by column
        column_counts = {}
        column_rows = self.conn.execute(
            """SELECT c.title, COUNT(k.id) as cnt FROM columns c
               LEFT JOIN cards k ON k.column_id = c.id
               WHERE c.board_id = ?
               GROUP BY c.id, c.title
               ORDER BY c.position""",
            (board_id,)
        ).fetchall()
        for row in column_rows:
            column_counts[row["title"]] = row["cnt"]

        # Due date statistics
        today = datetime.now().date().isoformat()
        overdue = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM cards k
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ? AND k.due_date < ?""",
            (board_id, today)
        ).fetchone()["cnt"]

        due_soon = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM cards k
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ? AND k.due_date >= ? AND k.due_date <= date('now', '+3 days')""",
            (board_id, today)
        ).fetchone()["cnt"]

        # Assignment statistics
        assigned_count = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM cards k
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ? AND k.assigned_user_id IS NOT NULL""",
            (board_id,)
        ).fetchone()["cnt"]

        unassigned_count = total_cards - assigned_count

        # Tag usage
        tag_stats = []
        tag_rows = self.conn.execute(
            """SELECT t.name, t.color, COUNT(ct.card_id) as usage_count
               FROM tags t
               LEFT JOIN card_tags ct ON t.id = ct.tag_id
               WHERE t.board_id = ?
               GROUP BY t.id, t.name, t.color
               ORDER BY usage_count DESC
               LIMIT 10""",
            (board_id,)
        ).fetchall()
        for row in tag_rows:
            tag_stats.append({
                "name": row["name"],
                "color": row["color"],
                "count": row["usage_count"]
            })

        # Recent activity count
        recent_activity = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM activity_logs
               WHERE board_id = ? AND created_at >= datetime('now', '-7 days')""",
            (board_id,)
        ).fetchone()["cnt"]

        # Comment count
        comment_count = self.conn.execute(
            """SELECT COUNT(*) as cnt FROM comments cm
               JOIN cards k ON cm.card_id = k.id
               JOIN columns c ON k.column_id = c.id
               WHERE c.board_id = ?""",
            (board_id,)
        ).fetchone()["cnt"]

        # Completion rate (cards in last column as percentage)
        last_column = self.conn.execute(
            """SELECT id FROM columns WHERE board_id = ?
               ORDER BY position DESC LIMIT 1""",
            (board_id,)
        ).fetchone()

        completed_count = 0
        if last_column:
            completed_count = self.conn.execute(
                "SELECT COUNT(*) as cnt FROM cards WHERE column_id = ?",
                (last_column["id"],)
            ).fetchone()["cnt"]

        completion_rate = (completed_count / total_cards * 100) if total_cards > 0 else 0

        return {
            "total_cards": total_cards,
            "completed_cards": completed_count,
            "completion_rate": round(completion_rate, 1),
            "priority_counts": priority_counts,
            "column_counts": column_counts,
            "overdue": overdue,
            "due_soon": due_soon,
            "assigned": assigned_count,
            "unassigned": unassigned_count,
            "tag_stats": tag_stats,
            "recent_activity": recent_activity,
            "comment_count": comment_count,
        }
