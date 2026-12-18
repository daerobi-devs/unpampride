"""Study Pods (instant join) and Project & Lomba Hub (multi-role approval) endpoints."""

from __future__ import annotations

import asyncio
import json
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.security import get_current_user
from app.routers.auth import load_full_user_profile
from app.routers.discovery import is_blocked_between
from app.schemas.models import (
    ProjectCreate,
    ProjectJoinRequestCreate,
    ProjectJoinRespondRequest,
    StudyPodCreate,
)
from app.services import daeroom, matchmaking
from app.ws.manager import ws_manager

router = APIRouter(tags=["rooms"])


def _build_pod_icebreaker(title: str, topic_names: list[str]) -> str:
    topic_label = ", ".join(topic_names[:3]) if topic_names else title
    payload = {
        "title": f"Agenda Awal Study Pod: {title}",
        "summary": f"Ruang belajar kolaboratif untuk mendalami {topic_label} bersama mahasiswa UNPAM.",
        "shared_topics": topic_names[:5],
        "prompts": [
            f"Bagian mana dari {topic_names[0] if topic_names else title} yang paling ingin kamu kuasai minggu ini?",
            "Apakah ada catatan kuliah, latihan soal, atau referensi yang bisa dibagikan ke teman pod?",
            "Kapan jadwal terbaik untuk mengadakan sesi belajar bareng 45 menit pertama?",
        ],
        "agenda_45m": [
            {"minute": "00-10", "activity": "Perkenalan anggota pod dan pemetaan kesulitan materi"},
            {"minute": "10-35", "activity": "Diskusi konsep utama dan bedah contoh soal bersama"},
            {"minute": "35-45", "activity": "Simpulan catatan belajar dan jadwal sesi berikutnya"},
        ],
    }
    return json.dumps(payload, ensure_ascii=False)


def _build_project_icebreaker(title: str, role_names: list[str]) -> str:
    role_summary = ", ".join(role_names[:4]) if role_names else "Lintas Jurusan"
    payload = {
        "title": f"Kickoff Tim Proyek: {title}",
        "summary": f"Ruang koordinasi tim lintas jurusan untuk proyek {title}. Role yang dibutuhkan: {role_summary}.",
        "shared_topics": role_names[:5],
        "prompts": [
            "Apa target deliverable utama tim kita dalam dua minggu pertama?",
            "Tools kolaborasi apa yang akan kita gunakan (Figma, GitHub, Google Docs)?",
            "Kapan kita bisa adakan rapat kickoff 45 menit untuk pembagian tugas per role?",
        ],
        "agenda_45m": [
            {"minute": "00-15", "activity": "Penyelarasan tujuan proyek, lomba/PKM, dan ruang lingkup"},
            {"minute": "15-35", "activity": "Pembagian tanggung jawab sesuai role dan timeline sprint 1"},
            {"minute": "35-45", "activity": "Penentuan jadwal sync mingguan dan kanal dokumen bersama"},
        ],
    }
    return json.dumps(payload, ensure_ascii=False)


