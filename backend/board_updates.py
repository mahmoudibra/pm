import logging
import sqlite3

from fastapi import HTTPException

from usecases.board import CreateColumn, DeleteColumn, MoveColumn
from usecases.cards import CreateCard, UpdateCard, DeleteCard, MoveCard

logger = logging.getLogger(__name__)


def apply_kanban_updates(conn: sqlite3.Connection, user_id: int, board_id: int, updates: list[dict]) -> list[str]:
    """Apply a list of kanban updates from the AI. Returns a list of errors (empty if all OK)."""
    errors: list[str] = []
    for update in updates:
        action = update.get("action")
        try:
            if action == "create":
                CreateCard(conn).execute(
                    user_id,
                    column_id=update.get("column_id"),
                    title=update.get("title", ""),
                    details=update.get("details", ""),
                    priority=update.get("priority", "medium"),
                    due_date=update.get("due_date"),
                    assigned_user_id=update.get("assigned_user_id"),
                )
            elif action == "update":
                UpdateCard(conn).execute(
                    user_id,
                    card_id=update.get("card_id"),
                    title=update.get("title"),
                    details=update.get("details"),
                    priority=update.get("priority"),
                    due_date=update.get("due_date"),
                    assigned_user_id=update.get("assigned_user_id"),
                )
            elif action == "set_priority":
                UpdateCard(conn).execute(
                    user_id,
                    card_id=update.get("card_id"),
                    priority=update.get("priority"),
                )
            elif action == "set_due_date":
                UpdateCard(conn).execute(
                    user_id,
                    card_id=update.get("card_id"),
                    due_date=update.get("due_date"),
                )
            elif action == "delete":
                DeleteCard(conn).execute(user_id, card_id=update.get("card_id"))
            elif action == "move":
                MoveCard(conn).execute(
                    user_id,
                    card_id=update.get("card_id"),
                    target_column_id=update.get("target_column_id"),
                    target_position=update.get("target_position", 0),
                )
            elif action == "create_column":
                CreateColumn(conn).execute(user_id, board_id, title=update.get("title", ""))
            elif action == "delete_column":
                DeleteColumn(conn).execute(user_id, column_id=update.get("column_id"))
            elif action == "move_column":
                MoveColumn(conn).execute(
                    user_id,
                    column_id=update.get("column_id"),
                    target_position=update.get("target_position", 0),
                )
            else:
                errors.append(f"unknown action: {action}")
        except HTTPException as e:
            errors.append(f"{action}: {e.detail}")
        except Exception as e:
            logger.error("AI update failed: action=%s error=%s", action, e)
            errors.append(f"{action}: {str(e)}")

    if errors:
        logger.warning("AI updates had errors: %s", errors)

    return errors
