"""24-hour status notes (Instagram DM style) for active students in Messages."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.services import daeroom

router = APIRouter(tags=["notes"])


class NoteUpsertRequest(BaseModel):
    content: str = Field(..., min_length=1, max_length=80)


class NoteReplyRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=600)


async def _find_or_create_direct_room(user_a: str, user_b: str, title_hint: str) -> str:
    existing = await daeroom.query_one(
        """
        SELECT r.id
        FROM rooms r
        JOIN room_members rm1 ON rm1.room_id = r.id AND rm1.user_id = $1::UUID
        JOIN room_members rm2 ON rm2.room_id = r.id AND rm2.user_id = $2::UUID
        WHERE r.type = 'direct'
        LIMIT 1
        """,
        [user_a, user_b],
        readonly=True,
    )
    if existing:
        return str(existing["id"])

    created = await daeroom.query_one(
        """
        INSERT INTO rooms (type, title, description, campus, max_members, join_policy, created_by, status)
        VALUES ('direct', $1, '', 'Online', 2, 'approval', $2::UUID, 'open')
        RETURNING id
        """,
        [title_hint[:100], user_a],
    )
    room_id = str(created["id"])
    await daeroom.query_db(
        """
        INSERT INTO room_members (room_id, user_id, role_label, member_role)
        VALUES ($1::UUID, $2::UUID, 'Partner', 'owner'), ($1::UUID, $3::UUID, 'Partner', 'member')
        ON CONFLICT (room_id, user_id) DO NOTHING
        """,
        [room_id, user_a, user_b],
    )
    return room_id


@router.get("/api/notes")
async def list_active_notes(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return active 24h status notes, prioritizing the current user first."""
    me_id = str(current_user["id"])
    rows = await daeroom.query_db(
        """
        SELECT
            n.id, n.user_id, n.content, n.created_at, n.expires_at,
            u.full_name, u.avatar_path, u.campus, u.is_verified,
            f.code AS faculty_code,
            m.name AS major_name
        FROM user_notes n
        JOIN users u ON u.id = n.user_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        WHERE n.expires_at > NOW()
        ORDER BY (n.user_id = $1::UUID) DESC, n.created_at DESC
        LIMIT 30
        """,
        [me_id],
        readonly=True,
    )
    return {"notes": rows}


@router.put("/api/notes/me")
async def upsert_my_note(
    body: NoteUpsertRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Create or replace the current user's 24-hour status note."""
    clean = " ".join(body.content.strip().split())
    if not clean or len(clean) > 80:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Catatan harus 1 sampai 80 karakter.",
        )
    me_id = str(current_user["id"])
    row = await daeroom.query_one(
        """
        INSERT INTO user_notes (user_id, content, created_at, expires_at)
        VALUES ($1::UUID, $2, NOW(), NOW() + INTERVAL '24 hours')
        ON CONFLICT (user_id) DO UPDATE
        SET content = EXCLUDED.content,
            created_at = NOW(),
            expires_at = NOW() + INTERVAL '24 hours'
        RETURNING id, user_id, content, created_at, expires_at
        """,
        [me_id, clean],
    )
    return {"note": row}


@router.delete("/api/notes/me")
async def delete_my_note(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Delete the current user's active status note."""
    me_id = str(current_user["id"])
    await daeroom.query_db("DELETE FROM user_notes WHERE user_id = $1::UUID", [me_id])
    return {"deleted": True}


@router.post("/api/notes/{target_user_id}/reply")
async def reply_to_note(
    target_user_id: str,
    body: NoteReplyRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Open or reuse a direct room with the note author and post a quoted reply."""
    me_id = str(current_user["id"])
    if target_user_id == me_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak bisa membalas catatan milik sendiri.",
        )

    note = await daeroom.query_one(
        """
        SELECT n.content, u.full_name
        FROM user_notes n
        JOIN users u ON u.id = n.user_id
        WHERE n.user_id = $1::UUID AND n.expires_at > NOW()
        LIMIT 1
        """,
        [target_user_id],
        readonly=True,
    )
    if not note:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Catatan tersebut sudah kedaluwarsa atau dihapus.",
        )

    room_id = await _find_or_create_direct_room(
        me_id, target_user_id, str(note.get("full_name") or "Direct Chat")
    )
    reply_text = f"> Catatan: {note['content']}\n{body.message.strip()}"
    await daeroom.query_one(
        """
        INSERT INTO messages (room_id, sender_id, message_type, content)
        VALUES ($1::UUID, $2::UUID, 'text', $3)
        RETURNING id
        """,
        [room_id, me_id, reply_text],
    )
    return {"room_id": room_id}