async def _enrich_rooms(
    room_rows: list[dict[str, Any]],
    current_user_id: str,
    *,
    include_roles: bool = False,
) -> list[dict[str, Any]]:
    """Attach topics, members preview, optional project_roles, and membership flags to rooms."""
    if not room_rows:
        return []

    room_ids = [str(r["id"]) for r in room_rows]

    rt_coro = daeroom.query_db(
        """
        SELECT rt.room_id, t.id AS topic_id, t.name, t.category, t.major_id
        FROM room_topics rt
        JOIN topics t ON t.id = rt.topic_id
        WHERE rt.room_id = ANY($1::UUID[])
        ORDER BY t.name ASC
        """,
        [room_ids],
    )
    mem_coro = daeroom.query_db(
        """
        SELECT
            rm.room_id, rm.user_id, rm.role_label, rm.member_role, rm.joined_at,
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
    )

    roles_by_room: dict[str, list[dict[str, Any]]] = {}
    pending_by_room: dict[str, str] = {}
    pending_count_by_room: dict[str, int] = {}

    if include_roles:
        pr_coro = daeroom.query_db(
            """
            SELECT pr.id, pr.room_id, pr.role_name, pr.topic_id, pr.quota, pr.filled_count,
                   t.name AS topic_name
            FROM project_roles pr
            LEFT JOIN topics t ON t.id = pr.topic_id
            WHERE pr.room_id = ANY($1::UUID[])
            ORDER BY pr.role_name ASC
            """,
            [room_ids],
        )
        my_req_coro = daeroom.query_db(
            """
            SELECT room_id, status
            FROM room_join_requests
            WHERE room_id = ANY($1::UUID[]) AND user_id = $2::UUID
            ORDER BY created_at DESC
            """,
            [room_ids, str(current_user_id)],
        )
        cnt_coro = daeroom.query_db(
            """
            SELECT room_id, COUNT(*)::INT AS cnt
            FROM room_join_requests
            WHERE room_id = ANY($1::UUID[]) AND status = 'pending'
            GROUP BY room_id
            """,
            [room_ids],
        )
        rt_rows, mem_rows, pr_rows, my_req_rows, cnt_rows = await asyncio.gather(
            rt_coro, mem_coro, pr_coro, my_req_coro, cnt_coro
        )
        for row in pr_rows:
            roles_by_room.setdefault(str(row["room_id"]), []).append(
                {
                    "id": str(row["id"]),
                    "role_name": row["role_name"],
                    "topic_id": row.get("topic_id"),
                    "topic_name": row.get("topic_name"),
                    "quota": int(row["quota"]),
                    "filled_count": int(row["filled_count"]),
                }
            )
        for row in my_req_rows:
            rid = str(row["room_id"])
            if rid not in pending_by_room:
                pending_by_room[rid] = row["status"]
        for row in cnt_rows:
            pending_count_by_room[str(row["room_id"])] = int(row["cnt"])
    else:
        rt_rows, mem_rows = await asyncio.gather(rt_coro, mem_coro)

    topics_by_room: dict[str, list[dict[str, Any]]] = {}
    for row in rt_rows:
        topics_by_room.setdefault(str(row["room_id"]), []).append(
            {
                "id": row["topic_id"],
                "topic_id": row["topic_id"],
                "name": row["name"],
                "category": row["category"],
                "major_id": row.get("major_id"),
            }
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

    enriched: list[dict[str, Any]] = []
    for r in room_rows:
        rid = str(r["id"])
        members = members_by_room.get(rid, [])
        is_member = any(m["user_id"] == str(current_user_id) for m in members)
        is_owner = (
            str(r.get("created_by") or "") == str(current_user_id)
            or any(
                m["user_id"] == str(current_user_id) and m["member_role"] == "owner"
                for m in members
            )
        )
        item: dict[str, Any] = {
            "id": rid,
            "type": r["type"],
            "title": r["title"],
            "description": r.get("description") or "",
            "campus": r.get("campus") or "Online",
            "max_members": int(r.get("max_members") or 5),
            "join_policy": r.get("join_policy") or "instant",
            "status": r.get("status") or "open",
            "created_by": str(r["created_by"]) if r.get("created_by") else None,
            "creator_name": r.get("creator_name"),
            "creator_faculty_code": r.get("creator_faculty_code"),
            "created_at": r.get("created_at"),
            "member_count": len(members),
            "members": members,
            "topics": topics_by_room.get(rid, []),
            "room_topics": topics_by_room.get(rid, []),
            "is_member": is_member,
            "is_owner": is_owner,
        }
        if include_roles:
            item["project_roles"] = roles_by_room.get(rid, [])
            item["my_request_status"] = pending_by_room.get(rid)
            item["has_pending_request"] = pending_by_room.get(rid) == "pending"
            item["pending_requests_count"] = pending_count_by_room.get(rid, 0) if is_owner else 0
        enriched.append(item)
    return enriched


@router.get("/api/pods")
async def list_study_pods(
    faculty_id: int | None = Query(default=None),
    campus: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """List open Study Pods with topics & member count, ranked for the current user."""
    user_id = str(current_user["id"])
    rows, full_user = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                r.id, r.type, r.title, r.description, r.campus, r.max_members,
                r.join_policy, r.status, r.created_by, r.created_at,
                u.full_name AS creator_name, f.code AS creator_faculty_code
            FROM rooms r
            LEFT JOIN users u ON u.id = r.created_by
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE r.type = 'study_pod'
              AND r.status IN ('open', 'full')
              AND NOT EXISTS (
                  SELECT 1 FROM user_blocks ub
                  WHERE (ub.blocker_id = $1::UUID AND ub.blocked_id = r.created_by)
                     OR (ub.blocker_id = r.created_by AND ub.blocked_id = $1::UUID)
              )
              AND (
                  $2::INT IS NULL
                  OR f.id = $2::INT
                  OR EXISTS (
                      SELECT 1 FROM room_topics rt
                      JOIN topics t ON t.id = rt.topic_id
                      JOIN majors tm ON tm.id = t.major_id
                      WHERE rt.room_id = r.id AND tm.faculty_id = $2::INT
                  )
              )
              AND ($3::TEXT IS NULL OR LOWER(COALESCE(r.campus, '')) = LOWER($3::TEXT))
              AND (
                  $4::TEXT IS NULL
                  OR r.title ILIKE '%' || $4::TEXT || '%'
                  OR COALESCE(r.description, '') ILIKE '%' || $4::TEXT || '%'
                  OR EXISTS (
                      SELECT 1 FROM room_topics rt2
                      JOIN topics t2 ON t2.id = rt2.topic_id
                      WHERE rt2.room_id = r.id AND t2.name ILIKE '%' || $4::TEXT || '%'
                  )
              )
            ORDER BY (r.status = 'open') DESC, r.created_at DESC
            """,
            [
                user_id,
                faculty_id,
                campus.strip() if campus and campus.strip() else None,
                search.strip() if search and search.strip() else None,
            ],
        ),
        load_full_user_profile(user_id),
    )

    enriched = await _enrich_rooms(rows, user_id, include_roles=False)
    ranked = matchmaking.rank_rooms_for_user(full_user, enriched, limit=50)

    pods: list[dict[str, Any]] = []
    for entry in ranked:
        room_data = dict(entry["room"])
        room_data["match_percent"] = entry["match_percent"]
        room_data["score"] = entry["score"]
        room_data["matched_topics"] = entry["matched_topics"]
        room_data["reasons"] = entry["reasons"]
        pods.append(room_data)

    return {"pods": pods, "total": len(pods)}


