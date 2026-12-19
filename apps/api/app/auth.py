from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import JWT_ALG, JWT_SECRET, JWT_TTL_HOURS
from .db import db

bearer = HTTPBearer(auto_error=False)


def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode()[:72], bcrypt.gensalt()).decode()


def check_pw(pw: str, h: str) -> bool:
    return bcrypt.checkpw(pw.encode()[:72], h.encode())


def make_token(uid: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=JWT_TTL_HOURS)
    return jwt.encode({"sub": str(uid), "exp": exp}, JWT_SECRET, algorithm=JWT_ALG)


def current_user(cred: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not cred:
        raise HTTPException(401, "Missing token")
    try:
        uid = int(jwt.decode(cred.credentials, JWT_SECRET, algorithms=[JWT_ALG])["sub"])
    except Exception:
        raise HTTPException(401, "Invalid token")
    with db() as c:
        row = c.execute("SELECT id,email,full_name FROM users WHERE id=?", (uid,)).fetchone()
    if not row:
        raise HTTPException(401, "User not found")
    return dict(row)
