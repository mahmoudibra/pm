import sqlite3

from fastapi import APIRouter, Depends, Query
from deps import get_connection, get_current_user_id
from usecases.activity import GetActivityFeed

router = APIRouter(prefix="/api", tags=["activity"])


@router.get("/boards/{board_id}/activity")
def get_activity(
    board_id: int,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Get activity feed for a board."""
    return GetActivityFeed(conn).execute(user_id, board_id, limit, offset)