@router.post("/api/pods", status_code=status.HTTP_201_CREATED)
async def create_study_pod(
    body: StudyPodCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Create a Study Pod (instant join, 2-5 members), auto-add creator as owner + system_agenda icebreaker."""
    user_id = str(current_user["id"])
    unique_topic_ids = list(dict.fromkeys(int(tid) for tid in body.topic_ids))

    topic_names: list[str] = []
    if unique_topic_ids:
        t_rows = await daeroom.query_db(
            "SELECT id, name FROM topics WHERE id = ANY($1::INT[]) ORDER BY name ASC",
            [unique_topic_ids],
        )
        topic_names = [r["name"] for r in t_rows]
        unique_topic_ids = [int(r["id"]) for r in t_rows]

    icebreaker = _build_pod_icebreaker(body.title.strip(), topic_names)

    # Atomic single-statement CTE: create room + add owner + insert room_topics + insert icebreaker
    created = await daeroom.query_one(
        """
        WITH new_room AS (
            INSERT INTO rooms (type, title, description, campus, max_members, join_policy, status, created_by)
            VALUES ('study_pod', $1, $2, $3, $4, 'instant', 'open', $5::UUID)
            RETURNING id, type, title, description, campus, max_members, join_policy, status, created_by, created_at
        ),
        add_owner AS (
            INSERT INTO room_members (room_id, user_id, role_label, member_role)
            SELECT nr.id, $5::UUID, 'Host Pod', 'owner'
            FROM new_room nr
            RETURNING room_id
        ),
        add_topics AS (
            INSERT INTO room_topics (room_id, topic_id)
            SELECT nr.id, tid
            FROM new_room nr
            CROSS JOIN LATERAL unnest($6::INT[]) AS tid
            ON CONFLICT (room_id, topic_id) DO NOTHING
            RETURNING topic_id
        ),
        add_icebreaker AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT nr.id, NULL, 'system_agenda', $7
            FROM new_room nr
            RETURNING id AS icebreaker_id
        )
        SELECT nr.*, ai.icebreaker_id
        FROM new_room nr
        JOIN add_icebreaker ai ON TRUE
        """,
        [
            body.title.strip(),
            body.description.strip(),
            body.campus.strip() or "Online",
            int(body.max_members),
            user_id,
            unique_topic_ids,
            icebreaker,
        ],
    )
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal membuat Study Pod.",
        )

    enriched = await _enrich_rooms([created], user_id, include_roles=False)
    return enriched[0]


@router.post("/api/pods/{room_id}/join")
async def join_study_pod(
    room_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Instant-join an open Study Pod up to max_members, adding member + system join notice atomically."""
    user_id = str(current_user["id"])

    room = await daeroom.query_one(
        """
        SELECT id, type, title, max_members, join_policy, status, created_by
        FROM rooms
        WHERE id = $1::UUID
        LIMIT 1
        """,
        [room_id],
    )
    if not room or room["type"] != "study_pod":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Study Pod tidak ditemukan.",
        )

    if room.get("created_by") and await is_blocked_between(user_id, str(room["created_by"])):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tidak dapat bergabung ke Study Pod ini karena pembatasan blokir.",
        )

    existing_member = await daeroom.query_one(
        "SELECT room_id FROM room_members WHERE room_id = $1::UUID AND user_id = $2::UUID LIMIT 1",
        [room_id, user_id],
    )
    if existing_member:
        return {
            "status": "already_member",
            "room_id": str(room["id"]),
            "title": room["title"],
            "joined": True,
            "already_member": True,
        }

    join_notice = f"{current_user['full_name']} bergabung ke Study Pod {room['title']}."

    # Atomic single-statement CTE: enforce capacity < max_members + insert member + update full status + system notice
    result = await daeroom.query_one(
        """
        WITH target AS (
            SELECT
                r.id,
                r.max_members,
                (SELECT COUNT(*)::INT FROM room_members rm WHERE rm.room_id = r.id) AS current_count
            FROM rooms r
            WHERE r.id = $1::UUID
              AND r.type = 'study_pod'
              AND r.join_policy = 'instant'
              AND r.status = 'open'
              AND NOT EXISTS (
                  SELECT 1 FROM room_members rm2
                  WHERE rm2.room_id = r.id AND rm2.user_id = $2::UUID
              )
        ),
        added AS (
            INSERT INTO room_members (room_id, user_id, role_label, member_role)
            SELECT t.id, $2::UUID, 'Anggota', 'member'
            FROM target t
            WHERE t.current_count < t.max_members
            ON CONFLICT (room_id, user_id) DO NOTHING
            RETURNING room_id, user_id, joined_at
        ),
        updated_room AS (
            UPDATE rooms
            SET status = CASE
                WHEN (SELECT current_count + 1 FROM target) >= max_members THEN 'full'
                ELSE 'open'
            END
            WHERE id IN (SELECT room_id FROM added)
            RETURNING id, status
        ),
        notice AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT a.room_id, NULL, 'system_agenda', $3
            FROM added a
            RETURNING id, room_id, message_type, content, created_at
        )
        SELECT
            a.room_id,
            a.joined_at,
            ur.status AS room_status,
            n.id AS message_id,
            n.content AS notice_content,
            n.created_at AS notice_created_at
        FROM added a
        LEFT JOIN updated_room ur ON ur.id = a.room_id
        LEFT JOIN notice n ON n.room_id = a.room_id
        """,
        [room_id, user_id, join_notice],
    )

    if not result:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Study Pod sudah penuh atau tidak lagi menerima anggota baru.",
        )

    if result.get("message_id"):
        await ws_manager.broadcast_to_room(
            str(result["room_id"]),
            {
                "event": "message",
                "message": {
                    "id": str(result["message_id"]),
                    "room_id": str(result["room_id"]),
                    "sender_id": None,
                    "sender_name": "Sistem UNPAM PRIDE",
                    "message_type": "system_agenda",
                    "content": result["notice_content"],
                    "image_path": None,
                    "image_url": "",
                    "created_at": str(result["notice_created_at"]),
                },
            },
        )

    return {
        "status": "joined",
        "room_id": str(result["room_id"]),
        "title": room["title"],
        "room_status": result.get("room_status") or "open",
        "joined": True,
        "already_member": False,
        "joined_at": result.get("joined_at"),
    }


