import logging
import secrets
import sqlite3
import time

from fastapi import HTTPException, Response

from auth import sessions, get_user_id as validate_session
from db import create_user, verify_password, create_board, seed_board

logger = logging.getLogger(__name__)


class RegisterUser:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, username: str, password: str) -> dict:
        username = username.strip()

        if len(username) < 3 or len(username) > 30:
            raise HTTPException(status_code=400, detail="Username must be 3-30 characters")
        if len(password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

        existing = self.conn.execute("SELECT id FROM users WHERE username = ?", (username,)).fetchone()
        if existing:
            raise HTTPException(status_code=409, detail="Username already taken")

        try:
            user_id = create_user(self.conn, username, password)
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail="Username already taken")

        # Create default board and seed it
        board_id = create_board(self.conn, user_id, "My Board", "Your default board")
        seed_board(self.conn, board_id)
        self.conn.commit()

        logger.info("User registered: %s (user_id=%s, board_id=%s)", username, user_id, board_id)
        return {"username": username}


class LoginUser:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, username: str, password: str, response: Response) -> dict:
        username = username.strip()
        row = self.conn.execute(
            "SELECT id, password FROM users WHERE username = ?", (username,)
        ).fetchone()

        if not row or not verify_password(password, row["password"]):
            raise HTTPException(status_code=401, detail="Invalid username or password")

        session_id = secrets.token_hex(16)
        sessions[session_id] = (row["id"], time.time())
        # secure=False explicitly for MVP running locally over HTTP
        response.set_cookie(key="session_id", value=session_id, httponly=True, samesite="lax", secure=False)
        logger.info("User logged in: %s", username)
        return {"username": username}


class LogoutUser:
    def execute(self, session_id: str | None, response: Response) -> dict:
        if session_id and session_id in sessions:
            del sessions[session_id]
        response.delete_cookie(key="session_id")
        return {"detail": "Logged out"}


class GetCurrentUser:
    def __init__(self, conn: sqlite3.Connection):
        self.conn = conn

    def execute(self, session_id: str | None) -> dict:
        try:
            user_id = validate_session(session_id)
        except HTTPException:
            raise HTTPException(status_code=401, detail="Not authenticated")
        row = self.conn.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="Not authenticated")
        return {"username": row["username"]}
