import sqlite3

from fastapi import APIRouter, Depends
from deps import get_connection, get_current_user_id
from usecases.stats import GetBoardStats

router = APIRouter(prefix="/api", tags=["stats"])


@router.get("/boards/{board_id}/stats")
def get_board_stats(
    board_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Get comprehensive statistics for a board."""
    return GetBoardStats(conn).execute(user_id, board_id)
