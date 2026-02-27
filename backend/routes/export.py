import sqlite3

from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from deps import get_connection, get_current_user_id
from usecases.export import ExportBoard, ImportBoard
import json

router = APIRouter(prefix="/api", tags=["export"])


class ImportRequest(BaseModel):
    board_data: dict


@router.get("/boards/{board_id}/export")
def export_board(
    board_id: int,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Export board as JSON."""
    data = ExportBoard(conn).execute(user_id, board_id)
    return JSONResponse(content=data, headers={
        "Content-Disposition": f'attachment; filename="board_{board_id}_export.json"'
    })


@router.post("/boards/import", status_code=201)
def import_board(
    body: ImportRequest,
    user_id: int = Depends(get_current_user_id),
    conn: sqlite3.Connection = Depends(get_connection)
):
    """Import board from JSON."""
    return ImportBoard(conn).execute(user_id, body.board_data)
