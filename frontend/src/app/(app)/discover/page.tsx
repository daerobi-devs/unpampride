"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Filter,
  HelpCircle,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { CollectibleStudentCard } from "@/components/discover/CollectibleStudentCard";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { HobbyBadge } from "@/components/ui/HobbyBadge";
import { MatchScoreRing } from "@/components/ui/MatchScoreRing";
import { Modal } from "@/components/ui/Modal";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError, clearApiCache } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatSlotLabel } from "@/components/ui/SlotPicker";
import {
  CAMPUS_OPTIONS,
  type CollaborationMode,
  type DiscoverMatchesResponse,
  type Faculty,
  type MatchRequestItem,
  type PeerMatchCandidate,
  type RoomItem,
  type UserProfile,
} from "@/lib/types";

const MODE_TABS: {
  id: CollaborationMode;
  label: string;
  subtitle: string;
  icon: typeof BookOpen;
}[] = [
  {
    id: "study",
    label: "Study Match",
    subtitle: "Partner belajar 1-on-1",
    icon: BookOpen,
  },
  {
    id: "project",
    label: "Project Match",
    subtitle: "Rekan proyek & lomba",
    icon: Briefcase,
  },
  {
    id: "connect",
    label: "Campus Connect",
    subtitle: "Teman lintas jurusan",
    icon: Compass,
  },
];

function getCandidateProfile(item: PeerMatchCandidate): UserProfile | null {
  return item.candidate || item.user || null;
}