@router.post("/api/pods/{room_id}/leave")
async def leave_study_pod(
    room_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Allow a non-owner member to leave a Study Pod cleanly and reopen capacity if needed."""
    user_id = str(current_user["id"])

    membership = await daeroom.query_one(
        """
        SELECT r.id, r.type, r.title, r.max_members, r.created_by, rm.member_role
        FROM rooms r
        JOIN room_members rm ON rm.room_id = r.id
        WHERE r.id = $1::UUID AND rm.user_id = $2::UUID
        LIMIT 1
        """,
        [room_id, user_id],
    )
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Kamu tidak terdaftar sebagai anggota Study Pod ini.",
        )
    if membership.get("type") != "study_pod":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fitur keluar cepat hanya berlaku untuk Study Pod.",
        )
    if membership.get("member_role") == "owner" or str(membership.get("created_by") or "") == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Pembuat (Host) Study Pod tidak dapat keluar dari pod miliknya sendiri.",
        )

    leave_notice = f"{current_user.get('full_name') or 'Mahasiswa UNPAM'} keluar dari Study Pod."
    result = await daeroom.query_one(
        """
        WITH removed AS (
            DELETE FROM room_members
            WHERE room_id = $1::UUID AND user_id = $2::UUID AND member_role <> 'owner'
            RETURNING room_id, user_id
        ),
        reopened AS (
            UPDATE rooms r
            SET status = 'open'
            WHERE r.id IN (SELECT room_id FROM removed)
              AND r.status = 'full'
              AND (SELECT COUNT(*) FROM room_members rm WHERE rm.room_id = r.id) < r.max_members
            RETURNING r.id, r.status
        ),
        notice AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT rem.room_id, NULL, 'system_agenda', $3
            FROM removed rem
            RETURNING id, room_id, content, created_at
        )
        SELECT
            rem.room_id,
            re.status AS room_status,
            n.id AS message_id,
            n.content AS notice_content,
            n.created_at AS notice_created_at
        FROM removed rem
        LEFT JOIN reopened re ON re.id = rem.room_id
        LEFT JOIN notice n ON n.room_id = rem.room_id
        """,
        [room_id, user_id, leave_notice],
    )
    if not result:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Gagal keluar dari Study Pod.",
        )

    if result.get("message_id"):
        await ws_manager.broadcast_to_room(
            str(result["room_id"]),
            {
                "event": "message",
                "message": {
                    "id": str(result["message_id"]),
                    "room_id": str(result["room_id"]),
                    "sender_id": None,
                    "sender_name": "Sistem UNPAM PRIDE",
                    "message_type": "system_agenda",
                    "content": result["notice_content"],
                    "image_path": None,
                    "image_url": "",
                    "created_at": str(result["notice_created_at"]),
                },
            },
        )

    return {
        "status": "left",
        "room_id": str(result["room_id"]),
        "room_status": result.get("room_status") or "open",
    }


@router.get("/api/projects")
async def list_projects(
    search: str | None = Query(default=None),
    campus: str | None = Query(default=None),
    role_topic_id: int | None = Query(default=None),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """List open Project & Lomba Hub teams with multi-role slots and ranked match scores."""
    user_id = str(current_user["id"])
    rows, full_user = await asyncio.gather(
        daeroom.query_db(
            """
            SELECT
                r.id, r.type, r.title, r.description, r.campus, r.max_members,
                r.join_policy, r.status, r.created_by, r.created_at,
                u.full_name AS creator_name, f.code AS creator_faculty_code
            FROM rooms r
            LEFT JOIN users u ON u.id = r.created_by
            LEFT JOIN majors m ON m.id = u.major_id
            LEFT JOIN faculties f ON f.id = m.faculty_id
            WHERE r.type = 'project_team'
              AND r.status IN ('open', 'full')
              AND NOT EXISTS (
                  SELECT 1 FROM user_blocks ub
                  WHERE (ub.blocker_id = $1::UUID AND ub.blocked_id = r.created_by)
                     OR (ub.blocker_id = r.created_by AND ub.blocked_id = $1::UUID)
              )
              AND ($2::TEXT IS NULL OR LOWER(COALESCE(r.campus, '')) = LOWER($2::TEXT))
              AND (
                  $3::INT IS NULL
                  OR EXISTS (
                      SELECT 1 FROM project_roles pr
                      WHERE pr.room_id = r.id AND pr.topic_id = $3::INT
                  )
                  OR EXISTS (
                      SELECT 1 FROM room_topics rt
                      WHERE rt.room_id = r.id AND rt.topic_id = $3::INT
                  )
              )
              AND (
                  $4::TEXT IS NULL
                  OR r.title ILIKE '%' || $4::TEXT || '%'
                  OR COALESCE(r.description, '') ILIKE '%' || $4::TEXT || '%'
                  OR EXISTS (
                      SELECT 1 FROM project_roles pr2
                      WHERE pr2.room_id = r.id AND pr2.role_name ILIKE '%' || $4::TEXT || '%'
                  )
                  OR EXISTS (
                      SELECT 1 FROM room_topics rt2
                      JOIN topics t2 ON t2.id = rt2.topic_id
                      WHERE rt2.room_id = r.id AND t2.name ILIKE '%' || $4::TEXT || '%'
                  )
              )
            ORDER BY (r.status = 'open') DESC, r.created_at DESC
            """,
            [
                user_id,
                campus.strip() if campus and campus.strip() else None,
                role_topic_id,
                search.strip() if search and search.strip() else None,
            ],
        ),
        load_full_user_profile(user_id),
    )

    enriched = await _enrich_rooms(rows, user_id, include_roles=True)
    ranked = matchmaking.rank_rooms_for_user(full_user, enriched, limit=50)

    projects: list[dict[str, Any]] = []
    for entry in ranked:
        room_data = dict(entry["room"])
        room_data["match_percent"] = entry["match_percent"]
        room_data["score"] = entry["score"]
        room_data["matched_topics"] = entry["matched_topics"]
        room_data["matched_roles"] = entry["matched_roles"]
        room_data["reasons"] = entry["reasons"]
        projects.append(room_data)

    return {"projects": projects, "total": len(projects)}


@router.post("/api/projects", status_code=status.HTTP_201_CREATED)
async def create_project(
    body: ProjectCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Create a multi-role Project Hub team (approval join policy) atomically with roles, owner & icebreaker."""
    user_id = str(current_user["id"])

    role_names = [r.role_name.strip() for r in body.roles]
    role_topic_ids = [int(r.topic_id) if r.topic_id is not None else None for r in body.roles]
    role_quotas = [int(r.quota) for r in body.roles]

    combined_topic_ids = list(
        dict.fromkeys(
            [int(tid) for tid in body.topic_ids]
            + [int(tid) for tid in role_topic_ids if tid is not None]
        )
    )
    valid_topic_ids: list[int] = []
    if combined_topic_ids:
        t_rows = await daeroom.query_db(
            "SELECT id FROM topics WHERE id = ANY($1::INT[])",
            [combined_topic_ids],
        )
        valid_set = {int(r["id"]) for r in t_rows}
        valid_topic_ids = [tid for tid in combined_topic_ids if tid in valid_set]
        role_topic_ids = [tid if tid in valid_set else None for tid in role_topic_ids]

    total_quota = sum(role_quotas)
    computed_max = body.max_members if body.max_members is not None else max(2, min(20, 1 + total_quota))
    icebreaker = _build_project_icebreaker(body.title.strip(), role_names)

    # Atomic single-statement CTE: create project room + owner + room_topics + project_roles + icebreaker
    created = await daeroom.query_one(
        """
        WITH new_room AS (
            INSERT INTO rooms (type, title, description, campus, max_members, join_policy, status, created_by)
            VALUES ('project_team', $1, $2, $3, $4, 'approval', 'open', $5::UUID)
            RETURNING id, type, title, description, campus, max_members, join_policy, status, created_by, created_at
        ),
        add_owner AS (
            INSERT INTO room_members (room_id, user_id, role_label, member_role)
            SELECT nr.id, $5::UUID, 'Project Lead', 'owner'
            FROM new_room nr
            RETURNING room_id
        ),
        add_topics AS (
            INSERT INTO room_topics (room_id, topic_id)
            SELECT nr.id, tid
            FROM new_room nr
            CROSS JOIN LATERAL unnest($6::INT[]) AS tid
            ON CONFLICT (room_id, topic_id) DO NOTHING
            RETURNING topic_id
        ),
        add_roles AS (
            INSERT INTO project_roles (room_id, role_name, topic_id, quota, filled_count)
            SELECT nr.id, r.rname, r.rtid, r.rquota, 0
            FROM new_room nr
            CROSS JOIN LATERAL unnest($7::TEXT[], $8::INT[], $9::INT[]) AS r(rname, rtid, rquota)
            RETURNING id
        ),
        add_icebreaker AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT nr.id, NULL, 'system_agenda', $10
            FROM new_room nr
            RETURNING id AS icebreaker_id
        )
        SELECT nr.*, ai.icebreaker_id
        FROM new_room nr
        JOIN add_icebreaker ai ON TRUE
        """,
        [
            body.title.strip(),
            body.description.strip(),
            body.campus.strip() or "Online",
            int(computed_max),
            user_id,
            valid_topic_ids,
            role_names,
            role_topic_ids,
            role_quotas,
            icebreaker,
        ],
    )
    if not created:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Gagal membuat tim proyek.",
        )

    enriched = await _enrich_rooms([created], user_id, include_roles=True)
    return enriched[0]


