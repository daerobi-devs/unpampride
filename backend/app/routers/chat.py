"""Real-time chat REST endpoints, Daeroom S3 image upload, and FastAPI WebSocket handler."""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from typing import Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)

from app.core.security import get_current_user, get_user_from_ws_token
from app.routers.discovery import is_blocked_between
from app.schemas.models import MessageCreate
from app.services import daeroom, push
from app.ws.manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_FILE_BYTES = 15 * 1024 * 1024  # 15 MB
ALLOWED_IMAGE_MIMES: dict[str, str] = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
ALLOWED_DOC_EXTENSIONS: dict[str, str] = {
    "pdf": "application/pdf",
    "doc": "application/msword",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "ppt": "application/vnd.ms-powerpoint",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "xls": "application/vnd.ms-excel",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "txt": "text/plain",
    "csv": "text/csv",
    "zip": "application/zip",
    "rar": "application/x-rar-compressed",
}


def detect_doc_extension(filename: str, file_bytes: bytes) -> str | None:
    """Validate allowed safe document extensions and basic magic bytes for PDF/ZIP."""
    if not file_bytes or len(file_bytes) > MAX_FILE_BYTES:
        return None
    base = (filename or "").strip().lower()
    if "." not in base:
        return None
    ext = base.rsplit(".", 1)[-1]
    if ext not in ALLOWED_DOC_EXTENSIONS:
        return None
    if ext == "pdf" and not file_bytes.startswith(b"%PDF"):
        return None
    if ext in {"zip", "docx", "pptx", "xlsx"} and not file_bytes.startswith(b"PK"):
        return None
    return ext


def detect_image_extension(file_bytes: bytes, content_type: str | None) -> str | None:
    """Validate allowed image MIME type and verify magic header bytes."""
    if not file_bytes or len(file_bytes) > MAX_IMAGE_BYTES:
        return None
    mime = (content_type or "").split(";")[0].strip().lower()
    if mime not in ALLOWED_IMAGE_MIMES:
        return None

    # Verify magic bytes so non-image payloads cannot spoof Content-Type
    if file_bytes.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
        return "webp"
    return None


async def verify_room_access(
    room_id: str,
    user_id: str,
    *,
    enforce_unblocked: bool = True,
) -> dict[str, Any]:
    """Verify user is a member of room_id and (for direct rooms) not blocked by the peer."""
    row = await daeroom.query_one(
        """
        SELECT r.id, r.type, r.title, r.description, r.campus, r.max_members, r.status,
               rm.member_role, rm.role_label
        FROM rooms r
        JOIN room_members rm ON rm.room_id = r.id
        WHERE r.id = $1::UUID AND rm.user_id = $2::UUID
        LIMIT 1
        """,
        [room_id, str(user_id)],
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kamu bukan anggota ruang obrolan ini.",
        )

    if enforce_unblocked and row["type"] == "direct":
        other = await daeroom.query_one(
            """
            SELECT user_id FROM room_members
            WHERE room_id = $1::UUID AND user_id <> $2::UUID
            LIMIT 1
            """,
            [room_id, str(user_id)],
        )
        if other and await is_blocked_between(str(user_id), str(other["user_id"])):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Obrolan ini tidak dapat diakses karena salah satu pengguna memblokir.",
            )

    return row


def _format_message(row: dict[str, Any]) -> dict[str, Any]:
    img_path = row.get("image_path")
    av = row.get("sender_avatar_path")
    sender_avatar_url = (
        av
        if isinstance(av, str) and av.startswith(("http", "/"))
        else daeroom.build_media_url(av, width=96, quality=80)
        if av
        else ""
    )
    return {
        "id": str(row["id"]),
        "room_id": str(row["room_id"]),
        "sender_id": str(row["sender_id"]) if row.get("sender_id") else None,
        "sender_name": row.get("sender_name") or ("Sistem UNPAM PRIDE" if not row.get("sender_id") else "Mahasiswa UNPAM"),
        "sender_avatar_url": sender_avatar_url,
        "sender_verified": bool(row.get("sender_is_verified", False)),
        "sender_is_verified": bool(row.get("sender_is_verified", False)),
        "message_type": row["message_type"],
        "content": row.get("content") or "",
        "image_path": img_path,
        "image_url": (
            daeroom.get_public_url(img_path)
            if img_path and row.get("message_type") == "file"
            else daeroom.build_media_url(img_path, width=800, quality=80)
            if img_path
            else ""
        ),
        "created_at": str(row["created_at"]),
    }


