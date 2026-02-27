import sqlite3

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.tags import (
    ListTags,
    CreateTag,
    UpdateTag,
    DeleteTag,
    AddTagToCard,
    RemoveTagFromCard,
)

router = APIRouter(prefix="/api", tags=["tags"])


# --- Pydantic models ---


class TagCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    color: str = Field(default="#888888", pattern="^#[0-9A-Fa-f]{6}$")


class TagUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    color: str | None = Field(default=None, pattern="^#[0-9A-Fa-f]{6}$")


# --- Tag endpoints ---


@router.get("/boards/{board_id}/tags")
def list_tags(
    board_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """List all tags for a board."""
    return ListTags(conn).execute(user_id, board_id)


@router.post("/boards/{board_id}/tags", status_code=201)
def create_tag(
    board_id: int,
    body: TagCreateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Create a new tag."""
    return CreateTag(conn).execute(user_id, board_id, body.name, body.color)


@router.put("/tags/{tag_id}")
def update_tag(
    tag_id: int,
    body: TagUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Update a tag's name and/or color."""
    return UpdateTag(conn).execute(user_id, tag_id, body.name, body.color)


@router.delete("/tags/{tag_id}")
def delete_tag(
    tag_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Delete a tag."""
    return DeleteTag(conn).execute(user_id, tag_id)


@router.post("/cards/{card_id}/tags/{tag_id}")
def add_tag_to_card(
    card_id: int,
    tag_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Add a tag to a card."""
    return AddTagToCard(conn).execute(user_id, card_id, tag_id)


@router.delete("/cards/{card_id}/tags/{tag_id}")
def remove_tag_from_card(
    card_id: int,
    tag_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Remove a tag from a card."""
    return RemoveTagFromCard(conn).execute(user_id, card_id, tag_id)
