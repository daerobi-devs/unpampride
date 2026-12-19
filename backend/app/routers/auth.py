"""Authentication, UNPAM academic catalog, and student onboarding endpoints."""

from __future__ import annotations

import asyncio
import logging
import re
import time
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, status

from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    invalidate_user_cache,
    verify_password,
)
from app.schemas.models import (
    GoogleAuthRequest,
    LoginRequest,
    OnboardingUpdateRequest,
    RegisterRequest,
)
from app.services import daeroom

logger = logging.getLogger(__name__)

router = APIRouter(tags=["auth"])

VALID_MODES = {"study", "project", "connect"}
CAMPUS_OPTIONS = ["Pusat", "Viktor", "Witana Harja", "Serang", "Online"]
CLASS_TYPE_OPTIONS = ["Reguler A", "Reguler B", "Reguler C"]
DAY_OPTIONS = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"]
TIME_BLOCK_OPTIONS = ["pagi", "siang", "sore", "malam"]


def _needs_onboarding(user: dict[str, Any]) -> bool:
    if user.get("role") == "mitra_admin":
        return False
    return not bool(
        user.get("major_id") and user.get("campus") and user.get("class_type")
    )


_CATALOG_CACHE_TTL_SECONDS = 600.0
_CATALOG_CACHE: tuple[float, dict[str, Any]] | None = None


async def load_full_user_profile(user_id: str) -> dict[str, Any]:
    """Load complete safe profile for a user including major, faculty, topics, slots, and verification."""
    user_coro = daeroom.query_one(
        """
        SELECT
            u.id, u.email, u.full_name, u.nim, u.major_id, u.campus, u.class_type,
            u.semester, u.bio, u.avatar_path, u.hobbies, u.active_modes, u.is_verified,
            u.role, u.reliability_score, u.created_at,
            (u.password_hash IS NOT NULL AND u.password_hash <> '') AS has_password,
            m.degree AS major_degree, m.name AS major_name,
            f.id AS faculty_id, f.code AS faculty_code, f.name AS faculty_name,
            COALESCE(pr_stats.avg_rating, 0.0) AS avg_rating,
            COALESCE(pr_stats.review_count, 0) AS review_count
        FROM users u
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        LEFT JOIN (
            SELECT reviewee_id, AVG(rating)::DOUBLE PRECISION AS avg_rating, COUNT(*)::INT AS review_count
            FROM peer_reviews
            GROUP BY reviewee_id
        ) pr_stats ON pr_stats.reviewee_id = u.id
        WHERE u.id = $1::UUID
        LIMIT 1
        """,
        [str(user_id)],
    )
    topics_coro = daeroom.query_db(
        """
        SELECT
            ut.topic_id, t.name, t.name AS topic_name, t.category, t.major_id,
            ut.relation_type, ut.proficiency_level
        FROM user_topics ut
        JOIN topics t ON t.id = ut.topic_id
        WHERE ut.user_id = $1::UUID
        ORDER BY ut.relation_type, t.name
        """,
        [str(user_id)],
    )
    slots_coro = daeroom.query_db(
        """
        SELECT id, day_of_week, time_block, mode_pref
        FROM availability_slots
        WHERE user_id = $1::UUID
        ORDER BY
            CASE day_of_week
                WHEN 'senin' THEN 1
                WHEN 'selasa' THEN 2
                WHEN 'rabu' THEN 3
                WHEN 'kamis' THEN 4
                WHEN 'jumat' THEN 5
                WHEN 'sabtu' THEN 6
                WHEN 'minggu' THEN 7
                ELSE 8
            END,
            CASE time_block
                WHEN 'pagi' THEN 1
                WHEN 'siang' THEN 2
                WHEN 'sore' THEN 3
                WHEN 'malam' THEN 4
                ELSE 5
            END
        """,
        [str(user_id)],
    )
    verif_coro = daeroom.query_one(
        """
        SELECT id, method, status, review_note, reviewed_at, created_at
        FROM verification_requests
        WHERE user_id = $1::UUID
        ORDER BY created_at DESC
        LIMIT 1
        """,
        [str(user_id)],
    )

    user, topics, slots, latest_verif = await asyncio.gather(
        user_coro, topics_coro, slots_coro, verif_coro
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil pengguna tidak ditemukan.",
        )

    if user.get("is_verified"):
        verif_status = "approved"
    elif latest_verif:
        verif_status = latest_verif.get("status", "none")
    else:
        verif_status = "none"

    avatar_path = user.get("avatar_path")
    avatar_url = (
        avatar_path
        if isinstance(avatar_path, str) and avatar_path.startswith(("http", "/"))
        else daeroom.build_media_url(avatar_path, width=256, quality=80)
        if avatar_path
        else ""
    )

    major_obj = (
        {
            "id": user["major_id"],
            "degree": user.get("major_degree"),
            "name": user.get("major_name"),
            "faculty_id": user.get("faculty_id"),
        }
        if user.get("major_id")
        else None
    )
    faculty_obj = (
        {
            "id": user["faculty_id"],
            "code": user.get("faculty_code"),
            "name": user.get("faculty_name"),
        }
        if user.get("faculty_id")
        else None
    )

    return {
        "id": str(user["id"]),
        "email": user["email"],
        "full_name": user["full_name"],
        "nim": user.get("nim"),
        "major_id": user.get("major_id"),
        "major": major_obj,
        "major_name": user.get("major_name"),
        "major_degree": user.get("major_degree"),
        "faculty_id": user.get("faculty_id"),
        "faculty": faculty_obj,
        "faculty_code": user.get("faculty_code"),
        "faculty_name": user.get("faculty_name"),
        "campus": user.get("campus"),
        "class_type": user.get("class_type"),
        "semester": user.get("semester"),
        "bio": user.get("bio") or "",
        "avatar_path": avatar_path,
        "avatar_url": avatar_url,
        "hobbies": [h for h in (user.get("hobbies") or []) if isinstance(h, str) and h.strip()],
        "active_modes": user.get("active_modes") or ["study"],
        "is_verified": bool(user.get("is_verified", False)),
        "has_password": bool(user.get("has_password", False)),
        "role": user.get("role", "student"),
        "reliability_score": float(user.get("reliability_score") or 1.0),
        "avg_rating": round(float(user.get("avg_rating") or 0.0), 2),
        "review_count": int(user.get("review_count") or 0),
        "topics": topics,
        "availability_slots": slots,
        "verification_status": verif_status,
        "latest_verification": latest_verif,
        "needs_onboarding": _needs_onboarding(user),
        "created_at": user.get("created_at"),
    }


