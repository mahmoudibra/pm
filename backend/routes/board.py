import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.board import GetBoard, CreateColumn, RenameColumn, DeleteColumn, MoveColumn
from usecases.cards import CreateCard, UpdateCard, DeleteCard, MoveCard

router = APIRouter(prefix="/api", tags=["board"])


# --- Pydantic models ---


class ColumnCreateRequest(BaseModel):
    board_id: int
    title: str = Field(min_length=1, max_length=200)


class ColumnUpdateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class ColumnMoveRequest(BaseModel):
    column_id: int
    target_position: int


class CardCreateRequest(BaseModel):
    column_id: int
    title: str = Field(min_length=1, max_length=500)
    details: str = Field(default="", max_length=5000)
    priority: str = Field(default="medium")
    due_date: str | None = Field(default=None)
    assigned_user_id: int | None = Field(default=None)


class CardUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=500)
    details: Optional[str] = Field(default=None, max_length=5000)
    priority: Optional[str] = Field(default=None)
    due_date: Optional[str] = Field(default=None)
    assigned_user_id: Optional[int] = Field(default=None)


class CardMoveRequest(BaseModel):
    card_id: int
    target_column_id: int
    target_position: int


# --- Board ---


@router.get("/board")
def get_board(
    board_id: int | None = Query(default=None),
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Get board data. If board_id not provided, returns user's first board."""
    return GetBoard(conn).execute(user_id, board_id)


# --- Columns ---


@router.post("/columns")
def create_column(
    body: ColumnCreateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return CreateColumn(conn).execute(user_id, body.board_id, body.title)


@router.put("/columns/{column_id}")
def rename_column(
    column_id: int,
    body: ColumnUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return RenameColumn(conn).execute(user_id, column_id, body.title)


@router.delete("/columns/{column_id}")
def delete_column(
    column_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return DeleteColumn(conn).execute(user_id, column_id)


@router.patch("/columns/move")
def move_column(
    body: ColumnMoveRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return MoveColumn(conn).execute(user_id, body.column_id, body.target_position)


# --- Cards ---


@router.post("/cards")
def create_card(
    body: CardCreateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return CreateCard(conn).execute(
        user_id,
        body.column_id,
        body.title,
        body.details,
        body.priority,
        body.due_date,
        body.assigned_user_id
    )


@router.put("/cards/{card_id}")
def update_card(
    card_id: int,
    body: CardUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return UpdateCard(conn).execute(
        user_id,
        card_id,
        body.title,
        body.details,
        body.priority,
        body.due_date,
        body.assigned_user_id
    )


@router.delete("/cards/{card_id}")
def delete_card(
    card_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return DeleteCard(conn).execute(user_id, card_id)


@router.patch("/cards/move")
def move_card(
    body: CardMoveRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    return MoveCard(conn).execute(user_id, body.card_id, body.target_column_id, body.target_position)