@router.get("/api/rooms")
async def list_my_rooms(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return all rooms the user belongs to with last message, members preview, and type grouping."""
    user_id = str(current_user["id"])

    rooms = await daeroom.query_db(
        """
        SELECT
            r.id, r.type, r.title, r.description, r.campus, r.max_members,
            r.join_policy, r.status, r.created_by, r.created_at,
            rm.member_role, rm.role_label, rm.joined_at,
            lm.id AS last_message_id,
            lm.message_type AS last_message_type,
            lm.content AS last_message_content,
            lm.image_path AS last_message_image_path,
            lm.created_at AS last_message_at,
            lu.full_name AS last_message_sender_name
        FROM room_members rm
        JOIN rooms r ON r.id = rm.room_id
        LEFT JOIN LATERAL (
            SELECT m.id, m.sender_id, m.message_type, m.content, m.image_path, m.created_at
            FROM messages m
            WHERE m.room_id = r.id
            ORDER BY m.created_at DESC
            LIMIT 1
        ) lm ON TRUE
        LEFT JOIN users lu ON lu.id = lm.sender_id
        WHERE rm.user_id = $1::UUID
        ORDER BY COALESCE(lm.created_at, r.created_at) DESC
        """,
        [user_id],
    )

    if not rooms:
        return {
            "rooms": [],
            "grouped": {"direct": [], "study_pod": [], "project_team": []},
        }

    room_ids = [str(r["id"]) for r in rooms]
    mem_rows, blocked_rows = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                rm.room_id, rm.user_id, rm.role_label, rm.member_role,
                u.full_name, u.is_verified, u.campus, u.avatar_path,
                m.name AS major_name, f.code AS faculty_code
            FROM room_members rm
            JOIN users u ON u.id = rm.user_id
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE rm.room_id = ANY($1::UUID[])
            ORDER BY (rm.member_role = 'owner') DESC, rm.joined_at ASC
            """,
            [room_ids],
        ),
        daeroom.query_db(
            """
            SELECT blocked_id AS other_id FROM user_blocks WHERE blocker_id = $1::UUID
            UNION
            SELECT blocker_id AS other_id FROM user_blocks WHERE blocked_id = $1::UUID
            """,
            [user_id],
        ),
    )
    members_by_room: dict[str, list[dict[str, Any]]] = {}
    for row in mem_rows:
        av = row.get("avatar_path")
        av_url = (
            av
            if isinstance(av, str) and av.startswith(("http", "/"))
            else daeroom.build_media_url(av, width=128, quality=80)
            if av
            else ""
        )
        members_by_room.setdefault(str(row["room_id"]), []).append(
            {
                "user_id": str(row["user_id"]),
                "full_name": row["full_name"],
                "role_label": row.get("role_label") or "Anggota",
                "member_role": row.get("member_role") or "member",
                "is_verified": bool(row.get("is_verified", False)),
                "campus": row.get("campus"),
                "major_name": row.get("major_name"),
                "faculty_code": row.get("faculty_code"),
                "avatar_url": av_url,
            }
        )

    blocked_set = {str(b["other_id"]) for b in blocked_rows if b.get("other_id")}

    formatted: list[dict[str, Any]] = []
    grouped: dict[str, list[dict[str, Any]]] = {
        "direct": [],
        "study_pod": [],
        "project_team": [],
    }

    for r in rooms:
        rid = str(r["id"])
        members = members_by_room.get(rid, [])
        other_user = None
        is_blocked = False
        display_title = r["title"]
        if r["type"] == "direct":
            for m in members:
                if m["user_id"] != user_id:
                    other_user = m
                    display_title = m["full_name"]
                    is_blocked = m["user_id"] in blocked_set
                    break

        last_msg = (
            {
                "id": str(r["last_message_id"]),
                "message_type": r["last_message_type"],
                "content": r.get("last_message_content") or "",
                "image_url": daeroom.build_media_url(r["last_message_image_path"], width=400, quality=75)
                if r.get("last_message_image_path")
                else "",
                "sender_name": r.get("last_message_sender_name") or "Sistem UNPAM PRIDE",
                "created_at": str(r["last_message_at"]),
            }
            if r.get("last_message_id")
            else None
        )

        item = {
            "id": rid,
            "type": r["type"],
            "title": r["title"],
            "display_title": display_title,
            "description": r.get("description") or "",
            "campus": r.get("campus") or "Online",
            "max_members": int(r.get("max_members") or 2),
            "status": r["status"],
            "my_member_role": r["member_role"],
            "my_role_label": r["role_label"],
            "member_count": len(members),
            "members": members,
            "other_user": other_user,
            "is_blocked": is_blocked,
            "last_message": last_msg,
            "created_at": str(r["created_at"]),
        }
        formatted.append(item)
        if r["type"] in grouped:
            grouped[r["type"]].append(item)

    return {"rooms": formatted, "grouped": grouped}


