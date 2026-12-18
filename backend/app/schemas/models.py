from typing import Any, Literal, Optional, Union
from pydantic import BaseModel, EmailStr, Field, field_validator


_DAY_NORMALIZE_MAP: dict[str, str] = {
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


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class GoogleAuthRequest(BaseModel):
    id_token: Optional[str] = None
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    google_id: Optional[str] = None
    avatar_url: Optional[str] = None


class TopicSelection(BaseModel):
    topic_id: int
    relation_type: Literal["seeking", "offering", "interest"] = "seeking"
    proficiency_level: int = Field(default=3, ge=1, le=5)

    @field_validator("topic_id", mode="before")
    @classmethod
    def coerce_topic_id(cls, value: Any) -> int:
        return int(value)


class AvailabilitySlotInput(BaseModel):
    day_of_week: Union[int, str]
    time_block: Literal["pagi", "siang", "sore", "malam"]
    mode_pref: Literal["online", "offline", "hybrid"] = "hybrid"

    @field_validator("day_of_week", mode="before")
    @classmethod
    def normalize_day_of_week(cls, value: Any) -> str:
        key = str(value).strip().lower()
        normalized = _DAY_NORMALIZE_MAP.get(key)
        if not normalized:
            raise ValueError(
                "day_of_week harus berupa senin, selasa, rabu, kamis, jumat, sabtu, atau minggu"
            )
        return normalized

    @field_validator("time_block", "mode_pref", mode="before")
    @classmethod
    def normalize_lower(cls, value: Any) -> str:
        return str(value).strip().lower()


class OnboardingUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    nim: Optional[str] = Field(default=None, max_length=30)
    major_id: Optional[int] = None
    campus: Optional[str] = Field(default=None, max_length=50)
    class_type: Optional[str] = Field(default=None, max_length=30)
    semester: Optional[int] = Field(default=None, ge=1, le=14)
    bio: Optional[str] = Field(default=None, max_length=1000)
    avatar_path: Optional[str] = Field(default=None, max_length=300)
    hobbies: Optional[list[str]] = None
    active_modes: Optional[list[str]] = None
    topics: Optional[list[TopicSelection]] = None
    availability_slots: Optional[list[AvailabilitySlotInput]] = None

    @field_validator("major_id", mode="before")
    @classmethod
    def coerce_major_id(cls, value: Any) -> Optional[int]:
        if value is None or str(value).strip() == "":
            return None
        return int(value)


class MatchRequestCreate(BaseModel):
    receiver_id: str
    mode: Literal["study", "project", "connect"] = "study"
    message: str = Field(default="", max_length=500)
    match_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)


class MatchRespondRequest(BaseModel):
    action: Literal["accept", "decline"]


class StudyPodCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=1500)
    campus: str = Field(default="Online", max_length=50)
    max_members: int = Field(default=4, ge=2, le=100)
    topic_ids: list[int] = Field(default_factory=list)


class ProjectRoleInput(BaseModel):
    role_name: str = Field(min_length=2, max_length=120)
    topic_id: Optional[int] = None
    quota: int = Field(default=1, ge=1, le=10)

    @field_validator("topic_id", mode="before")
    @classmethod
    def coerce_role_topic_id(cls, value: Any) -> Optional[int]:
        if value is None or str(value).strip() == "":
            return None
        return int(value)


class ProjectCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=2000)
    campus: str = Field(default="Online", max_length=50)
    max_members: Optional[int] = Field(default=None, ge=2, le=20)
    topic_ids: list[int] = Field(default_factory=list)
    roles: list[ProjectRoleInput] = Field(min_length=1)


class ProjectJoinRequestCreate(BaseModel):
    project_role_id: Optional[str] = None
    note: str = Field(default="", max_length=600)


class ProjectJoinRespondRequest(BaseModel):
    action: Literal["approve", "reject"]


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class SessionCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    scheduled_at: str
    duration_mins: int = Field(default=60, ge=15, le=480)
    meeting_type: Literal["gmeet", "campus"] = "gmeet"
    meeting_location: str = Field(min_length=2, max_length=500)


class SessionStatusUpdate(BaseModel):
    status: Literal["scheduled", "completed", "cancelled", "rescheduled"]
    reason: Optional[str] = Field(default=None, max_length=500)
    scheduled_at: Optional[str] = None


class PeerReviewCreate(BaseModel):
    reviewee_id: str
    rating: int = Field(ge=1, le=5)
    tags: list[str] = Field(default_factory=list)
    comment: str = Field(default="", max_length=600)


class BlockUserRequest(BaseModel):
    blocked_id: str


class ReportCreate(BaseModel):
    target_user_id: Optional[str] = None
    room_id: Optional[str] = None
    reason: str = Field(min_length=5, max_length=1000)


class VerificationReviewRequest(BaseModel):
    action: Literal["approve", "reject"]
    note: Optional[str] = Field(default=None, max_length=500)


class ReportStatusUpdate(BaseModel):
    status: Literal["open", "reviewing", "resolved", "dismissed"]

    @field_validator("status", mode="before")
    @classmethod
    def normalize_reviewed_alias(cls, value: Any) -> str:
        raw = str(value).strip().lower()
        if raw == "reviewed":
            return "reviewing"
        return raw


class GenericStatusResponse(BaseModel):
    status: str
    detail: Optional[str] = None
    data: Optional[Any] = None