@router.get("/api/catalog/unpam")
async def get_unpam_catalog() -> dict[str, Any]:
    """Return all 10 UNPAM faculties, 25+ majors, topics, and schedule/campus options (TTL cached)."""
    global _CATALOG_CACHE
    now = time.monotonic()
    if _CATALOG_CACHE is not None:
        expires_at, cached_payload = _CATALOG_CACHE
        if now < expires_at:
            return cached_payload

    faculties_coro = daeroom.query_db(
        "SELECT id, code, name FROM faculties ORDER BY id ASC",
        readonly=True,
    )
    majors_coro = daeroom.query_db(
        """
        SELECT
            m.id, m.faculty_id, m.degree, m.name,
            f.code AS faculty_code, f.name AS faculty_name
        FROM majors m
        JOIN faculties f ON f.id = m.faculty_id
        ORDER BY f.id ASC, m.degree ASC, m.name ASC
        """,
        readonly=True,
    )
    topics_coro = daeroom.query_db(
        """
        SELECT
            t.id, t.name, t.category, t.major_id,
            m.name AS major_name, f.code AS faculty_code
        FROM topics t
        LEFT JOIN majors m ON m.id = t.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        ORDER BY (t.major_id IS NOT NULL), t.category ASC, t.name ASC
        """,
        readonly=True,
    )
    faculties, majors, topics = await asyncio.gather(
        faculties_coro, majors_coro, topics_coro
    )
    payload = {
        "faculties": faculties,
        "majors": majors,
        "topics": topics,
        "campuses": CAMPUS_OPTIONS,
        "class_types": CLASS_TYPE_OPTIONS,
        "days": DAY_OPTIONS,
        "time_blocks": TIME_BLOCK_OPTIONS,
        "modes": ["study", "project", "connect"],
    }
    _CATALOG_CACHE = (now + _CATALOG_CACHE_TTL_SECONDS, payload)
    return payload


