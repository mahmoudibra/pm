import logging
import sqlite3

from ai import chat, chat_with_board
from db import load_board, load_chat_history, save_chat_message
from board_updates import apply_kanban_updates

logger = logging.getLogger(__name__)

# Rough estimate: 4 chars per token. Limit chat history to fit within context.
_MAX_HISTORY_CHARS = 40000


class TestAI:
    def execute(self) -> dict:
        response = chat([{"role": "user", "content": "What is 2+2?"}])
        return {"response": response}


class ChatWithAI:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int, message: str) -> dict:
        board_data = load_board(self.conn, board_id, user_id)
        history = load_chat_history(self.conn, user_id, board_id)

        # Truncate history if it exceeds token budget
        total_chars = sum(len(m["content"]) for m in history)
        while history and total_chars > _MAX_HISTORY_CHARS:
            removed = history.pop(0)
            total_chars -= len(removed["content"])

        ai_response = chat_with_board(board_data, history, message)

        update_errors = None
        if ai_response.get("kanban_updates"):
            errors = apply_kanban_updates(self.conn, user_id, board_id, ai_response["kanban_updates"])
            if errors:
                update_errors = errors

        save_chat_message(self.conn, user_id, "user", message, board_id)
        save_chat_message(self.conn, user_id, "assistant", ai_response["message"], board_id)
        self.conn.commit()

        # Reload board after updates
        if ai_response.get("kanban_updates"):
            board_data = load_board(self.conn, board_id, user_id)

        result: dict = {
            "message": ai_response["message"],
            "board": board_data,
            "kanban_updates": ai_response.get("kanban_updates"),
        }
        if update_errors:
            result["update_errors"] = update_errors
        return result


class GetChatHistory:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, user_id: int, board_id: int | None = None) -> dict:
        history = load_chat_history(self.conn, user_id, board_id)
        return {"messages": history}
