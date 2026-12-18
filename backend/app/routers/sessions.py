"""Study session scheduling, graceful cancel/reschedule, and post-session peer reviews."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.routers.chat import verify_room_access
from app.schemas.models import PeerReviewCreate, SessionCreate, SessionStatusUpdate
from app.services import daeroom
from app.ws.manager import ws_manager

router = APIRouter(tags=["sessions"])


def _parse_iso_datetime(raw: str) -> str:
    """Validate ISO-8601 datetime string and normalize to UTC ISO format."""
    text = raw.strip()
    if text.endswith("Z"):
        text = text[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(text)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format scheduled_at tidak valid. Gunakan format ISO-8601 (contoh: 2026-12-20T14:00:00+07:00).",
        ) from exc
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


@router.get("/api/sessions")
async def list_my_sessions(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return upcoming and past study sessions across all rooms the user belongs to."""
    user_id = str(current_user["id"])

    rows = await daeroom.query_db(
        """
        SELECT
            ss.id, ss.room_id, ss.title, ss.scheduled_at, ss.duration_mins,
            ss.meeting_type, ss.meeting_location, ss.status, ss.cancel_reason,
            ss.created_by, ss.created_at,
            r.title AS room_title, r.type AS room_type,
            u.full_name AS creator_name,
            (ss.scheduled_at >= NOW() AND ss.status IN ('scheduled', 'rescheduled')) AS is_upcoming
        FROM study_sessions ss
        JOIN room_members rm ON rm.room_id = ss.room_id AND rm.user_id = $1::UUID
        JOIN rooms r ON r.id = ss.room_id
        LEFT JOIN users u ON u.id = ss.created_by
        ORDER BY ss.scheduled_at ASC
        """,
        [user_id],
    )

    if not rows:
        return {"sessions": [], "upcoming": [], "past": []}

    room_ids = list({str(r["room_id"]) for r in rows})
    session_ids = [str(r["id"]) for r in rows]

    member_rows = await daeroom.query_db(
        """
        SELECT rm.room_id, rm.user_id, rm.role_label, u.full_name, u.is_verified,
               m.name AS major_name, f.code AS faculty_code
        FROM room_members rm
        JOIN users u ON u.id = rm.user_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        WHERE rm.room_id = ANY($1::UUID[])
        """,
        [room_ids],
    )
    peers_by_room: dict[str, list[dict[str, Any]]] = {}
    for mr in member_rows:
        if str(mr["user_id"]) == user_id:
            continue
        peers_by_room.setdefault(str(mr["room_id"]), []).append(
            {
                "user_id": str(mr["user_id"]),
                "full_name": mr["full_name"],
                "role_label": mr.get("role_label") or "Anggota",
                "is_verified": bool(mr.get("is_verified", False)),
                "major_name": mr.get("major_name"),
                "faculty_code": mr.get("faculty_code"),
            }
        )

    review_rows = await daeroom.query_db(
        """
        SELECT session_id, reviewee_id
        FROM peer_reviews
        WHERE session_id = ANY($1::UUID[]) AND reviewer_id = $2::UUID
        """,
        [session_ids, user_id],
    )
    reviewed_by_session: dict[str, list[str]] = {}
    for rr in review_rows:
        reviewed_by_session.setdefault(str(rr["session_id"]), []).append(str(rr["reviewee_id"]))

    sessions_out: list[dict[str, Any]] = []
    upcoming: list[dict[str, Any]] = []
    past: list[dict[str, Any]] = []

    for r in rows:
        sid = str(r["id"])
        rid = str(r["room_id"])
        peers = peers_by_room.get(rid, [])
        reviewed_ids = reviewed_by_session.get(sid, [])
        item = {
            "id": sid,
            "room_id": rid,
            "room_title": r["room_title"],
            "room_type": r["room_type"],
            "title": r["title"],
            "scheduled_at": str(r["scheduled_at"]),
            "duration_mins": int(r["duration_mins"]),
            "meeting_type": r["meeting_type"],
            "meeting_location": r["meeting_location"],
            "status": r["status"],
            "cancel_reason": r.get("cancel_reason"),
            "created_by": str(r["created_by"]) if r.get("created_by") else None,
            "creator_name": r.get("creator_name"),
            "created_at": str(r["created_at"]),
            "members": peers,
            "participants": peers,
            "reviewed_user_ids": reviewed_ids,
            "has_reviewed": len(reviewed_ids) > 0,
        }
        sessions_out.append(item)
        if r.get("is_upcoming"):
            upcoming.append(item)
        else:
            past.append(item)

    past.reverse()
    return {
        "sessions": sessions_out,
        "upcoming": upcoming,
        "past": past,
    }


