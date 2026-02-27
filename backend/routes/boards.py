import sqlite3

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.boards import (
    ListBoards,
    GetBoard as GetBoardDetails,
    CreateBoard,
    UpdateBoard,
    DeleteBoard,
    DuplicateBoard,
)

router = APIRouter(prefix="/api/boards", tags=["boards"])


# --- Pydantic models ---


class BoardCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    seed: bool = Field(default=False)


class BoardUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)


class BoardDuplicateRequest(BaseModel):
    new_title: str | None = Field(default=None, max_length=200)


# --- Board endpoints ---


@router.get("")
def list_boards(
    include_archived: bool = Query(default=False),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """List all boards for the current user."""
    return ListBoards(conn).execute(user_id, include_archived)


@router.get("/{board_id}")
def get_board(
    board_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Get a specific board with all columns and cards."""
    return GetBoardDetails(conn).execute(board_id, user_id)


@router.post("", status_code=201)
def create_board(
    body: BoardCreateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Create a new board."""
    return CreateBoard(conn).execute(user_id, body.title, body.description, body.seed)


@router.put("/{board_id}")
def update_board(
    board_id: int,
    body: BoardUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Update board title and/or description."""
    return UpdateBoard(conn).execute(board_id, user_id, body.title, body.description)


@router.delete("/{board_id}")
def delete_board(
    board_id: int,
    permanent: bool = Query(default=False),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Delete (archive) or permanently delete a board."""
    return DeleteBoard(conn).execute(board_id, user_id, permanent)


@router.post("/{board_id}/duplicate", status_code=201)
def duplicate_board(
    board_id: int,
    body: BoardDuplicateRequest | None = None,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Duplicate a board structure (columns and tags, but not cards)."""
    new_title = body.new_title if body else None
    return DuplicateBoard(conn).execute(board_id, user_id, new_title)