@router.post("/api/projects/{room_id}/request-join", status_code=status.HTTP_201_CREATED)
async def request_join_project(
    room_id: str,
    body: ProjectJoinRequestCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Submit a join request for a specific open role in a Project Hub team."""
    user_id = str(current_user["id"])

    room = await daeroom.query_one(
        "SELECT id, type, title, status, created_by FROM rooms WHERE id = $1::UUID LIMIT 1",
        [room_id],
    )
    if not room or room["type"] != "project_team":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tim proyek tidak ditemukan.",
        )
    if room["status"] != "open":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tim proyek ini tidak sedang membuka pendaftaran.",
        )
    if room.get("created_by") and await is_blocked_between(user_id, str(room["created_by"])):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tidak dapat mengajukan bergabung karena pembatasan blokir.",
        )

    already_member = await daeroom.query_one(
        "SELECT 1 AS ok FROM room_members WHERE room_id = $1::UUID AND user_id = $2::UUID LIMIT 1",
        [room_id, user_id],
    )
    if already_member:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Kamu sudah terdaftar sebagai anggota tim proyek ini.",
        )

    existing_pending = await daeroom.query_one(
        """
        SELECT id FROM room_join_requests
        WHERE room_id = $1::UUID AND user_id = $2::UUID AND status = 'pending'
        LIMIT 1
        """,
        [room_id, user_id],
    )
    if existing_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Pengajuan bergabungmu pada proyek ini masih menunggu persetujuan.",
        )

    role_id: str | None = body.project_role_id
    role_name: str | None = None
    if role_id:
        role_row = await daeroom.query_one(
            """
            SELECT id, role_name, quota, filled_count
            FROM project_roles
            WHERE id = $1::UUID AND room_id = $2::UUID
            LIMIT 1
            """,
            [role_id, room_id],
        )
        if not role_row:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Role proyek tidak ditemukan pada tim ini.",
            )
        if int(role_row["filled_count"]) >= int(role_row["quota"]):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Kuota untuk role yang dipilih sudah terpenuhi.",
            )
        role_name = role_row["role_name"]

    created = await daeroom.query_one(
        """
        INSERT INTO room_join_requests (room_id, user_id, project_role_id, note, status)
        VALUES ($1::UUID, $2::UUID, $3::UUID, $4, 'pending')
        RETURNING id, room_id, user_id, project_role_id, note, status, created_at
        """,
        [room_id, user_id, role_id, body.note.strip()],
    )
    return {
        "id": str(created["id"]),
        "room_id": str(created["room_id"]),
        "user_id": str(created["user_id"]),
        "project_role_id": str(created["project_role_id"]) if created.get("project_role_id") else None,
        "role_name": role_name,
        "note": created.get("note") or "",
        "status": created["status"],
        "created_at": created["created_at"],
    }


@router.get("/api/projects/{room_id}/requests")
async def list_project_requests(
    room_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Allow the project owner to view pending (and processed) join requests."""
    user_id = str(current_user["id"])

    owner_check = await daeroom.query_one(
        """
        SELECT r.id, r.title
        FROM rooms r
        WHERE r.id = $1::UUID
          AND r.type = 'project_team'
          AND (
              r.created_by = $2::UUID
              OR EXISTS (
                  SELECT 1 FROM room_members rm
                  WHERE rm.room_id = r.id AND rm.user_id = $2::UUID AND rm.member_role = 'owner'
              )
          )
        LIMIT 1
        """,
        [room_id, user_id],
    )
    if not owner_check:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Hanya pembuat proyek yang dapat melihat daftar pelamar.",
        )

    rows = await daeroom.query_db(
        """
        SELECT
            jr.id, jr.room_id, jr.user_id, jr.project_role_id, jr.note, jr.status, jr.created_at,
            pr.role_name, pr.quota, pr.filled_count,
            u.full_name, u.campus, u.class_type, u.semester, u.bio, u.is_verified, u.avatar_path,
            m.name AS major_name, f.code AS faculty_code
        FROM room_join_requests jr
        JOIN users u ON u.id = jr.user_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        LEFT JOIN project_roles pr ON pr.id = jr.project_role_id
        WHERE jr.room_id = $1::UUID
        ORDER BY (jr.status = 'pending') DESC, jr.created_at ASC
        """,
        [room_id],
    )

    requests_out: list[dict[str, Any]] = []
    for r in rows:
        av = r.get("avatar_path")
        av_url = (
            av
            if isinstance(av, str) and av.startswith(("http", "/"))
            else daeroom.build_media_url(av, width=128, quality=80)
            if av
            else ""
        )
        applicant_obj = {
            "id": str(r["user_id"]),
            "full_name": r["full_name"],
            "campus": r.get("campus"),
            "class_type": r.get("class_type"),
            "semester": r.get("semester"),
            "bio": r.get("bio") or "",
            "is_verified": bool(r.get("is_verified", False)),
            "major_name": r.get("major_name"),
            "faculty_code": r.get("faculty_code"),
            "avatar_url": av_url,
        }
        requests_out.append(
            {
                "id": str(r["id"]),
                "room_id": str(r["room_id"]),
                "user_id": str(r["user_id"]),
                "project_role_id": str(r["project_role_id"]) if r.get("project_role_id") else None,
                "role_name": r.get("role_name") or "Anggota Tim",
                "role_quota": r.get("quota"),
                "role_filled_count": r.get("filled_count"),
                "note": r.get("note") or "",
                "status": r["status"],
                "created_at": r["created_at"],
                "full_name": r["full_name"],
                "major_name": r.get("major_name"),
                "faculty_code": r.get("faculty_code"),
                "is_verified": bool(r.get("is_verified", False)),
                "user": applicant_obj,
                "applicant": applicant_obj,
            }
        )

    return {
        "room_id": str(owner_check["id"]),
        "room_title": owner_check["title"],
        "requests": requests_out,
    }