@router.post("/api/rooms/{room_id}/sessions", status_code=status.HTTP_201_CREATED)
async def create_room_session(
    room_id: str,
    body: SessionCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Schedule a study/project session and atomically post a session_card message in the room."""
    user_id = str(current_user["id"])
    room_info = await verify_room_access(room_id, user_id, enforce_unblocked=True)

    scheduled_iso = _parse_iso_datetime(body.scheduled_at)
    clean_title = body.title.strip()
    clean_location = body.meeting_location.strip()

    card_payload = json.dumps(
        {
            "title": clean_title,
            "scheduled_at": scheduled_iso,
            "duration_mins": int(body.duration_mins),
            "meeting_type": body.meeting_type,
            "meeting_location": clean_location,
            "status": "scheduled",
            "created_by_name": current_user["full_name"],
        },
        ensure_ascii=False,
    )

    # Atomic single-statement CTE: insert study_session + insert session_card message
    created = await daeroom.query_one(
        """
        WITH new_session AS (
            INSERT INTO study_sessions (
                room_id, title, scheduled_at, duration_mins,
                meeting_type, meeting_location, status, created_by
            )
            VALUES ($1::UUID, $2, $3::TIMESTAMPTZ, $4, $5, $6, 'scheduled', $7::UUID)
            RETURNING id, room_id, title, scheduled_at, duration_mins,
                      meeting_type, meeting_location, status, cancel_reason, created_by, created_at
        ),
        card_msg AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT ns.room_id, $7::UUID, 'session_card', $8
            FROM new_session ns
            RETURNING id, room_id, sender_id, message_type, content, created_at
        )
        SELECT
            ns.id AS session_id,
            ns.room_id,
            ns.title,
            ns.scheduled_at,
            ns.duration_mins,
            ns.meeting_type,
            ns.meeting_location,
            ns.status,
            ns.cancel_reason,
            ns.created_by,
            ns.created_at AS session_created_at,
            cm.id AS message_id,
            cm.content AS message_content,
            cm.created_at AS message_created_at
        FROM new_session ns
        JOIN card_msg cm ON cm.room_id = ns.room_id
        """,
        [
            room_id,
            clean_title,
            scheduled_iso,
            int(body.duration_mins),
            body.meeting_type,
            clean_location,
            user_id,
            card_payload,
        ],
    )
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal membuat jadwal sesi.",
        )

    msg_out = {
        "id": str(created["message_id"]),
        "room_id": str(created["room_id"]),
        "sender_id": user_id,
        "sender_name": current_user["full_name"],
        "sender_avatar_url": (
            current_user["avatar_path"]
            if isinstance(current_user.get("avatar_path"), str)
            and current_user["avatar_path"].startswith("http")
            else daeroom.build_media_url(current_user.get("avatar_path"), width=96, quality=80)
            if current_user.get("avatar_path")
            else ""
        ),
        "sender_is_verified": bool(current_user.get("is_verified", False)),
        "message_type": "session_card",
        "content": created["message_content"],
        "image_path": None,
        "image_url": "",
        "created_at": str(created["message_created_at"]),
    }
    await ws_manager.broadcast_to_room(
        room_id,
        {"event": "message", "message": msg_out},
    )

    session_out = {
        "id": str(created["session_id"]),
        "room_id": str(created["room_id"]),
        "room_title": room_info["title"],
        "title": created["title"],
        "scheduled_at": str(created["scheduled_at"]),
        "duration_mins": int(created["duration_mins"]),
        "meeting_type": created["meeting_type"],
        "meeting_location": created["meeting_location"],
        "status": created["status"],
        "cancel_reason": created.get("cancel_reason"),
        "created_by": str(created["created_by"]),
        "created_at": str(created["session_created_at"]),
    }

    return {
        **session_out,
        "session": session_out,
        "message": msg_out,
    }


@router.patch("/api/sessions/{session_id}/status")
async def update_session_status(
    session_id: str,
    body: SessionStatusUpdate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Update a session status (graceful cancel/reschedule with reason or mark completed)."""
    user_id = str(current_user["id"])

    existing = await daeroom.query_one(
        """
        SELECT ss.id, ss.room_id, ss.title, ss.scheduled_at, ss.status
        FROM study_sessions ss
        JOIN room_members rm ON rm.room_id = ss.room_id AND rm.user_id = $2::UUID
        WHERE ss.id = $1::UUID
        LIMIT 1
        """,
        [session_id, user_id],
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesi belajar tidak ditemukan atau kamu bukan anggota ruang ini.",
        )

    new_scheduled_iso: str | None = None
    if body.scheduled_at:
        new_scheduled_iso = _parse_iso_datetime(body.scheduled_at)

    reason_text = body.reason.strip() if body.reason else None

    if body.status == "cancelled":
        notice_text = (
            f"{current_user['full_name']} membatalkan sesi '{existing['title']}'."
            + (f" Alasan: {reason_text}" if reason_text else "")
        )
    elif body.status == "rescheduled":
        notice_text = (
            f"{current_user['full_name']} menjadwalkan ulang sesi '{existing['title']}'."
            + (f" Alasan: {reason_text}" if reason_text else "")
        )
    elif body.status == "completed":
        notice_text = (
            f"Sesi '{existing['title']}' ditandai selesai oleh {current_user['full_name']}. "
            "Silakan berikan peer-review di halaman Schedule."
        )
    else:
        notice_text = f"Status sesi '{existing['title']}' diperbarui menjadi {body.status}."

    updated = await daeroom.query_one(
        """
        WITH upd AS (
            UPDATE study_sessions
            SET
                status = $2,
                cancel_reason = COALESCE($3::TEXT, cancel_reason),
                scheduled_at = COALESCE($4::TIMESTAMPTZ, scheduled_at)
            WHERE id = $1::UUID
            RETURNING id, room_id, title, scheduled_at, duration_mins,
                      meeting_type, meeting_location, status, cancel_reason, created_by, created_at
        ),
        notice AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT upd.room_id, NULL, 'system_agenda', $5
            FROM upd
            RETURNING id, room_id, content, created_at
        )
        SELECT
            upd.*,
            n.id AS notice_id,
            n.content AS notice_content,
            n.created_at AS notice_created_at
        FROM upd
        LEFT JOIN notice n ON n.room_id = upd.room_id
        """,
        [session_id, body.status, reason_text, new_scheduled_iso, notice_text],
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal memperbarui status sesi.",
        )

    if updated.get("notice_id"):
        await ws_manager.broadcast_to_room(
            str(updated["room_id"]),
            {
                "event": "message",
                "message": {
                    "id": str(updated["notice_id"]),
                    "room_id": str(updated["room_id"]),
                    "sender_id": None,
                    "sender_name": "Sistem UNPAM PRIDE",
                    "message_type": "system_agenda",
                    "content": updated["notice_content"],
                    "image_path": None,
                    "image_url": "",
                    "created_at": str(updated["notice_created_at"]),
                },
            },
        )

    return {
        "id": str(updated["id"]),
        "room_id": str(updated["room_id"]),
        "title": updated["title"],
        "scheduled_at": str(updated["scheduled_at"]),
        "duration_mins": int(updated["duration_mins"]),
        "meeting_type": updated["meeting_type"],
        "meeting_location": updated["meeting_location"],
        "status": updated["status"],
        "cancel_reason": updated.get("cancel_reason"),
    }


