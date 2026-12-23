import type {
  AdminAnalytics,
  AuthResponse,
  BlockedUserItem,
  CollaborationMode,
  DiscoverMatchesResponse,
  MatchRequestItem,
  MeetingType,
  MessageItem,
  OnboardingPayload,
  ReportItem,
  RoomItem,
  RoomJoinRequestItem,
  SessionStatus,
  StudySessionItem,
  UnpamCatalog,
  UserProfile,
  VerificationRequestItem,
  VerificationStatus,
} from "./types";

const TOKEN_STORAGE_KEY = "unpampride_jwt_token";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export const WS_BASE_URL = (
  process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const _responseCache = new Map<string, { expiresAt: number; data: unknown }>();
const _inflightRequests = new Map<string, Promise<unknown>>();

export function clearApiCache(): void {
  _responseCache.clear();
  _inflightRequests.clear();
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  clearApiCache();
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function buildRoomWsUrl(roomId: number | string, token?: string | null): string {
  const jwt = token ?? getStoredToken() ?? "";
  return `${WS_BASE_URL}/ws/rooms/${encodeURIComponent(String(roomId))}?token=${encodeURIComponent(jwt)}`;
}

export function buildPublicMediaUrl(
  path: string | null | undefined,
  opts?: { width?: number; quality?: number }
): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const cleanPath = path.replace(/^\/+/, "");
  const w = opts?.width ?? 800;
  const q = opts?.quality ?? 80;
  return `https://apiv1.daeroom.my.id/v1/storage/media?bucket=unpampride-assets&path=${encodeURIComponent(cleanPath)}&w=${w}&q=${q}&format=auto`;
}

function buildQuery(params?: Record<string, string | number | boolean | null | undefined>): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; cacheTtlMs?: number } = {}
): Promise<T> {
  const { skipAuth, cacheTtlMs = 0, headers: customHeaders, body, ...rest } = options;
  const method = (rest.method || "GET").toUpperCase();
  const token = !skipAuth ? getStoredToken() : null;
  const cacheKey = `${token ? token.slice(-16) : "anon"}:${path}`;

  if (method === "GET" && cacheTtlMs > 0) {
    const cached = _responseCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
    const inflight = _inflightRequests.get(cacheKey);
    if (inflight) {
      return (await inflight) as T;
    }
  }

  const execute = async (): Promise<T> => {
    const headers = new Headers(customHeaders);

    if (!skipAuth && token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    if (!isFormData && body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers,
      body,
      cache: "no-store",
    });

    if (!res.ok) {
      let detail = `Permintaan gagal (${res.status})`;
      try {
        const errData = await res.json();
        if (typeof errData?.detail === "string") {
          detail = errData.detail;
        } else if (Array.isArray(errData?.detail) && errData.detail[0]?.msg) {
          detail = errData.detail[0].msg;
        } else if (typeof errData?.message === "string") {
          detail = errData.message;
        }
      } catch {
        const text = await res.text().catch(() => "");
        if (text) detail = text.slice(0, 200);
      }
      throw new ApiError(res.status, detail);
    }

    if (method !== "GET") {
      clearApiCache();
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const data = (await res.json()) as T;
    if (method === "GET" && cacheTtlMs > 0) {
      _responseCache.set(cacheKey, {
        expiresAt: Date.now() + cacheTtlMs,
        data,
      });
    }
    return data;
  };

  if (method === "GET" && cacheTtlMs > 0) {
    const promise = execute().finally(() => {
      _inflightRequests.delete(cacheKey);
    });
    _inflightRequests.set(cacheKey, promise);
    return promise;
  }

  return execute();
}

export const api = {
  // Health & Catalog
  health: () => request<{ status: string }>("/api/health", { skipAuth: true }),
  getCatalog: () =>
    request<UnpamCatalog>("/api/catalog/unpam", { skipAuth: true, cacheTtlMs: 600_000 }),

  // Auth & Profile
  register: (payload: { email: string; password: string; full_name: string }) =>
    request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),

  googleLogin: (payload: {
    id_token?: string;
    email?: string;
    full_name?: string;
    google_id?: string;
    avatar_url?: string;
  }) =>
    request<AuthResponse>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuth: true,
    }),

  getMe: () => request<UserProfile>("/api/auth/me"),

  updatePassword: (payload: { current_password?: string; new_password: string }) =>
    request<{ ok: boolean; has_password: boolean; message: string }>("/api/auth/password", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteAccount: () =>
    request<{ deleted: boolean; id: string }>("/api/auth/me", {
      method: "DELETE",
    }),

  updateOnboarding: (payload: OnboardingPayload) =>
    request<UserProfile>("/api/profile/onboarding", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // Discovery & Campus Connect
  getDiscoverMatches: (mode: CollaborationMode = "study") =>
    request<DiscoverMatchesResponse>(`/api/discover/matches${buildQuery({ mode })}`, {
      cacheTtlMs: 15_000,
    }),

  sendMatchRequest: (payload: {
    receiver_id: number | string;
    mode: CollaborationMode;
    message?: string;
    match_score?: number;
  }) =>
    request<MatchRequestItem>("/api/matches/request", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMatchRequests: () =>
    request<{ incoming: MatchRequestItem[]; outgoing: MatchRequestItem[] }>(
      "/api/matches/requests",
      { cacheTtlMs: 15_000 }
    ),

  respondMatchRequest: (requestId: number | string, action: "accept" | "decline") =>
    request<{ status: string; room_id?: number | string }>(`/api/matches/${requestId}/respond`, {
      method: "POST",
      body: JSON.stringify({ action }),
    }),

  getCampusConnect: (filters?: {
    faculty_id?: number | string;
    campus?: string;
    class_type?: string;
    search?: string;
  }) =>
    request<{ students?: UserProfile[] } | UserProfile[]>(`/api/connect${buildQuery(filters)}`, {
      cacheTtlMs: 15_000,
    }),

  // Study Pods
  getStudyPods: (filters?: {
    faculty_id?: number | string;
    campus?: string;
    search?: string;
  }) =>
    request<{ pods?: RoomItem[] } | RoomItem[]>(`/api/pods${buildQuery(filters)}`, {
      cacheTtlMs: 15_000,
    }),

  createStudyPod: (payload: {
    title: string;
    description: string;
    campus: string;
    max_members: number;
    topic_ids: (number | string)[];
  }) =>
    request<RoomItem>("/api/pods", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  joinStudyPod: (roomId: number | string) =>
    request<{ status: string; room_id: number | string }>(`/api/pods/${roomId}/join`, {
      method: "POST",
    }),

  leaveStudyPod: (roomId: number | string) =>
    request<{ status: string; room_id: string }>(`/api/pods/${roomId}/leave`, {
      method: "POST",
    }),

  // Project Hub
  getProjects: (filters?: {
    search?: string;
    campus?: string;
    role_topic_id?: number | string;
  }) =>
    request<{ projects?: RoomItem[] } | RoomItem[]>(`/api/projects${buildQuery(filters)}`, {
      cacheTtlMs: 15_000,
    }),

  createProject: (payload: {
    title: string;
    description: string;
    campus: string;
    max_members?: number;
    topic_ids?: (number | string)[];
    roles: { role_name: string; topic_id?: number | string | null; quota: number }[];
  }) =>
    request<RoomItem>("/api/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  requestJoinProject: (
    roomId: number | string,
    payload: { project_role_id?: number | string | null; note: string }
  ) =>
    request<RoomJoinRequestItem>(`/api/projects/${roomId}/request-join`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getProjectRequests: (roomId: number | string) =>
    request<{ requests?: RoomJoinRequestItem[] } | RoomJoinRequestItem[]>(
      `/api/projects/${roomId}/requests`
    ),

  respondProjectRequest: (reqId: number | string, action: "approve" | "reject") =>
    request<{ status: string }>(`/api/projects/requests/${reqId}/respond`, {
      method: "POST",
      body: JSON.stringify({ action }),
    }),

  // Rooms & Chat
  getRooms: () =>
    request<
      | {
          rooms?: RoomItem[];
          grouped?: {
            direct?: RoomItem[];
            study_pod?: RoomItem[];
            project_team?: RoomItem[];
          };
        }
      | RoomItem[]
    >("/api/rooms", { cacheTtlMs: 15_000 }),

  getRoomMessages: (roomId: number | string) =>
    request<
      | {
          room?: RoomItem;
          members?: RoomItem["members"];
          messages?: MessageItem[];
        }
      | MessageItem[]
    >(`/api/rooms/${roomId}/messages`),

  sendRoomMessage: (roomId: number | string, content: string) =>
    request<MessageItem>(`/api/rooms/${roomId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    }),

  uploadRoomImage: (roomId: number | string, file: File, caption?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (caption) form.append("caption", caption);
    return request<MessageItem>(`/api/rooms/${roomId}/upload-image`, {
      method: "POST",
      body: form,
    });
  },

  uploadRoomFile: (roomId: number | string, file: File, caption?: string) => {
    const form = new FormData();
    form.append("file", file);
    if (caption) form.append("caption", caption);
    return request<MessageItem>(`/api/rooms/${roomId}/upload-file`, {
      method: "POST",
      body: form,
    });
  },

  deleteRoomMessage: (roomId: number | string, messageId: number | string) =>
    request<{ deleted: boolean; room_id: string; message_id: string }>(
      `/api/rooms/${roomId}/messages/${messageId}`,
      { method: "DELETE" }
    ),

  // PWA Web Push
  getVapidPublicKey: () =>
    request<{ enabled: boolean; public_key: string }>("/api/push/vapid-public-key", {
      skipAuth: true,
    }),

  subscribePush: (payload: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    request<{ subscribed: boolean }>("/api/push/subscribe", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  unsubscribePush: (endpoint: string) =>
    request<{ subscribed: boolean }>("/api/push/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    }),

  // LiveKit Voice / Video / Screen Share Calls
  getCallToken: (roomId: number | string, callType: "audio" | "video" = "audio", notify = true) =>
    request<{
      token: string;
      url: string;
      room_name: string;
      room_title: string;
      call_type: "audio" | "video";
    }>(`/api/rooms/${roomId}/call/token`, {
      method: "POST",
      body: JSON.stringify({ call_type: callType, notify }),
    }),

  getCallStatus: (roomId: number | string) =>
    request<{
      active: boolean;
      call_type?: "audio" | "video";
      participant_count: number;
      caller?: { id: string; full_name: string; avatar_path?: string };
    }>(`/api/rooms/${roomId}/call/status`),

  endRoomCall: (roomId: number | string) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/call/end`, {
      method: "POST",
    }),

  // 24-Hour Status Notes (Messages)
  getNotes: () =>
    request<{
      notes: {
        id: string;
        user_id: string;
        content: string;
        created_at: string;
        expires_at: string;
        full_name: string;
        avatar_path?: string | null;
        campus?: string | null;
        is_verified?: boolean;
        faculty_code?: string | null;
        major_name?: string | null;
      }[];
    }>("/api/notes"),

  upsertMyNote: (content: string) =>
    request<{ note: { id: string; content: string; expires_at: string } }>("/api/notes/me", {
      method: "PUT",
      body: JSON.stringify({ content }),
    }),

  deleteMyNote: () =>
    request<{ deleted: boolean }>("/api/notes/me", {
      method: "DELETE",
    }),

  replyToNote: (targetUserId: string, message: string) =>
    request<{ room_id: string }>(`/api/notes/${targetUserId}/reply`, {
      method: "POST",
      body: JSON.stringify({ message }),
    }),

  // Karier & Jasa Mahasiswa
  getCareerListings: (filters?: {
    kind?: "service" | "opportunity";
    category?: string;
    campus?: string;
    search?: string;
    mine?: boolean;
  }) =>
    request<{
      listings: {
        id: string;
        user_id: string;
        kind: "service" | "opportunity";
        title: string;
        category: string;
        description: string;
        price_label: string;
        company_or_org: string;
        campus: string;
        external_url: string;
        status: "open" | "closed";
        created_at: string;
        owner_name: string;
        owner_avatar?: string | null;
        owner_verified?: boolean;
        owner_faculty_code?: string | null;
        owner_major_name?: string | null;
      }[];
    }>(`/api/career/listings${buildQuery(filters)}`),

  createCareerListing: (payload: {
    kind: "service" | "opportunity";
    title: string;
    category: string;
    description: string;
    price_label?: string;
    company_or_org?: string;
    campus: string;
    external_url?: string;
  }) =>
    request<{ listing: { id: string } }>("/api/career/listings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateCareerListingStatus: (listingId: string, status: "open" | "closed") =>
    request<{ listing: { id: string; status: "open" | "closed" } }>(
      `/api/career/listings/${listingId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),

  deleteCareerListing: (listingId: string) =>
    request<{ deleted: boolean; id: string }>(`/api/career/listings/${listingId}`, {
      method: "DELETE",
    }),

  contactCareerOwner: (listingId: string) =>
    request<{ room_id: string }>(`/api/career/listings/${listingId}/contact`, {
      method: "POST",
    }),

  // Sessions & Peer Review
  getSessions: () =>
    request<{ sessions?: StudySessionItem[]; upcoming?: StudySessionItem[]; past?: StudySessionItem[] } | StudySessionItem[]>(
      "/api/sessions",
      { cacheTtlMs: 15_000 }
    ),

  createSession: (
    roomId: number | string,
    payload: {
      title: string;
      scheduled_at: string;
      duration_mins: number;
      meeting_type: MeetingType;
      meeting_location: string;
    }
  ) =>
    request<StudySessionItem>(`/api/rooms/${roomId}/sessions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateSessionStatus: (
    sessionId: number | string,
    payload: { status: SessionStatus; reason?: string; scheduled_at?: string }
  ) =>
    request<StudySessionItem>(`/api/sessions/${sessionId}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  submitPeerReview: (
    sessionId: number | string,
    payload: { reviewee_id: number | string; rating: number; tags: string[]; comment: string }
  ) =>
    request<{ status: string }>(`/api/sessions/${sessionId}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Verification & Safety
  uploadKtmVerification: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ status: string; verification_status?: VerificationStatus }>(
      "/api/verification/ktm",
      {
        method: "POST",
        body: form,
      }
    );
  },

  getVerificationStatus: () =>
    request<{ status: VerificationStatus; is_verified: boolean; latest?: VerificationRequestItem | null }>(
      "/api/verification/status"
    ),

  blockUser: (blockedId: number | string) =>
    request<{ status: string }>("/api/safety/block", {
      method: "POST",
      body: JSON.stringify({ blocked_id: blockedId }),
    }),

  unblockUser: (targetId: number | string) =>
    request<{ status: string }>(`/api/safety/block/${targetId}`, {
      method: "DELETE",
    }),

  getBlockedUsers: () =>
    request<{ blocks?: BlockedUserItem[] } | BlockedUserItem[]>("/api/safety/blocks"),

  submitReport: (payload: {
    target_user_id?: number | string | null;
    room_id?: number | string | null;
    reason: string;
  }) =>
    request<{ status: string }>("/api/safety/report", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Admin / Mitra
  getAdminAnalytics: () => request<AdminAnalytics>("/api/admin/analytics", { cacheTtlMs: 15_000 }),

  getAdminVerifications: () =>
    request<{ verifications?: VerificationRequestItem[] } | VerificationRequestItem[]>(
      "/api/admin/verifications"
    ),

  reviewAdminVerification: (reqId: number | string, action: "approve" | "reject", note?: string) =>
    request<{ status: string }>(`/api/admin/verifications/${reqId}/review`, {
      method: "POST",
      body: JSON.stringify({ action, note }),
    }),

  getAdminReports: () =>
    request<{ reports?: ReportItem[] } | ReportItem[]>("/api/admin/reports"),

  updateAdminReport: (
    reportId: number | string,
    status: "open" | "reviewing" | "reviewed" | "resolved" | "dismissed"
  ) =>
    request<{ status: string }>(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};
