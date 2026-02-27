import sqlite3

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.bulk import BulkUpdateCards, BulkDeleteCards, BulkMoveCards

router = APIRouter(prefix="/api", tags=["bulk"])


class BulkUpdateRequest(BaseModel):
    card_ids: list[int] = Field(min_length=1)
    priority: str | None = None
    due_date: str | None = None
    assigned_user_id: int | None = None


class BulkDeleteRequest(BaseModel):
    card_ids: list[int] = Field(min_length=1)


class BulkMoveRequest(BaseModel):
    card_ids: list[int] = Field(min_length=1)
    target_column_id: int


@router.post("/boards/{board_id}/bulk/update")
def bulk_update(
    board_id: int,
    body: BulkUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Bulk update multiple cards."""
    return BulkUpdateCards(conn).execute(
        user_id,
        board_id,
        body.card_ids,
        body.priority,
        body.due_date,
        body.assigned_user_id
    )


@router.post("/boards/{board_id}/bulk/delete")
def bulk_delete(
    board_id: int,
    body: BulkDeleteRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Bulk delete multiple cards."""
    return BulkDeleteCards(conn).execute(user_id, board_id, body.card_ids)


@router.post("/boards/{board_id}/bulk/move")
def bulk_move(
    board_id: int,
    body: BulkMoveRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Bulk move multiple cards to a column."""
    return BulkMoveCards(conn).execute(user_id, board_id, body.card_ids, body.target_column_id)
