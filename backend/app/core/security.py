"""Authentication, password hashing, JWT utilities, and FastAPI auth dependencies."""

import time
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import settings
from app.services import daeroom

bearer_scheme = HTTPBearer(auto_error=False)

USER_SAFE_COLUMNS = (
    "id, email, full_name, nim, major_id, campus, class_type, semester, "
    "bio, avatar_path, hobbies, active_modes, is_verified, role, reliability_score, created_at"
)


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    if not plain_password or not hashed_password:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except ValueError:
        return False


def create_access_token(
    user_id: str,
    role: str = "student",
    is_verified: bool = False,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed JWT Bearer token for REST API and WebSocket auth."""
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    )
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "user_id": str(user_id),
        "role": role,
        "is_verified": bool(is_verified),
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT Bearer token, raising HTTP 401 on failure."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
        )
        user_id = payload.get("sub") or payload.get("user_id")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token tidak valid: identitas pengguna tidak ditemukan.",
            )
        return payload
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak valid atau sudah kedaluwarsa.",
        ) from exc


def decode_ws_token(token: str | None) -> dict[str, Any] | None:
    """Decode a WebSocket query token without raising HTTPException. Returns None if invalid."""
    if not token:
        return None
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
        )
        user_id = payload.get("sub") or payload.get("user_id")
        if not user_id:
            return None
        return payload
    except JWTError:
        return None


_USER_CACHE_TTL_SECONDS = 30.0
_USER_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}


def invalidate_user_cache(user_id: str | None = None) -> None:
    """Clear cached user profile entry (or entire cache if user_id is None)."""
    if user_id is None:
        _USER_CACHE.clear()
        return
    _USER_CACHE.pop(str(user_id), None)


async def fetch_user_by_id(user_id: str) -> dict[str, Any] | None:
    """Fetch a user's safe profile columns from db_unpampride by UUID with short TTL cache."""
    key = str(user_id)
    now = time.monotonic()
    cached = _USER_CACHE.get(key)
    if cached is not None:
        expires_at, user_data = cached
        if now < expires_at:
            return dict(user_data)
        _USER_CACHE.pop(key, None)

    rows = await daeroom.query_db(
        f"SELECT {USER_SAFE_COLUMNS} FROM users WHERE id = $1 LIMIT 1",
        [key],
    )
    if not rows:
        return None
    _USER_CACHE[key] = (now + _USER_CACHE_TTL_SECONDS, dict(rows[0]))
    return rows[0]


async def get_user_from_ws_token(token: str | None) -> dict[str, Any] | None:
    """Resolve an authenticated user dict from a WebSocket ?token=<jwt> query param."""
    payload = decode_ws_token(token)
    if not payload:
        return None
    user_id = payload.get("sub") or payload.get("user_id")
    if not user_id:
        return None
    return await fetch_user_by_id(str(user_id))


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any]:
    """FastAPI dependency that authenticates Bearer JWT and loads the current user."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Autentikasi diperlukan. Sertakan Bearer token.",
        )
    payload = decode_access_token(credentials.credentials)
    user_id = payload.get("sub") or payload.get("user_id")
    user = await fetch_user_by_id(str(user_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Pengguna tidak ditemukan.",
        )
    return user


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict[str, Any] | None:
    """FastAPI dependency returning the authenticated user or None if unauthenticated."""
    if credentials is None or not credentials.credentials:
        return None
    payload = decode_ws_token(credentials.credentials)
    if not payload:
        return None
    user_id = payload.get("sub") or payload.get("user_id")
    if not user_id:
        return None
    return await fetch_user_by_id(str(user_id))


async def require_admin(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """FastAPI dependency restricting access strictly to mitra_admin accounts."""
    if current_user.get("role") != "mitra_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak. Endpoint ini khusus Mitra Admin.",
        )
    return current_user
