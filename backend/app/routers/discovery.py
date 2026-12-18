"""Discovery matchmaking, 1-on-1 match requests, and Campus Connect directory endpoints."""

from __future__ import annotations

import asyncio
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_user
from app.routers.auth import load_full_user_profile
from app.schemas.models import MatchRequestCreate, MatchRespondRequest
from app.services import daeroom, matchmaking

router = APIRouter(tags=["discovery"])


async def get_blocked_user_ids(user_id: str) -> set[str]:
    """Return all user IDs blocked by user_id OR who have blocked user_id."""
    rows = await daeroom.query_db(
        """
        SELECT blocked_id AS other_id FROM user_blocks WHERE blocker_id = $1::UUID
        UNION
        SELECT blocker_id AS other_id FROM user_blocks WHERE blocked_id = $1::UUID
        """,
        [str(user_id)],
    )
    return {str(r["other_id"]) for r in rows if r.get("other_id")}


async def is_blocked_between(user_a: str, user_b: str) -> bool:
    """Return True if either user has blocked the other."""
    row = await daeroom.query_one(
        """
        SELECT 1 AS blocked
        FROM user_blocks
        WHERE (blocker_id = $1::UUID AND blocked_id = $2::UUID)
           OR (blocker_id = $2::UUID AND blocked_id = $1::UUID)
        LIMIT 1
        """,
        [str(user_a), str(user_b)],
    )
    return row is not None


def _expand_class_type_variants(raw: str | None) -> list[str] | None:
    if not raw or not raw.strip():
        return None
    norm = raw.strip().lower()
    if norm in {"reg a", "reguler a", "a"}:
        return ["reg a", "reguler a"]
    if norm in {"reg b", "reguler b", "b"}:
        return ["reg b", "reguler b"]
    if norm in {"reg c", "reguler c", "c"}:
        return ["reg c", "reguler c"]
    return [norm]


