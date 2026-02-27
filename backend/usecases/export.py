import logging
import sqlite3
import json

from fastapi import HTTPException

from db import verify_board_access, load_board, create_board, seed_board, log_activity

logger = logging.getLogger(__name__)


class ExportBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int) -> dict:
        """Export board data as JSON."""
        if not verify_board_access(self.conn, board_id, user_id):
            raise HTTPException(status_code=404, detail="Board not found")

        # Load complete board data
        board_data = load_board(self.conn, board_id, user_id)

        # Add metadata
        board_data["export_version"] = "1.0"
        board_data["exported_at"] = self.conn.execute("SELECT datetime('now') as now").fetchone()["now"]

        logger.info("Board exported: board=%s user=%s", board_id, user_id)
        return board_data


class ImportBoard:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_data: dict) -> dict:
        """Import board data from JSON."""
        # Validate structure
        if "board" not in board_data or "columns" not in board_data:
            raise HTTPException(status_code=400, detail="Invalid board data structure")

        # Create new board
        title = board_data["board"].get("title", "Imported Board")
        description = board_data["board"].get("description", "")
        board_id = create_board(self.conn, user_id, title, description)

        # Import columns
        column_mapping = {}  # old_id -> new_id
        for col_data in sorted(board_data["columns"], key=lambda c: c.get("position", 0)):
            cursor = self.conn.execute(
                "INSERT INTO columns (board_id, title, position) VALUES (?, ?, ?)",
                (board_id, col_data["title"], col_data.get("position", 0))
            )
            column_mapping[col_data["id"]] = cursor.lastrowid

        # Import tags if present
        tag_mapping = {}  # old_id -> new_id
        if "tags" in board_data:
            for tag_data in board_data["tags"]:
                cursor = self.conn.execute(
                    "INSERT INTO tags (board_id, name, color) VALUES (?, ?, ?)",
                    (board_id, tag_data["name"], tag_data.get("color", "#888888"))
                )
                tag_mapping[tag_data["id"]] = cursor.lastrowid

        # Import cards
        card_mapping = {}  # old_id -> new_id
        for col_data in board_data["columns"]:
            new_column_id = column_mapping.get(col_data["id"])
            if not new_column_id:
                continue

            for card_data in sorted(col_data.get("cards", []), key=lambda c: c.get("position", 0)):
                cursor = self.conn.execute(
                    """INSERT INTO cards (column_id, title, details, position, priority, due_date)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    (
                        new_column_id,
                        card_data["title"],
                        card_data.get("details", ""),
                        card_data.get("position", 0),
                        card_data.get("priority", "medium"),
                        card_data.get("due_date")
                    )
                )
                new_card_id = cursor.lastrowid
                card_mapping[card_data["id"]] = new_card_id

                # Import card tags
                if "tags" in card_data and card_data["tags"]:
                    for card_tag in card_data["tags"]:
                        new_tag_id = tag_mapping.get(card_tag["id"])
                        if new_tag_id:
                            self.conn.execute(
                                "INSERT INTO card_tags (card_id, tag_id) VALUES (?, ?)",
                                (new_card_id, new_tag_id)
                            )

        log_activity(self.conn, board_id, user_id, "create", "board", board_id, {
            "imported": True,
            "source_title": board_data["board"].get("title")
        })
        self.conn.commit()

        logger.info("Board imported: board=%s user=%s", board_id, user_id)
        return {"id": board_id, "title": title, "description": description}
