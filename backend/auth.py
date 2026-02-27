import time
from typing import Optional

from fastapi import HTTPException

# In-memory session store: session_id -> (user_id, created_at)
sessions: dict[str, tuple[int, float]] = {}
SESSION_MAX_AGE = 86400  # 24 hours
_MAX_SESSIONS = 10000


def get_user_id(session_id: Optional[str]) -> int:
    """Validate session cookie and return user_id. Raises 401 if invalid or expired."""
    if not session_id or session_id not in sessions:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user_id, created_at = sessions[session_id]
    if time.time() - created_at > SESSION_MAX_AGE:
        del sessions[session_id]
        raise HTTPException(status_code=401, detail="Session expired")
    return user_id


def cleanup_expired_sessions() -> None:
    """Remove expired sessions. Called periodically to prevent memory leaks."""
    now = time.time()
    expired = [sid for sid, (_, created_at) in sessions.items() if now - created_at > SESSION_MAX_AGE]
    for sid in expired:
        del sessions[sid]
