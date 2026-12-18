"""REST endpoints for PWA Web Push subscription management."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import get_current_user
from app.services import daeroom, push

router = APIRouter(tags=["push"])


class PushKeys(BaseModel):
    p256dh: str = Field(min_length=10, max_length=300)
    auth: str = Field(min_length=6, max_length=120)


class PushSubscribeRequest(BaseModel):
    endpoint: str = Field(min_length=10, max_length=1500)
    keys: PushKeys


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(min_length=10, max_length=1500)


@router.get("/api/push/vapid-public-key")
async def get_vapid_public_key() -> dict[str, Any]:
    """Return public VAPID key so frontend can subscribe without build-time env."""
    return {
        "enabled": push.is_push_configured(),
        "public_key": settings.VAPID_PUBLIC_KEY if push.is_push_configured() else "",
    }


@router.post("/api/push/subscribe", status_code=status.HTTP_201_CREATED)
async def subscribe_push(
    body: PushSubscribeRequest,
    request: Request,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Register or refresh a browser/PWA push subscription for the signed-in user."""
    if not body.endpoint.startswith("https://"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Endpoint notifikasi harus menggunakan HTTPS.",
        )

    user_id = str(current_user["id"])
    user_agent = (request.headers.get("user-agent") or "")[:300]

    await daeroom.query_one(
        """
        INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
        VALUES ($1::UUID, $2, $3, $4, $5)
        ON CONFLICT (endpoint) DO UPDATE
        SET user_id = EXCLUDED.user_id,
            p256dh = EXCLUDED.p256dh,
            auth = EXCLUDED.auth,
            user_agent = EXCLUDED.user_agent
        RETURNING id
        """,
        [user_id, body.endpoint, body.keys.p256dh, body.keys.auth, user_agent],
    )
    return {"subscribed": True}


@router.post("/api/push/unsubscribe")
async def unsubscribe_push(
    body: PushUnsubscribeRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Remove a push subscription belonging to the signed-in user."""
    user_id = str(current_user["id"])
    await daeroom.query_db(
        """
        DELETE FROM push_subscriptions
        WHERE endpoint = $1 AND user_id = $2::UUID
        """,
        [body.endpoint, user_id],
    )
    return {"subscribed": False}
