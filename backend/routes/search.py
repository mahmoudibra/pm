import sqlite3

from fastapi import APIRouter, Depends, Query
from deps import get_connection, get_current_user_id
from usecases.search import SearchCards

router = APIRouter(prefix="/api", tags=["search"])


@router.get("/boards/{board_id}/search")
def search_cards(
    board_id: int,
    q: str = Query(default="", max_length=200),
    priority: str | None = Query(default=None),
    has_due_date: bool | None = Query(default=None),
    is_overdue: bool = Query(default=False),
    assigned_user_id: int | None = Query(default=None),
    tag_id: int | None = Query(default=None),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Search cards with multiple filters."""
    return SearchCards(conn).execute(
        user_id,
        board_id,
        query=q,
        priority=priority,
        has_due_date=has_due_date,
        is_overdue=is_overdue,
        assigned_user_id=assigned_user_id,
        tag_id=tag_id
    )
