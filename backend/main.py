import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from auth import cleanup_expired_sessions
from db import get_db, init_db
from routes import auth, board, boards, comments, tags, activity, search, export, stats, bulk
from routes import ai as ai_routes

STATIC_DIR = Path(__file__).parent / "static"


@asynccontextmanager
async def lifespan(app):
    conn = get_db()
    try:
        init_db(conn)
    finally:
        conn.close()
    yield


app = FastAPI(lifespan=lifespan)

cors_origins = os.environ.get("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(boards.router)
app.include_router(board.router)
app.include_router(comments.router)
app.include_router(tags.router)
app.include_router(activity.router)
app.include_router(search.router)
app.include_router(export.router)
app.include_router(stats.router)
app.include_router(bulk.router)
app.include_router(ai_routes.router)

# Static file serving (must be last -- catch-all route)
if STATIC_DIR.is_dir():
    app.mount("/_next", StaticFiles(directory=STATIC_DIR / "_next"), name="next_assets")

    @app.get("/{full_path:path}")
    def serve_frontend(request: Request, full_path: str):
        file_path = (STATIC_DIR / full_path).resolve()
        if not file_path.is_relative_to(STATIC_DIR.resolve()):
            raise HTTPException(status_code=403, detail="Forbidden")
        if full_path and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(STATIC_DIR / "index.html")