@router.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest) -> dict[str, Any]:
    """Register a new student account with email and bcrypt-hashed password."""
    email = str(body.email).strip().lower()
    existing = await daeroom.query_one(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [email],
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.",
        )

    pw_hash = hash_password(body.password)
    created = await daeroom.query_one(
        """
        INSERT INTO users (email, password_hash, full_name, role, active_modes)
        VALUES ($1, $2, $3, 'student', ARRAY['study']::TEXT[])
        RETURNING id, role, is_verified
        """,
        [email, pw_hash, body.full_name.strip()],
    )
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal membuat akun baru.",
        )

    user_id = str(created["id"])
    token = create_access_token(
        user_id=user_id,
        role=created.get("role", "student"),
        is_verified=bool(created.get("is_verified", False)),
    )
    profile = await load_full_user_profile(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": profile,
        "needs_onboarding": profile["needs_onboarding"],
    }


@router.post("/api/auth/login")
async def login(body: LoginRequest) -> dict[str, Any]:
    """Authenticate student or mitra_admin with email and password."""
    email = str(body.email).strip().lower()
    row = await daeroom.query_one(
        """
        SELECT id, email, password_hash, role, is_verified
        FROM users
        WHERE LOWER(email) = $1
        LIMIT 1
        """,
        [email],
    )
    if not row or not verify_password(body.password, row.get("password_hash")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email atau kata sandi tidak cocok.",
        )

    user_id = str(row["id"])
    token = create_access_token(
        user_id=user_id,
        role=row.get("role", "student"),
        is_verified=bool(row.get("is_verified", False)),
    )
    profile = await load_full_user_profile(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": profile,
        "needs_onboarding": profile["needs_onboarding"],
    }


async def _verify_google_id_token(id_token: str) -> dict[str, Any]:
    """Verify Google ID token using Google's tokeninfo endpoint."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token},
            )
    except httpx.HTTPError as exc:
        logger.warning("Google tokeninfo request failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gagal memverifikasi token Google.",
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token Google tidak valid atau kedaluwarsa.",
        )

    data = resp.json()
    if settings.GOOGLE_CLIENT_ID and data.get("aud") != settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Audience token Google tidak sesuai.",
        )
    email = (data.get("email") or "").strip().lower()
    sub = (data.get("sub") or "").strip()
    if not email or not sub:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profil email Google tidak lengkap.",
        )
    return {
        "email": email,
        "google_id": sub,
        "full_name": (data.get("name") or email.split("@")[0]).strip(),
        "avatar_url": data.get("picture"),
    }


@router.post("/api/auth/google")
async def google_auth(body: GoogleAuthRequest) -> dict[str, Any]:
    """Authenticate or register via Google ID token, or clean demo Google payload in local dev."""
    google_info: dict[str, Any]
    if body.id_token:
        google_info = await _verify_google_id_token(body.id_token)
    elif not settings.GOOGLE_CLIENT_ID:
        email = (
            str(body.email).strip().lower()
            if body.email
            else "mahasiswa.google@student.unpampride.id"
        )
        full_name = (body.full_name or email.split("@")[0].replace(".", " ").title()).strip()
        google_id = (body.google_id or f"demo-google-{email}").strip()
        google_info = {
            "email": email,
            "google_id": google_id,
            "full_name": full_name,
            "avatar_url": body.avatar_url,
        }
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="id_token Google wajib disertakan.",
        )

    existing = await daeroom.query_one(
        """
        SELECT id, role, is_verified
        FROM users
        WHERE google_id = $1 OR LOWER(email) = $2
        LIMIT 1
        """,
        [google_info["google_id"], google_info["email"]],
    )

    if existing:
        updated = await daeroom.query_one(
            """
            UPDATE users
            SET google_id = COALESCE(google_id, $2),
                avatar_path = COALESCE(avatar_path, $3)
            WHERE id = $1::UUID
            RETURNING id, role, is_verified
            """,
            [str(existing["id"]), google_info["google_id"], google_info.get("avatar_url")],
        )
        user_row = updated or existing
    else:
        user_row = await daeroom.query_one(
            """
            INSERT INTO users (email, google_id, full_name, avatar_path, role, active_modes)
            VALUES ($1, $2, $3, $4, 'student', ARRAY['study']::TEXT[])
            RETURNING id, role, is_verified
            """,
            [
                google_info["email"],
                google_info["google_id"],
                google_info["full_name"],
                google_info.get("avatar_url"),
            ],
        )

    if not user_row:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal memproses autentikasi Google.",
        )

    user_id = str(user_row["id"])
    token = create_access_token(
        user_id=user_id,
        role=user_row.get("role", "student"),
        is_verified=bool(user_row.get("is_verified", False)),
    )
    profile = await load_full_user_profile(user_id)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": profile,
        "needs_onboarding": profile["needs_onboarding"],
    }


@router.get("/api/auth/me")
async def get_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Return full authenticated user profile with major, faculty, topics, slots, and verification."""
    return await load_full_user_profile(str(current_user["id"]))


