import sqlite3

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.ai import TestAI, ChatWithAI, GetChatHistory

router = APIRouter(prefix="/api/ai", tags=["ai"])


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    board_id: int


@router.post("/test")
def ai_test(user_id: int = Depends(get_current_user_id)):
    return TestAI().execute()


@router.post("/chat")
def ai_chat(
    body: ChatRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return ChatWithAI(conn).execute(user_id, body.board_id, body.message)


@router.get("/history")
def ai_history(
    board_id: int | None = Query(default=None),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return GetChatHistory(conn).execute(user_id, board_id)
