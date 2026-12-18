"""Pure, deterministic Matchmaking Engine for UNPAM PRIDE.

Implements Weighted Scoring + Cosine Similarity (using numpy) across four
dimensions without any direct database coupling:

    score = 0.40 * s_topic + 0.25 * s_schedule + 0.20 * s_context + 0.15 * s_trust

All subscores are normalized to [0.0, 1.0]. Final scores are returned both as
float in [0.0, 1.0] and match_percent int in [0, 100].
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

import numpy as np

# Primary weighted scoring constants (sum = 1.00)
WEIGHT_TOPIC: float = 0.40
WEIGHT_SCHEDULE: float = 0.25
WEIGHT_CONTEXT: float = 0.20
WEIGHT_TRUST: float = 0.15

# Topic cosine similarity parameters
COMPLEMENTARY_BONUS: float = 1.25
MAX_TOPIC_WEIGHT: float = 1.25
CROSS_RELATION_FACTOR: float = 0.90

# Context sub-weights (sum = 1.00)
CONTEXT_WEIGHT_MODE: float = 0.35
CONTEXT_WEIGHT_CAMPUS: float = 0.30
CONTEXT_WEIGHT_DELIVERY: float = 0.20
CONTEXT_WEIGHT_CLASS: float = 0.15

# Trust sub-weights (sum = 1.00)
TRUST_WEIGHT_VERIFIED: float = 0.35
TRUST_WEIGHT_RATING: float = 0.35
TRUST_WEIGHT_RELIABILITY: float = 0.30
DEFAULT_NEW_USER_RATING_RATIO: float = 0.60  # Neutral prior (3.0 / 5.0) when unrated
DEFAULT_RELIABILITY_SCORE: float = 0.80

# Cold-start threshold & minimum qualified matches
COLD_START_THRESHOLD: float = 0.35
COLD_START_MIN_MATCHES: int = 3

# Room recommendation weights (sum = 1.00)
ROOM_WEIGHT_TOPIC: float = 0.75
ROOM_WEIGHT_CAMPUS: float = 0.25

_DAY_ALIASES: dict[str, str] = {
    "senin": "senin",
    "mon": "senin",
    "monday": "senin",
    "1": "senin",
    "selasa": "selasa",
    "tue": "selasa",
    "tuesday": "selasa",
    "2": "selasa",
    "rabu": "rabu",
    "wed": "rabu",
    "wednesday": "rabu",
    "3": "rabu",
    "kamis": "kamis",
    "thu": "kamis",
    "thursday": "kamis",
    "4": "kamis",
    "jumat": "jumat",
    "jum'at": "jumat",
    "fri": "jumat",
    "friday": "jumat",
    "5": "jumat",
    "sabtu": "sabtu",
    "sat": "sabtu",
    "saturday": "sabtu",
    "6": "sabtu",
    "minggu": "minggu",
    "ahad": "minggu",
    "sun": "minggu",
    "sunday": "minggu",
    "0": "minggu",
    "7": "minggu",
}

_DAY_ORDER: dict[str, int] = {
    "senin": 0,
    "selasa": 1,
    "rabu": 2,
    "kamis": 3,
    "jumat": 4,
    "sabtu": 5,
    "minggu": 6,
}

_DAY_DISPLAY: dict[str, str] = {
    "senin": "Senin",
    "selasa": "Selasa",
    "rabu": "Rabu",
    "kamis": "Kamis",
    "jumat": "Jumat",
    "sabtu": "Sabtu",
    "minggu": "Minggu",
}

_BLOCK_ORDER: dict[str, int] = {
    "pagi": 0,
    "siang": 1,
    "sore": 2,
    "malam": 3,
}

_BLOCK_DISPLAY: dict[str, str] = {
    "pagi": "Pagi",
    "siang": "Siang",
    "sore": "Sore",
    "malam": "Malam",
}

_CAMPUS_ALIASES: dict[str, str] = {
    "pusat": "pusat",
    "kampus pusat": "pusat",
    "unpam pusat": "pusat",
    "pamulang": "pusat",
    "viktor": "viktor",
    "victor": "viktor",
    "kampus viktor": "viktor",
    "unpam viktor": "viktor",
    "witana harja": "witana harja",
    "witana_harja": "witana harja",
    "witana": "witana harja",
    "kampus witana harja": "witana harja",
    "unpam witana harja": "witana harja",
    "serang": "serang",
    "kampus serang": "serang",
    "unpam serang": "serang",
    "online": "online",
    "daring": "online",
}

_CAMPUS_DISPLAY: dict[str, str] = {
    "pusat": "UNPAM Pusat",
    "viktor": "UNPAM Viktor",
    "witana harja": "UNPAM Witana Harja",
    "serang": "UNPAM Serang",
    "online": "Online",
}

_CLASS_ALIASES: dict[str, str] = {
    "reg a": "reg_a",
    "reg_a": "reg_a",
    "rega": "reg_a",
    "reguler a": "reg_a",
    "regular a": "reg_a",
    "a": "reg_a",
    "reg b": "reg_b",
    "reg_b": "reg_b",
    "regb": "reg_b",
    "reguler b": "reg_b",
    "regular b": "reg_b",
    "reguler b (malam/karyawan)": "reg_b",
    "b": "reg_b",
    "reg c": "reg_c",
    "reg_c": "reg_c",
    "regc": "reg_c",
    "reguler c": "reg_c",
    "regular c": "reg_c",
    "reguler c (akhir pekan)": "reg_c",
    "c": "reg_c",
}

_CLASS_DISPLAY: dict[str, str] = {
    "reg_a": "Reguler A",
    "reg_b": "Reguler B",
    "reg_c": "Reguler C",
}

_MODE_ALIASES: dict[str, str] = {
    "study": "study",
    "study_match": "study",
    "study_pod": "study",
    "belajar": "study",
    "project": "project",
    "project_hub": "project",
    "project_team": "project",
    "proyek": "project",
    "lomba": "project",
    "connect": "connect",
    "campus_connect": "connect",
    "networking": "connect",
}

_SENSITIVE_CANDIDATE_FIELDS: frozenset[str] = frozenset({"password_hash", "password"})


@dataclass
class _TopicAggregate:
    topic_id: str
    name: str
    relations: set[str]
    proficiency: int


@dataclass
class _TopicMatchDetail:
    score: float
    matched_names: list[str]
    user_seeks_cand_offers: list[str]
    user_offers_cand_seeks: list[str]
    peer_parity_names: list[str]
    shared_interest_names: list[str]


def _get_field(obj: Any, key: str, default: Any = None) -> Any:
    """Safely read a key from either a Mapping or an attribute-bearing object."""
    if isinstance(obj, Mapping):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return float(max(low, min(high, value)))


def _normalize_day(day: Any) -> str | None:
    if day is None:
        return None
    key = str(day).strip().lower()
    return _DAY_ALIASES.get(key)


def _normalize_block(block: Any) -> str | None:
    if block is None:
        return None
    key = str(block).strip().lower()
    if key in _BLOCK_ORDER:
        return key
    return None


def _normalize_campus(campus: Any) -> str | None:
    if campus is None:
        return None
    cleaned = " ".join(str(campus).strip().lower().split())
    if not cleaned:
        return None
    return _CAMPUS_ALIASES.get(cleaned, cleaned)


def _display_campus(norm_campus: str) -> str:
    return _CAMPUS_DISPLAY.get(norm_campus, norm_campus.title())


def _normalize_class_type(class_type: Any) -> str | None:
    if class_type is None:
        return None
    cleaned = " ".join(str(class_type).strip().lower().split())
    if not cleaned:
        return None
    if cleaned in _CLASS_ALIASES:
        return _CLASS_ALIASES[cleaned]
    if "reguler a" in cleaned or "reg a" in cleaned:
        return "reg_a"
    if "reguler b" in cleaned or "reg b" in cleaned or "malam" in cleaned or "karyawan" in cleaned:
        return "reg_b"
    if "reguler c" in cleaned or "reg c" in cleaned or "akhir pekan" in cleaned or "sabtu" in cleaned:
        return "reg_c"
    return cleaned


def _normalize_mode(mode: Any) -> str:
    if mode is None:
        return "study"
    cleaned = str(mode).strip().lower()
    return _MODE_ALIASES.get(cleaned, cleaned or "study")


def _extract_active_modes(profile: Any) -> set[str]:
    raw = _get_field(profile, "active_modes", None)
    if not raw:
        return set()
    if isinstance(raw, str):
        # Support PostgreSQL array literal "{study,project}" or comma-separated string
        stripped = raw.strip().strip("{}")
        parts = [p.strip() for p in stripped.split(",") if p.strip()]
        return {_normalize_mode(p) for p in parts}
    if isinstance(raw, Iterable):
        return {_normalize_mode(item) for item in raw if item is not None and str(item).strip()}
    return set()


def _extract_mode_prefs(profile: Any) -> set[str]:
    prefs: set[str] = set()
    direct = _get_field(profile, "mode_pref", None)
    if isinstance(direct, str) and direct.strip():
        val = direct.strip().lower()
        if val in {"online", "offline", "hybrid"}:
            prefs.add(val)
    elif isinstance(direct, Iterable) and not isinstance(direct, (str, bytes)):
        for item in direct:
            val = str(item).strip().lower()
            if val in {"online", "offline", "hybrid"}:
                prefs.add(val)

    slots = _get_field(profile, "availability_slots", None) or _get_field(profile, "slots", None) or []
    for slot in slots:
        slot_pref = _get_field(slot, "mode_pref", None)
        if slot_pref is not None:
            val = str(slot_pref).strip().lower()
            if val in {"online", "offline", "hybrid"}:
                prefs.add(val)
    return prefs


def _aggregate_topics(topics: Iterable[Any] | None) -> dict[str, _TopicAggregate]:
    aggregated: dict[str, _TopicAggregate] = {}
    if not topics:
        return aggregated

    for item in topics:
        if isinstance(item, (int, str)):
            tid = str(item).strip()
            if not tid:
                continue
            name = f"Topik {tid}"
            relation = "seeking"
            prof = 3
        else:
            raw_id = _get_field(item, "topic_id", None)
            if raw_id is None:
                raw_id = _get_field(item, "id", None)
            if raw_id is None:
                continue
            tid = str(raw_id).strip()
            if not tid:
                continue
            raw_name = _get_field(item, "name", None) or _get_field(item, "topic_name", None)
            name = str(raw_name).strip() if raw_name else f"Topik {tid}"
            raw_rel = _get_field(item, "relation_type", "seeking")
            relation = str(raw_rel).strip().lower() if raw_rel else "seeking"
            if relation not in {"seeking", "offering", "interest"}:
                relation = "seeking"
            raw_prof = _get_field(item, "proficiency_level", 3)
            try:
                prof = int(raw_prof)
            except (TypeError, ValueError):
                prof = 3
            prof = max(1, min(5, prof))

        if tid not in aggregated:
            aggregated[tid] = _TopicAggregate(
                topic_id=tid,
                name=name,
                relations={relation},
                proficiency=prof,
            )
        else:
            existing = aggregated[tid]
            existing.relations.add(relation)
            existing.proficiency = max(existing.proficiency, prof)
            if existing.name.startswith("Topik ") and not name.startswith("Topik "):
                existing.name = name

    return aggregated


def _base_topic_weight(entry: _TopicAggregate) -> float:
    # Offering-only topics scale gently with proficiency [0.84, 1.00];
    # seeking and interest topics carry full base weight 1.0.
    if entry.relations == {"offering"}:
        return 0.80 + 0.04 * entry.proficiency
    return 1.0


def _cosine_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    if vec_a.size == 0 or vec_b.size == 0:
        return 0.0
    norm_a = float(np.linalg.norm(vec_a))
    norm_b = float(np.linalg.norm(vec_b))
    if norm_a <= 0.0 or norm_b <= 0.0:
        return 0.0
    raw = float(np.dot(vec_a, vec_b) / (norm_a * norm_b))
    if np.isnan(raw) or np.isinf(raw):
        return 0.0
    return _clamp(raw, 0.0, 1.0)


def _analyze_topic_similarity(
    user_topics: Iterable[Any] | None,
    candidate_topics: Iterable[Any] | None,
) -> _TopicMatchDetail:
    u_map = _aggregate_topics(user_topics)
    c_map = _aggregate_topics(candidate_topics)
    if not u_map or not c_map:
        return _TopicMatchDetail(
            score=0.0,
            matched_names=[],
            user_seeks_cand_offers=[],
            user_offers_cand_seeks=[],
            peer_parity_names=[],
            shared_interest_names=[],
        )

    union_ids = sorted(set(u_map.keys()) | set(c_map.keys()))
    u_weights: list[float] = []
    c_weights: list[float] = []

    matched_records: list[tuple[int, float, str]] = []
    user_seeks_cand_offers: list[str] = []
    user_offers_cand_seeks: list[str] = []
    peer_parity_names: list[str] = []
    shared_interest_names: list[str] = []

    for tid in union_ids:
        u_entry = u_map.get(tid)
        c_entry = c_map.get(tid)

        u_w = _base_topic_weight(u_entry) if u_entry is not None else 0.0
        c_w = _base_topic_weight(c_entry) if c_entry is not None else 0.0

        if u_entry is not None and c_entry is not None:
            display_name = (
                u_entry.name if not u_entry.name.startswith("Topik ") else c_entry.name
            )
            seeks_offers = "seeking" in u_entry.relations and "offering" in c_entry.relations
            offers_seeks = "offering" in u_entry.relations and "seeking" in c_entry.relations
            is_complementary = seeks_offers or offers_seeks
            is_peer_parity = (
                ("seeking" in u_entry.relations and "seeking" in c_entry.relations)
                or ("offering" in u_entry.relations and "offering" in c_entry.relations)
            )
            is_shared_interest = (
                "interest" in u_entry.relations and "interest" in c_entry.relations
            )

            if is_complementary:
                u_w = min(u_w * COMPLEMENTARY_BONUS, MAX_TOPIC_WEIGHT)
                c_w = min(c_w * COMPLEMENTARY_BONUS, MAX_TOPIC_WEIGHT)
                priority = 0
                if seeks_offers:
                    user_seeks_cand_offers.append(display_name)
                if offers_seeks:
                    user_offers_cand_seeks.append(display_name)
            elif is_peer_parity:
                priority = 1
                peer_parity_names.append(display_name)
            elif is_shared_interest:
                priority = 2
                shared_interest_names.append(display_name)
            else:
                # Cross-relation overlap (e.g., interest <-> seeking or interest <-> offering)
                u_w *= CROSS_RELATION_FACTOR
                c_w *= CROSS_RELATION_FACTOR
                priority = 3
                shared_interest_names.append(display_name)

            matched_records.append((priority, -(u_w * c_w), display_name))

        u_weights.append(u_w)
        c_weights.append(c_w)

    u_vec = np.asarray(u_weights, dtype=np.float64)
    c_vec = np.asarray(c_weights, dtype=np.float64)
    score = _cosine_similarity(u_vec, c_vec)

    matched_records.sort(key=lambda r: (r[0], r[1], r[2].lower()))
    matched_names = [r[2] for r in matched_records]

    return _TopicMatchDetail(
        score=score,
        matched_names=matched_names,
        user_seeks_cand_offers=sorted(set(user_seeks_cand_offers), key=str.lower),
        user_offers_cand_seeks=sorted(set(user_offers_cand_seeks), key=str.lower),
        peer_parity_names=sorted(set(peer_parity_names), key=str.lower),
        shared_interest_names=sorted(set(shared_interest_names), key=str.lower),
    )


def compute_topic_similarity(
    user_topics: Iterable[Any] | None,
    candidate_topics: Iterable[Any] | None,
) -> tuple[float, list[str]]:
    """Compute topic similarity in [0.0, 1.0] via numpy cosine similarity.

    Supports:
    - Peer Parity (seeking <-> seeking, offering <-> offering)
    - Complementary Match (user seeking X <-> candidate offering X and vice versa)
      with a 1.25x weight bonus capped cleanly at MAX_TOPIC_WEIGHT before cosine norm
    - Shared Interest topics for Campus Connect mode (interest <-> interest)

    Returns:
        (score, matched_topic_names)
    """
    detail = _analyze_topic_similarity(user_topics, candidate_topics)
    return detail.score, detail.matched_names


def _extract_slot_pairs(slots: Iterable[Any] | None) -> set[tuple[str, str]]:
    pairs: set[tuple[str, str]] = set()
    if not slots:
        return pairs

    for slot in slots:
        if isinstance(slot, (tuple, list)) and len(slot) >= 2:
            raw_day, raw_block = slot[0], slot[1]
        else:
            raw_day = _get_field(slot, "day_of_week", None)
            raw_block = _get_field(slot, "time_block", None)
        day = _normalize_day(raw_day)
        block = _normalize_block(raw_block)
        if day is not None and block is not None:
            pairs.add((day, block))
    return pairs


def compute_schedule_overlap(
    user_slots: Iterable[Any] | None,
    candidate_slots: Iterable[Any] | None,
) -> tuple[float, list[str]]:
    """Compute schedule overlap ratio in [0.0, 1.0] across (day_of_week, time_block) pairs.

    Uses the symmetric Dice overlap ratio (2 * |U & C| / (|U| + |C|)) so exact
    alignment yields 1.0, disjoint/empty slots yield 0.0, and candidates with
    broader availability are not harshly penalized.

    Returns:
        (overlap_ratio, matched_slot_labels)
    """
    user_set = _extract_slot_pairs(user_slots)
    cand_set = _extract_slot_pairs(candidate_slots)
    if not user_set or not cand_set:
        return 0.0, []

    overlap = user_set & cand_set
    if not overlap:
        return 0.0, []

    ratio = _clamp((2.0 * len(overlap)) / (len(user_set) + len(cand_set)), 0.0, 1.0)
    sorted_slots = sorted(
        overlap,
        key=lambda pair: (_DAY_ORDER.get(pair[0], 99), _BLOCK_ORDER.get(pair[1], 99)),
    )
    labels = [f"{_DAY_DISPLAY[d]} {_BLOCK_DISPLAY[b]}" for d, b in sorted_slots]
    return ratio, labels


def compute_context_score(
    user: Any,
    candidate: Any,
    target_mode: str = "study",
) -> tuple[float, list[str]]:
    """Compute contextual compatibility in [0.0, 1.0] and crisp Indonesian labels.

    Combines:
    - Mode compatibility (0.35): active_modes contains target_mode
    - Campus match (0.30): Pusat, Viktor, Witana Harja, Serang, or Online
    - Online/Offline/Hybrid preference compatibility (0.20)
    - Class type alignment (0.15): Reguler A, Reguler B, Reguler C
    """
    norm_target = _normalize_mode(target_mode)
    reasons: list[str] = []

    # 1. Mode compatibility (0.35)
    cand_modes = _extract_active_modes(candidate)
    if norm_target in cand_modes:
        mode_part = CONTEXT_WEIGHT_MODE
    elif not cand_modes:
        mode_part = CONTEXT_WEIGHT_MODE * (15.0 / 35.0)
    else:
        mode_part = CONTEXT_WEIGHT_MODE * (5.0 / 35.0)

    # 2. Campus match (0.30)
    u_campus = _normalize_campus(_get_field(user, "campus", None))
    c_campus = _normalize_campus(_get_field(candidate, "campus", None))
    same_physical_campus = False

    if u_campus and c_campus:
        if u_campus == c_campus:
            campus_part = CONTEXT_WEIGHT_CAMPUS
            if u_campus == "online":
                reasons.append("Sama-sama memilih kolaborasi Online")
            else:
                same_physical_campus = True
                reasons.append(f"Satu kampus di {_display_campus(u_campus)}")
        elif u_campus == "online" or c_campus == "online":
            campus_part = CONTEXT_WEIGHT_CAMPUS * (2.0 / 3.0)
            reasons.append("Fleksibel kolaborasi online")
        else:
            campus_part = CONTEXT_WEIGHT_CAMPUS * (0.08 / 0.30)
    elif u_campus == "online" or c_campus == "online":
        campus_part = CONTEXT_WEIGHT_CAMPUS * (2.0 / 3.0)
    else:
        campus_part = CONTEXT_WEIGHT_CAMPUS * 0.50

    # 3. Online / Offline / Hybrid delivery preference compatibility (0.20)
    u_prefs = _extract_mode_prefs(user)
    c_prefs = _extract_mode_prefs(candidate)

    if not u_prefs or not c_prefs:
        delivery_part = CONTEXT_WEIGHT_DELIVERY * 0.60
    else:
        both_support_online = bool(u_prefs & {"online", "hybrid"}) and bool(
            c_prefs & {"online", "hybrid"}
        )
        both_support_offline = bool(u_prefs & {"offline", "hybrid"}) and bool(
            c_prefs & {"offline", "hybrid"}
        )

        if "hybrid" in u_prefs or "hybrid" in c_prefs:
            delivery_part = CONTEXT_WEIGHT_DELIVERY
            if not same_physical_campus and both_support_online and "Fleksibel kolaborasi online" not in reasons:
                reasons.append("Fleksibel kolaborasi online")
        elif both_support_online:
            delivery_part = CONTEXT_WEIGHT_DELIVERY
            if not same_physical_campus and "Fleksibel kolaborasi online" not in reasons:
                reasons.append("Fleksibel kolaborasi online")
        elif both_support_offline:
            if same_physical_campus or not (u_campus and c_campus):
                delivery_part = CONTEXT_WEIGHT_DELIVERY
            else:
                # Both offline-only at different physical campuses
                delivery_part = CONTEXT_WEIGHT_DELIVERY * 0.25
        else:
            # Strict online vs strict offline mismatch
            delivery_part = 0.0

    # 4. Class type alignment (0.15)
    u_class = _normalize_class_type(_get_field(user, "class_type", None))
    c_class = _normalize_class_type(_get_field(candidate, "class_type", None))

    if u_class and c_class:
        if u_class == c_class:
            class_part = CONTEXT_WEIGHT_CLASS
            label = _CLASS_DISPLAY.get(u_class, u_class.upper())
            reasons.append(f"Sama-sama kelas {label}")
        else:
            class_part = CONTEXT_WEIGHT_CLASS * (1.0 / 3.0)
    else:
        class_part = CONTEXT_WEIGHT_CLASS * 0.50

    total = _clamp(mode_part + campus_part + delivery_part + class_part, 0.0, 1.0)
    return total, reasons


def compute_trust_score(candidate: Any) -> float:
    """Compute candidate trust score in [0.0, 1.0].

    Combines:
    - Verified UNPAM badge bonus: +0.35
    - Normalized peer_review average rating (1..5 scale): +0.35
      (uses a neutral 3.0/5.0 prior when the candidate has no reviews yet)
    - Reliability score (normalized [0.0, 1.0] or [0..100]): +0.30
    """
    # 1. Verified UNPAM bonus (+0.35)
    is_verified = bool(_get_field(candidate, "is_verified", False))
    verified_part = TRUST_WEIGHT_VERIFIED if is_verified else 0.0

    # 2. Peer-review average rating (+0.35)
    review_count_raw = _get_field(candidate, "review_count", None)
    try:
        review_count = int(review_count_raw) if review_count_raw is not None else None
    except (TypeError, ValueError):
        review_count = None

    avg_rating_raw = _get_field(candidate, "avg_rating", None)
    if avg_rating_raw is None:
        avg_rating_raw = _get_field(candidate, "peer_review_avg", None)
    if avg_rating_raw is None:
        avg_rating_raw = _get_field(candidate, "average_rating", None)

    if avg_rating_raw is None:
        ratings_list = _get_field(candidate, "ratings", None)
        if isinstance(ratings_list, Iterable) and not isinstance(ratings_list, (str, bytes)):
            numeric = [float(r) for r in ratings_list if r is not None]
            if numeric:
                avg_rating_raw = float(np.mean(numeric))
                review_count = len(numeric)

    if avg_rating_raw is None:
        rating_ratio = DEFAULT_NEW_USER_RATING_RATIO
    else:
        try:
            avg_rating = float(avg_rating_raw)
        except (TypeError, ValueError):
            avg_rating = 0.0

        if review_count is not None and review_count == 0:
            rating_ratio = DEFAULT_NEW_USER_RATING_RATIO
        elif avg_rating <= 0.0 and (review_count is None or review_count == 0):
            # Handles SQL COALESCE(AVG(rating), 0) for unreviewed students
            rating_ratio = DEFAULT_NEW_USER_RATING_RATIO
        else:
            rating_ratio = _clamp(avg_rating / 5.0, 0.0, 1.0)

    rating_part = TRUST_WEIGHT_RATING * rating_ratio

    # 3. Reliability score (+0.30)
    reliability_raw = _get_field(candidate, "reliability_score", None)
    if reliability_raw is None:
        reliability_norm = DEFAULT_RELIABILITY_SCORE
    else:
        try:
            rel_val = float(reliability_raw)
            if rel_val > 1.0:
                rel_val = rel_val / 100.0
            reliability_norm = _clamp(rel_val, 0.0, 1.0)
        except (TypeError, ValueError):
            reliability_norm = DEFAULT_RELIABILITY_SCORE

    reliability_part = TRUST_WEIGHT_RELIABILITY * reliability_norm

    return _clamp(verified_part + rating_part + reliability_part, 0.0, 1.0)


def _format_topic_list(names: list[str], max_items: int = 2) -> str:
    if not names:
        return ""
    shown = names[:max_items]
    extra = len(names) - len(shown)
    if len(shown) == 1:
        text = shown[0]
    else:
        text = " & ".join(shown)
    if extra > 0:
        return f"{text} (+{extra} topik lain)"
    return text


def _build_peer_reasons(
    topic_detail: _TopicMatchDetail,
    matched_slots: list[str],
    context_reasons: list[str],
    candidate: Any,
    target_mode: str,
) -> list[str]:
    reasons: list[str] = []

    # 1. Topic explanation (highest signal)
    if topic_detail.user_seeks_cand_offers:
        topics_str = _format_topic_list(topic_detail.user_seeks_cand_offers)
        reasons.append(f"Menguasai {topics_str} yang sedang kamu cari")
    elif topic_detail.user_offers_cand_seeks:
        topics_str = _format_topic_list(topic_detail.user_offers_cand_seeks)
        reasons.append(f"Sedang mencari {topics_str} yang kamu kuasai")
    elif topic_detail.peer_parity_names:
        topics_str = _format_topic_list(topic_detail.peer_parity_names)
        if target_mode == "project":
            reasons.append(f"Fokus keahlian selaras: {topics_str}")
        else:
            reasons.append(f"Sama-sama mempelajari {topics_str}")
    elif topic_detail.shared_interest_names:
        topics_str = _format_topic_list(topic_detail.shared_interest_names)
        reasons.append(f"Minat sama di {topics_str}")

    # 2. Schedule overlap explanation
    if matched_slots:
        if len(matched_slots) == 1:
            reasons.append(f"Jadwal luang cocok di {matched_slots[0]}")
        elif len(matched_slots) == 2:
            reasons.append(f"Jadwal cocok di {matched_slots[0]} & {matched_slots[1]}")
        else:
            extra = len(matched_slots) - 2
            reasons.append(
                f"Jadwal cocok di {matched_slots[0]}, {matched_slots[1]} (+{extra} slot)"
            )

    # 3. Context reasons (campus / online / class_type)
    for ctx_reason in context_reasons:
        if len(reasons) >= 3:
            break
        if ctx_reason not in reasons:
            reasons.append(ctx_reason)

    # 4. Trust fallback if fewer than 3 reasons
    if len(reasons) < 3 and bool(_get_field(candidate, "is_verified", False)):
        reasons.append("Akun mahasiswa UNPAM terverifikasi")

    if len(reasons) < 3:
        avg_rating = _get_field(candidate, "avg_rating", None)
        if avg_rating is None:
            avg_rating = _get_field(candidate, "peer_review_avg", None)
        try:
            if avg_rating is not None and float(avg_rating) >= 4.5:
                reasons.append(f"Rating kolaborasi tinggi ({float(avg_rating):.1f}/5)")
        except (TypeError, ValueError):
            pass

    if not reasons:
        reasons.append("Mahasiswa aktif UNPAM lintas jurusan")

    return reasons[:3]


def _sanitize_candidate(candidate: Any) -> dict[str, Any]:
    if isinstance(candidate, Mapping):
        return {
            k: v
            for k, v in candidate.items()
            if k not in _SENSITIVE_CANDIDATE_FIELDS
        }
    data = vars(candidate) if hasattr(candidate, "__dict__") else {}
    return {
        k: v
        for k, v in data.items()
        if not k.startswith("_") and k not in _SENSITIVE_CANDIDATE_FIELDS
    }


def _extract_user_id(profile: Any) -> str | None:
    raw = _get_field(profile, "id", None)
    if raw is None:
        raw = _get_field(profile, "user_id", None)
    if raw is None:
        return None
    return str(raw)


def rank_peer_matches(
    current_user: Any,
    candidates: Iterable[Any],
    mode: str = "study",
    blocked_ids: Iterable[Any] | None = None,
    limit: int = 20,
) -> dict[str, Any]:
    """Rank 1-on-1 peer candidates for Study Match, Project Match, or Campus Connect.

    Filters out self and any ID in blocked_ids.

    Returns:
        {
            "matches": [
                {
                    "candidate": dict,
                    "score": float,          # [0.0, 1.0]
                    "match_percent": int,    # [0..100]
                    "breakdown": {
                        "topic": float,
                        "schedule": float,
                        "context": float,
                        "trust": float,
                    },
                    "matched_topics": list[str],
                    "matched_slots": list[str],
                    "reasons": list[str],    # max 3 Indonesian reasons, zero emoji
                },
                ...
            ],
            "is_cold_start": bool,  # True if fewer than 3 candidates score >= 0.35
        }
    """
    norm_mode = _normalize_mode(mode)
    self_id = _extract_user_id(current_user)
    blocked_set = {str(bid) for bid in (blocked_ids or ()) if bid is not None}

    user_topics = _get_field(current_user, "topics", None) or _get_field(
        current_user, "user_topics", None
    ) or []
    user_slots = _get_field(current_user, "availability_slots", None) or _get_field(
        current_user, "slots", None
    ) or []

    scored_entries: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
    qualified_count = 0

    for cand in candidates:
        cand_id = _extract_user_id(cand)
        if self_id is not None and cand_id is not None and cand_id == self_id:
            continue
        if cand_id is not None and cand_id in blocked_set:
            continue

        cand_topics = _get_field(cand, "topics", None) or _get_field(
            cand, "user_topics", None
        ) or []
        cand_slots = _get_field(cand, "availability_slots", None) or _get_field(
            cand, "slots", None
        ) or []

        topic_detail = _analyze_topic_similarity(user_topics, cand_topics)
        s_topic = topic_detail.score
        s_schedule, matched_slots = compute_schedule_overlap(user_slots, cand_slots)
        s_context, context_reasons = compute_context_score(
            current_user, cand, target_mode=norm_mode
        )
        s_trust = compute_trust_score(cand)

        raw_score = (
            WEIGHT_TOPIC * s_topic
            + WEIGHT_SCHEDULE * s_schedule
            + WEIGHT_CONTEXT * s_context
            + WEIGHT_TRUST * s_trust
        )
        score = round(_clamp(raw_score, 0.0, 1.0), 4)
        match_percent = int(max(0, min(100, round(score * 100))))

        if score >= COLD_START_THRESHOLD:
            qualified_count += 1

        reasons = _build_peer_reasons(
            topic_detail=topic_detail,
            matched_slots=matched_slots,
            context_reasons=context_reasons,
            candidate=cand,
            target_mode=norm_mode,
        )

        match_item: dict[str, Any] = {
            "candidate": _sanitize_candidate(cand),
            "score": score,
            "match_percent": match_percent,
            "breakdown": {
                "topic": round(s_topic, 4),
                "schedule": round(s_schedule, 4),
                "context": round(s_context, 4),
                "trust": round(s_trust, 4),
            },
            "matched_topics": topic_detail.matched_names,
            "matched_slots": matched_slots,
            "reasons": reasons,
        }

        sort_key = (
            -score,
            -round(s_topic, 6),
            -round(s_schedule, 6),
            -round(s_trust, 6),
            str(_get_field(cand, "full_name", "") or "").lower(),
            cand_id or "",
        )
        scored_entries.append((sort_key, match_item))

    scored_entries.sort(key=lambda pair: pair[0])
    safe_limit = max(0, int(limit))
    ranked = [item for _, item in scored_entries[:safe_limit]]

    return {
        "matches": ranked,
        "is_cold_start": qualified_count < COLD_START_MIN_MATCHES,
    }


def _compute_room_campus_score(user_campus: str | None, room_campus: str | None) -> tuple[float, str | None]:
    if user_campus and room_campus:
        if user_campus == room_campus:
            if user_campus == "online":
                return 1.0, "Ruang kolaborasi Online"
            return 1.0, f"Satu kampus di {_display_campus(user_campus)}"
        if user_campus == "online" or room_campus == "online":
            return 0.75, "Terbuka untuk kolaborasi Online"
        return 0.30, None
    if room_campus == "online":
        return 0.75, "Terbuka untuk kolaborasi Online"
    return 0.50, None


def _compute_room_topic_similarity(
    user_map: dict[str, _TopicAggregate],
    room: Any,
) -> tuple[float, list[str], list[str], int]:
    """Compute cosine similarity between a user and a Study Pod or Project Hub team.

    For project_team rooms with project_roles, ONLY open roles (filled_count < quota)
    contribute to the project topic vector. Users offering a skill required by an
    open role receive the 1.25x complementary bonus capped at MAX_TOPIC_WEIGHT.

    Returns:
        (s_topic, matched_topics, matched_roles, open_roles_count)
    """
    room_type = str(_get_field(room, "type", "study_pod") or "study_pod").strip().lower()
    project_roles = _get_field(room, "project_roles", None)
    if project_roles is None:
        project_roles = _get_field(room, "roles", None)

    use_project_roles = (
        room_type == "project_team" and project_roles is not None
    ) or (bool(project_roles) and room_type != "study_pod")

    if use_project_roles:
        open_roles: list[Any] = []
        for role in project_roles or []:
            try:
                quota = int(_get_field(role, "quota", 1))
            except (TypeError, ValueError):
                quota = 1
            try:
                filled = int(_get_field(role, "filled_count", 0))
            except (TypeError, ValueError):
                filled = 0
            if filled < quota:
                open_roles.append(role)

        open_roles_count = len(open_roles)
        if not open_roles or not user_map:
            return 0.0, [], [], open_roles_count

        role_topic_names: dict[str, str] = {}
        role_names_by_topic: dict[str, list[str]] = {}
        for role in open_roles:
            raw_tid = _get_field(role, "topic_id", None)
            if raw_tid is None:
                continue
            tid = str(raw_tid).strip()
            if not tid:
                continue
            tname = _get_field(role, "topic_name", None) or _get_field(role, "role_name", None)
            role_topic_names[tid] = str(tname).strip() if tname else f"Topik {tid}"
            rname = str(_get_field(role, "role_name", "") or "").strip()
            if rname:
                role_names_by_topic.setdefault(tid, []).append(rname)

        if not role_topic_names:
            return 0.0, [], [], open_roles_count

        union_ids = sorted(set(user_map.keys()) | set(role_topic_names.keys()))
        u_weights: list[float] = []
        r_weights: list[float] = []
        matched_topic_records: list[tuple[int, str]] = []
        matched_roles: list[str] = []

        for tid in union_ids:
            u_entry = user_map.get(tid)
            has_role = tid in role_topic_names

            u_w = _base_topic_weight(u_entry) if u_entry is not None else 0.0
            r_w = 1.0 if has_role else 0.0

            if u_entry is not None and has_role:
                display_name = (
                    u_entry.name
                    if not u_entry.name.startswith("Topik ")
                    else role_topic_names[tid]
                )
                if "offering" in u_entry.relations:
                    u_w = min(u_w * COMPLEMENTARY_BONUS, MAX_TOPIC_WEIGHT)
                    r_w = min(r_w * COMPLEMENTARY_BONUS, MAX_TOPIC_WEIGHT)
                    matched_topic_records.append((0, display_name))
                else:
                    matched_topic_records.append((1, display_name))

                for rname in role_names_by_topic.get(tid, []):
                    if rname not in matched_roles:
                        matched_roles.append(rname)

            u_weights.append(u_w)
            r_weights.append(r_w)

        score = _cosine_similarity(
            np.asarray(u_weights, dtype=np.float64),
            np.asarray(r_weights, dtype=np.float64),
        )
        matched_topic_records.sort(key=lambda r: (r[0], r[1].lower()))
        matched_topics = [name for _, name in matched_topic_records]
        return score, matched_topics, matched_roles, open_roles_count

    # Study Pod (or room_topics fallback)
    raw_room_topics = _get_field(room, "room_topics", None)
    if raw_room_topics is None:
        raw_room_topics = _get_field(room, "topics", None) or []

    room_map = _aggregate_topics(raw_room_topics)
    if not room_map or not user_map:
        return 0.0, [], [], 0

    union_ids = sorted(set(user_map.keys()) | set(room_map.keys()))
    u_weights = []
    r_weights = []
    matched_topics = []

    for tid in union_ids:
        u_entry = user_map.get(tid)
        r_entry = room_map.get(tid)
        u_w = 1.0 if u_entry is not None else 0.0
        r_w = 1.0 if r_entry is not None else 0.0
        if u_entry is not None and r_entry is not None:
            display_name = (
                u_entry.name if not u_entry.name.startswith("Topik ") else r_entry.name
            )
            matched_topics.append(display_name)
        u_weights.append(u_w)
        r_weights.append(r_w)

    score = _cosine_similarity(
        np.asarray(u_weights, dtype=np.float64),
        np.asarray(r_weights, dtype=np.float64),
    )
    matched_topics.sort(key=str.lower)
    return score, matched_topics, [], 0


def rank_rooms_for_user(
    current_user: Any,
    rooms: Iterable[Any],
    limit: int = 20,
) -> list[dict[str, Any]]:
    """Rank Study Pods and Project Hub teams for a user via cosine similarity + campus match.

    - Study Pods use `room_topics` (or `topics`).
    - Project Hub teams use open `project_roles` (strictly where `filled_count < quota`).
    - Rooms with status 'closed' or 'archived' are excluded.

    Returns a sorted list of recommendation dicts:
        [
            {
                "room": dict,
                "score": float,          # [0.0, 1.0]
                "match_percent": int,    # [0..100]
                "breakdown": {
                    "topic": float,
                    "campus": float,
                },
                "matched_topics": list[str],
                "matched_roles": list[str],
                "reasons": list[str],    # max 3 Indonesian reasons, zero emoji
            },
            ...
        ]
    """
    user_topics = _get_field(current_user, "topics", None) or _get_field(
        current_user, "user_topics", None
    ) or []
    user_map = _aggregate_topics(user_topics)
    user_campus = _normalize_campus(_get_field(current_user, "campus", None))

    scored_rooms: list[tuple[tuple[Any, ...], dict[str, Any]]] = []

    for room in rooms:
        status = str(_get_field(room, "status", "open") or "open").strip().lower()
        if status in {"closed", "archived"}:
            continue

        room_type = str(_get_field(room, "type", "study_pod") or "study_pod").strip().lower()
        s_topic, matched_topics, matched_roles, open_roles_count = (
            _compute_room_topic_similarity(user_map, room)
        )
        room_campus = _normalize_campus(_get_field(room, "campus", None))
        s_campus, campus_reason = _compute_room_campus_score(user_campus, room_campus)

        raw_score = ROOM_WEIGHT_TOPIC * s_topic + ROOM_WEIGHT_CAMPUS * s_campus
        score = round(_clamp(raw_score, 0.0, 1.0), 4)
        match_percent = int(max(0, min(100, round(score * 100))))

        reasons: list[str] = []
        if room_type == "project_team" and matched_roles:
            roles_str = _format_topic_list(matched_roles)
            reasons.append(f"Role terbuka cocok: {roles_str}")
        elif matched_topics:
            topics_str = _format_topic_list(matched_topics)
            reasons.append(f"Topik cocok: {topics_str}")

        if campus_reason:
            reasons.append(campus_reason)

        if len(reasons) < 3:
            if room_type == "project_team":
                if open_roles_count > 0:
                    reasons.append(f"{open_roles_count} role proyek masih terbuka")
            else:
                max_m = _get_field(room, "max_members", None)
                curr_m = _get_field(room, "member_count", None)
                if max_m is not None and curr_m is not None:
                    try:
                        remaining = int(max_m) - int(curr_m)
                        if remaining > 0:
                            reasons.append(f"Tersedia {remaining} slot anggota")
                    except (TypeError, ValueError):
                        pass

        if not reasons:
            reasons.append("Ruang kolaborasi terbuka lintas jurusan UNPAM")

        room_dict = dict(room) if isinstance(room, Mapping) else dict(vars(room))
        item: dict[str, Any] = {
            "room": room_dict,
            "score": score,
            "match_percent": match_percent,
            "breakdown": {
                "topic": round(s_topic, 4),
                "campus": round(s_campus, 4),
            },
            "matched_topics": matched_topics,
            "matched_roles": matched_roles,
            "reasons": reasons[:3],
        }

        sort_key = (
            -score,
            -round(s_topic, 6),
            -round(s_campus, 6),
            str(_get_field(room, "title", "") or "").lower(),
            str(_get_field(room, "id", "") or ""),
        )
        scored_rooms.append((sort_key, item))

    scored_rooms.sort(key=lambda pair: pair[0])
    safe_limit = max(0, int(limit))
    return [item for _, item in scored_rooms[:safe_limit]]