@router.get("/api/rooms/{room_id}/messages")
async def list_room_messages(
    room_id: str,
    limit: int = Query(default=100, ge=1, le=200),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return chronological messages for a room after verifying membership."""
    user_id = str(current_user["id"])
    room_info = await verify_room_access(room_id, user_id, enforce_unblocked=False)

    is_blocked = False
    if room_info["type"] == "direct":
        other = await daeroom.query_one(
            "SELECT user_id FROM room_members WHERE room_id = $1::UUID AND user_id <> $2::UUID LIMIT 1",
            [room_id, user_id],
        )
        if other:
            is_blocked = await is_blocked_between(user_id, str(other["user_id"]))

    rows, members = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                sub.id, sub.room_id, sub.sender_id, sub.message_type, sub.content,
                sub.image_path, sub.created_at,
                u.full_name AS sender_name, u.avatar_path AS sender_avatar_path,
                u.is_verified AS sender_is_verified
            FROM (
                SELECT id, room_id, sender_id, message_type, content, image_path, created_at
                FROM messages
                WHERE room_id = $1::UUID
                ORDER BY created_at DESC
                LIMIT $2
            ) sub
            LEFT JOIN users u ON u.id = sub.sender_id
            ORDER BY sub.created_at ASC
            """,
            [room_id, int(limit)],
        ),
        daeroom.query_db(
            """
            SELECT
                rm.user_id, rm.role_label, rm.member_role,
                u.full_name, u.is_verified, u.campus, u.avatar_path,
                m.name AS major_name, f.code AS faculty_code
            FROM room_members rm
            JOIN users u ON u.id = rm.user_id
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE rm.room_id = $1::UUID
            ORDER BY (rm.member_role = 'owner') DESC, rm.joined_at ASC
            """,
            [room_id],
        ),
    )
    members_out = [
        {
            "user_id": str(m["user_id"]),
            "full_name": m["full_name"],
            "role_label": m.get("role_label") or "Anggota",
            "member_role": m.get("member_role") or "member",
            "is_verified": bool(m.get("is_verified", False)),
            "campus": m.get("campus"),
            "major_name": m.get("major_name"),
            "faculty_code": m.get("faculty_code"),
            "avatar_url": (
                m["avatar_path"]
                if isinstance(m.get("avatar_path"), str) and m["avatar_path"].startswith(("http", "/"))
                else daeroom.build_media_url(m.get("avatar_path"), width=128, quality=80)
                if m.get("avatar_path")
                else ""
            ),
        }
        for m in members
    ]

    return {
        "room": {
            "id": str(room_info["id"]),
            "type": room_info["type"],
            "title": room_info["title"],
            "description": room_info.get("description") or "",
            "campus": room_info.get("campus") or "Online",
            "max_members": int(room_info.get("max_members") or 2),
            "status": room_info["status"],
            "is_blocked": is_blocked,
        },
        "members": members_out,
        "messages": [_format_message(r) for r in rows],
    }


async def _insert_text_message(room_id: str, sender: dict[str, Any], content: str) -> dict[str, Any]:
    row = await daeroom.query_one(
        """
        INSERT INTO messages (room_id, sender_id, message_type, content)
        VALUES ($1::UUID, $2::UUID, 'text', $3)
        RETURNING id, room_id, sender_id, message_type, content, image_path, created_at
        """,
        [room_id, str(sender["id"]), content.strip()],
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal menyimpan pesan.",
        )
    row["sender_name"] = sender.get("full_name")
    row["sender_avatar_path"] = sender.get("avatar_path")
    row["sender_is_verified"] = sender.get("is_verified", False)
    return _format_message(row)


