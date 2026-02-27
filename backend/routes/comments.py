import sqlite3

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from deps import get_connection, get_current_user_id
from usecases.comments import ListComments, CreateComment, UpdateComment, DeleteComment

router = APIRouter(prefix="/api", tags=["comments"])


# --- Pydantic models ---


class CommentCreateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=5000)


class CommentUpdateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=5000)


# --- Comment endpoints ---


@router.get("/cards/{card_id}/comments")
def list_comments(
    card_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """List all comments for a card."""
    return ListComments(conn).execute(user_id, card_id)


@router.post("/cards/{card_id}/comments", status_code=201)
def create_comment(
    card_id: int,
    body: CommentCreateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Create a new comment on a card."""
    return CreateComment(conn).execute(user_id, card_id, body.content)


@router.put("/comments/{comment_id}")
def update_comment(
    comment_id: int,
    body: CommentUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Update a comment. Only the author can update."""
    return UpdateComment(conn).execute(user_id, comment_id, body.content)


@router.delete("/comments/{comment_id}")
def delete_comment(
    comment_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Delete a comment. Only the author can delete."""
    return DeleteComment(conn).execute(user_id, comment_id)
