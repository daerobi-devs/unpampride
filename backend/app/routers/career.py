"""Karier & Jasa Mahasiswa endpoints (legal student services & internships/part-time)."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.security import get_current_user
from app.routers.notes import _find_or_create_direct_room
from app.services import daeroom

router = APIRouter(tags=["career"])

ALLOWED_CATEGORIES = {
    "desain",
    "coding",
    "video_foto",
    "menulis",
    "les_privat",
    "mc_event",
    "magang",
    "part_time",
    "lainnya",
}


class CareerListingCreate(BaseModel):
    kind: Literal["service", "opportunity"] = "service"
    title: str = Field(..., min_length=3, max_length=120)
    category: str = "lainnya"
    description: str = Field(default="", max_length=800)
    price_label: str = Field(default="", max_length=80)
    company_or_org: str = Field(default="", max_length=120)
    campus: str = Field(default="Online", max_length=40)
    external_url: str = Field(default="", max_length=300)


class CareerListingPatch(BaseModel):
    status: Literal["open", "closed"]


@router.get("/api/career/listings")
async def list_career_listings(
    kind: str | None = Query(default=None),
    category: str | None = Query(default=None),
    campus: str | None = Query(default=None),
    search: str | None = Query(default=None),
    mine: bool = Query(default=False),
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """List student services and career opportunities with optional filters."""
    me_id = str(current_user["id"])
    clauses: list[str] = ["1=1"]
    params: list[Any] = []

    if kind in {"service", "opportunity"}:
        params.append(kind)
        clauses.append(f"c.kind = ${len(params)}")
    if category and category in ALLOWED_CATEGORIES:
        params.append(category)
        clauses.append(f"c.category = ${len(params)}")
    if campus and campus.strip():
        params.append(campus.strip())
        clauses.append(f"LOWER(c.campus) = LOWER(${len(params)})")
    if search and search.strip():
        params.append(f"%{search.strip().lower()}%")
        idx = len(params)
        clauses.append(
            f"(LOWER(c.title) LIKE ${idx} OR LOWER(c.description) LIKE ${idx} OR LOWER(c.company_or_org) LIKE ${idx})"
        )
    if mine:
        params.append(me_id)
        clauses.append(f"c.user_id = ${len(params)}::UUID")

    where_sql = " AND ".join(clauses)
    rows = await daeroom.query_db(
        f"""
        SELECT
            c.id, c.user_id, c.kind, c.title, c.category, c.description,
            c.price_label, c.company_or_org, c.campus, c.external_url,
            c.status, c.created_at,
            u.full_name AS owner_name,
            u.avatar_path AS owner_avatar,
            u.is_verified AS owner_verified,
            f.code AS owner_faculty_code,
            m.name AS owner_major_name
        FROM career_listings c
        JOIN users u ON u.id = c.user_id
        LEFT JOIN majors m ON m.id = u.major_id
        LEFT JOIN faculties f ON f.id = m.faculty_id
        WHERE {where_sql}
        ORDER BY (c.status = 'open') DESC, c.created_at DESC
        LIMIT 80
        """,
        params,
        readonly=True,
    )
    return {"listings": rows}


@router.post("/api/career/listings", status_code=status.HTTP_201_CREATED)
async def create_career_listing(
    body: CareerListingCreate,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Publish a new student service or internship/part-time listing."""
    me_id = str(current_user["id"])
    cat = body.category.strip().lower()
    if cat not in ALLOWED_CATEGORIES:
        cat = "lainnya"

    ext_url = body.external_url.strip()
    if ext_url and not ext_url.startswith(("https://", "http://")):
        ext_url = f"https://{ext_url}"

    row = await daeroom.query_one(
        """
        INSERT INTO career_listings (
            user_id, kind, title, category, description,
            price_label, company_or_org, campus, external_url, status
        )
        VALUES ($1::UUID, $2, $3, $4, $5, $6, $7, $8, $9, 'open')
        RETURNING
            id, user_id, kind, title, category, description,
            price_label, company_or_org, campus, external_url, status, created_at
        """,
        [
            me_id,
            body.kind,
            body.title.strip(),
            cat,
            body.description.strip(),
            body.price_label.strip(),
            body.company_or_org.strip(),
            body.campus.strip() or "Online",
            ext_url,
        ],
    )
    return {"listing": row}


@router.patch("/api/career/listings/{listing_id}")
async def update_career_listing_status(
    listing_id: str,
    body: CareerListingPatch,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Toggle open/closed status for a listing owned by the current user."""
    me_id = str(current_user["id"])
    updated = await daeroom.query_one(
        """
        UPDATE career_listings
        SET status = $3
        WHERE id = $1::UUID AND user_id = $2::UUID
        RETURNING id, status
        """,
        [listing_id, me_id, body.status],
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing tidak ditemukan atau bukan milikmu.",
        )
    return {"listing": updated}


@router.delete("/api/career/listings/{listing_id}")
async def delete_career_listing(
    listing_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Delete a listing owned by the current user."""
    me_id = str(current_user["id"])
    deleted = await daeroom.query_one(
        "DELETE FROM career_listings WHERE id = $1::UUID AND user_id = $2::UUID RETURNING id",
        [listing_id, me_id],
    )
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing tidak ditemukan atau bukan milikmu.",
        )
    return {"deleted": True, "id": str(deleted["id"])}


@router.post("/api/career/listings/{listing_id}/contact")
async def contact_listing_owner(
    listing_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    """Open or reuse a direct chat room with the listing owner and send an intro."""
    me_id = str(current_user["id"])
    row = await daeroom.query_one(
        """
        SELECT c.id, c.user_id, c.kind, c.title, u.full_name AS owner_name
        FROM career_listings c
        JOIN users u ON u.id = c.user_id
        WHERE c.id = $1::UUID
        LIMIT 1
        """,
        [listing_id],
        readonly=True,
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing tidak ditemukan.",
        )
    owner_id = str(row["user_id"])
    if owner_id == me_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ini adalah postingan milikmu sendiri.",
        )

    room_id = await _find_or_create_direct_room(
        me_id, owner_id, str(row.get("owner_name") or "Direct Chat")
    )
    label = "jasa" if row.get("kind") == "service" else "info peluang"
    intro = f"Halo, saya tertarik dengan {label} \"{row['title']}\" di Karier & Jasa."
    await daeroom.query_one(
        """
        INSERT INTO messages (room_id, sender_id, message_type, content)
        VALUES ($1::UUID, $2::UUID, 'text', $3)
        RETURNING id
        """,
        [room_id, me_id, intro],
    )
    return {"room_id": room_id}
