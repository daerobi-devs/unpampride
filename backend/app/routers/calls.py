"""LiveKit WebRTC voice, video, and screen-share call token & signaling endpoints."""

from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from jose import jwt
from pydantic import BaseModel

from app.core.config import settings
from app.core.security import get_current_user
from app.services import daeroom, push
from app.ws.manager import ws_manager

router = APIRouter(tags=["calls"])

# Lightweight in-memory active call registry so late joiners in group calls
# always see the ongoing call banner (auto-expires stale entries after 6 hours).
_CALL_STALE_SECONDS = 6 * 3600
_ACTIVE_CALLS: dict[str, dict[str, Any]] = {}


def _prune_stale_calls() -> None:
    now = time.time()
    stale = [
        rid
        for rid, info in _ACTIVE_CALLS.items()
        if now - float(info.get("updated_at", 0)) > _CALL_STALE_SECONDS
        or not info.get("participants")
    ]
    for rid in stale:
        _ACTIVE_CALLS.pop(rid, None)


class CallTokenRequest(BaseModel):
    call_type: Literal["audio", "video"] = "audio"
    notify: bool = True


async def _ensure_room_member(room_id: str, user_id: str) -> dict[str, Any]:
    room = await daeroom.query_one(
        """
        SELECT r.id, r.title, r.type
        FROM rooms r
        JOIN room_members rm ON rm.room_id = r.id
        WHERE r.id = $1::UUID AND rm.user_id = $2::UUID
        LIMIT 1
        """,
        [room_id, user_id],
        readonly=True,
    )
    if not room:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kamu bukan anggota ruang chat ini.",
        )
    return room


def _build_livekit_jwt(
    *,
    api_key: str,
    api_secret: str,
    identity: str,
    name: str,
    room_name: str,
    metadata: dict[str, Any] | None = None,
    ttl_seconds: int = 3600,
) -> str:
    now = int(time.time())
    payload: dict[str, Any] = {
        "iss": api_key,
        "sub": identity,
        "nbf": now - 5,
        "exp": now + ttl_seconds,
        "name": name,
        "video": {
            "roomJoin": True,
            "room": room_name,
            "canPublish": True,
            "canSubscribe": True,
            "canPublishData": True,
        },
    }
    if metadata:
        payload["metadata"] = json.dumps(metadata, ensure_ascii=False)
    return jwt.encode(payload, api_secret, algorithm="HS256")


@router.post("/api/rooms/{room_id}/call/token")
async def create_call_token(
    room_id: str,
    body: CallTokenRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Generate a scoped LiveKit JWT token for an authenticated member of a chat room."""
    if not (settings.LIVEKIT_URL and settings.LIVEKIT_API_KEY and settings.LIVEKIT_API_SECRET):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan panggilan LiveKit belum dikonfigurasi di server.",
        )

    user_id = str(current_user["id"])
    room = await _ensure_room_member(room_id, user_id)

    full_name = str(current_user.get("full_name") or "Mahasiswa UNPAM")
    avatar_path = current_user.get("avatar_path") or ""
    livekit_room = f"unpampride-{room_id}"

    token = _build_livekit_jwt(
        api_key=settings.LIVEKIT_API_KEY,
        api_secret=settings.LIVEKIT_API_SECRET,
        identity=user_id,
        name=full_name,
        room_name=livekit_room,
        metadata={"avatar": avatar_path, "room_id": room_id},
    )

    _prune_stale_calls()
    existing_call = _ACTIVE_CALLS.get(room_id)
    is_new_call = existing_call is None
    if existing_call is None:
        existing_call = {
            "call_type": body.call_type,
            "caller": {
                "id": user_id,
                "full_name": full_name,
                "avatar_path": avatar_path,
            },
            "participants": set(),
            "started_at": time.time(),
            "updated_at": time.time(),
        }
        _ACTIVE_CALLS[room_id] = existing_call
    existing_call["participants"].add(user_id)
    existing_call["updated_at"] = time.time()

    if body.notify and is_new_call:
        await ws_manager.broadcast_to_room(
            room_id,
            {
                "event": "call_started",
                "room_id": room_id,
                "call_type": existing_call["call_type"],
                "participant_count": len(existing_call["participants"]),
                "caller": existing_call["caller"],
            },
        )
        try:
            call_label = (
                "panggilan video"
                if existing_call["call_type"] == "video"
                else "panggilan suara"
            )
            online_ids = await ws_manager.get_online_users(room_id)
            asyncio.create_task(
                push.notify_room_message(
                    room_id=room_id,
                    sender_id=user_id,
                    sender_name=full_name,
                    message_type="text",
                    content=f"Memulai {call_label} — klik untuk bergabung",
                    online_user_ids=online_ids,
                )
            )
        except Exception:
            pass
    elif not is_new_call:
        await ws_manager.broadcast_to_room(
            room_id,
            {
                "event": "call_updated",
                "room_id": room_id,
                "call_type": existing_call["call_type"],
                "participant_count": len(existing_call["participants"]),
                "caller": existing_call["caller"],
            },
        )

    return {
        "token": token,
        "url": settings.LIVEKIT_URL,
        "room_name": livekit_room,
        "room_title": room.get("title") or "Ruang Panggilan",
        "call_type": existing_call["call_type"],
        "participant_count": len(existing_call["participants"]),
    }


@router.get("/api/rooms/{room_id}/call/status")
async def get_call_status(
    room_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return active call status so late joiners can immediately hop into ongoing group calls."""
    user_id = str(current_user["id"])
    await _ensure_room_member(room_id, user_id)
    _prune_stale_calls()
    info = _ACTIVE_CALLS.get(room_id)
    if not info:
        return {"active": False, "participant_count": 0}
    return {
        "active": True,
        "call_type": info.get("call_type", "audio"),
        "participant_count": len(info.get("participants", set())),
        "caller": info.get("caller"),
    }


@router.post("/api/rooms/{room_id}/call/end")
async def notify_call_ended(
    room_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Remove leaving user; only broadcast call_ended when the last participant leaves."""
    user_id = str(current_user["id"])
    await _ensure_room_member(room_id, user_id)
    _prune_stale_calls()
    info = _ACTIVE_CALLS.get(room_id)
    if info:
        info["participants"].discard(user_id)
        info["updated_at"] = time.time()
        remaining = len(info["participants"])
        if remaining > 0:
            await ws_manager.broadcast_to_room(
                room_id,
                {
                    "event": "call_updated",
                    "room_id": room_id,
                    "call_type": info.get("call_type", "audio"),
                    "participant_count": remaining,
                    "caller": info.get("caller"),
                },
            )
            return {"ok": True, "active": True, "participant_count": remaining}
        _ACTIVE_CALLS.pop(room_id, None)

    await ws_manager.broadcast_to_room(
        room_id,
        {
            "event": "call_ended",
            "room_id": room_id,
            "ended_by": user_id,
        },
    )
    return {"ok": True, "active": False, "participant_count": 0}