@router.post("/api/projects/requests/{req_id}/respond")
async def respond_project_join_request(
    req_id: str,
    body: ProjectJoinRespondRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Approve or reject a project join request. Approval atomically verifies quota, adds member, and increments filled_count."""
    owner_id = str(current_user["id"])

    req_meta = await daeroom.query_one(
        """
        SELECT
            jr.id, jr.room_id, jr.user_id, jr.project_role_id, jr.status,
            r.created_by, r.title AS room_title,
            u.full_name AS applicant_name,
            EXISTS (
                SELECT 1 FROM room_members rm
                WHERE rm.room_id = r.id AND rm.user_id = $2::UUID AND rm.member_role = 'owner'
            ) AS is_owner_member
        FROM room_join_requests jr
        JOIN rooms r ON r.id = jr.room_id
        JOIN users u ON u.id = jr.user_id
        WHERE jr.id = $1::UUID
        LIMIT 1
        """,
        [req_id, owner_id],
    )
    if not req_meta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengajuan bergabung tidak ditemukan.",
        )

    if str(req_meta.get("created_by") or "") != owner_id and not req_meta.get("is_owner_member"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Hanya pembuat proyek yang dapat menyetujui atau menolak pelamar.",
        )

    if req_meta["status"] != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Pengajuan ini sudah berstatus '{req_meta['status']}'.",
        )

    if body.action == "reject":
        await daeroom.query_one(
            """
            UPDATE room_join_requests
            SET status = 'rejected'
            WHERE id = $1::UUID AND status = 'pending'
            RETURNING id, status
            """,
            [req_id],
        )
        return {
            "request_id": req_id,
            "room_id": str(req_meta["room_id"]),
            "status": "rejected",
        }

    # Atomic single-statement CTE: check quota -> increment filled_count -> mark approved -> add room_member -> insert notice
    approved = await daeroom.query_one(
        """
        WITH req_info AS (
            SELECT
                jr.id,
                jr.room_id,
                jr.user_id,
                jr.project_role_id,
                COALESCE(pr.role_name, 'Anggota Tim') AS role_label
            FROM room_join_requests jr
            JOIN rooms r ON r.id = jr.room_id
            LEFT JOIN project_roles pr ON pr.id = jr.project_role_id
            WHERE jr.id = $1::UUID
              AND jr.status = 'pending'
              AND (
                  r.created_by = $2::UUID
                  OR EXISTS (
                      SELECT 1 FROM room_members rm
                      WHERE rm.room_id = r.id AND rm.user_id = $2::UUID AND rm.member_role = 'owner'
                  )
              )
              AND (jr.project_role_id IS NULL OR pr.filled_count < pr.quota)
        ),
        inc_role AS (
            UPDATE project_roles pr
            SET filled_count = pr.filled_count + 1
            FROM req_info ri
            WHERE pr.id = ri.project_role_id
              AND pr.filled_count < pr.quota
            RETURNING pr.id, pr.filled_count, pr.quota
        ),
        approved_req AS (
            UPDATE room_join_requests jr
            SET status = 'approved'
            FROM req_info ri
            WHERE jr.id = ri.id
              AND (ri.project_role_id IS NULL OR EXISTS (SELECT 1 FROM inc_role))
            RETURNING jr.id, jr.room_id, jr.user_id, jr.project_role_id, ri.role_label
        ),
        added_member AS (
            INSERT INTO room_members (room_id, user_id, role_label, member_role)
            SELECT ar.room_id, ar.user_id, ar.role_label, 'member'
            FROM approved_req ar
            ON CONFLICT (room_id, user_id) DO UPDATE
            SET role_label = EXCLUDED.role_label
            RETURNING room_id, user_id, role_label
        ),
        join_notice AS (
            INSERT INTO messages (room_id, sender_id, message_type, content)
            SELECT ar.room_id, NULL, 'system_agenda', $3 || ' resmi bergabung ke tim sebagai ' || ar.role_label || '.'
            FROM approved_req ar
            RETURNING id, room_id, content, created_at
        )
        SELECT
            ar.id AS request_id,
            ar.room_id,
            ar.user_id,
            ar.project_role_id,
            ar.role_label,
            ir.filled_count,
            ir.quota,
            jn.id AS message_id,
            jn.content AS notice_content,
            jn.created_at AS notice_created_at
        FROM approved_req ar
        LEFT JOIN inc_role ir ON ir.id = ar.project_role_id
        LEFT JOIN join_notice jn ON jn.room_id = ar.room_id
        """,
        [req_id, owner_id, req_meta["applicant_name"]],
    )

    if not approved:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Kuota role sudah penuh atau pengajuan tidak lagi valid.",
        )

    if approved.get("message_id"):
        await ws_manager.broadcast_to_room(
            str(approved["room_id"]),
            {
                "event": "message",
                "message": {
                    "id": str(approved["message_id"]),
                    "room_id": str(approved["room_id"]),
                    "sender_id": None,
                    "sender_name": "Sistem UNPAM PRIDE",
                    "message_type": "system_agenda",
                    "content": approved["notice_content"],
                    "image_path": None,
                    "image_url": "",
                    "created_at": str(approved["notice_created_at"]),
                },
            },
        )

    return {
        "request_id": str(approved["request_id"]),
        "room_id": str(approved["room_id"]),
        "user_id": str(approved["user_id"]),
        "role_label": approved["role_label"],
        "filled_count": approved.get("filled_count"),
        "quota": approved.get("quota"),
        "status": "approved",
    }