async def _fetch_candidate_profiles(
    current_user_id: str,
    *,
    faculty_id: int | None = None,
    campus: str | None = None,
    class_type: str | None = None,
    search: str | None = None,
) -> list[dict[str, Any]]:
    """Load non-admin student profiles with topics, availability slots, and review stats."""
    class_variants = _expand_class_type_variants(class_type)
    users = await daeroom.query_db(
        """
        SELECT
            u.id, u.full_name, u.nim, u.major_id, u.campus, u.class_type,
            u.semester, u.bio, u.avatar_path, u.hobbies, u.active_modes, u.is_verified,
            u.role, u.reliability_score, u.created_at,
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
        WHERE u.id <> $1::UUID
          AND u.role = 'student'
          AND NOT EXISTS (
              SELECT 1 FROM user_blocks ub
              WHERE (ub.blocker_id = $1::UUID AND ub.blocked_id = u.id)
                 OR (ub.blocker_id = u.id AND ub.blocked_id = $1::UUID)
          )
          AND ($2::INT IS NULL OR f.id = $2::INT)
          AND ($3::TEXT IS NULL OR LOWER(COALESCE(u.campus, '')) = LOWER($3::TEXT))
          AND ($4::TEXT[] IS NULL OR LOWER(COALESCE(u.class_type, '')) = ANY($4::TEXT[]))
          AND (
              $5::TEXT IS NULL
              OR u.full_name ILIKE '%' || $5::TEXT || '%'
              OR COALESCE(u.bio, '') ILIKE '%' || $5::TEXT || '%'
              OR COALESCE(m.name, '') ILIKE '%' || $5::TEXT || '%'
              OR COALESCE(f.name, '') ILIKE '%' || $5::TEXT || '%'
              OR array_to_string(COALESCE(u.hobbies, '{}'), ' ') ILIKE '%' || $5::TEXT || '%'
              OR EXISTS (
                  SELECT 1 FROM user_topics ut2
                  JOIN topics t2 ON t2.id = ut2.topic_id
                  WHERE ut2.user_id = u.id AND t2.name ILIKE '%' || $5::TEXT || '%'
              )
          )
        ORDER BY u.is_verified DESC, u.created_at DESC
        """,
        [
            str(current_user_id),
            faculty_id,
            campus.strip() if campus and campus.strip() else None,
            class_variants,
            search.strip() if search and search.strip() else None,
        ],
    )
    if not users:
        return []

    user_ids = [str(u["id"]) for u in users]

    topic_rows, slot_rows = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                ut.user_id, ut.topic_id, t.name, t.category,
                ut.relation_type, ut.proficiency_level
            FROM user_topics ut
            JOIN topics t ON t.id = ut.topic_id
            WHERE ut.user_id = ANY($1::UUID[])
            ORDER BY t.name ASC
            """,
            [user_ids],
        ),
        daeroom.query_db(
            """
            SELECT id, user_id, day_of_week, time_block, mode_pref
            FROM availability_slots
            WHERE user_id = ANY($1::UUID[])
            """,
            [user_ids],
        ),
    )
    topics_by_user: dict[str, list[dict[str, Any]]] = {}
    for tr in topic_rows:
        uid = str(tr["user_id"])
        topics_by_user.setdefault(uid, []).append(
            {
                "topic_id": tr["topic_id"],
                "name": tr["name"],
                "topic_name": tr["name"],
                "category": tr["category"],
                "relation_type": tr["relation_type"],
                "proficiency_level": tr["proficiency_level"],
            }
        )

    slots_by_user: dict[str, list[dict[str, Any]]] = {}
    for sr in slot_rows:
        uid = str(sr["user_id"])
        slots_by_user.setdefault(uid, []).append(
            {
                "id": str(sr["id"]),
                "day_of_week": sr["day_of_week"],
                "time_block": sr["time_block"],
                "mode_pref": sr["mode_pref"],
            }
        )

    enriched: list[dict[str, Any]] = []
    for u in users:
        uid = str(u["id"])
        avatar_path = u.get("avatar_path")
        avatar_url = (
            avatar_path
            if isinstance(avatar_path, str) and avatar_path.startswith(("http", "/"))
            else daeroom.build_media_url(avatar_path, width=256, quality=80)
            if avatar_path
            else ""
        )
        enriched.append(
            {
                "id": uid,
                "full_name": u["full_name"],
                "major_id": u.get("major_id"),
                "major_degree": u.get("major_degree"),
                "major_name": u.get("major_name"),
                "faculty_id": u.get("faculty_id"),
                "faculty_code": u.get("faculty_code"),
                "faculty_name": u.get("faculty_name"),
                "campus": u.get("campus"),
                "class_type": u.get("class_type"),
                "semester": u.get("semester"),
                "bio": u.get("bio") or "",
                "avatar_url": avatar_url,
                "hobbies": [h for h in (u.get("hobbies") or []) if isinstance(h, str) and h.strip()],
                "active_modes": u.get("active_modes") or ["study"],
                "is_verified": bool(u.get("is_verified", False)),
                "reliability_score": float(u.get("reliability_score") or 1.0),
                "avg_rating": round(float(u.get("avg_rating") or 0.0), 2),
                "review_count": int(u.get("review_count") or 0),
                "topics": topics_by_user.get(uid, []),
                "availability_slots": slots_by_user.get(uid, []),
            }
        )
    return enriched


async def _fetch_open_rooms_for_cold_start(room_type: str, user_id: str) -> list[dict[str, Any]]:
    """Fetch open study_pod or project_team rooms with topics/roles for cold-start fallback."""
    rooms = await daeroom.query_db(
        """
        SELECT
            r.id, r.type, r.title, r.description, r.campus, r.max_members,
            r.join_policy, r.status, r.created_by, r.created_at,
            u.full_name AS creator_name,
            (SELECT COUNT(*)::INT FROM room_members rm WHERE rm.room_id = r.id) AS member_count,
            EXISTS (
                SELECT 1 FROM room_members rm2
                WHERE rm2.room_id = r.id AND rm2.user_id = $2::UUID
            ) AS is_member
        FROM rooms r
        LEFT JOIN users u ON u.id = r.created_by
        WHERE r.type = $1
          AND r.status = 'open'
        ORDER BY r.created_at DESC
        LIMIT 20
        """,
        [room_type, str(user_id)],
    )
    if not rooms:
        return []

    room_ids = [str(r["id"]) for r in rooms]
    rt_rows = await daeroom.query_db(
        """
        SELECT rt.room_id, t.id AS topic_id, t.name, t.category
        FROM room_topics rt
        JOIN topics t ON t.id = rt.topic_id
        WHERE rt.room_id = ANY($1::UUID[])
        """,
        [room_ids],
    )
    topics_by_room: dict[str, list[dict[str, Any]]] = {}
    for row in rt_rows:
        topics_by_room.setdefault(str(row["room_id"]), []).append(
            {
                "id": row["topic_id"],
                "topic_id": row["topic_id"],
                "name": row["name"],
                "category": row["category"],
            }
        )

    roles_by_room: dict[str, list[dict[str, Any]]] = {}
    if room_type == "project_team":
        pr_rows = await daeroom.query_db(
            """
            SELECT pr.id, pr.room_id, pr.role_name, pr.topic_id, pr.quota, pr.filled_count,
                   t.name AS topic_name
            FROM project_roles pr
            LEFT JOIN topics t ON t.id = pr.topic_id
            WHERE pr.room_id = ANY($1::UUID[])
            """,
            [room_ids],
        )
        for row in pr_rows:
            roles_by_room.setdefault(str(row["room_id"]), []).append(
                {
                    "id": str(row["id"]),
                    "role_name": row["role_name"],
                    "topic_id": row["topic_id"],
                    "topic_name": row.get("topic_name"),
                    "quota": int(row["quota"]),
                    "filled_count": int(row["filled_count"]),
                }
            )

    result: list[dict[str, Any]] = []
    for r in rooms:
        rid = str(r["id"])
        result.append(
            {
                **r,
                "id": rid,
                "created_by": str(r["created_by"]) if r.get("created_by") else None,
                "room_topics": topics_by_room.get(rid, []),
                "topics": topics_by_room.get(rid, []),
                "project_roles": roles_by_room.get(rid, []),
            }
        )
    return result


def build_direct_icebreaker_content(
    sender_name: str,
    receiver_name: str,
    mode: str,
    shared_topics: list[str],
) -> str:
    """Create structured icebreaker JSON string with 3 conversation prompts & 45-min agenda (zero emoji)."""
    mode_label = {
        "study": "Study Match 1-on-1",
        "project": "Kolaborasi Proyek & Lomba",
        "connect": "Campus Connect Lintas Jurusan",
    }.get(mode, "Kolaborasi UNPAM PRIDE")

    topic_summary = (
        ", ".join(shared_topics[:3])
        if shared_topics
        else "Topik Akademik & Pengembangan Diri Lintas Jurusan"
    )
    payload = {
        "title": f"Ruang {mode_label} Terbuka",
        "summary": (
            f"{sender_name} dan {receiver_name} terhubung melalui {mode_label}. "
            f"Fokus bersama: {topic_summary}."
        ),
        "shared_topics": shared_topics[:5],
        "prompts": [
            f"Target utama apa yang ingin kamu capai minggu ini di topik {shared_topics[0] if shared_topics else 'kuliahmu'}?",
            "Lebih nyaman diskusi lewat Google Meet atau ketemuan langsung di area kampus UNPAM?",
            "Kapan slot waktu luang terdekat buat sesi kickoff 45 menit pertama kita?",
        ],
        "agenda_45m": [
            {"minute": "00-10", "activity": "Perkenalan singkat, jurusan, dan target belajar masing-masing"},
            {"minute": "10-35", "activity": "Bedah materi inti, latihan soal, atau pembagian tugas kolaborasi"},
            {"minute": "35-45", "activity": "Rangkuman hasil sesi dan tentukan jadwal pertemuan berikutnya"},
        ],
    }
    return json.dumps(payload, ensure_ascii=False)


@router.get("/api/discover/matches")
async def discover_matches(
    mode: str = Query(default="study", pattern="^(study|project|connect)$"),
    limit: int = Query(default=20, ge=1, le=50),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Rank 1-on-1 peer matches via Weighted Scoring + Cosine Similarity with anti-cold-start fallback."""
    user_id = str(current_user["id"])
    full_user, blocked_ids, candidates, existing_reqs = await asyncio.gather(
        load_full_user_profile(user_id),
        get_blocked_user_ids(user_id),
        _fetch_candidate_profiles(user_id),
        daeroom.query_db(
            """
            SELECT sender_id, receiver_id, status
            FROM match_requests
            WHERE (sender_id = $1::UUID OR receiver_id = $1::UUID)
              AND status IN ('pending', 'accepted')
            """,
            [user_id],
        ),
    )

    ranked = matchmaking.rank_peer_matches(
        current_user=full_user,
        candidates=candidates,
        mode=mode,
        blocked_ids=blocked_ids,
        limit=limit,
    )

    # Mark pending/accepted match status, incoming_request_id, and direct_room_id
    user_id_str = user_id
    existing_reqs, direct_rooms = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT id, sender_id, receiver_id, status
            FROM match_requests
            WHERE (sender_id = $1::UUID OR receiver_id = $1::UUID)
              AND status IN ('pending', 'accepted')
            """,
            [user_id_str],
        ),
        daeroom.query_db(
            """
            SELECT r.id AS room_id, rm_other.user_id AS peer_id
            FROM rooms r
            JOIN room_members rm_me ON rm_me.room_id = r.id AND rm_me.user_id = $1::UUID
            JOIN room_members rm_other ON rm_other.room_id = r.id AND rm_other.user_id <> $1::UUID
            WHERE r.type = 'direct'
            """,
            [user_id_str],
        ),
    )

    req_state_by_peer: dict[str, str] = {}
    incoming_req_id_by_peer: dict[str, str] = {}
    for er in existing_reqs:
        sid = str(er["sender_id"])
        rid = str(er["receiver_id"])
        other = rid if sid == user_id_str else sid
        req_state_by_peer[other] = er["status"]
        if er["status"] == "pending" and rid == user_id_str:
            incoming_req_id_by_peer[other] = str(er["id"])

    direct_room_by_peer: dict[str, str] = {
        str(dr["peer_id"]): str(dr["room_id"])
        for dr in direct_rooms
        if dr.get("peer_id") and dr.get("room_id")
    }

    for item in ranked["matches"]:
        cid = str(item["candidate"]["id"])
        item["request_status"] = req_state_by_peer.get(cid)
        item["incoming_request_id"] = incoming_req_id_by_peer.get(cid)
        item["direct_room_id"] = direct_room_by_peer.get(cid)

    recommended_pods: list[dict[str, Any]] = []
    recommended_projects: list[dict[str, Any]] = []
    if ranked["is_cold_start"]:
        open_pods, open_projects = await asyncio.gather(
            _fetch_open_rooms_for_cold_start("study_pod", user_id),
            _fetch_open_rooms_for_cold_start("project_team", user_id),
        )
        for entry in matchmaking.rank_rooms_for_user(full_user, open_pods, limit=4):
            room_obj = dict(entry["room"])
            room_obj["match_percent"] = entry["match_percent"]
            room_obj["score"] = entry["score"]
            room_obj["matched_topics"] = entry["matched_topics"]
            room_obj["reasons"] = entry["reasons"]
            recommended_pods.append(room_obj)
        for entry in matchmaking.rank_rooms_for_user(full_user, open_projects, limit=4):
            room_obj = dict(entry["room"])
            room_obj["match_percent"] = entry["match_percent"]
            room_obj["score"] = entry["score"]
            room_obj["matched_topics"] = entry["matched_topics"]
            room_obj["matched_roles"] = entry["matched_roles"]
            room_obj["reasons"] = entry["reasons"]
            recommended_projects.append(room_obj)

    return {
        "mode": mode,
        "matches": ranked["matches"],
        "is_cold_start": ranked["is_cold_start"],
        "recommended_pods": recommended_pods,
        "recommended_projects": recommended_projects,
    }


@router.post("/api/matches/request", status_code=status.HTTP_201_CREATED)
async def create_match_request(
    body: MatchRequestCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Send a 1-on-1 match request after validating block & duplicate pending constraints."""
    sender_id = str(current_user["id"])
    receiver_id = str(body.receiver_id).strip()

    if sender_id == receiver_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat mengirim permintaan match ke diri sendiri.",
        )

    target = await daeroom.query_one(
        "SELECT id, full_name FROM users WHERE id = $1::UUID LIMIT 1",
        [receiver_id],
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengguna tujuan tidak ditemukan.",
        )

    if await is_blocked_between(sender_id, receiver_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tidak dapat mengirim permintaan karena terdapat pembatasan blokir.",
        )

    duplicate = await daeroom.query_one(
        """
        SELECT id, status FROM match_requests
        WHERE (
            (sender_id = $1::UUID AND receiver_id = $2::UUID)
            OR (sender_id = $2::UUID AND receiver_id = $1::UUID)
        )
          AND status = 'pending'
        LIMIT 1
        """,
        [sender_id, receiver_id],
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Permintaan kolaborasi dengan pengguna ini masih menunggu persetujuan.",
        )

    score_val = body.match_score
    if score_val is None:
        sender_full = await load_full_user_profile(sender_id)
        receiver_full = await load_full_user_profile(receiver_id)
        computed = matchmaking.rank_peer_matches(
            sender_full, [receiver_full], mode=body.mode, limit=1
        )
        score_val = computed["matches"][0]["score"] if computed["matches"] else 0.0
    elif score_val > 1.0:
        score_val = round(score_val / 100.0, 4)

    created = await daeroom.query_one(
        """
        INSERT INTO match_requests (sender_id, receiver_id, mode, message, match_score, status)
        VALUES ($1::UUID, $2::UUID, $3, $4, $5, 'pending')
        RETURNING id, sender_id, receiver_id, mode, message, match_score, status, created_at
        """,
        [sender_id, receiver_id, body.mode, body.message.strip(), float(score_val)],
    )
    return {
        "id": str(created["id"]),
        "sender_id": str(created["sender_id"]),
        "receiver_id": str(created["receiver_id"]),
        "mode": created["mode"],
        "message": created["message"],
        "match_score": float(created["match_score"]),
        "status": created["status"],
        "created_at": created["created_at"],
    }