@router.post("/api/sessions/{session_id}/reviews", status_code=status.HTTP_201_CREATED)
async def create_peer_review(
    session_id: str,
    body: PeerReviewCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Submit a post-session peer review (1-5 stars + tags + comment) and update reviewee reliability_score."""
    reviewer_id = str(current_user["id"])
    reviewee_id = str(body.reviewee_id).strip()

    if reviewer_id == reviewee_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat memberikan peer-review untuk diri sendiri.",
        )

    session_row = await daeroom.query_one(
        """
        SELECT ss.id, ss.room_id
        FROM study_sessions ss
        JOIN room_members rm_rev ON rm_rev.room_id = ss.room_id AND rm_rev.user_id = $2::UUID
        JOIN room_members rm_target ON rm_target.room_id = ss.room_id AND rm_target.user_id = $3::UUID
        WHERE ss.id = $1::UUID
        LIMIT 1
        """,
        [session_id, reviewer_id, reviewee_id],
    )
    if not session_row:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sesi tidak ditemukan atau pengguna yang direview bukan anggota ruang sesi tersebut.",
        )

    dup = await daeroom.query_one(
        """
        SELECT id FROM peer_reviews
        WHERE session_id = $1::UUID AND reviewer_id = $2::UUID AND reviewee_id = $3::UUID
        LIMIT 1
        """,
        [session_id, reviewer_id, reviewee_id],
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Kamu sudah memberikan peer-review untuk rekan ini pada sesi tersebut.",
        )

    clean_tags = [t.strip() for t in body.tags if t and t.strip()][:6]

    # Atomic single-statement CTE: insert peer_review + recalculate reviewee reliability_score
    result = await daeroom.query_one(
        """
        WITH new_review AS (
            INSERT INTO peer_reviews (session_id, reviewer_id, reviewee_id, rating, tags, comment)
            VALUES ($1::UUID, $2::UUID, $3::UUID, $4, $5::TEXT[], $6)
            RETURNING id, session_id, reviewer_id, reviewee_id, rating, tags, comment, created_at
        ),
        stats AS (
            SELECT
                AVG(rating)::DOUBLE PRECISION AS avg_r,
                COUNT(*)::INT AS cnt
            FROM (
                SELECT rating FROM peer_reviews WHERE reviewee_id = $3::UUID
                UNION ALL
                SELECT rating FROM new_review
            ) all_r
        ),
        upd_user AS (
            UPDATE users
            SET reliability_score = LEAST(
                1.0,
                GREATEST(0.4, 0.50 + ((SELECT avg_r FROM stats) / 5.0) * 0.50)
            )
            WHERE id = $3::UUID
            RETURNING reliability_score
        )
        SELECT
            nr.id, nr.session_id, nr.reviewer_id, nr.reviewee_id,
            nr.rating, nr.tags, nr.comment, nr.created_at,
            uu.reliability_score AS updated_reliability_score
        FROM new_review nr
        JOIN upd_user uu ON TRUE
        """,
        [session_id, reviewer_id, reviewee_id, int(body.rating), clean_tags, body.comment.strip()],
    )
    if not result:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal menyimpan peer-review.",
        )

    return {
        "status": "ok",
        "review": {
            "id": str(result["id"]),
            "session_id": str(result["session_id"]),
            "reviewer_id": str(result["reviewer_id"]),
            "reviewee_id": str(result["reviewee_id"]),
            "rating": int(result["rating"]),
            "tags": result.get("tags") or [],
            "comment": result.get("comment") or "",
            "created_at": str(result["created_at"]),
        },
        "reviewee_reliability_score": round(float(result["updated_reliability_score"]), 4),
    }
