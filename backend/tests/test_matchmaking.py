"""Comprehensive unit test suite for UNPAM PRIDE Matchmaking Engine."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field
from pathlib import Path

import pytest

from app.services.matchmaking import (
    COLD_START_THRESHOLD,
    WEIGHT_CONTEXT,
    WEIGHT_SCHEDULE,
    WEIGHT_TOPIC,
    WEIGHT_TRUST,
    compute_context_score,
    compute_schedule_overlap,
    compute_topic_similarity,
    compute_trust_score,
    rank_peer_matches,
    rank_rooms_for_user,
)

EMOJI_PATTERN = re.compile(
    r"[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B50\u2705\u274C]"
)


def _make_user(
    user_id: str = "u-1",
    full_name: str = "Raka Pratama",
    campus: str = "Viktor",
    class_type: str = "Reguler A",
    active_modes: list[str] | None = None,
    topics: list[dict] | None = None,
    availability_slots: list[dict] | None = None,
    is_verified: bool = True,
    avg_rating: float | None = 4.5,
    review_count: int | None = 4,
    reliability_score: float = 0.95,
    **extra,
) -> dict:
    data = {
        "id": user_id,
        "full_name": full_name,
        "campus": campus,
        "class_type": class_type,
        "active_modes": active_modes if active_modes is not None else ["study"],
        "topics": topics if topics is not None else [],
        "availability_slots": availability_slots if availability_slots is not None else [],
        "is_verified": is_verified,
        "avg_rating": avg_rating,
        "review_count": review_count,
        "reliability_score": reliability_score,
    }
    data.update(extra)
    return data


# ---------------------------------------------------------------------------
# 1. Topic Similarity Tests (Peer Parity, Complementary, Interest, Zero-Vector)
# ---------------------------------------------------------------------------


def test_topic_similarity_peer_parity_exact():
    user_topics = [
        {"topic_id": 1, "name": "Kalkulus", "relation_type": "seeking", "proficiency_level": 2},
        {"topic_id": 2, "name": "Basis Data", "relation_type": "seeking", "proficiency_level": 3},
    ]
    cand_topics = [
        {"topic_id": 1, "name": "Kalkulus", "relation_type": "seeking", "proficiency_level": 2},
        {"topic_id": 2, "name": "Basis Data", "relation_type": "seeking", "proficiency_level": 3},
    ]

    score, matched = compute_topic_similarity(user_topics, cand_topics)
    assert score == pytest.approx(1.0, abs=1e-6)
    assert set(matched) == {"Kalkulus", "Basis Data"}


def test_topic_similarity_complementary_beats_peer_parity():
    user_topics = [
        {"topic_id": 1, "name": "Kalkulus", "relation_type": "seeking", "proficiency_level": 2},
        {"topic_id": 2, "name": "Statistika", "relation_type": "seeking", "proficiency_level": 2},
    ]
    peer_candidate = [
        {"topic_id": 1, "name": "Kalkulus", "relation_type": "seeking", "proficiency_level": 2},
        {"topic_id": 3, "name": "Jaringan Komputer", "relation_type": "seeking", "proficiency_level": 3},
    ]
    mentor_candidate = [
        {"topic_id": 1, "name": "Kalkulus", "relation_type": "offering", "proficiency_level": 5},
        {"topic_id": 3, "name": "Jaringan Komputer", "relation_type": "seeking", "proficiency_level": 3},
    ]

    peer_score, peer_names = compute_topic_similarity(user_topics, peer_candidate)
    comp_score, comp_names = compute_topic_similarity(user_topics, mentor_candidate)

    assert peer_names == ["Kalkulus"]
    assert comp_names == ["Kalkulus"]
    assert peer_score == pytest.approx(0.5, abs=1e-4)
    # With 1.25x complementary bonus capped cleanly at 1.25 before cosine norm:
    # u = [1.25, 1.0, 0.0], v = [1.25, 0.0, 1.0] -> 1.5625 / 2.5625 ~= 0.6098
    assert comp_score == pytest.approx(1.5625 / 2.5625, abs=1e-4)
    assert comp_score > peer_score
    assert 0.0 <= comp_score <= 1.0


def test_topic_similarity_reverse_complementary_user_offers_candidate_seeks():
    user_topics = [
        {"topic_id": 10, "name": "Pemrograman Web", "relation_type": "offering", "proficiency_level": 5},
        {"topic_id": 11, "name": "UI/UX Design", "relation_type": "offering", "proficiency_level": 4},
    ]
    cand_topics = [
        {"topic_id": 10, "name": "Pemrograman Web", "relation_type": "seeking", "proficiency_level": 1},
        {"topic_id": 12, "name": "Hukum Bisnis", "relation_type": "seeking", "proficiency_level": 2},
    ]

    score, matched = compute_topic_similarity(user_topics, cand_topics)
    assert matched == ["Pemrograman Web"]
    assert score > 0.55
    assert score <= 1.0


def test_topic_similarity_shared_interest_campus_connect():
    user_topics = [
        {"topic_id": 20, "name": "Public Speaking", "relation_type": "interest"},
        {"topic_id": 21, "name": "Kewirausahaan", "relation_type": "interest"},
    ]
    cand_topics = [
        {"topic_id": 20, "name": "Public Speaking", "relation_type": "interest"},
        {"topic_id": 21, "name": "Kewirausahaan", "relation_type": "interest"},
    ]

    score, matched = compute_topic_similarity(user_topics, cand_topics)
    assert score == pytest.approx(1.0, abs=1e-6)
    assert set(matched) == {"Public Speaking", "Kewirausahaan"}


def test_topic_similarity_zero_vector_and_disjoint_edge_cases():
    sample = [{"topic_id": 1, "name": "Skripsi", "relation_type": "seeking"}]
    other = [{"topic_id": 99, "name": "Akuntansi Biaya", "relation_type": "seeking"}]

    for left, right in [
        ([], []),
        (sample, []),
        ([], sample),
        (None, sample),
        (sample, other),
    ]:
        score, matched = compute_topic_similarity(left, right)
        assert not math.isnan(score)
        assert score == 0.0
        assert matched == []


# ---------------------------------------------------------------------------
# 2. Schedule Overlap Tests
# ---------------------------------------------------------------------------


def test_schedule_overlap_exact_partial_disjoint_and_empty():
    slots_a = [
        {"day_of_week": "senin", "time_block": "malam", "mode_pref": "online"},
        {"day_of_week": "rabu", "time_block": "sore", "mode_pref": "hybrid"},
    ]
    slots_exact = [
        {"day_of_week": "Rabu", "time_block": "Sore"},
        {"day_of_week": "Monday", "time_block": "MALAM"},
    ]
    slots_partial = [
        {"day_of_week": "senin", "time_block": "malam"},
        {"day_of_week": "sabtu", "time_block": "pagi"},
    ]
    slots_disjoint = [
        {"day_of_week": "minggu", "time_block": "pagi"},
    ]

    exact_score, exact_labels = compute_schedule_overlap(slots_a, slots_exact)
    assert exact_score == pytest.approx(1.0, abs=1e-6)
    assert exact_labels == ["Senin Malam", "Rabu Sore"]

    partial_score, partial_labels = compute_schedule_overlap(slots_a, slots_partial)
    assert partial_score == pytest.approx(0.5, abs=1e-6)
    assert partial_labels == ["Senin Malam"]

    disjoint_score, disjoint_labels = compute_schedule_overlap(slots_a, slots_disjoint)
    assert disjoint_score == 0.0
    assert disjoint_labels == []

    empty_score, empty_labels = compute_schedule_overlap([], slots_a)
    assert empty_score == 0.0
    assert empty_labels == []


def test_schedule_overlap_tuple_and_int_day_inputs():
    score, labels = compute_schedule_overlap(
        [(1, "pagi"), (6, "siang")],
        [("senin", "pagi"), ("sabtu", "siang")],
    )
    assert score == pytest.approx(1.0, abs=1e-6)
    assert labels == ["Senin Pagi", "Sabtu Siang"]


# ---------------------------------------------------------------------------
# 3. Context Score Tests
# ---------------------------------------------------------------------------


def test_context_score_perfect_alignment():
    user = _make_user(
        campus="Viktor",
        class_type="Reguler B",
        active_modes=["study", "project"],
        availability_slots=[{"day_of_week": "senin", "time_block": "malam", "mode_pref": "hybrid"}],
    )
    cand = _make_user(
        user_id="u-2",
        campus="Kampus Viktor",
        class_type="Reg B",
        active_modes=["study"],
        availability_slots=[{"day_of_week": "senin", "time_block": "malam", "mode_pref": "offline"}],
    )

    score, reasons = compute_context_score(user, cand, target_mode="study")
    assert score == pytest.approx(1.0, abs=1e-6)
    assert any("UNPAM Viktor" in r for r in reasons)
    assert any("Reguler B" in r for r in reasons)


def test_context_score_incompatible_mode_and_delivery_lower():
    user = _make_user(
        campus="Pusat",
        class_type="Reguler A",
        active_modes=["study"],
        availability_slots=[{"day_of_week": "senin", "time_block": "pagi", "mode_pref": "offline"}],
    )
    cand = _make_user(
        user_id="u-2",
        campus="Serang",
        class_type="Reguler C",
        active_modes=["connect"],
        availability_slots=[{"day_of_week": "sabtu", "time_block": "pagi", "mode_pref": "online"}],
    )

    score, _ = compute_context_score(user, cand, target_mode="study")
    assert 0.0 <= score < 0.25


def test_context_score_witana_harja_and_online_compatibility():
    user = _make_user(
        campus="Witana Harja",
        class_type="Reguler A",
        availability_slots=[{"day_of_week": "selasa", "time_block": "siang", "mode_pref": "online"}],
    )
    cand = _make_user(
        user_id="u-2",
        campus="Online",
        class_type="Reguler A",
        active_modes=["study"],
        availability_slots=[{"day_of_week": "selasa", "time_block": "siang", "mode_pref": "online"}],
    )

    score, reasons = compute_context_score(user, cand, target_mode="study")
    assert score >= 0.85
    assert any("online" in r.lower() for r in reasons)


# ---------------------------------------------------------------------------
# 4. Trust Score Tests
# ---------------------------------------------------------------------------


def test_trust_score_verified_max_and_unverified_bounds():
    perfect_cand = _make_user(is_verified=True, avg_rating=5.0, review_count=10, reliability_score=1.0)
    assert compute_trust_score(perfect_cand) == pytest.approx(1.0, abs=1e-6)

    low_cand = _make_user(is_verified=False, avg_rating=1.0, review_count=3, reliability_score=0.2)
    expected_low = 0.0 + (1.0 / 5.0) * 0.35 + 0.2 * 0.30
    assert compute_trust_score(low_cand) == pytest.approx(expected_low, abs=1e-6)

    # New student with SQL COALESCE(AVG(rating), 0) and review_count=0 gets neutral rating prior (0.60 * 0.35)
    new_cand = _make_user(is_verified=False, avg_rating=0.0, review_count=0, reliability_score=1.0)
    expected_new = 0.0 + 0.60 * 0.35 + 1.0 * 0.30
    assert compute_trust_score(new_cand) == pytest.approx(expected_new, abs=1e-6)

    # Reliability score expressed on 0..100 scale is normalized gracefully
    pct_rel_cand = _make_user(is_verified=True, avg_rating=4.0, review_count=2, reliability_score=90.0)
    expected_pct = 0.35 + (4.0 / 5.0) * 0.35 + 0.90 * 0.30
    assert compute_trust_score(pct_rel_cand) == pytest.approx(expected_pct, abs=1e-6)


# ---------------------------------------------------------------------------
# 5. rank_peer_matches Tests (Formula, Blocking, Cold-Start, Reasons, Safety)
# ---------------------------------------------------------------------------


def test_rank_peer_matches_formula_blocked_and_self_exclusion():
    current_user = _make_user(
        user_id="me",
        campus="Viktor",
        class_type="Reguler A",
        active_modes=["study"],
        topics=[
            {"topic_id": 1, "name": "Struktur Data", "relation_type": "seeking"},
            {"topic_id": 2, "name": "Basis Data", "relation_type": "seeking"},
        ],
        availability_slots=[
            {"day_of_week": "senin", "time_block": "malam", "mode_pref": "hybrid"},
            {"day_of_week": "kamis", "time_block": "sore", "mode_pref": "hybrid"},
        ],
    )

    cand_best = _make_user(
        user_id="c-best",
        full_name="Dina Kusuma",
        campus="Viktor",
        class_type="Reguler A",
        active_modes=["study"],
        topics=[
            {"topic_id": 1, "name": "Struktur Data", "relation_type": "offering", "proficiency_level": 5},
            {"topic_id": 2, "name": "Basis Data", "relation_type": "offering", "proficiency_level": 5},
        ],
        availability_slots=[
            {"day_of_week": "senin", "time_block": "malam", "mode_pref": "hybrid"},
            {"day_of_week": "kamis", "time_block": "sore", "mode_pref": "hybrid"},
        ],
        is_verified=True,
        avg_rating=5.0,
        review_count=8,
        reliability_score=1.0,
        password_hash="$2b$12$secret",
    )
    cand_blocked = _make_user(
        user_id="c-blocked",
        full_name="Akun Terblokir",
        topics=cand_best["topics"],
        availability_slots=cand_best["availability_slots"],
    )
    cand_mid_1 = _make_user(
        user_id="c-mid-1",
        full_name="Bagas Saputra",
        campus="Pusat",
        class_type="Reguler B",
        active_modes=["study"],
        topics=[{"topic_id": 1, "name": "Struktur Data", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "senin", "time_block": "malam", "mode_pref": "online"}],
        is_verified=False,
        avg_rating=4.0,
        review_count=2,
        reliability_score=0.9,
    )
    cand_mid_2 = _make_user(
        user_id="c-mid-2",
        full_name="Nadia Rahma",
        campus="Viktor",
        class_type="Reguler A",
        active_modes=["study"],
        topics=[{"topic_id": 2, "name": "Basis Data", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "kamis", "time_block": "sore", "mode_pref": "hybrid"}],
        is_verified=True,
        avg_rating=4.2,
        review_count=3,
        reliability_score=0.85,
    )

    result = rank_peer_matches(
        current_user=current_user,
        candidates=[current_user, cand_blocked, cand_mid_1, cand_best, cand_mid_2],
        mode="study",
        blocked_ids={"c-blocked"},
        limit=10,
    )

    assert result["is_cold_start"] is False
    ids = [m["candidate"]["id"] for m in result["matches"]]
    assert "me" not in ids
    assert "c-blocked" not in ids
    assert ids[0] == "c-best"

    top = result["matches"][0]
    assert "password_hash" not in top["candidate"]
    assert top["score"] == pytest.approx(1.0, abs=1e-4)
    assert top["match_percent"] == 100
    assert set(top["breakdown"].keys()) == {"topic", "schedule", "context", "trust"}
    assert 1 <= len(top["reasons"]) <= 3

    # Verify weighted formula consistency on every returned match
    for item in result["matches"]:
        bd = item["breakdown"]
        recomputed = (
            WEIGHT_TOPIC * bd["topic"]
            + WEIGHT_SCHEDULE * bd["schedule"]
            + WEIGHT_CONTEXT * bd["context"]
            + WEIGHT_TRUST * bd["trust"]
        )
        assert item["score"] == pytest.approx(recomputed, abs=1e-3)
        assert item["match_percent"] == int(round(item["score"] * 100))
        assert len(item["reasons"]) <= 3
        for reason in item["reasons"]:
            assert not EMOJI_PATTERN.search(reason)


def test_rank_peer_matches_cold_start_trigger():
    current_user = _make_user(
        user_id="me",
        campus="Serang",
        class_type="Reguler C",
        topics=[{"topic_id": 100, "name": "Sastra Inggris", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "minggu", "time_block": "pagi", "mode_pref": "offline"}],
    )

    # Only 2 candidates qualify >= 0.35; the third has disjoint topics/slots/campus/mode
    strong_1 = _make_user(
        user_id="s-1",
        campus="Serang",
        class_type="Reguler C",
        topics=[{"topic_id": 100, "name": "Sastra Inggris", "relation_type": "offering"}],
        availability_slots=[{"day_of_week": "minggu", "time_block": "pagi", "mode_pref": "offline"}],
    )
    strong_2 = _make_user(
        user_id="s-2",
        campus="Serang",
        class_type="Reguler C",
        topics=[{"topic_id": 100, "name": "Sastra Inggris", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "minggu", "time_block": "pagi", "mode_pref": "hybrid"}],
    )
    weak_3 = _make_user(
        user_id="w-3",
        campus="Pusat",
        class_type="Reguler A",
        active_modes=["project"],
        topics=[{"topic_id": 200, "name": "Termodinamika", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "selasa", "time_block": "malam", "mode_pref": "online"}],
        is_verified=False,
        avg_rating=1.5,
        review_count=2,
        reliability_score=0.3,
    )

    res = rank_peer_matches(current_user, [strong_1, strong_2, weak_3], mode="study")
    assert res["is_cold_start"] is True
    weak_entry = next(m for m in res["matches"] if m["candidate"]["id"] == "w-3")
    assert weak_entry["score"] < COLD_START_THRESHOLD


def test_rank_peer_matches_limit_and_determinism():
    current_user = _make_user(
        user_id="me",
        topics=[{"topic_id": 1, "name": "Python", "relation_type": "seeking"}],
    )
    candidates = [
        _make_user(
            user_id=f"c-{i}",
            full_name=f"Mahasiswa {i}",
            topics=[{"topic_id": 1, "name": "Python", "relation_type": "seeking"}],
        )
        for i in range(6)
    ]

    r1 = rank_peer_matches(current_user, candidates, mode="study", limit=3)
    r2 = rank_peer_matches(current_user, candidates, mode="study", limit=3)
    assert len(r1["matches"]) == 3
    assert r1 == r2


# ---------------------------------------------------------------------------
# 6. rank_rooms_for_user Tests (Study Pods & Multi-Role Project Hub)
# ---------------------------------------------------------------------------


def test_rank_rooms_study_pods_and_multi_role_projects():
    current_user = _make_user(
        user_id="me",
        campus="Viktor",
        topics=[
            {"topic_id": 10, "name": "Pemrograman Web", "relation_type": "offering", "proficiency_level": 5},
            {"topic_id": 11, "name": "Statistika", "relation_type": "seeking", "proficiency_level": 2},
        ],
    )

    # Project 1: has open Backend role matching topic 10 (user offers -> complementary!)
    project_open = {
        "id": "proj-open",
        "type": "project_team",
        "title": "Tim PKM Aplikasi Kampus",
        "campus": "Viktor",
        "status": "open",
        "project_roles": [
            {
                "id": "r1",
                "role_name": "Backend (TI)",
                "topic_id": 10,
                "topic_name": "Pemrograman Web",
                "quota": 2,
                "filled_count": 1,
            },
            {
                "id": "r2",
                "role_name": "UI/UX (DKV)",
                "topic_id": 30,
                "topic_name": "UI/UX Design",
                "quota": 1,
                "filled_count": 0,
            },
        ],
    }

    # Project 2: Backend role is ALREADY FULL (filled_count == quota), only unrelated Hukum role open!
    project_filled_role = {
        "id": "proj-filled",
        "type": "project_team",
        "title": "Tim Lomba Startup LegalTech",
        "campus": "Viktor",
        "status": "open",
        "project_roles": [
            {
                "id": "r3",
                "role_name": "Backend (TI)",
                "topic_id": 10,
                "topic_name": "Pemrograman Web",
                "quota": 1,
                "filled_count": 1,  # FULL: must NOT match!
            },
            {
                "id": "r4",
                "role_name": "Legal Analyst (FH)",
                "topic_id": 40,
                "topic_name": "Hukum Bisnis",
                "quota": 1,
                "filled_count": 0,
            },
        ],
    }

    # Study Pod matching Statistika + same campus Viktor
    pod_match = {
        "id": "pod-stat",
        "type": "study_pod",
        "title": "Pod Bedah Soal Statistika",
        "campus": "Viktor",
        "max_members": 5,
        "member_count": 3,
        "status": "open",
        "room_topics": [
            {"topic_id": 11, "name": "Statistika"},
            {"topic_id": 10, "name": "Pemrograman Web"},
        ],
    }

    # Closed room must be excluded
    pod_closed = {
        "id": "pod-closed",
        "type": "study_pod",
        "title": "Pod Sudah Tutup",
        "campus": "Viktor",
        "status": "closed",
        "room_topics": [{"topic_id": 11, "name": "Statistika"}],
    }

    ranked = rank_rooms_for_user(
        current_user,
        [project_filled_role, pod_closed, project_open, pod_match],
        limit=10,
    )

    ranked_ids = [r["room"]["id"] for r in ranked]
    assert "pod-closed" not in ranked_ids
    assert len(ranked) == 3

    # Pod matching both user topics + Viktor campus is #1 (1.0 topic + 1.0 campus = 1.0)
    assert ranked_ids[0] == "pod-stat"
    assert ranked[0]["score"] == pytest.approx(1.0, abs=1e-4)
    assert ranked[0]["match_percent"] == 100

    # Open project matching Backend role ranks clearly above filled-role project
    open_proj_item = next(r for r in ranked if r["room"]["id"] == "proj-open")
    filled_proj_item = next(r for r in ranked if r["room"]["id"] == "proj-filled")

    assert open_proj_item["matched_roles"] == ["Backend (TI)"]
    assert open_proj_item["breakdown"]["topic"] > 0.5
    assert filled_proj_item["matched_roles"] == []
    assert filled_proj_item["breakdown"]["topic"] == 0.0
    assert open_proj_item["score"] > filled_proj_item["score"]

    for item in ranked:
        assert 1 <= len(item["reasons"]) <= 3
        for reason in item["reasons"]:
            assert not EMOJI_PATTERN.search(reason)


def test_rank_rooms_project_with_all_roles_filled_scores_zero_topic():
    user = _make_user(
        campus="Online",
        topics=[{"topic_id": 5, "name": "Machine Learning", "relation_type": "offering"}],
    )
    all_full_project = {
        "id": "proj-all-full",
        "type": "project_team",
        "title": "Proyek AI Penuh",
        "campus": "Online",
        "status": "open",
        "project_roles": [
            {"id": "r1", "role_name": "ML Engineer", "topic_id": 5, "quota": 2, "filled_count": 2},
        ],
    }

    ranked = rank_rooms_for_user(user, [all_full_project])
    assert len(ranked) == 1
    assert ranked[0]["breakdown"]["topic"] == 0.0
    assert ranked[0]["matched_roles"] == []
    assert ranked[0]["matched_topics"] == []


# ---------------------------------------------------------------------------
# 7. Dataclass Compatibility & Static Zero-Emoji Audit
# ---------------------------------------------------------------------------


@dataclass
class _DummyProfile:
    id: str
    full_name: str
    campus: str
    class_type: str
    active_modes: list[str] = field(default_factory=lambda: ["study"])
    topics: list[dict] = field(default_factory=list)
    availability_slots: list[dict] = field(default_factory=list)
    is_verified: bool = True
    avg_rating: float = 4.8
    review_count: int = 5
    reliability_score: float = 0.95


def test_dataclass_profiles_supported():
    u = _DummyProfile(
        id="dc-1",
        full_name="Fajar Nugroho",
        campus="Pusat",
        class_type="Reguler A",
        topics=[{"topic_id": 7, "name": "Algoritma", "relation_type": "seeking"}],
        availability_slots=[{"day_of_week": "selasa", "time_block": "sore", "mode_pref": "hybrid"}],
    )
    c = _DummyProfile(
        id="dc-2",
        full_name="Siti Aminah",
        campus="Pusat",
        class_type="Reguler A",
        topics=[{"topic_id": 7, "name": "Algoritma", "relation_type": "offering", "proficiency_level": 5}],
        availability_slots=[{"day_of_week": "selasa", "time_block": "sore", "mode_pref": "hybrid"}],
    )

    res = rank_peer_matches(u, [c], mode="study")
    assert len(res["matches"]) == 1
    assert res["matches"][0]["score"] > 0.95


def test_zero_unicode_emojis_in_matchmaking_source():
    source_path = Path(__file__).resolve().parents[1] / "app" / "services" / "matchmaking.py"
    source_text = source_path.read_text(encoding="utf-8")
    assert EMOJI_PATTERN.findall(source_text) == []
