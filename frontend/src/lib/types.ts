export type CampusOption = "Pusat" | "Viktor" | "Witana Harja" | "Serang" | "Online";
export type ClassTypeOption = "Reg A" | "Reg B" | "Reg C";
export type CollaborationMode = "study" | "project" | "connect";
export type UserRole = "student" | "mitra_admin";
export type TopicRelationType = "seeking" | "offering" | "interest";
export type TimeBlock = "pagi" | "siang" | "sore" | "malam";
export type ModePref = "online" | "offline" | "hybrid";
export type RoomType = "direct" | "study_pod" | "project_team";
export type MeetingType = "gmeet" | "campus";
export type SessionStatus = "scheduled" | "completed" | "cancelled" | "rescheduled";
export type VerificationStatus = "none" | "pending" | "approved" | "rejected";

export const CAMPUS_OPTIONS: CampusOption[] = [
  "Pusat",
  "Viktor",
  "Witana Harja",
  "Serang",
  "Online",
];

export const CLASS_TYPE_OPTIONS: { value: ClassTypeOption; label: string; desc: string }[] = [
  { value: "Reg A", label: "Reguler A", desc: "Kelas Pagi / Siang (Senin - Jumat)" },
  { value: "Reg B", label: "Reguler B", desc: "Kelas Malam / Karyawan" },
  { value: "Reg C", label: "Reguler C", desc: "Kelas Akhir Pekan (Sabtu)" },
];

export const COLLABORATION_MODES: {
  id: CollaborationMode;
  label: string;
  description: string;
}[] = [
  {
    id: "study",
    label: "Study Match & Pod",
    description: "Belajar bareng 1-on-1 atau kelompok kecil 2-5 orang",
  },
  {
    id: "project",
    label: "Project & Lomba Hub",
    description: "Cari tim proyek, tugas besar, PKM, KP, atau kompetisi",
  },
  {
    id: "connect",
    label: "Campus Connect",
    description: "Kenalan lintas jurusan berdasarkan minat dan jadwal luang",
  },
];

export interface Faculty {
  id: number | string;
  code: string;
  name: string;
}

export interface Major {
  id: number | string;
  faculty_id: number | string;
  degree?: string;
  name: string;
  faculty_code?: string;
  faculty_name?: string;
}

export interface Topic {
  id: number | string;
  name: string;
  category?: string;
  major_id?: number | string | null;
}

export interface UnpamCatalog {
  faculties: Faculty[];
  majors: Major[];
  topics: Topic[];
}

export interface UserTopic {
  topic_id: number | string;
  topic_name?: string;
  category?: string;
  relation_type: TopicRelationType;
  proficiency_level: number;
}

export interface AvailabilitySlot {
  id?: number | string;
  day_of_week: number | string;
  time_block: TimeBlock;
  mode_pref: ModePref;
}

export interface UserProfile {
  id: number | string;
  email: string;
  full_name: string;
  nim?: string | null;
  major_id?: number | string | null;
  major_name?: string | null;
  major_degree?: string | null;
  faculty_id?: number | string | null;
  faculty_code?: string | null;
  faculty_name?: string | null;
  campus?: string | null;
  class_type?: string | null;
  semester?: number | null;
  bio?: string | null;
  avatar_path?: string | null;
  avatar_url?: string | null;
  hobbies?: string[];
  active_modes: string[];
  is_verified: boolean;
  has_password?: boolean;
  role: UserRole;
  reliability_score?: number;
  avg_rating?: number;
  verification_status?: VerificationStatus;
  topics?: UserTopic[];
  availability_slots?: AvailabilitySlot[];
  created_at?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type?: string;
  user: UserProfile;
  needs_onboarding?: boolean;
}

export interface MatchBreakdown {
  topic: number;
  schedule: number;
  context: number;
  trust: number;
}

export interface PeerMatchCandidate {
  candidate?: UserProfile;
  user?: UserProfile;
  score?: number;
  match_percent: number;
  breakdown: MatchBreakdown;
  matched_topics?: string[];
  matched_slots?: string[];
  reasons: string[];
  request_status?: string | null;
  incoming_request_id?: string | null;
  direct_room_id?: string | null;
}

export interface MatchRequestItem {
  id: number | string;
  sender_id: number | string;
  receiver_id: number | string;
  mode: CollaborationMode;
  message: string;
  match_score?: number;
  status: "pending" | "accepted" | "declined";
  created_at?: string;
  sender?: UserProfile;
  receiver?: UserProfile;
}