@router.post("/api/rooms/{room_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_room_message(
    room_id: str,
    body: MessageCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Persist a text message in a room and broadcast to WebSocket subscribers."""
    user_id = str(current_user["id"])
    await verify_room_access(room_id, user_id, enforce_unblocked=True)

    text = body.content.strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesan tidak boleh kosong.",
        )

    msg_payload = await _insert_text_message(room_id, current_user, text)
    await ws_manager.broadcast_to_room(
        room_id,
        {"event": "message", "message": msg_payload},
    )
    online = await ws_manager.get_online_users(room_id)
    asyncio.create_task(
        push.notify_room_message(
            room_id=room_id,
            sender_id=user_id,
            sender_name=current_user.get("full_name") or "Mahasiswa UNPAM",
            message_type="text",
            content=text,
            online_user_ids=online,
        )
    )
    return msg_payload


@router.post("/api/rooms/{room_id}/upload-image", status_code=status.HTTP_201_CREATED)
async def upload_chat_image(
    room_id: str,
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Validate JPG/PNG/WebP <= 5MB, upload to unpampride-assets/chat/{room_id}/{uuid}.{ext}, save & broadcast."""
    user_id = str(current_user["id"])
    await verify_room_access(room_id, user_id, enforce_unblocked=True)

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berkas gambar kosong.",
        )
    if len(file_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Ukuran gambar maksimal 5 MB.",
        )

    ext = detect_image_extension(file_bytes, file.content_type)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP yang valid.",
        )

    object_name = f"{uuid.uuid4().hex}.{ext}"
    custom_path = f"chat/{room_id}/{object_name}"
    uploaded = await daeroom.upload_file(
        file_bytes=file_bytes,
        filename=object_name,
        content_type=file.content_type or f"image/{ext}",
        custom_path=custom_path,
    )

    stored_path = uploaded["path"]
    row = await daeroom.query_one(
        """
        INSERT INTO messages (room_id, sender_id, message_type, content, image_path)
        VALUES ($1::UUID, $2::UUID, 'image', $3, $4)
        RETURNING id, room_id, sender_id, message_type, content, image_path, created_at
        """,
        [room_id, user_id, caption.strip(), stored_path],
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal menyimpan pesan gambar.",
        )

    row["sender_name"] = current_user.get("full_name")
    row["sender_avatar_path"] = current_user.get("avatar_path")
    row["sender_is_verified"] = current_user.get("is_verified", False)
    msg_payload = _format_message(row)

    await ws_manager.broadcast_to_room(
        room_id,
        {"event": "message", "message": msg_payload},
    )
    online = await ws_manager.get_online_users(room_id)
    asyncio.create_task(
        push.notify_room_message(
            room_id=room_id,
            sender_id=user_id,
            sender_name=current_user.get("full_name") or "Mahasiswa UNPAM",
            message_type="image",
            content=caption.strip(),
            online_user_ids=online,
        )
    )
    return msg_payload


@router.post("/api/rooms/{room_id}/upload-file", status_code=status.HTTP_201_CREATED)
async def upload_chat_file(
    room_id: str,
    file: UploadFile = File(...),
    caption: str = Form(default=""),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Validate safe document <= 15MB (PDF/DOCX/PPTX/XLSX/TXT/CSV/ZIP/RAR), upload to S3, save & broadcast."""
    user_id = str(current_user["id"])
    await verify_room_access(room_id, user_id, enforce_unblocked=True)

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berkas dokumen kosong.",
        )
    if len(file_bytes) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Ukuran file maksimal 15 MB.",
        )

    raw_name = (file.filename or "dokumen").strip()
    ext = detect_doc_extension(raw_name, file_bytes)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format file tidak didukung. Gunakan PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, CSV, ZIP, atau RAR.",
        )

    safe_display_name = raw_name.replace("/", "_").replace("\\", "_")[:120]
    object_name = f"{uuid.uuid4().hex}.{ext}"
    custom_path = f"chat-files/{room_id}/{object_name}"
    uploaded = await daeroom.upload_file(
        file_bytes=file_bytes,
        filename=object_name,
        content_type=ALLOWED_DOC_EXTENSIONS[ext],
        custom_path=custom_path,
    )

    stored_path = uploaded["path"]
    payload_content = json.dumps(
        {
            "filename": safe_display_name,
            "size": len(file_bytes),
            "ext": ext,
            "caption": caption.strip(),
        }
    )
    row = await daeroom.query_one(
        """
        INSERT INTO messages (room_id, sender_id, message_type, content, image_path)
        VALUES ($1::UUID, $2::UUID, 'file', $3, $4)
        RETURNING id, room_id, sender_id, message_type, content, image_path, created_at
        """,
        [room_id, user_id, payload_content, stored_path],
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal menyimpan pesan dokumen.",
        )

    row["sender_name"] = current_user.get("full_name")
    row["sender_avatar_path"] = current_user.get("avatar_path")
    row["sender_is_verified"] = current_user.get("is_verified", False)
    msg_payload = _format_message(row)

    await ws_manager.broadcast_to_room(
        room_id,
        {"event": "message", "message": msg_payload},
    )
    online = await ws_manager.get_online_users(room_id)
    asyncio.create_task(
        push.notify_room_message(
            room_id=room_id,
            sender_id=user_id,
            sender_name=current_user.get("full_name") or "Mahasiswa UNPAM",
            message_type="file",
            content=payload_content,
            online_user_ids=online,
        )
    )
    return msg_payload


@router.delete("/api/rooms/{room_id}/messages/{message_id}")
async def delete_room_message(
    room_id: str,
    message_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Delete a user's own text/image message in a room, purge S3 image if any, and broadcast via WS."""
    user_id = str(current_user["id"])
    await verify_room_access(room_id, user_id, enforce_unblocked=True)

    target = await daeroom.query_one(
        """
        SELECT id, sender_id, message_type, image_path
        FROM messages
        WHERE id = $1::UUID AND room_id = $2::UUID
        LIMIT 1
        """,
        [message_id, room_id],
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pesan tidak ditemukan.",
        )
    if target.get("message_type") not in {"text", "image"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pesan sistem tidak dapat dihapus.",
        )
    if str(target.get("sender_id") or "") != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kamu hanya dapat menghapus pesan yang kamu kirim sendiri.",
        )

    deleted = await daeroom.query_one(
        """
        DELETE FROM messages
        WHERE id = $1::UUID AND room_id = $2::UUID AND sender_id = $3::UUID
        RETURNING id, image_path
        """,
        [message_id, room_id, user_id],
    )
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pesan sudah dihapus sebelumnya.",
        )

    img_path = deleted.get("image_path")
    if img_path:
        await daeroom.delete_file(img_path)

    await ws_manager.broadcast_to_room(
        room_id,
        {
            "event": "message_deleted",
            "room_id": room_id,
            "message_id": str(deleted["id"]),
        },
    )
    return {
        "deleted": True,
        "room_id": room_id,
        "message_id": str(deleted["id"]),
    }