@router.get("/api/matches/requests")
async def list_match_requests(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Return incoming and outgoing 1-on-1 match requests excluding blocked users."""
    user_id = str(current_user["id"])

    incoming, outgoing = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                mr.id, mr.sender_id, mr.receiver_id, mr.mode, mr.message,
                mr.match_score, mr.status, mr.created_at,
                u.full_name AS peer_name, u.campus AS peer_campus,
                u.class_type AS peer_class_type, u.is_verified AS peer_is_verified,
                u.avatar_path AS peer_avatar_path,
                m.name AS peer_major_name, f.code AS peer_faculty_code
            FROM match_requests mr
            JOIN users u ON u.id = mr.sender_id
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE mr.receiver_id = $1::UUID
              AND NOT EXISTS (
                  SELECT 1 FROM user_blocks ub
                  WHERE (ub.blocker_id = $1::UUID AND ub.blocked_id = mr.sender_id)
                     OR (ub.blocker_id = mr.sender_id AND ub.blocked_id = $1::UUID)
              )
            ORDER BY (mr.status = 'pending') DESC, mr.created_at DESC
            """,
            [user_id],
        ),
        daeroom.query_db(
            """
            SELECT
                mr.id, mr.sender_id, mr.receiver_id, mr.mode, mr.message,
                mr.match_score, mr.status, mr.created_at,
                u.full_name AS peer_name, u.campus AS peer_campus,
                u.class_type AS peer_class_type, u.is_verified AS peer_is_verified,
                u.avatar_path AS peer_avatar_path,
                m.name AS peer_major_name, f.code AS peer_faculty_code
            FROM match_requests mr
            JOIN users u ON u.id = mr.receiver_id
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE mr.sender_id = $1::UUID
              AND NOT EXISTS (
                  SELECT 1 FROM user_blocks ub
                  WHERE (ub.blocker_id = $1::UUID AND ub.blocked_id = mr.receiver_id)
                     OR (ub.blocker_id = mr.receiver_id AND ub.blocked_id = $1::UUID)
              )
            ORDER BY (mr.status = 'pending') DESC, mr.created_at DESC
            """,
            [user_id],
        ),
    )

    def _format_req(r: dict[str, Any], is_incoming: bool) -> dict[str, Any]:
        av = r.get("peer_avatar_path")
        av_url = (
            av
            if isinstance(av, str) and av.startswith(("http", "/"))
            else daeroom.build_media_url(av, width=128, quality=80)
            if av
            else ""
        )
        score = float(r.get("match_score") or 0.0)
        peer_profile = {
            "id": str(r["sender_id"]) if is_incoming else str(r["receiver_id"]),
            "full_name": r["peer_name"],
            "campus": r.get("peer_campus"),
            "class_type": r.get("peer_class_type"),
            "is_verified": bool(r.get("peer_is_verified", False)),
            "major_name": r.get("peer_major_name"),
            "faculty_code": r.get("peer_faculty_code"),
            "avatar_url": av_url,
        }
        out = {
            "id": str(r["id"]),
            "sender_id": str(r["sender_id"]),
            "receiver_id": str(r["receiver_id"]),
            "mode": r["mode"],
            "message": r.get("message") or "",
            "match_score": score,
            "match_percent": int(round(score * 100)) if score <= 1.0 else int(round(score)),
            "status": r["status"],
            "created_at": r["created_at"],
            "peer": peer_profile,
        }
        if is_incoming:
            out["sender"] = peer_profile
        else:
            out["receiver"] = peer_profile
        return out

    return {
        "incoming": [_format_req(r, True) for r in incoming],
        "outgoing": [_format_req(r, False) for r in outgoing],
    }


