"""Non-blocking Web Push delivery helper using pywebpush and VAPID keys."""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from app.core.config import settings
from app.services import daeroom

logger = logging.getLogger(__name__)


def is_push_configured() -> bool:
    return bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY)


def _send_single_sync(sub: dict[str, Any], payload_json: str) -> str:
    """Send one Web Push notification synchronously (executed in worker thread).

    Returns 'ok', 'gone' (should delete subscription), or 'error'.
    """
    from pywebpush import WebPushException, webpush

    subscription_info = {
        "endpoint": sub["endpoint"],
        "keys": {
            "p256dh": sub["p256dh"],
            "auth": sub["auth"],
        },
    }
    try:
        webpush(
            subscription_info=subscription_info,
            data=payload_json,
            vapid_private_key=settings.VAPID_PRIVATE_KEY,
            vapid_claims={"sub": settings.VAPID_SUBJECT or "mailto:admin@unpampride.id"},
            ttl=86400,
        )
        return "ok"
    except WebPushException as exc:
        status_code = getattr(getattr(exc, "response", None), "status_code", None)
        if status_code in (404, 410):
            return "gone"
        logger.warning("WebPush failed (status=%s): %s", status_code, exc)
        return "error"
    except Exception as exc:
        logger.warning("WebPush unexpected error: %s", exc)
        return "error"


async def send_push_to_users(
    user_ids: list[str],
    *,
    title: str,
    body: str,
    url: str = "/messages",
    tag: str | None = None,
) -> None:
    """Deliver Web Push notification to all registered devices of the target user IDs.

    Automatically removes expired (404/410) device subscriptions.
    Safe to fire via asyncio.create_task().
    """
    clean_ids = list({str(uid) for uid in user_ids if uid})
    if not clean_ids or not is_push_configured():
        return

    try:
        subs = await daeroom.query_db(
            """
            SELECT id, endpoint, p256dh, auth
            FROM push_subscriptions
            WHERE user_id = ANY($1::UUID[])
            """,
            [clean_ids],
        )
    except Exception as exc:
        logger.warning("Failed to load push subscriptions: %s", exc)
        return

    if not subs:
        return

    payload_json = json.dumps(
        {
            "title": title[:80],
            "body": body[:180],
            "url": url,
            "tag": tag or url,
        }
    )

    gone_ids: list[str] = []
    for sub in subs:
        result = await asyncio.to_thread(_send_single_sync, sub, payload_json)
        if result == "gone":
            gone_ids.append(str(sub["id"]))

    if gone_ids:
        try:
            await daeroom.query_db(
                "DELETE FROM push_subscriptions WHERE id = ANY($1::UUID[])",
                [gone_ids],
            )
        except Exception as exc:
            logger.warning("Failed to clean stale push subscriptions: %s", exc)


async def notify_room_message(
    room_id: str,
    sender_id: str,
    sender_name: str,
    message_type: str,
    content: str,
    online_user_ids: set[str] | list[str] | None = None,
) -> None:
    """Notify offline room members when a new chat message arrives."""
    if not is_push_configured():
        return

    try:
        members = await daeroom.query_db(
            """
            SELECT rm.user_id, r.title, r.type
            FROM room_members rm
            JOIN rooms r ON r.id = rm.room_id
            WHERE rm.room_id = $1::UUID
            """,
            [room_id],
        )
    except Exception as exc:
        logger.warning("Failed to query room members for push: %s", exc)
        return

    online_set = {str(u) for u in (online_user_ids or set())}
    targets = [
        str(m["user_id"])
        for m in members
        if str(m["user_id"]) != str(sender_id) and str(m["user_id"]) not in online_set
    ]
    if not targets:
        return

    room_title = members[0].get("title") or "UNPAM PRIDE"
    room_type = members[0].get("type") or "direct"
    title = sender_name if room_type == "direct" else f"{room_title}"

    if message_type == "image":
        preview = f"{sender_name}: Mengirim foto" if room_type != "direct" else "Mengirim foto"
    elif message_type == "file":
        filename = "dokumen"
        try:
            meta = json.loads(content or "{}")
            if isinstance(meta, dict) and meta.get("filename"):
                filename = str(meta["filename"])
        except Exception:
            pass
        preview = (
            f"{sender_name}: Mengirim file {filename}"
            if room_type != "direct"
            else f"Mengirim file {filename}"
        )
    else:
        clean_text = (content or "").strip()
        if clean_text.startswith("> ") and "\n" in clean_text:
            clean_text = clean_text.split("\n", 1)[1].strip()
        preview = f"{sender_name}: {clean_text}" if room_type != "direct" else clean_text

    await send_push_to_users(
        targets,
        title=title,
        body=preview or "Pesan baru",
        url=f"/messages?room={room_id}",
        tag=f"room-{room_id}",
    )