@router.websocket("/ws/rooms/{room_id}")
async def websocket_room_chat(
    websocket: WebSocket,
    room_id: str,
    token: str | None = Query(default=None),
) -> None:
    """Real-time WebSocket endpoint authenticated via ?token=<jwt> and room membership."""
    user = await get_user_from_ws_token(token)
    if not user:
        await websocket.close(code=4001)
        return

    user_id = str(user["id"])
    try:
        await verify_room_access(room_id, user_id, enforce_unblocked=True)
    except HTTPException:
        await websocket.close(code=4003)
        return

    await ws_manager.connect(room_id, websocket, user_id)
    try:
        online = await ws_manager.get_online_users(room_id)
        await websocket.send_json(
            {
                "event": "connected",
                "room_id": room_id,
                "user_id": user_id,
                "online_users": online,
            }
        )

        while True:
            data = await websocket.receive_json()
            if not isinstance(data, dict):
                continue

            msg_type = str(data.get("type") or "message").strip().lower()
            if msg_type == "ping":
                await websocket.send_json({"event": "pong"})
                continue

            if msg_type == "typing":
                await ws_manager.broadcast_to_room(
                    room_id,
                    {
                        "event": "typing",
                        "room_id": room_id,
                        "user_id": user_id,
                        "full_name": user.get("full_name") or "Mahasiswa UNPAM",
                        "is_typing": bool(data.get("is_typing", True)),
                    },
                )
                continue

            content = str(data.get("content") or "").strip()
            if not content:
                continue
            if len(content) > 4000:
                await websocket.send_json(
                    {"event": "error", "detail": "Pesan melebihi batas 4000 karakter."}
                )
                continue

            try:
                await verify_room_access(room_id, user_id, enforce_unblocked=True)
            except HTTPException:
                await websocket.send_json(
                    {"event": "error", "detail": "Akses ruang obrolan dibatasi."}
                )
                await websocket.close(code=4003)
                return

            msg_payload = await _insert_text_message(room_id, user, content)
            await ws_manager.broadcast_to_room(
                room_id,
                {"event": "message", "message": msg_payload},
            )
            online = await ws_manager.get_online_users(room_id)
            asyncio.create_task(
                push.notify_room_message(
                    room_id=room_id,
                    sender_id=user_id,
                    sender_name=user.get("full_name") or "Mahasiswa UNPAM",
                    message_type="text",
                    content=content,
                    online_user_ids=online,
                )
            )
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        logger.debug("WebSocket error in room %s for user %s: %s", room_id, user_id, exc)
    finally:
        await ws_manager.disconnect(room_id, websocket)