class PasswordUpdateRequest(BaseModel):
    current_password: str | None = None
    new_password: str = Field(..., min_length=6, max_length=128)


@router.put("/api/auth/password")
async def update_password(
    body: PasswordUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Set an initial password (for Google-only accounts) or change an existing password."""
    user_id = str(current_user["id"])
    row = await daeroom.query_one(
        "SELECT password_hash FROM users WHERE id = $1::UUID LIMIT 1",
        [user_id],
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Akun tidak ditemukan.",
        )

    existing_hash = row.get("password_hash")
    if existing_hash:
        if not body.current_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masukkan kata sandi saat ini terlebih dahulu.",
            )
        if not verify_password(body.current_password, existing_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Kata sandi saat ini tidak cocok.",
            )

    new_hash = hash_password(body.new_password)
    await daeroom.query_one(
        "UPDATE users SET password_hash = $2 WHERE id = $1::UUID RETURNING id",
        [user_id, new_hash],
    )
    invalidate_user_cache(user_id)
    return {
        "ok": True,
        "has_password": True,
        "message": (
            "Kata sandi berhasil diperbarui."
            if existing_hash
            else "Kata sandi berhasil dibuat. Sekarang kamu juga bisa login dengan email & kata sandi."
        ),
    }


@router.delete("/api/auth/me")
async def delete_me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    """Permanently delete the authenticated user account and cascaded personal records."""
    user_id = str(current_user["id"])
    if current_user.get("role") == "mitra_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akun admin tidak dapat dihapus melalui pengaturan mandiri.",
        )

    deleted = await daeroom.query_one(
        "DELETE FROM users WHERE id = $1::UUID RETURNING id",
        [user_id],
    )
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Akun tidak ditemukan.",
        )

    invalidate_user_cache(user_id)
    return {"deleted": True, "id": str(deleted["id"])}


@router.put("/api/profile/onboarding")
async def update_onboarding(
    body: OnboardingUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Update student onboarding & profile fields, topics, and availability slots."""
    user_id = str(current_user["id"])

    clean_nim: str | None = None
    if body.nim is not None:
        raw_nim = body.nim.strip()
        if raw_nim:
            if not re.fullmatch(r"[0-9]{6,20}", raw_nim):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Format NIM harus berupa 6 hingga 20 digit angka.",
                )
            dup = await daeroom.query_one(
                "SELECT id FROM users WHERE nim = $1 AND id <> $2::UUID LIMIT 1",
                [raw_nim, user_id],
            )
            if dup:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="NIM tersebut sudah digunakan oleh akun lain.",
                )
            clean_nim = raw_nim

    if body.major_id is not None:
        major_exists = await daeroom.query_one(
            "SELECT id FROM majors WHERE id = $1 LIMIT 1",
            [body.major_id],
        )
        if not major_exists:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Program studi yang dipilih tidak valid.",
            )

    normalized_modes: list[str] | None = None
    if body.active_modes is not None:
        cleaned = [m.strip().lower() for m in body.active_modes if m and m.strip().lower() in VALID_MODES]
        normalized_modes = list(dict.fromkeys(cleaned)) or ["study"]

    clean_avatar_path: str | None = None
    if body.avatar_path is not None:
        raw_av = body.avatar_path.strip()
        if raw_av:
            if not (raw_av.startswith("/avatars/") or raw_av.startswith("https://")):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Path avatar tidak valid.",
                )
            clean_avatar_path = raw_av

    clean_hobbies: list[str] | None = None
    if body.hobbies is not None:
        dedup_h: list[str] = []
        seen_h: set[str] = set()
        for raw_h in body.hobbies:
            if not isinstance(raw_h, str):
                continue
            val = raw_h.strip().lower()[:40]
            if val and val not in seen_h:
                seen_h.add(val)
                dedup_h.append(val)
            if len(dedup_h) >= 6:
                break
        clean_hobbies = dedup_h

    await daeroom.query_one(
        """
        UPDATE users
        SET
            full_name = COALESCE($2, full_name),
            nim = CASE WHEN $3::TEXT IS NOT NULL THEN $3::TEXT ELSE nim END,
            major_id = COALESCE($4::INT, major_id),
            campus = COALESCE($5::TEXT, campus),
            class_type = COALESCE($6::TEXT, class_type),
            semester = COALESCE($7::INT, semester),
            bio = COALESCE($8::TEXT, bio),
            active_modes = COALESCE($9::TEXT[], active_modes),
            avatar_path = COALESCE($10::TEXT, avatar_path),
            hobbies = COALESCE($11::TEXT[], hobbies)
        WHERE id = $1::UUID
        RETURNING id
        """,
        [
            user_id,
            body.full_name.strip() if body.full_name is not None else None,
            clean_nim,
            body.major_id,
            body.campus.strip() if body.campus is not None else None,
            body.class_type.strip() if body.class_type is not None else None,
            body.semester,
            body.bio.strip() if body.bio is not None else None,
            normalized_modes,
            clean_avatar_path,
            clean_hobbies,
        ],
    )

    if body.topics is not None:
        dedup_topics: dict[tuple[int, str], int] = {}
        for item in body.topics:
            dedup_topics[(int(item.topic_id), item.relation_type)] = int(item.proficiency_level)
        topic_ids = [k[0] for k in dedup_topics.keys()]
        relations = [k[1] for k in dedup_topics.keys()]
        profs = list(dedup_topics.values())

        await daeroom.query_db(
            """
            WITH cleared AS (
                DELETE FROM user_topics WHERE user_id = $1::UUID
            ),
            valid_inputs AS (
                SELECT u.tid, u.rel, u.prof
                FROM unnest($2::INT[], $3::TEXT[], $4::INT[]) AS u(tid, rel, prof)
                JOIN topics t ON t.id = u.tid
            )
            INSERT INTO user_topics (user_id, topic_id, relation_type, proficiency_level)
            SELECT $1::UUID, tid, rel, prof
            FROM valid_inputs
            ON CONFLICT (user_id, topic_id, relation_type) DO UPDATE
            SET proficiency_level = EXCLUDED.proficiency_level
            """,
            [user_id, topic_ids, relations, profs],
        )

    if body.availability_slots is not None:
        dedup_slots: dict[tuple[str, str], str] = {}
        for slot in body.availability_slots:
            dedup_slots[(str(slot.day_of_week), str(slot.time_block))] = str(slot.mode_pref)
        days = [k[0] for k in dedup_slots.keys()]
        blocks = [k[1] for k in dedup_slots.keys()]
        prefs = list(dedup_slots.values())

        await daeroom.query_db(
            """
            WITH cleared AS (
                DELETE FROM availability_slots WHERE user_id = $1::UUID
            )
            INSERT INTO availability_slots (user_id, day_of_week, time_block, mode_pref)
            SELECT $1::UUID, s.d, s.b, s.p
            FROM unnest($2::TEXT[], $3::TEXT[], $4::TEXT[]) AS s(d, b, p)
            ON CONFLICT (user_id, day_of_week, time_block) DO UPDATE
            SET mode_pref = EXCLUDED.mode_pref
            """,
            [user_id, days, blocks, prefs],
        )

    invalidate_user_cache(user_id)
    return await load_full_user_profile(user_id)
