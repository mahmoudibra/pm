import sqlite3

from fastapi import APIRouter, Cookie, Depends, Response
from pydantic import BaseModel

from deps import get_connection
from usecases.auth import RegisterUser, LoginUser, LogoutUser, GetCurrentUser

router = APIRouter(prefix="/api", tags=["auth"])


class AuthRequest(BaseModel):
    username: str
    password: str


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/register", status_code=201)
def register(body: AuthRequest, conn: sqlite3.Connection = Depends(get_connection)):
    return RegisterUser(conn).execute(body.username, body.password)


@router.post("/login")
def login(body: AuthRequest, response: Response, conn: sqlite3.Connection = Depends(get_connection)):
    return LoginUser(conn).execute(body.username, body.password, response)


@router.post("/logout")
def logout(response: Response, session_id: str = Cookie(default=None)):
    return LogoutUser().execute(session_id, response)


@router.get("/me")
def me(session_id: str = Cookie(default=None), conn: sqlite3.Connection = Depends(get_connection)):
    return GetCurrentUser(conn).execute(session_id)