@router.post("/api/matches/{request_id}/respond")
async def respond_match_request(
    request_id: str,
    body: MatchRespondRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Accept or decline a match request. On accept, atomically creates direct room + members + icebreaker."""
    receiver_id = str(current_user["id"])

    req_row = await daeroom.query_one(
        """
        SELECT
            mr.id, mr.sender_id, mr.receiver_id, mr.mode, mr.status,
            s.full_name AS sender_name, s.campus AS sender_campus,
            r.full_name AS receiver_name, r.campus AS receiver_campus
        FROM match_requests mr
        JOIN users s ON s.id = mr.sender_id
        JOIN users r ON r.id = mr.receiver_id
        WHERE mr.id = $1::UUID
        LIMIT 1
        """,
        [request_id],
    )
    if not req_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Permintaan match tidak ditemukan.",
        )
    if str(req_row["receiver_id"]) != receiver_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Kamu tidak berhak merespons permintaan ini.",
        )
    if req_row["status"] != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Permintaan ini sudah berstatus '{req_row['status']}'.",
        )

    sender_id = str(req_row["sender_id"])
    if body.action == "decline":
        await daeroom.query_one(
            """
            UPDATE match_requests
            SET status = 'declined'
            WHERE id = $1::UUID AND receiver_id = $2::UUID AND status = 'pending'
            RETURNING id, status
            """,
            [request_id, receiver_id],
        )
        return {
            "request_id": request_id,
            "status": "declined",
            "room_id": None,
        }

    if await is_blocked_between(sender_id, receiver_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tidak dapat menerima match karena status blokir aktif.",
        )

    # Check if a direct room already exists between these two users
    existing_room = await daeroom.query_one(
        """
        SELECT r.id, r.title
        FROM rooms r
        JOIN room_members rm1 ON rm1.room_id = r.id AND rm1.user_id = $1::UUID
        JOIN room_members rm2 ON rm2.room_id = r.id AND rm2.user_id = $2::UUID
        WHERE r.type = 'direct'
        LIMIT 1
        """,
        [sender_id, receiver_id],
    )
    if existing_room:
        await daeroom.query_one(
            """
            UPDATE match_requests
            SET status = 'accepted'
            WHERE id = $1::UUID AND receiver_id = $2::UUID AND status = 'pending'
            RETURNING id
            """,
            [request_id, receiver_id],
        )
        return {
            "request_id": request_id,
            "status": "accepted",
            "room_id": str(existing_room["id"]),
            "room_title": existing_room["title"],
        }

    # Find shared topics for personalized icebreaker
    shared_rows = await daeroom.query_db(
        """
        SELECT DISTINCT t.name
        FROM user_topics ut1
        JOIN user_topics ut2 ON ut1.topic_id = ut2.topic_id
        JOIN topics t ON t.id = ut1.topic_id
        WHERE ut1.user_id = $1::UUID AND ut2.user_id = $2::UUID
        ORDER BY t.name ASC
        LIMIT 5
        """,
        [sender_id, receiver_id],
    )
    shared_topics = [row["name"] for row in shared_rows]

    room_title = f"Diskusi {req_row['sender_name']} & {req_row['receiver_name']}"
    room_desc = (
        f"Ruang kolaborasi 1-on-1 ({req_row['mode']}) antara "
        f"{req_row['sender_name']} dan {req_row['receiver_name']}."
    )
    room_campus = req_row.get("receiver_campus") or req_row.get("sender_campus") or "Online"
    icebreaker_content = build_direct_icebreaker_content(
        sender_name=req_row["sender_name"],
        receiver_name=req_row["receiver_name"],
        mode=req_row["mode"],
        shared_topics=shared_topics,
    )

    # Atomic single-statement PostgreSQL CTE: accept request + create direct room + 2 members + icebreaker
    result = await daeroom.query_one(
        """
        WITH updated_req AS (
            UPDATE match_requests
            SET status = 'accepted'
            WHERE id = $1::UUID AND receiver_id = $2::UUID AND status = 'pending'
            RETURNING id, sender_id, receiver_id, mode
        ),
        new_room AS (
            INSERT INTO rooms (type, title, description, campus, max_members, join_policy, status, created_by)
            SELECT 'direct', $3, $4, $5, 2, 'approval', 'open', ur.sender_id
            FROM updated_req ur
            RETURNING id, type, title, description, campus, created_at
        ),
        inserted_members AS (
            INSERT INTO room_members (room_id, user_id, role_label, member_role)
            SELECT nr.id, m.uid, 'Partner Kolaborasi', m.mrole
            FROM new_room nr
            CROSS JOIN LATERAL (
                SELECT ur.sender_id AS uid, 'owner'::TEXT AS mrole FROM updated_req ur
                UNION ALL
                SELECT ur.receiver_id AS uid, 'member'::TEXT AS mrole FROM updated_req ur
            ) m
            ON CONFLICT (room_id, user_id) DO NOTHING
            RETURNING room_id, user_id
        ),
        icebreaker_msg AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT nr.id, NULL, 'system_agenda', $6
            FROM new_room nr
            RETURNING id, room_id, content, created_at
        )
        SELECT
            nr.id AS room_id,
            nr.title AS room_title,
            nr.type AS room_type,
            im.id AS icebreaker_message_id,
            im.content AS icebreaker_content,
            im.created_at AS icebreaker_created_at
        FROM new_room nr
        JOIN icebreaker_msg im ON im.room_id = nr.id
        """,
        [request_id, receiver_id, room_title, room_desc, room_campus, icebreaker_content],
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Permintaan match sudah diproses sebelumnya.",
        )

    return {
        "request_id": request_id,
        "status": "accepted",
        "room_id": str(result["room_id"]),
        "room_title": result["room_title"],
        "room_type": result["room_type"],
        "icebreaker_message": {
            "id": str(result["icebreaker_message_id"]),
            "room_id": str(result["room_id"]),
            "message_type": "system_agenda",
            "content": result["icebreaker_content"],
            "created_at": result["icebreaker_created_at"],
        },
    }


@router.get("/api/connect")
async def campus_connect_directory(
    faculty_id: int | None = Query(default=None),
    campus: str | None = Query(default=None),
    class_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Cross-major Campus Connect student directory excluding blocked users."""
    user_id = str(current_user["id"])
    students = await _fetch_candidate_profiles(
        user_id,
        faculty_id=faculty_id,
        campus=campus,
        class_type=class_type,
        search=search,
    )
    return {
        "students": students,
        "total": len(students),
    }
