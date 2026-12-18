"""Safety (block/report), optional KTM verification, and Mitra Admin monitoring endpoints."""

from __future__ import annotations

import asyncio
import logging
import uuid
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from app.core.security import get_current_user, invalidate_user_cache, require_admin
from app.routers.chat import MAX_IMAGE_BYTES, detect_image_extension
from app.schemas.models import (
    BlockUserRequest,
    ReportCreate,
    ReportStatusUpdate,
    VerificationReviewRequest,
)
from app.services import daeroom
from app.ws.manager import ws_manager

logger = logging.getLogger(__name__)

router = APIRouter(tags=["safety-verification-admin"])


# ============================================================================
# OPTIONAL KTM VERIFICATION (STUDENT SIDE)
# ============================================================================


@router.post("/api/verification/ktm", status_code=status.HTTP_201_CREATED)
async def submit_ktm_verification(
    file: UploadFile = File(...),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Upload KTM image to private path ktm-pending/{uuid}.{ext} and enqueue admin verification."""
    user_id = str(current_user["id"])

    if current_user.get("is_verified"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Akun kamu sudah berstatus Verified UNPAM.",
        )

    existing_pending = await daeroom.query_one(
        """
        SELECT id FROM verification_requests
        WHERE user_id = $1::UUID AND status = 'pending'
        LIMIT 1
        """,
        [user_id],
    )
    if existing_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pengajuan verifikasi KTM kamu masih dalam antrean review admin.",
        )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berkas foto KTM kosong.",
        )
    if len(file_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Ukuran foto KTM maksimal 5 MB.",
        )

    ext = detect_image_extension(file_bytes, file.content_type)
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Format foto KTM harus JPG, PNG, atau WebP yang valid.",
        )

    object_name = f"{uuid.uuid4().hex}.{ext}"
    custom_path = f"ktm-pending/{object_name}"
    uploaded = await daeroom.upload_file(
        file_bytes=file_bytes,
        filename=object_name,
        content_type=file.content_type or f"image/{ext}",
        custom_path=custom_path,
    )

    created = await daeroom.query_one(
        """
        INSERT INTO verification_requests (user_id, method, evidence_path, status)
        VALUES ($1::UUID, 'ktm_photo', $2, 'pending')
        RETURNING id, user_id, method, status, created_at
        """,
        [user_id, uploaded["path"]],
    )
    if not created:
        await daeroom.delete_file(uploaded["path"])
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal menyimpan pengajuan verifikasi KTM.",
        )

    return {
        "id": str(created["id"]),
        "method": created["method"],
        "status": created["status"],
        "verification_status": created["status"],
        "created_at": str(created["created_at"]),
        "privacy_notice": "Foto KTM otomatis dihapus dari server segera setelah diverifikasi admin.",
    }


@router.get("/api/verification/status")
async def get_verification_status(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return current user's verification status without exposing private evidence_path."""
    user_id = str(current_user["id"])

    latest = await daeroom.query_one(
        """
        SELECT id, method, status, review_note, reviewed_at, created_at
        FROM verification_requests
        WHERE user_id = $1::UUID
        ORDER BY created_at DESC
        LIMIT 1
        """,
        [user_id],
    )
    is_verified = bool(current_user.get("is_verified", False))
    verif_status = "approved" if is_verified else (latest["status"] if latest else "none")
    latest_obj = (
        {
            "id": str(latest["id"]),
            "user_id": user_id,
            "method": latest["method"],
            "status": latest["status"],
            "review_note": latest.get("review_note"),
            "reviewed_at": str(latest["reviewed_at"]) if latest.get("reviewed_at") else None,
            "created_at": str(latest["created_at"]),
        }
        if latest
        else None
    )

    return {
        "status": verif_status,
        "is_verified": is_verified,
        "verification_status": verif_status,
        "latest": latest_obj,
        "latest_request": latest_obj,
    }


# ============================================================================
# SAFETY: BLOCK & REPORT
# ============================================================================


@router.post("/api/safety/block", status_code=status.HTTP_201_CREATED)
async def block_user(
    body: BlockUserRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Block another user, immediately severing direct chat WS sessions and hiding them from matchmaking."""
    blocker_id = str(current_user["id"])
    blocked_id = str(body.blocked_id).strip()

    if blocker_id == blocked_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat memblokir diri sendiri.",
        )

    target = await daeroom.query_one(
        "SELECT id, full_name FROM users WHERE id = $1::UUID LIMIT 1",
        [blocked_id],
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengguna yang akan diblokir tidak ditemukan.",
        )

    await daeroom.query_db(
        """
        INSERT INTO user_blocks (blocker_id, blocked_id)
        VALUES ($1::UUID, $2::UUID)
        ON CONFLICT (blocker_id, blocked_id) DO NOTHING
        """,
        [blocker_id, blocked_id],
    )

    # Disconnect any active direct chat WebSockets between the two users
    direct_rooms = await daeroom.query_db(
        """
        SELECT r.id
        FROM rooms r
        JOIN room_members rm1 ON rm1.room_id = r.id AND rm1.user_id = $1::UUID
        JOIN room_members rm2 ON rm2.room_id = r.id AND rm2.user_id = $2::UUID
        WHERE r.type = 'direct'
        """,
        [blocker_id, blocked_id],
    )
    for dr in direct_rooms:
        rid = str(dr["id"])
        await ws_manager.disconnect_user_from_room(rid, blocked_id)
        await ws_manager.disconnect_user_from_room(rid, blocker_id)

    return {
        "status": "blocked",
        "blocked": True,
        "blocked_id": blocked_id,
        "blocked_name": target["full_name"],
    }


@router.delete("/api/safety/block/{target_id}")
async def unblock_user(
    target_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Remove a user block."""
    blocker_id = str(current_user["id"])
    await daeroom.query_db(
        "DELETE FROM user_blocks WHERE blocker_id = $1::UUID AND blocked_id = $2::UUID",
        [blocker_id, str(target_id).strip()],
    )
    return {"status": "unblocked", "unblocked": True, "target_id": str(target_id).strip()}


@router.get("/api/safety/blocks")
async def list_blocked_users(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """List all users currently blocked by the authenticated user."""
    blocker_id = str(current_user["id"])
    rows = await daeroom.query_db(
        """
        SELECT
            ub.blocked_id AS id, ub.created_at AS blocked_at,
            u.full_name, u.campus, u.class_type, u.is_verified,
            m.name AS major_name, f.code AS faculty_code
        FROM user_blocks ub
        JOIN users u ON u.id = ub.blocked_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        WHERE ub.blocker_id = $1::UUID
        ORDER BY ub.created_at DESC
        """,
        [blocker_id],
    )
    blocks = [
        {
            "id": str(r["id"]),
            "blocked_id": str(r["id"]),
            "full_name": r["full_name"],
            "campus": r.get("campus"),
            "class_type": r.get("class_type"),
            "is_verified": bool(r.get("is_verified", False)),
            "major_name": r.get("major_name"),
            "faculty_code": r.get("faculty_code"),
            "created_at": str(r["blocked_at"]),
            "blocked_at": str(r["blocked_at"]),
        }
        for r in rows
    ]
    return {"blocks": blocks, "total": len(blocks)}


@router.post("/api/safety/report", status_code=status.HTTP_201_CREATED)
async def create_safety_report(
    body: ReportCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Submit a moderation report targeting a user and/or room."""
    reporter_id = str(current_user["id"])

    if not body.target_user_id and not body.room_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Harap sertakan target_user_id atau room_id yang dilaporkan.",
        )

    if body.target_user_id and str(body.target_user_id).strip() == reporter_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat melaporkan diri sendiri.",
        )

    created = await daeroom.query_one(
        """
        INSERT INTO reports (reporter_id, target_user_id, room_id, reason, status)
        VALUES ($1::UUID, $2::UUID, $3::UUID, $4, 'open')
        RETURNING id, reporter_id, target_user_id, room_id, reason, status, created_at
        """,
        [
            reporter_id,
            str(body.target_user_id).strip() if body.target_user_id else None,
            str(body.room_id).strip() if body.room_id else None,
            body.reason.strip(),
        ],
    )
    return {
        "id": str(created["id"]),
        "reporter_id": str(created["reporter_id"]),
        "target_user_id": str(created["target_user_id"]) if created.get("target_user_id") else None,
        "room_id": str(created["room_id"]) if created.get("room_id") else None,
        "reason": created["reason"],
        "status": created["status"],
        "created_at": str(created["created_at"]),
    }


# ============================================================================
# MITRA ADMIN MONITORING & MODERATION (STRICT require_admin)
# ============================================================================


@router.get("/api/admin/analytics")
async def get_admin_analytics(
    _admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """Return KPI totals, top searched topics, student distribution by faculty, and collaboration metrics."""
    kpi_row, top_topics, by_faculty, by_campus = await asyncio.gather(
        daeroom.query_one(
            """
            SELECT
                (SELECT COUNT(*)::INT FROM users WHERE role = 'student') AS total_students,
                (SELECT COUNT(*)::INT FROM users WHERE role = 'student' AND is_verified = TRUE) AS verified_students,
                (SELECT COUNT(*)::INT FROM rooms WHERE type = 'study_pod' AND status IN ('open', 'full')) AS active_pods,
                (SELECT COUNT(*)::INT FROM rooms WHERE type = 'project_team' AND status IN ('open', 'full')) AS active_projects,
                (SELECT COUNT(*)::INT FROM rooms WHERE type = 'direct') AS direct_rooms,
                (SELECT COUNT(*)::INT FROM study_sessions) AS total_sessions,
                (SELECT COUNT(*)::INT FROM study_sessions WHERE status = 'completed') AS completed_sessions,
                (SELECT COUNT(*)::INT FROM verification_requests WHERE status = 'pending') AS pending_verifications,
                (SELECT COUNT(*)::INT FROM reports WHERE status IN ('open', 'reviewing')) AS open_reports,
                (SELECT COUNT(*)::INT FROM messages) AS total_messages,
                COALESCE((SELECT ROUND(AVG(rating)::NUMERIC, 2)::DOUBLE PRECISION FROM peer_reviews), 0.0) AS avg_peer_rating
            """,
            readonly=True,
        ),
        daeroom.query_db(
            """
            SELECT
                t.id,
                t.name,
                t.category,
                COUNT(DISTINCT ut.user_id)::INT AS student_count,
                COUNT(DISTINCT rt.room_id)::INT AS room_count,
                (COUNT(DISTINCT ut.user_id) + COUNT(DISTINCT rt.room_id))::INT AS total_interest
            FROM topics t
            LEFT JOIN user_topics ut ON ut.topic_id = t.id
            LEFT JOIN room_topics rt ON rt.topic_id = t.id
            GROUP BY t.id, t.name, t.category
            ORDER BY total_interest DESC, student_count DESC, t.name ASC
            LIMIT 10
            """,
            readonly=True,
        ),
        daeroom.query_db(
            """
            SELECT
                f.id AS faculty_id,
                f.code AS faculty_code,
                f.name AS faculty_name,
                COUNT(u.id)::INT AS student_count,
                COUNT(u.id) FILTER (WHERE u.is_verified = TRUE)::INT AS verified_count
            FROM faculties f
            LEFT JOIN majors m ON m.faculty_id = f.id
            LEFT JOIN users u ON u.major_id = m.id AND u.role = 'student'
            GROUP BY f.id, f.code, f.name
            ORDER BY student_count DESC, f.id ASC
            """,
            readonly=True,
        ),
        daeroom.query_db(
            """
            SELECT
                COALESCE(NULLIF(TRIM(campus), ''), 'Belum Diatur') AS campus,
                COUNT(*)::INT AS student_count
            FROM users
            WHERE role = 'student'
            GROUP BY COALESCE(NULLIF(TRIM(campus), ''), 'Belum Diatur')
            ORDER BY student_count DESC
            """,
            readonly=True,
        ),
    )
    kpi = kpi_row or {}

    active_pods = int(kpi.get("active_pods") or 0)
    active_projects = int(kpi.get("active_projects") or 0)
    total_students = int(kpi.get("total_students") or 0)
    verified_students = int(kpi.get("verified_students") or 0)
    total_sessions = int(kpi.get("total_sessions") or 0)
    pending_verifications = int(kpi.get("pending_verifications") or 0)
    open_reports = int(kpi.get("open_reports") or 0)

    top_topics_formatted = [
        {
            "id": t["id"],
            "topic_id": t["id"],
            "name": t["name"],
            "category": t["category"],
            "student_count": int(t["student_count"]),
            "room_count": int(t["room_count"]),
            "total_interest": int(t["total_interest"]),
            "count": int(t["total_interest"]),
        }
        for t in top_topics
    ]
    by_faculty_formatted = [
        {
            "faculty_id": f["faculty_id"],
            "faculty_code": f["faculty_code"],
            "faculty_name": f["faculty_name"],
            "student_count": int(f["student_count"]),
            "count": int(f["student_count"]),
            "verified_count": int(f["verified_count"]),
        }
        for f in by_faculty
    ]

    return {
        "total_students": total_students,
        "verified_students": verified_students,
        "active_pods_and_projects": active_pods + active_projects,
        "total_sessions": total_sessions,
        "pending_verifications": pending_verifications,
        "open_reports": open_reports,
        "top_topics": top_topics_formatted,
        "kpis": {
            "total_students": total_students,
            "verified_students": verified_students,
            "active_pods": active_pods,
            "active_projects": active_projects,
            "active_collaborations": active_pods + active_projects,
            "direct_rooms": int(kpi.get("direct_rooms") or 0),
            "total_sessions": total_sessions,
            "completed_sessions": int(kpi.get("completed_sessions") or 0),
            "pending_verifications": pending_verifications,
            "open_reports": open_reports,
            "total_messages": int(kpi.get("total_messages") or 0),
            "avg_peer_rating": float(kpi.get("avg_peer_rating") or 0.0),
        },
        "top_searched_topics": top_topics_formatted,
        "students_by_faculty": by_faculty_formatted,
        "students_by_campus": by_campus,
    }


@router.get("/api/admin/verifications")
async def list_admin_verifications(
    status_filter: str = Query(default="pending", alias="status", pattern="^(pending|approved|rejected|all)$"),
    _admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """List KTM verification requests for Mitra Admin with temporary media preview URLs."""
    rows = await daeroom.query_db(
        """
        SELECT
            vr.id, vr.user_id, vr.method, vr.evidence_path, vr.status,
            vr.review_note, vr.reviewed_by, vr.reviewed_at, vr.created_at,
            u.full_name, u.email, u.nim, u.campus, u.class_type, u.semester, u.is_verified,
            m.name AS major_name, f.code AS faculty_code, f.name AS faculty_name
        FROM verification_requests vr
        JOIN users u ON u.id = vr.user_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        WHERE ($1::TEXT = 'all' OR vr.status = $1::TEXT)
        ORDER BY (vr.status = 'pending') DESC, vr.created_at ASC
        """,
        [status_filter],
    )

    items = [
        {
            "id": str(r["id"]),
            "user_id": str(r["user_id"]),
            "full_name": r["full_name"],
            "email": r["email"],
            "nim": r.get("nim"),
            "campus": r.get("campus"),
            "major_name": r.get("major_name"),
            "faculty_code": r.get("faculty_code"),
            "method": r["method"],
            "status": r["status"],
            "review_note": r.get("review_note"),
            "evidence_url": daeroom.build_media_url(r["evidence_path"], width=1000, quality=85)
            if r.get("evidence_path")
            else "",
            "has_evidence": bool(r.get("evidence_path")),
            "reviewed_at": str(r["reviewed_at"]) if r.get("reviewed_at") else None,
            "created_at": str(r["created_at"]),
            "student": {
                "id": str(r["user_id"]),
                "full_name": r["full_name"],
                "email": r["email"],
                "nim": r.get("nim"),
                "campus": r.get("campus"),
                "class_type": r.get("class_type"),
                "semester": r.get("semester"),
                "major_name": r.get("major_name"),
                "faculty_code": r.get("faculty_code"),
                "faculty_name": r.get("faculty_name"),
                "is_verified": bool(r.get("is_verified", False)),
            },
        }
        for r in rows
    ]
    return {"verifications": items, "total": len(items)}


@router.post("/api/admin/verifications/{req_id}/review")
async def review_ktm_verification(
    req_id: str,
    body: VerificationReviewRequest,
    admin_user: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """Approve or reject KTM verification, atomically clear evidence_path, and auto-delete KTM photo from S3."""
    admin_id = str(admin_user["id"])

    existing = await daeroom.query_one(
        """
        SELECT id, user_id, evidence_path, status
        FROM verification_requests
        WHERE id = $1::UUID
        LIMIT 1
        """,
        [req_id],
    )
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengajuan verifikasi tidak ditemukan.",
        )
    if existing["status"] != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Pengajuan verifikasi sudah diproses dengan status '{existing['status']}'.",
        )

    old_evidence_path = existing.get("evidence_path")
    new_status = "approved" if body.action == "approve" else "rejected"
    should_verify = body.action == "approve"
    review_note = body.note.strip() if body.note else None

    # Atomic single-statement CTE: update verification_requests (clearing evidence_path = NULL) + update users.is_verified
    updated = await daeroom.query_one(
        """
        WITH upd_req AS (
            UPDATE verification_requests
            SET
                status = $2,
                evidence_path = NULL,
                review_note = $3,
                reviewed_by = $4::UUID,
                reviewed_at = NOW()
            WHERE id = $1::UUID AND status = 'pending'
            RETURNING id, user_id, status, evidence_path, review_note, reviewed_at
        ),
        upd_user AS (
            UPDATE users
            SET is_verified = CASE WHEN $5::BOOLEAN THEN TRUE ELSE is_verified END
            WHERE id IN (SELECT user_id FROM upd_req)
            RETURNING id, is_verified
        )
        SELECT
            ur.id, ur.user_id, ur.status, ur.evidence_path, ur.review_note, ur.reviewed_at,
            uu.is_verified
        FROM upd_req ur
        JOIN upd_user uu ON uu.id = ur.user_id
        """,
        [req_id, new_status, review_note, admin_id, should_verify],
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pengajuan verifikasi sudah diproses sebelumnya.",
        )

    invalidate_user_cache(str(updated["user_id"]))

    # Privacy guarantee: immediately purge KTM photo from MinIO S3 after review
    evidence_deleted = False
    if old_evidence_path:
        evidence_deleted = await daeroom.delete_file(old_evidence_path)
        if not evidence_deleted:
            logger.warning(
                "KTM evidence S3 deletion returned False for req_id=%s path=%s",
                req_id,
                old_evidence_path,
            )

    return {
        "id": str(updated["id"]),
        "user_id": str(updated["user_id"]),
        "status": updated["status"],
        "is_verified": bool(updated["is_verified"]),
        "evidence_path": updated["evidence_path"],
        "evidence_deleted": evidence_deleted,
        "review_note": updated.get("review_note"),
        "reviewed_at": str(updated["reviewed_at"]),
    }


@router.get("/api/admin/reports")
async def list_admin_reports(
    status_filter: str = Query(default="all", alias="status", pattern="^(open|reviewing|resolved|dismissed|all)$"),
    _admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """List safety moderation reports for Mitra Admin."""
    rows = await daeroom.query_db(
        """
        SELECT
            rep.id, rep.reporter_id, rep.target_user_id, rep.room_id,
            rep.reason, rep.status, rep.created_at,
            u_rep.full_name AS reporter_name, u_rep.email AS reporter_email,
            u_tgt.full_name AS target_user_name, u_tgt.email AS target_user_email,
            r.title AS room_title, r.type AS room_type
        FROM reports rep
        JOIN users u_rep ON u_rep.id = rep.reporter_id
        LEFT JOIN users u_tgt ON u_tgt.id = rep.target_user_id
        LEFT JOIN rooms r ON r.id = rep.room_id
        WHERE ($1::TEXT = 'all' OR rep.status = $1::TEXT)
        ORDER BY (rep.status = 'open') DESC, (rep.status = 'reviewing') DESC, rep.created_at DESC
        """,
        [status_filter],
    )
    items = [
        {
            "id": str(r["id"]),
            "reporter_id": str(r["reporter_id"]),
            "reporter_name": r["reporter_name"],
            "target_user_id": str(r["target_user_id"]) if r.get("target_user_id") else None,
            "target_user_name": r.get("target_user_name"),
            "room_id": str(r["room_id"]) if r.get("room_id") else None,
            "room_title": r.get("room_title"),
            "reason": r["reason"],
            "status": r["status"],
            "created_at": str(r["created_at"]),
            "reporter": {
                "id": str(r["reporter_id"]),
                "full_name": r["reporter_name"],
                "email": r["reporter_email"],
            },
            "target_user": (
                {
                    "id": str(r["target_user_id"]),
                    "full_name": r["target_user_name"],
                    "email": r["target_user_email"],
                }
                if r.get("target_user_id")
                else None
            ),
            "room": (
                {
                    "id": str(r["room_id"]),
                    "title": r["room_title"],
                    "type": r["room_type"],
                }
                if r.get("room_id")
                else None
            ),
        }
        for r in rows
    ]
    return {"reports": items, "total": len(items)}


@router.patch("/api/admin/reports/{report_id}")
async def update_admin_report(
    report_id: str,
    body: ReportStatusUpdate,
    _admin: dict[str, Any] = Depends(require_admin),
) -> dict[str, Any]:
    """Update moderation status of a safety report."""
    updated = await daeroom.query_one(
        """
        UPDATE reports
        SET status = $2
        WHERE id = $1::UUID
        RETURNING id, reporter_id, target_user_id, room_id, reason, status, created_at
        """,
        [report_id, body.status],
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Laporan tidak ditemukan.",
        )
    return {
        "id": str(updated["id"]),
        "status": updated["status"],
        "reason": updated["reason"],
        "created_at": str(updated["created_at"]),
    }
