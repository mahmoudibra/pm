import sqlite3

from fastapi import Cookie, Depends

from auth import get_user_id
from db import get_db


def get_connection():
    """FastAPI dependency that provides a database connection and ensures cleanup."""
    conn = get_db()
    try:
        yield conn
    finally:
        conn.close()


def get_current_user_id(session_id: str = Cookie(default=None)) -> int:
    """FastAPI dependency that extracts and validates the session, returning user_id."""
    return get_user_id(session_id)
