import logging
import sqlite3
from typing import Optional

from fastapi import HTTPException

from db import verify_board_access

logger = logging.getLogger(__name__)


class SearchCards:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(
        self,
        user_id: int,
        board_id: int,
        query: str = "",
        priority: str | None = None,
        has_due_date: bool | None = None,
        is_overdue: bool = False,
        assigned_user_id: int | None = None,
        tag_id: int | None = None,
    ) -> dict:
        """Search cards with multiple filters."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        # Build query conditions
        conditions = ["c.board_id = ?"]
        params = [board_id]

        # Text search
        if query.strip():
            conditions.append("(k.title LIKE ? OR k.details LIKE ?)")
            search_term = f"%{query.strip()}%"
            params.extend([search_term, search_term])

        # Priority filter
        if priority:
            conditions.append("k.priority = ?")
            params.append(priority)

        # Due date filters
        if has_due_date is not None:
            if has_due_date:
                conditions.append("k.due_date IS NOT NULL")
            else:
                conditions.append("k.due_date IS NULL")

        if is_overdue:
            conditions.append("k.due_date < date('now')")

        # Assignment filter
        if assigned_user_id is not None:
            if assigned_user_id == 0:
                # Unassigned cards
                conditions.append("k.assigned_user_id IS NULL")
            else:
                conditions.append("k.assigned_user_id = ?")
                params.append(assigned_user_id)

        # Tag filter
        if tag_id is not None:
            conditions.append(
                "EXISTS (SELECT 1 FROM card_tags ct WHERE ct.card_id = k.id AND ct.tag_id = ?)"
            )
            params.append(tag_id)

        where_clause = " AND ".join(conditions)

        # Execute search
        rows = self.conn.execute(
            f"""SELECT
                k.id,
                k.title,
                k.details,
                k.priority,
                k.due_date,
                k.assigned_user_id,
                k.column_id,
                c_col.title as column_title,
                u.username as assigned_username
               FROM cards k
               JOIN columns c_col ON k.column_id = c_col.id
               JOIN columns c ON k.column_id = c.id
               LEFT JOIN users u ON k.assigned_user_id = u.id
               WHERE {where_clause}
               ORDER BY k.column_id, k.position""",
            params
        ).fetchall()

        # Load tags for found cards
        card_ids = [r["id"] for r in rows]
        tags_map = {}

        if card_ids:
            tag_rows = self.conn.execute(
                f"""SELECT ct.card_id, t.id as tag_id, t.name, t.color
                    FROM card_tags ct
                    JOIN tags t ON ct.tag_id = t.id
                    WHERE ct.card_id IN ({','.join('?' * len(card_ids))})""",
                card_ids
            ).fetchall()

            for tag_row in tag_rows:
                card_id = tag_row["card_id"]
                if card_id not in tags_map:
                    tags_map[card_id] = []
                tags_map[card_id].append({
                    "id": tag_row["tag_id"],
                    "name": tag_row["name"],
                    "color": tag_row["color"]
                })

        # Build result
        results = []
        for row in rows:
            card = {
                "id": row["id"],
                "title": row["title"],
                "details": row["details"],
                "priority": row["priority"],
                "due_date": row["due_date"],
                "column_id": row["column_id"],
                "column_title": row["column_title"],
                "tags": tags_map.get(row["id"], [])
            }
            if row["assigned_user_id"]:
                card["assigned_user"] = {
                    "id": row["assigned_user_id"],
                    "username": row["assigned_username"]
                }
            results.append(card)

        logger.info(
            "Search completed: board=%s query=%s filters=%s results=%d",
            board_id, query, {
                "priority": priority,
                "has_due_date": has_due_date,
                "is_overdue": is_overdue,
                "assigned_user_id": assigned_user_id,
                "tag_id": tag_id
            }, len(results)
        )

        return {"cards": results, "count": len(results)}