export default function DiscoverPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [mode, setMode] = useState<CollaborationMode>("study");
  const [data, setData] = useState<DiscoverMatchesResponse | null>(null);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<MatchRequestItem[]>([]);
  const [outgoingIds, setOutgoingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Smart Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [campusFilter, setCampusFilter] = useState("");
  const [facultyFilter, setFacultyFilter] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [showFormulaInfo, setShowFormulaInfo] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount =
    (campusFilter ? 1 : 0) + (facultyFilter ? 1 : 0) + (verifiedOnly ? 1 : 0);

  // Modals
  const [detailTarget, setDetailTarget] = useState<{
    item: PeerMatchCandidate;
    profile: UserProfile;
  } | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<PeerMatchCandidate | null>(null);
  const [requestNote, setRequestNote] = useState("");
  const [sendingRequest, setSendingRequest] = useState(false);

  // Action states
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [joiningPodId, setJoiningPodId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    api
      .getCatalog()
      .then((cat) => setFaculties(cat.faculties || []))
      .catch(() => {});
  }, []);

  const loadDiscover = useCallback(
    async (activeMode: CollaborationMode, bypassCache = false) => {
      setLoading(true);
      setError(null);
      if (bypassCache) {
        clearApiCache();
      }
      try {
        const [matchRes, reqRes] = await Promise.all([
          api.getDiscoverMatches(activeMode),
          api.getMatchRequests().catch(() => ({ incoming: [], outgoing: [] })),
        ]);
        setData(matchRes);
        const pendingIncoming = (reqRes.incoming || []).filter((r) => r.status === "pending");
        setIncomingRequests(pendingIncoming);

        const sent = new Set<string>();
        for (const r of reqRes.outgoing || []) {
          if (r.status === "pending") {
            sent.add(String(r.receiver_id));
          }
        }
        setOutgoingIds(sent);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.detail
            : "Gagal memuat rekomendasi matchmaking. Periksa koneksi backend."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadDiscover(mode);
  }, [mode, loadDiscover]);

  const handleOpenMatchModal = (item: PeerMatchCandidate) => {
    const profile = getCandidateProfile(item);
    if (!profile) return;
    const topicHint =
      item.matched_topics && item.matched_topics.length > 0
        ? item.matched_topics[0]
        : "materi kuliah";
    const defaultMsg =
      mode === "study"
        ? `Halo ${profile.full_name.split(" ")[0]}, kita punya kecocokan di topik ${topicHint}. Yuk atur sesi belajar bareng!`
        : mode === "project"
        ? `Halo ${profile.full_name.split(" ")[0]}, profil dan skill kamu cocok banget buat kolaborasi proyek bareng.`
        : `Halo ${profile.full_name.split(" ")[0]}, salam kenal sesama mahasiswa UNPAM! Yuk kenalan dan diskusi bareng.`;
    setRequestNote(defaultMsg);
    setDetailTarget(null);
    setSelectedMatch(item);
  };

  const handleSendMatchRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMatch) return;
    const profile = getCandidateProfile(selectedMatch);
    if (!profile) return;

    setSendingRequest(true);
    setToast(null);
    try {
      await api.sendMatchRequest({
        receiver_id: profile.id,
        mode,
        message: requestNote.trim(),
        match_score: selectedMatch.score ?? selectedMatch.match_percent / 100,
      });
      setOutgoingIds((prev) => new Set(prev).add(String(profile.id)));
      setSelectedMatch(null);
      setToast({
        type: "success",
        text: `Ajakan kolaborasi terkirim ke ${profile.full_name}. Begitu diterima, ruang chat otomatis terbuka.`,
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengirim ajakan kolaborasi.",
      });
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRespondById = async (requestId: string, action: "accept" | "decline") => {
    setRespondingId(requestId);
    setToast(null);
    try {
      const res = await api.respondMatchRequest(requestId, action);
      setIncomingRequests((prev) => prev.filter((item) => String(item.id) !== requestId));
      if (action === "accept" && res.room_id) {
        router.push(`/messages?room=${encodeURIComponent(String(res.room_id))}`);
        return;
      }
      setToast({
        type: "success",
        text: action === "accept" ? "Permintaan diterima." : "Permintaan ditolak.",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memproses permintaan match.",
      });
    } finally {
      setRespondingId(null);
    }
  };

  const handleInstantJoinPod = async (pod: RoomItem) => {
    if (pod.is_member) {
      router.push(`/messages?room=${encodeURIComponent(String(pod.id))}`);
      return;
    }
    setJoiningPodId(String(pod.id));
    try {
      const res = await api.joinStudyPod(pod.id);
      router.push(`/messages?room=${encodeURIComponent(String(res.room_id || pod.id))}`);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal bergabung ke Study Pod.",
      });
    } finally {
      setJoiningPodId(null);
    }
  };

  const rawMatches = useMemo(() => data?.matches || [], [data]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rawMatches.filter((item) => {
      const profile = getCandidateProfile(item);
      if (!profile) return false;
      if (verifiedOnly && !profile.is_verified) return false;
      if (
        campusFilter &&
        (profile.campus || "").toLowerCase() !== campusFilter.toLowerCase()
      ) {
        return false;
      }
      if (facultyFilter && String(profile.faculty_id || "") !== facultyFilter) {
        return false;
      }
      if (q) {
        const topicText = (profile.topics || [])
          .map((t) => `${t.topic_name || ""} ${(t as { name?: string }).name || ""}`)
          .join(" ")
          .toLowerCase();
        const hay = `${profile.full_name} ${profile.major_name || ""} ${profile.faculty_code || ""} ${profile.bio || ""} ${topicText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rawMatches, searchQuery, campusFilter, facultyFilter, verifiedOnly]);

  const recommendedPods = useMemo(() => data?.recommended_pods || [], [data]);
  const recommendedProjects = useMemo(() => data?.recommended_projects || [], [data]);
  const showColdStart = Boolean(
    data?.is_cold_start ||
      filteredMatches.length < 3 ||
      recommendedPods.length > 0 ||
      recommendedProjects.length > 0
  );

  const profileIncomplete = Boolean(
    user &&
      user.role === "student" &&
      ((user.topics?.length || 0) < 2 || (user.availability_slots?.length || 0) === 0)
  );

  return (
    <div className="space-y-3.5 sm:space-y-5">
      {/* Compact Header + Segmented Mode Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
              Discover Partner
              <span className="hidden sm:inline"> Kolaborasi</span>
            </h1>
            <button
              type="button"
              onClick={() => setShowFormulaInfo((v) => !v)}
              title="Bagaimana skor kecocokan dihitung?"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-blue-300 text-[11px] font-bold text-[#1E40AF] cursor-pointer shrink-0"
            >
              <HelpCircle size={12} />
              <span className="hidden sm:inline">Cara Hitung Skor</span>
              <span className="sm:hidden">Info Skor</span>
            </button>
          </div>
          <p className="hidden sm:block text-sm text-slate-500 mt-1">
            Rekomendasi mahasiswa UNPAM berbasis topik, irisan jadwal luang, kampus, dan trust score.
          </p>
        </div>

        {/* Sleek Segmented Control (Full-width 3-col on mobile) */}
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 sm:p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            const shortLabel =
              tab.id === "study" ? "Study" : tab.id === "project" ? "Project" : "Connect";
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-[#1E40AF] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
                }`}
              >
                <Icon size={14} className={active ? "text-[#FFB800] shrink-0" : "text-[#1E40AF] shrink-0"} />
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Formula Info */}
      {showFormulaInfo && (
        <div className="p-4 rounded-2xl bg-white border border-blue-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-slate-600">
            <Sparkles size={16} className="text-[#FFB800] shrink-0 mt-0.5" />
            <div>
              <span className="font-extrabold text-[#0A192F]">
                Weighted Scoring + Cosine Similarity:
              </span>{" "}
              <span className="font-semibold text-[#1E40AF]">Topik (40%)</span> (mendukung saling bantu
              topik yang dikuasai vs dicari),{" "}
              <span className="font-semibold text-[#1E40AF]">Jadwal Luang (25%)</span>,{" "}
              <span className="font-semibold text-[#1E40AF]">Kampus &amp; Kelas (20%)</span>, dan{" "}
              <span className="font-semibold text-[#B47800]">Trust &amp; Verified (15%)</span>.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaInfo(false)}
            className="text-xs font-bold text-slate-500 hover:text-[#0A192F] self-end sm:self-center cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Profile Completeness Nudge */}
      {profileIncomplete && (
        <div className="px-4 py-3 rounded-2xl bg-[#FFFBEB] border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#92610A]">
            <Sparkles size={16} className="text-[#FFB800] shrink-0" />
            <span>
              Lengkapi minimal 2 topik &amp; slot waktu luang di profilmu supaya skor kecocokan makin akurat.
            </span>
          </div>
          <Link
            href="/profile"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0A192F] text-[#FFB800] text-xs font-bold self-start sm:self-auto shrink-0"
          >
            <span>Atur Profil</span>
            <ArrowRight size={12} />
          </Link>
        </div>
      )}

      {/* Smart Filter Bar (Collapsible on Mobile for Spacious Card View) */}
      <div className="p-2.5 sm:p-3 rounded-2xl bg-white border border-slate-200/85 shadow-xs space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, topik, atau prodi..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className={`lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shrink-0 cursor-pointer transition-colors ${
              mobileFiltersOpen || activeFilterCount > 0
                ? "bg-[#1E40AF]/10 border-[#1E40AF]/40 text-[#1E40AF]"
                : "bg-white border-slate-200 text-[#0A192F]"
            }`}
          >
            <Filter size={13} />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#1E40AF] text-white text-[10px] leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => loadDiscover(mode, true)}
            disabled={loading}
            title="Hitung ulang skor terbaru dari server"
            className="lg:hidden p-2 rounded-xl bg-[#F5F8FF] border border-blue-200/80 text-[#1E40AF] shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div
          className={`${
            mobileFiltersOpen ? "flex" : "hidden lg:flex"
          } flex-wrap items-center gap-2 pt-1 lg:pt-0 border-t lg:border-t-0 border-slate-100`}
        >
          <div className="hidden lg:inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 px-1">
            <Filter size={13} />
          </div>

          <select
            value={campusFilter}
            onChange={(e) => setCampusFilter(e.target.value)}
            aria-label="Filter Kampus"
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F] focus:outline-none focus:border-[#1E40AF] cursor-pointer"
          >
            <option value="">Semua Kampus</option>
            {CAMPUS_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            aria-label="Filter Fakultas"
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F] focus:outline-none focus:border-[#1E40AF] cursor-pointer max-w-[180px]"
          >
            <option value="">Semua Fakultas</option>
            {faculties.map((f) => (
              <option key={String(f.id)} value={String(f.id)}>
                {f.code} - {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              verifiedOnly
                ? "bg-[#FFB800]/20 border-[#FFB800] text-[#0A192F]"
                : "bg-white border-slate-200 text-slate-600 hover:bg-[#F5F8FF]"
            }`}
          >
            <ShieldCheck size={13} className={verifiedOnly ? "text-[#B47800]" : "text-slate-400"} />
            <span>Verified</span>
          </button>

          <button
            type="button"
            onClick={() => loadDiscover(mode, true)}
            disabled={loading}
            title="Hitung ulang skor terbaru dari server"
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F8FF] hover:bg-blue-100/70 border border-blue-200/80 text-xs font-bold text-[#1E40AF] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {toast.type === "success" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
            {toast.text}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Incoming Match Requests Bar */}
      {incomingRequests.length > 0 && (
        <Card className="border-amber-200/90 bg-gradient-to-r from-[#FFFDF5] to-white" padding="md">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-xl bg-[#FFB800]/20 text-[#92610A] flex items-center justify-center">
              <UserCheck size={16} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0A192F]">
                Ajakan Kolaborasi Masuk ({incomingRequests.length})
              </h2>
              <p className="text-xs text-slate-500">
                Klik Terima untuk langsung membuka ruang chat 1-on-1 beserta agenda pembuka.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingRequests.map((req) => {
              const sender = req.sender || (req as MatchRequestItem & { peer?: UserProfile }).peer;
              const busy = respondingId === String(req.id);
              return (
                <div
                  key={String(req.id)}
                  className="p-3.5 rounded-xl bg-white border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <StudentAvatar
                      src={sender?.avatar_url || sender?.avatar_path}
                      name={sender?.full_name}
                      seed={sender?.id}
                      size="md"
                      verified={Boolean(sender?.is_verified)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#0A192F] truncate">
                          {sender?.full_name || "Mahasiswa UNPAM"}
                        </span>
                        <Badge variant="sky" size="sm">
                          {req.mode === "study"
                            ? "Study"
                            : req.mode === "project"
                            ? "Project"
                            : "Connect"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {[sender?.faculty_code, sender?.major_name, sender?.campus]
                          .filter(Boolean)
                          .join(" - ")}
                      </p>
                      {req.message && (
                        <p className="text-xs text-slate-600 mt-1 italic line-clamp-1">
                          &ldquo;{req.message}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRespondById(String(req.id), "decline")}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRespondById(String(req.id), "accept")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                      <span>Terima & Chat</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && (
        <Card className="border-rose-200 bg-rose-50/70" padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-800 text-sm font-semibold">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadDiscover(mode, true)}
              className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        </Card>
      )}

      {/* Collectible Student Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Card key={n} padding="md" className="animate-pulse space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-slate-200 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-100 rounded" />
                </div>
              </div>
              <div className="h-12 bg-slate-100 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : filteredMatches.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <div className="flex flex-col items-center max-w-md mx-auto">
            <PrideMascot size="md" mood="study" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {rawMatches.length === 0
                ? "Belum Ada Match 1-on-1 di Mode Ini"
                : "Tidak Ada Kandidat Sesuai Filter"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              {rawMatches.length === 0
                ? "Tambahkan lebih banyak topik dan slot waktu luang di profilmu, atau gabung ke Study Pod & Proyek terbuka di bawah."
                : "Coba reset filter kampus/fakultas atau gunakan kata kunci topik yang lebih umum."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {rawMatches.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCampusFilter("");
                    setFacultyFilter("");
                    setVerifiedOnly(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Reset Semua Filter
                </button>
              ) : (
                <Link
                  href="/profile"
                  className="px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors"
                >
                  Lengkapi Topik & Jadwal
                </Link>
              )}
              <Link
                href="/connect"
                className="px-4 py-2 rounded-xl bg-[#F5F8FF] border border-blue-200 text-[#1E40AF] text-xs font-bold hover:bg-blue-100/60 transition-colors"
              >
                Jelajahi Campus Connect
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {filteredMatches.map((item, idx) => {
            const profile = getCandidateProfile(item);
            if (!profile) return null;
            const alreadySent = outgoingIds.has(String(profile.id));

            return (
              <CollectibleStudentCard
                key={String(profile.id)}
                item={item}
                profile={profile}
                isTopMatch={idx === 0 && item.match_percent >= 50}
                alreadySent={alreadySent}
                respondingBusy={
                  Boolean(item.incoming_request_id) &&
                  respondingId === String(item.incoming_request_id)
                }
                onOpenDetail={(it, prof) => setDetailTarget({ item: it, profile: prof })}
                onOpenMatchModal={handleOpenMatchModal}
                onAcceptIncoming={(reqId) => handleRespondById(reqId, "accept")}
                onOpenDirectChat={(roomId) =>
                  router.push(`/messages?room=${encodeURIComponent(roomId)}`)
                }
              />
            );
          })}
        </div>
      )}

      {/* Anti-Cold-Start Recommended Study Pods & Projects */}
      {!loading && showColdStart && (recommendedPods.length > 0 || recommendedProjects.length > 0) && (
        <section className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#0A192F] tracking-tight">
                Rekomendasi Study Pod &amp; Proyek Terbuka
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Tetap produktif lintas jurusan tanpa perlu menunggu match 1-on-1. Langsung gabung ke ruang aktif.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/pods"
                className="text-xs font-bold text-[#1E40AF] hover:text-[#2563EB] inline-flex items-center gap-1"
              >
                <span>Semua Pods</span>
                <ArrowRight size={13} />
              </Link>
              <span className="text-slate-300">|</span>
              <Link
                href="/projects"
                className="text-xs font-bold text-[#1E40AF] hover:text-[#2563EB] inline-flex items-center gap-1"
              >
                <span>Semua Proyek</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
            {recommendedPods.map((pod) => {
              const members = pod.members || [];
              const memberCount = pod.member_count ?? members.length ?? 1;
              const remaining = Math.max(0, pod.max_members - memberCount);
              const isFull = remaining === 0 || pod.status === "full";
              const fillPct = Math.min(
                100,
                Math.round((memberCount / Math.max(1, pod.max_members)) * 100)
              );
              const facCodes = Array.from(
                new Set(members.map((m) => m.faculty_code).filter(Boolean))
              ) as string[];

              return (
                <div
                  key={`pod-${pod.id}`}
                  className="group rounded-2xl bg-gradient-to-br from-[#F5F8FF] via-white to-[#EFF6FF] p-1 border border-blue-200/80 shadow-xs hover:shadow-[0_12px_26px_rgba(10,25,47,0.08)] transition-all hover:-translate-y-0.5 flex flex-col"
                >
                  <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-3.5 flex flex-col justify-between flex-1 gap-3">
                    <div className="space-y-2.5">
                      {/* Top Status Pills */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="sky" size="sm">
                            <BookOpen size={10} />
                            <span>Study Pod</span>
                          </Badge>
                          {isFull ? (
                            <Badge variant="rose" size="sm">Penuh</Badge>
                          ) : remaining === 1 ? (
                            <Badge variant="amber" size="sm">Sisa 1 Kursi</Badge>
                          ) : (
                            <Badge variant="mint" size="sm">Terbuka</Badge>
                          )}
                        </div>
                        {typeof pod.match_percent === "number" && (
                          <Badge variant="gold" size="sm">
                            {pod.match_percent}% Cocok
                          </Badge>
                        )}
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#0A192F] group-hover:text-[#1E40AF] transition-colors leading-snug line-clamp-1">
                          {pod.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                          {pod.description ||
                            "Ruang belajar aktif untuk bedah materi, latihan soal, dan diskusi bersama."}
                        </p>
                      </div>

                      {/* Topics */}
                      {pod.topics && pod.topics.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {pod.topics.slice(0, 3).map((t) => (
                            <Badge key={String(t.id)} variant="neutral" size="sm">
                              {t.name}
                            </Badge>
                          ))}
                          {pod.topics.length > 3 && (
                            <Badge variant="neutral" size="sm">
                              +{pod.topics.length - 3}
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Stacked Avatars + Seat Bar + Join Button */}
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                      {(members.length > 0 || facCodes.length > 0) && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center -space-x-2">
                            {members.slice(0, 4).map((m) => (
                              <StudentAvatar
                                key={String(m.user_id)}
                                src={m.avatar_url || m.avatar_path}
                                name={m.full_name}
                                seed={m.user_id}
                                size="xs"
                                verified={Boolean(m.is_verified)}
                                className="ring-2 ring-white rounded-full"
                              />
                            ))}
                            {remaining > 0 && (
                              <span
                                title={`${remaining} kursi kosong`}
                                className="w-7 h-7 rounded-full border border-dashed border-[#1E40AF]/50 bg-[#F5F8FF] text-[#1E40AF] flex items-center justify-center text-[10px] font-extrabold ring-2 ring-white"
                              >
                                +{remaining}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 min-w-0">
                            {facCodes.slice(0, 3).map((fc) => (
                              <span
                                key={fc}
                                className="px-1.5 py-0.5 rounded bg-[#F5F8FF] border border-blue-100 text-[9px] font-extrabold text-[#1E40AF]"
                              >
                                {fc}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 font-medium inline-flex items-center gap-1 truncate">
                            <MapPin size={11} className="text-slate-400 shrink-0" />
                            <span>{pod.campus || "Online"}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#1E40AF] shrink-0">
                            <Users size={11} />
                            {memberCount}/{pod.max_members}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isFull
                                ? "bg-rose-500"
                                : remaining === 1
                                ? "bg-[#FFB800]"
                                : "bg-[#1E40AF]"
                            }`}
                            style={{ width: `${Math.max(8, fillPct)}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={joiningPodId === String(pod.id)}
                        onClick={() => handleInstantJoinPod(pod)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {joiningPodId === String(pod.id) ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <MessageSquare size={13} />
                        )}
                        <span>{pod.is_member ? "Buka Chat" : "Gabung Sekarang"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {recommendedProjects.map((proj) => {
              const roles = proj.project_roles || [];
              const openSlotsCount = roles.reduce(
                (sum, r) => sum + Math.max(0, r.quota - r.filled_count),
                0
              );
              const hasOpenRole = openSlotsCount > 0;

              return (
                <div
                  key={`proj-${proj.id}`}
                  className="group rounded-2xl bg-gradient-to-br from-[#FFFBEB]/85 via-white to-[#F5F8FF] p-1 border border-amber-200/80 shadow-xs hover:shadow-[0_12px_26px_rgba(10,25,47,0.08)] transition-all hover:-translate-y-0.5 flex flex-col"
                >
                  <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-3.5 flex flex-col justify-between flex-1 gap-3">
                    <div className="space-y-2.5">
                      {/* Top Status Pills */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant="amber" size="sm">
                            <Briefcase size={10} />
                            <span>Project Hub</span>
                          </Badge>
                          {proj.is_member ? (
                            <Badge variant="mint" size="sm">Member</Badge>
                          ) : hasOpenRole ? (
                            <Badge variant="sky" size="sm">
                              {openSlotsCount} Slot
                            </Badge>
                          ) : (
                            <Badge variant="rose" size="sm">Penuh</Badge>
                          )}
                        </div>
                        {typeof proj.match_percent === "number" && (
                          <Badge variant="gold" size="sm">
                            {proj.match_percent}% Cocok
                          </Badge>
                        )}
                      </div>

                      {/* Title & Description */}
                      <div>
                        <h3 className="text-sm sm:text-base font-extrabold text-[#0A192F] group-hover:text-[#1E40AF] transition-colors leading-snug line-clamp-1">
                          {proj.title}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                          {proj.description ||
                            "Kolaborasi proyek mahasiswa UNPAM lintas fakultas dan program studi."}
                        </p>
                      </div>

                      {/* Multi-Role Slot List matching /projects */}
                      <div className="p-2.5 rounded-xl bg-[#F5F8FF]/85 border border-blue-100/80 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            Role Tim ({roles.length})
                          </span>
                          {hasOpenRole && roles.length > 0 && (
                            <span className="text-[10px] font-bold text-[#1E40AF]">
                              Butuh Anggota
                            </span>
                          )}
                        </div>
                        {roles.length === 0 ? (
                          <p className="text-[11px] text-slate-500">
                            Terbuka untuk kontributor lintas jurusan.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {roles.slice(0, 3).map((r) => {
                              const filled = r.filled_count >= r.quota;
                              const pct = Math.min(
                                100,
                                Math.round((r.filled_count / Math.max(1, r.quota)) * 100)
                              );
                              return (
                                <div
                                  key={String(r.id)}
                                  className={`rounded-lg border px-2.5 py-1.5 ${
                                    filled
                                      ? "bg-slate-50 border-slate-200/80 text-slate-400"
                                      : "bg-white border-blue-100 text-[#0A192F]"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`text-[11px] font-bold truncate ${
                                        filled ? "line-through" : ""
                                      }`}
                                    >
                                      {r.role_name}
                                    </span>
                                    <span
                                      className={`text-[10px] font-extrabold shrink-0 ${
                                        filled ? "text-slate-400" : "text-[#1E40AF]"
                                      }`}
                                    >
                                      {r.filled_count}/{r.quota}
                                    </span>
                                  </div>
                                  <div className="h-1 w-full rounded-full bg-slate-100 overflow-hidden mt-1">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        filled ? "bg-slate-300" : "bg-[#1E40AF]"
                                      }`}
                                      style={{ width: `${Math.max(filled ? 100 : 12, pct)}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                        <MapPin size={11} className="text-slate-400" />
                        {proj.campus || "Hybrid"}
                      </span>
                      <Link
                        href="/projects"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F5F8FF] hover:bg-blue-100/70 border border-blue-200 text-[#1E40AF] text-xs font-bold transition-colors"
                      >
                        <span>Lihat Role</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Profile Detail Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title="Detail Profil Mahasiswa"
        size="lg"
      >
        {detailTarget && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#F5F8FF] border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <StudentAvatar
                  src={detailTarget.profile.avatar_url || detailTarget.profile.avatar_path}
                  name={detailTarget.profile.full_name}
                  seed={detailTarget.profile.id}
                  size="lg"
                  verified={Boolean(detailTarget.profile.is_verified)}
                  rounded="xl"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-extrabold text-[#0A192F]">
                      {detailTarget.profile.full_name}
                    </h4>
                    <VerifiedBadge verified={Boolean(detailTarget.profile.is_verified)} />
                  </div>
                  <p className="text-xs font-semibold text-slate-600 mt-0.5">
                    {[
                      detailTarget.profile.faculty_code,
                      detailTarget.profile.major_name,
                      detailTarget.profile.semester ? `Semester ${detailTarget.profile.semester}` : null,
                    ]
                      .filter(Boolean)
                      .join(" - ")}
                  </p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-[#1E40AF]" />
                      {detailTarget.profile.campus || "Viktor"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" />
                      {detailTarget.profile.class_type || "Reg A"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#0A192F]">
                      <Star size={12} className="text-[#FFB800] fill-[#FFB800]" />
                      {detailTarget.profile.avg_rating && detailTarget.profile.avg_rating > 0
                        ? detailTarget.profile.avg_rating.toFixed(1)
                        : "Baru"}
                    </span>
                  </div>
                </div>
              </div>
              <MatchScoreRing score={detailTarget.item.match_percent} size="md" label="Cocok" />
            </div>

            {detailTarget.profile.bio && (
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                  Bio Singkat
                </p>
                <p className="text-sm text-slate-700 leading-relaxed">{detailTarget.profile.bio}</p>
              </div>
            )}

            {detailTarget.profile.hobbies && detailTarget.profile.hobbies.length > 0 && (
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Hobi &amp; Minat
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {detailTarget.profile.hobbies.map((hobby) => (
                    <HobbyBadge key={hobby} hobby={hobby} size="md" />
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 space-y-2">
                <p className="text-xs font-extrabold text-emerald-800">
                  Topik &amp; Skill yang Dikuasai
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(detailTarget.profile.topics || [])
                    .filter((t) => t.relation_type === "offering")
                    .map((t, i) => (
                      <Badge key={i} variant="mint" size="sm">
                        {t.topic_name || (t as { name?: string }).name}
                      </Badge>
                    ))}
                  {(detailTarget.profile.topics || []).filter((t) => t.relation_type === "offering")
                    .length === 0 && (
                    <span className="text-xs text-slate-500">Belum dicantumkan</span>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-blue-200/80 bg-[#F5F8FF]/70 space-y-2">
                <p className="text-xs font-extrabold text-[#1E40AF]">
                  Topik yang Sedang Dipelajari
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(detailTarget.profile.topics || [])
                    .filter((t) => t.relation_type === "seeking")
                    .map((t, i) => (
                      <Badge key={i} variant="sky" size="sm">
                        {t.topic_name || (t as { name?: string }).name}
                      </Badge>
                    ))}
                  {(detailTarget.profile.topics || []).filter((t) => t.relation_type === "seeking")
                    .length === 0 && (
                    <span className="text-xs text-slate-500">Belum dicantumkan</span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Slot Waktu Luang
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(detailTarget.profile.availability_slots || []).map((slot, i) => (
                  <Badge key={i} variant="neutral" size="sm">
                    {formatSlotLabel(slot)}
                  </Badge>
                ))}
                {(detailTarget.profile.availability_slots || []).length === 0 && (
                  <span className="text-xs text-slate-500">Belum mengatur slot waktu luang</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Tutup
              </button>
              {detailTarget.item.request_status === "accepted" && detailTarget.item.direct_room_id ? (
                <button
                  type="button"
                  onClick={() => {
                    const rid = String(detailTarget.item.direct_room_id);
                    setDetailTarget(null);
                    router.push(`/messages?room=${encodeURIComponent(rid)}`);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <MessageSquare size={14} />
                  <span>Buka Chat</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenMatchModal(detailTarget.item)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  <Send size={14} />
                  <span>Ajak Kolaborasi</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Ajak Kolaborasi Modal */}
      <Modal
        open={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title="Kirim Ajakan Kolaborasi"
        description={
          selectedMatch
            ? `Sapa ${getCandidateProfile(selectedMatch)?.full_name || "kandidat"} dan jelaskan topik atau target kolaborasimu.`
            : undefined
        }
        size="md"
      >
        {selectedMatch && (
          <form onSubmit={handleSendMatchRequest} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F5F8FF] border border-blue-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <StudentAvatar
                  src={
                    getCandidateProfile(selectedMatch)?.avatar_url ||
                    getCandidateProfile(selectedMatch)?.avatar_path
                  }
                  name={getCandidateProfile(selectedMatch)?.full_name}
                  seed={getCandidateProfile(selectedMatch)?.id}
                  size="md"
                  verified={Boolean(getCandidateProfile(selectedMatch)?.is_verified)}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0A192F] truncate">
                      {getCandidateProfile(selectedMatch)?.full_name}
                    </span>
                    <VerifiedBadge
                      verified={Boolean(getCandidateProfile(selectedMatch)?.is_verified)}
                      showLabel={false}
                    />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {[
                      getCandidateProfile(selectedMatch)?.faculty_code,
                      getCandidateProfile(selectedMatch)?.major_name,
                      getCandidateProfile(selectedMatch)?.campus,
                    ]
                      .filter(Boolean)
                      .join(" - ")}
                  </p>
                </div>
              </div>
              <MatchScoreRing score={selectedMatch.match_percent} size="sm" />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Pesan Pembuka
              </label>
              <textarea
                rows={4}
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="Tulis tujuan belajar, mata kuliah, atau rencana proyek yang ingin dibahas..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25 focus:border-[#1E40AF]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sendingRequest || !requestNote.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {sendingRequest ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Kirim Ajakan</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