export interface ProjectRole {
  id: number | string;
  room_id?: number | string;
  role_name: string;
  topic_id?: number | string | null;
  topic_name?: string | null;
  quota: number;
  filled_count: number;
}

export interface RoomMember {
  user_id: number | string;
  full_name: string;
  major_name?: string | null;
  faculty_code?: string | null;
  campus?: string | null;
  avatar_path?: string | null;
  avatar_url?: string | null;
  is_verified?: boolean;
  role_label?: string | null;
  member_role: "owner" | "member";
  joined_at?: string;
}

export interface RoomItem {
  id: number | string;
  type: RoomType;
  title: string;
  display_title?: string | null;
  description?: string | null;
  campus?: string | null;
  max_members: number;
  member_count?: number;
  join_policy: "instant" | "approval";
  status?: string;
  created_by: number | string;
  creator_name?: string | null;
  created_at?: string;
  topics?: Topic[];
  project_roles?: ProjectRole[];
  members?: RoomMember[];
  other_user?: {
    user_id?: number | string;
    full_name?: string;
    avatar_url?: string | null;
    avatar_path?: string | null;
    is_verified?: boolean;
  } | null;
  is_member?: boolean;
  has_pending_request?: boolean;
  pending_requests_count?: number;
  match_percent?: number;
  matched_topics?: string[];
  matched_roles?: string[];
  reasons?: string[];
  last_message?: MessageItem | null;
  unread_count?: number;
}

export interface DiscoverMatchesResponse {
  matches: PeerMatchCandidate[];
  is_cold_start: boolean;
  recommended_pods?: RoomItem[];
  recommended_projects?: RoomItem[];
}

export interface RoomJoinRequestItem {
  id: number | string;
  room_id: number | string;
  user_id: number | string;
  project_role_id?: number | string | null;
  role_name?: string | null;
  note?: string | null;
  status: "pending" | "approved" | "rejected";
  created_at?: string;
  user?: UserProfile;
  full_name?: string;
  major_name?: string;
  faculty_code?: string;
  is_verified?: boolean;
}

export interface MessageItem {
  id: number | string;
  room_id: number | string;
  sender_id?: number | string | null;
  sender_name?: string | null;
  sender_avatar_url?: string | null;
  sender_verified?: boolean;
  message_type: "text" | "image" | "file" | "system_agenda" | "session_card";
  content: string;
  image_path?: string | null;
  image_url?: string | null;
  created_at: string;
}

export interface StudySessionItem {
  id: number | string;
  room_id: number | string;
  room_title?: string;
  room_type?: RoomType;
  title: string;
  scheduled_at: string;
  duration_mins: number;
  meeting_type: MeetingType;
  meeting_location: string;
  status: SessionStatus;
  cancel_reason?: string | null;
  created_by: number | string;
  members?: RoomMember[];
  has_reviewed?: boolean;
}

export interface VerificationRequestItem {
  id: number | string;
  user_id: number | string;
  full_name?: string;
  nim?: string;
  email?: string;
  major_name?: string;
  faculty_code?: string;
  campus?: string;
  method: "ktm_photo";
  evidence_path?: string | null;
  evidence_url?: string | null;
  status: "pending" | "approved" | "rejected";
  reviewed_by?: number | string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface ReportItem {
  id: number | string;
  reporter_id: number | string;
  reporter_name?: string;
  target_user_id?: number | string | null;
  target_user_name?: string | null;
  room_id?: number | string | null;
  room_title?: string | null;
  reason: string;
  status: "open" | "reviewing" | "reviewed" | "resolved" | "dismissed";
  created_at: string;
}

export interface BlockedUserItem {
  blocked_id: number | string;
  full_name: string;
  major_name?: string | null;
  faculty_code?: string | null;
  created_at?: string;
}

export interface AdminAnalytics {
  total_students: number;
  verified_students: number;
  active_pods_and_projects: number;
  total_sessions: number;
  pending_verifications?: number;
  open_reports?: number;
  top_topics: { topic_id?: number | string; name: string; count: number }[];
  students_by_faculty: { faculty_code: string; faculty_name: string; count: number }[];
}

export interface OnboardingPayload {
  full_name?: string;
  nim?: string;
  major_id?: number | string;
  campus?: string;
  class_type?: string;
  semester?: number;
  bio?: string;
  avatar_path?: string | null;
  hobbies?: string[];
  active_modes?: string[];
  topics?: {
    topic_id: number | string;
    relation_type: TopicRelationType;
    proficiency_level: number;
  }[];
  availability_slots?: {
    day_of_week: number | string;
    time_block: TimeBlock;
    mode_pref: ModePref;
  }[];
}
