"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Check,
  Clock,
  Eye,
  Filter,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError, clearApiCache } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CAMPUS_OPTIONS } from "@/lib/types";
import type { Faculty, RoomItem, Topic } from "@/lib/types";

type PodTab = "all" | "mine" | "open";
type SessionModeOption = "Online" | "Offline" | "Hybrid";
type TopicScopeFilter = "all" | "general" | "major";

const SESSION_MODES: SessionModeOption[] = ["Online", "Offline", "Hybrid"];
const SCHEDULE_PRESETS = ["Malam Reg B", "Weekend Reg C", "Sore", "Fleksibel"];
const TITLE_MAX = 100;
const DESC_MAX = 300;

export default function StudyPodsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [pods, setPods] = useState<RoomItem[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<PodTab>("all");
  const [search, setSearch] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [campus, setCampus] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Create Modal (No Quick Templates, No Live Preview per user request)
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [podCampus, setPodCampus] = useState("Viktor");
  const [sessionMode, setSessionMode] = useState<SessionModeOption>("Hybrid");
  const [scheduleRoutine, setScheduleRoutine] = useState("Malam Reg B");
  const [maxMembers, setMaxMembers] = useState(4);
  const [selectedTopicIds, setSelectedTopicIds] = useState<(number | string)[]>([]);
  const [topicSearch, setTopicSearch] = useState("");
  const [topicScope, setTopicScope] = useState<TopicScopeFilter>("all");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Detail & Actions
  const [detailPod, setDetailPod] = useState<RoomItem | null>(null);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const activeFilterCount = (facultyId ? 1 : 0) + (campus ? 1 : 0);

  useEffect(() => {
    api
      .getCatalog()
      .then((cat) => {
        setFaculties(cat.faculties || []);
        setTopics(cat.topics || []);
      })
      .catch(() => {
        // non-blocking
      });
  }, []);

  const fetchPods = useCallback(
    async (bypassCache = false) => {
      setLoading(true);
      setError(null);
      if (bypassCache) clearApiCache();
      try {
        const res = await api.getStudyPods({
          faculty_id: facultyId || undefined,
          campus: campus || undefined,
          search: search.trim() || undefined,
        });
        const list = Array.isArray(res) ? res : res.pods || [];
        setPods(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.detail : "Gagal memuat daftar Study Pods.");
      } finally {
        setLoading(false);
      }
    },
    [facultyId, campus, search]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPods(false);
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchPods]);

  const displayedPods = useMemo(() => {
    return pods.filter((pod) => {
      const memberCount = pod.member_count ?? pod.members?.length ?? 1;
      const isFull = memberCount >= pod.max_members || pod.status === "full";
      if (activeTab === "mine") return Boolean(pod.is_member);
      if (activeTab === "open") return !isFull && !pod.is_member;
      return true;
    });
  }, [pods, activeTab]);

  const tabCounts = useMemo(() => {
    const mine = pods.filter((p) => Boolean(p.is_member)).length;
    const open = pods.filter((p) => {
      const mc = p.member_count ?? p.members?.length ?? 1;
      return mc < p.max_members && p.status !== "full" && !p.is_member;
    }).length;
    return { all: pods.length, mine, open };
  }, [pods]);

  const filteredTopics = useMemo(() => {
    const q = topicSearch.trim().toLowerCase();
    return topics.filter((t) => {
      if (topicScope === "general" && t.major_id !== null && t.major_id !== undefined) {
        return false;
      }
      if (topicScope === "major" && (t.major_id === null || t.major_id === undefined)) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) || (t.category || "").toLowerCase().includes(q)
      );
    });
  }, [topics, topicSearch, topicScope]);

  const selectedTopicsObjects = useMemo(
    () =>
      selectedTopicIds
        .map((id) => topics.find((t) => String(t.id) === String(id)))
        .filter((t): t is Topic => Boolean(t)),
    [selectedTopicIds, topics]
  );

  const toggleTopic = (id: number | string) => {
    setSelectedTopicIds((prev) =>
      prev.some((x) => String(x) === String(id))
        ? prev.filter((x) => String(x) !== String(id))
        : prev.length < 5
        ? [...prev, id]
        : prev
    );
  };

  const canSubmitCreate = title.trim().length > 0 && selectedTopicIds.length > 0 && !creating;

  const handleCreatePod = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!title.trim()) {
      setCreateError("Nama Study Pod wajib diisi.");
      return;
    }
    if (selectedTopicIds.length === 0) {
      setCreateError("Pilih minimal 1 topik agar mahasiswa lain mudah menemukan pod ini.");
      return;
    }

    const metaPrefix = `[${sessionMode} | ${scheduleRoutine}]`;
    const finalDescription = description.trim()
      ? `${metaPrefix} ${description.trim()}`
      : `${metaPrefix} Ruang belajar bersama untuk bedah materi dan diskusi terstruktur.`;

    setCreating(true);
    try {
      const created = await api.createStudyPod({
        title: title.trim(),
        description: finalDescription,
        campus: podCampus,
        max_members: maxMembers,
        topic_ids: selectedTopicIds,
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setSelectedTopicIds([]);
      router.push(`/messages?room=${encodeURIComponent(String(created.id))}`);
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.detail : "Gagal membuat Study Pod.");
    } finally {
      setCreating(false);
    }
  };

  const handleInstantJoin = async (pod: RoomItem) => {
    if (pod.is_member) {
      router.push(`/messages?room=${encodeURIComponent(String(pod.id))}`);
      return;
    }
    setJoiningId(String(pod.id));
    setBanner(null);
    try {
      const res = await api.joinStudyPod(pod.id);
      setDetailPod(null);
      router.push(`/messages?room=${encodeURIComponent(String(res.room_id || pod.id))}`);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal bergabung ke Study Pod.",
      });
    } finally {
      setJoiningId(null);
    }
  };

  const handleLeavePod = async (pod: RoomItem) => {
    setLeavingId(String(pod.id));
    setBanner(null);
    try {
      await api.leaveStudyPod(pod.id);
      setDetailPod(null);
      setBanner({
        type: "success",
        text: `Kamu telah keluar dari Study Pod "${pod.title}".`,
      });
      await fetchPods(true);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal keluar dari Study Pod.",
      });
    } finally {
      setLeavingId(null);
    }
  };

  const isPodOwner = (pod: RoomItem) =>
    String(pod.created_by) === String(user?.id) ||
    (pod.members || []).some(
      (m) => String(m.user_id) === String(user?.id) && m.member_role === "owner"
    );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Header + Quick Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Study Pods UNPAM
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kelompok belajar lintas jurusan (kapasitas fleksibel 2–100 orang) dengan kebijakan Instant Join.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
            {(
              [
                { id: "all", label: `Semua (${tabCounts.all})` },
                { id: "mine", label: `Pod Saya (${tabCounts.mine})` },
                { id: "open", label: `Tersedia (${tabCounts.open})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? "bg-[#1E40AF] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all hover:-translate-y-0.5 cursor-pointer shrink-0"
          >
            <Plus size={15} />
            <span>Buat Study Pod</span>
          </button>
        </div>
      </div>

      {/* Collapsible Filter Bar */}
      <div className="p-2.5 sm:p-3 rounded-2xl bg-white border border-slate-200/85 shadow-xs space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul pod, mata kuliah, atau topik..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className={`lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shrink-0 cursor-pointer ${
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
            onClick={() => fetchPods(true)}
            disabled={loading}
            title="Muat ulang daftar Study Pod"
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
          <select
            value={facultyId}
            onChange={(e) => setFacultyId(e.target.value)}
            aria-label="Filter Fakultas"
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F] focus:outline-none focus:border-[#1E40AF] max-w-[200px] cursor-pointer"
          >
            <option value="">Semua Fakultas</option>
            {faculties.map((f) => (
              <option key={String(f.id)} value={String(f.id)}>
                {f.code} - {f.name}
              </option>
            ))}
          </select>

          <select
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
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

          <button
            type="button"
            onClick={() => fetchPods(true)}
            disabled={loading}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F8FF] hover:bg-blue-100/70 border border-blue-200/80 text-xs font-bold text-[#1E40AF] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {banner.type === "success" ? <Check size={15} /> : <AlertCircle size={15} />}
            {banner.text}
          </span>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} padding="md" className="animate-pulse space-y-3">
              <div className="h-5 w-28 bg-slate-200 rounded-full" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-9 w-full bg-slate-100 rounded-xl" />
              <div className="h-8 w-full bg-slate-200 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card padding="lg" className="border-rose-200 bg-rose-50/70 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => fetchPods(true)}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Muat Ulang
          </button>
        </Card>
      ) : displayedPods.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <div className="flex flex-col items-center max-w-md mx-auto">
            <PrideMascot size="md" mood="study" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {activeTab === "mine"
                ? "Kamu Belum Gabung Study Pod Mana Pun"
                : "Belum Ada Study Pod Sesuai Filter"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5">
              {activeTab === "mine"
                ? "Pilih tab Tersedia untuk gabung ke pod aktif atau buat pod belajarmu sendiri."
                : "Jadi inisiator pertama untuk mata kuliah atau topik yang sedang kamu pelajari sekarang."}
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={15} />
              <span>Buat Study Pod Baru</span>
            </button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {displayedPods.map((pod) => {
            const members = pod.members || [];
            const memberCount = pod.member_count ?? members.length ?? 1;
            const remaining = Math.max(0, pod.max_members - memberCount);
            const isFull = remaining === 0 || pod.status === "full";
            const fillPct = Math.min(100, Math.round((memberCount / Math.max(1, pod.max_members)) * 100));
            const busy = joiningId === String(pod.id);
            const facCodes = Array.from(
              new Set(members.map((m) => m.faculty_code).filter(Boolean))
            ) as string[];

            return (
              <div
                key={String(pod.id)}
                className="group rounded-2xl bg-gradient-to-br from-[#F5F8FF] via-white to-[#EFF6FF] p-1 border border-blue-200/80 shadow-xs hover:shadow-[0_12px_26px_rgba(10,25,47,0.08)] transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-3.5 flex flex-col justify-between flex-1 gap-3">
                  <div className="space-y-2.5">
                    {/* Top Status Pills */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="sky" size="sm">
                          <MapPin size={10} />
                          <span>{pod.campus || "Online"}</span>
                        </Badge>
                        {isFull ? (
                          <Badge variant="rose" size="sm">Penuh</Badge>
                        ) : remaining === 1 ? (
                          <Badge variant="amber" size="sm">Sisa 1 Kursi</Badge>
                        ) : (
                          <Badge variant="mint" size="sm">Terbuka</Badge>
                        )}
                      </div>
                      {typeof pod.match_percent === "number" && pod.match_percent > 0 && (
                        <Badge variant="gold" size="sm">
                          {pod.match_percent}% Cocok
                        </Badge>
                      )}
                    </div>

                    {/* Title & Description */}
                    <button
                      type="button"
                      onClick={() => setDetailPod(pod)}
                      className="text-left w-full cursor-pointer group/title"
                    >
                      <h3 className="text-sm sm:text-base font-extrabold text-[#0A192F] group-hover/title:text-[#1E40AF] transition-colors leading-snug line-clamp-1">
                        {pod.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                        {pod.description ||
                          "Ruang belajar aktif untuk bedah materi, latihan soal, dan diskusi bersama."}
                      </p>
                    </button>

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

                  {/* Stacked Character Avatars + Seat Bar + Actions */}
                  <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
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

                      <div className="flex items-center gap-1.5 min-w-0">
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

                    {/* Visual Seat Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 font-medium truncate">
                          Host: <strong className="text-[#0A192F]">{pod.creator_name || "Mahasiswa"}</strong>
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

                    {/* Action Row */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailPod(pod)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-xs font-bold text-[#0A192F] cursor-pointer shrink-0"
                      >
                        <Eye size={13} className="text-[#1E40AF]" />
                        <span>Detail</span>
                      </button>

                      {pod.is_member ? (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/messages?room=${encodeURIComponent(String(pod.id))}`)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <MessageSquare size={13} />
                          <span>Buka Chat</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isFull || busy}
                          onClick={() => handleInstantJoin(pod)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {busy ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <MessageSquare size={13} />
                          )}
                          <span>{isFull ? "Penuh" : "Gabung Sekarang"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pod Detail Preview Modal + Leave Pod */}
      <Modal
        open={Boolean(detailPod)}
        onClose={() => setDetailPod(null)}
        title={detailPod?.title || "Detail Study Pod"}
        description={
          detailPod
            ? `${detailPod.campus || "Online"} • ${
                detailPod.member_count ?? detailPod.members?.length ?? 1
              }/${detailPod.max_members} anggota`
            : undefined
        }
        size="md"
      >
        {detailPod && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F5F8FF] border border-blue-100 text-xs text-slate-700 leading-relaxed">
              {detailPod.description ||
                "Ruang belajar aktif untuk bedah materi, latihan soal, dan diskusi bersama mahasiswa UNPAM."}
            </div>

            {detailPod.topics && detailPod.topics.length > 0 && (
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">
                  Topik Pembahasan
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {detailPod.topics.map((t) => (
                    <Badge key={String(t.id)} variant="sky" size="sm">
                      <BookOpen size={10} />
                      <span>{t.name}</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Anggota Aktif ({(detailPod.members || []).length}/{detailPod.max_members})
              </p>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(detailPod.members || []).map((m) => (
                  <div
                    key={String(m.user_id)}
                    className="p-2.5 rounded-xl bg-white border border-slate-200/80 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudentAvatar
                        src={m.avatar_url || m.avatar_path}
                        name={m.full_name}
                        seed={m.user_id}
                        size="sm"
                        verified={Boolean(m.is_verified)}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#0A192F] truncate">
                            {m.full_name}
                          </span>
                          <VerifiedBadge verified={Boolean(m.is_verified)} showLabel={false} />
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {[m.faculty_code, m.major_name, m.campus].filter(Boolean).join(" - ") ||
                            "Mahasiswa UNPAM"}
                        </p>
                      </div>
                    </div>
                    <Badge variant={m.member_role === "owner" ? "gold" : "neutral"} size="sm">
                      {m.member_role === "owner" ? "Host" : "Anggota"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
              {detailPod.is_member && !isPodOwner(detailPod) ? (
                <button
                  type="button"
                  disabled={leavingId === String(detailPod.id)}
                  onClick={() => handleLeavePod(detailPod)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {leavingId === String(detailPod.id) ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <LogOut size={13} />
                  )}
                  <span>Keluar dari Pod</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailPod(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
                {detailPod.is_member ? (
                  <button
                    type="button"
                    onClick={() => {
                      const rid = String(detailPod.id);
                      setDetailPod(null);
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
                    disabled={
                      joiningId === String(detailPod.id) ||
                      (detailPod.member_count ?? detailPod.members?.length ?? 1) >=
                        detailPod.max_members
                    }
                    onClick={() => handleInstantJoin(detailPod)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {joiningId === String(detailPod.id) ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <MessageSquare size={14} />
                    )}
                    <span>Gabung Sekarang</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Study Pod Modal (Upgraded with #2, #3, #4 only — no template, no live preview) */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Study Pod Baru"
        description="Study Pod memakai kebijakan Instant Join agar teman belajar bisa langsung masuk tanpa antre."
        size="lg"
      >
        <form onSubmit={handleCreatePod} className="space-y-4">
          {createError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {createError}
            </div>
          )}

          {/* Title with Character Counter */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#0A192F]">Nama Study Pod</label>
              <span className="text-[11px] font-semibold text-slate-400">
                {title.length}/{TITLE_MAX}
              </span>
            </div>
            <input
              type="text"
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Bedah Statistika & SPSS Malam Reg B"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
              required
            />
          </div>

          {/* Description with Character Counter */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#0A192F]">
                Deskripsi &amp; Target Belajar
              </label>
              <span className="text-[11px] font-semibold text-slate-400">
                {description.length}/{DESC_MAX}
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={DESC_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan materi yang dibahas dan target sesi belajar..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
            />
          </div>

          {/* Mode Sesi & Jadwal Rutin (#2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Mode Pertemuan
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {SESSION_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSessionMode(m)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      sessionMode === m
                        ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-[#1E40AF]/40"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} className="text-[#1E40AF]" />
                  Jadwal Rutin
                </span>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {SCHEDULE_PRESETS.map((sched) => (
                  <button
                    key={sched}
                    type="button"
                    onClick={() => setScheduleRoutine(sched)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer truncate ${
                      scheduleRoutine === sched
                        ? "bg-[#0A192F] border-[#0A192F] text-[#FFB800]"
                        : "bg-white border-slate-200 text-slate-600 hover:border-[#1E40AF]/40"
                    }`}
                  >
                    {sched}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Campus Pill Chips & Capacity (#2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Lokasi Kampus Utama
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CAMPUS_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPodCampus(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      podCampus === c
                        ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                        : "bg-white border-slate-200 text-slate-600 hover:border-[#1E40AF]/40"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Kapasitas Maksimal ({maxMembers} Orang)
              </label>
              <div className="flex items-center gap-1.5">
                <div className="grid grid-cols-4 gap-1.5 flex-1">
                  {[4, 8, 15, 30].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setMaxMembers(num)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        maxMembers === num
                          ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:border-[#1E40AF]/40"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={2}
                  max={100}
                  value={maxMembers}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (Number.isNaN(val)) return;
                    setMaxMembers(Math.max(2, Math.min(100, val)));
                  }}
                  aria-label="Kapasitas custom"
                  title="Atur kapasitas bebas (2-100 orang)"
                  className="w-16 px-2.5 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200 text-xs font-extrabold text-[#0A192F] text-center focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Pilih preset atau ketik angka bebas (2 hingga 100 orang).
              </p>
            </div>
          </div>

          {/* Enhanced Topic Picker (#3) */}
          <div className="space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#0A192F]">
                Pilih Topik Belajar ({selectedTopicIds.length}/5)
              </label>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex p-0.5 rounded-lg bg-[#F5F8FF] border border-blue-100">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "general", label: "Lintas Jurusan" },
                      { id: "major", label: "Prodi" },
                    ] as const
                  ).map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setTopicScope(sc.id)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                        topicScope === sc.id
                          ? "bg-[#1E40AF] text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Filter topik..."
                  className="px-2.5 py-1 rounded-lg bg-[#F5F8FF] border border-slate-200 text-xs text-[#0A192F] w-32 sm:w-36"
                />
              </div>
            </div>

            {/* Selected Topics Chip Bar */}
            {selectedTopicsObjects.length > 0 && (
              <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1E40AF] mr-1">
                  Terpilih:
                </span>
                {selectedTopicsObjects.map((t) => (
                  <button
                    key={String(t.id)}
                    type="button"
                    onClick={() => toggleTopic(t.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1E40AF] text-white text-[11px] font-bold cursor-pointer hover:bg-rose-600 transition-colors"
                  >
                    <span>{t.name}</span>
                    <X size={11} />
                  </button>
                ))}
                {selectedTopicIds.length >= 5 && (
                  <span className="text-[10px] font-bold text-[#92610A] ml-auto inline-flex items-center gap-1">
                    <Sparkles size={10} />
                    Maksimal 5 topik tercapai
                  </span>
                )}
              </div>
            )}

            <div className="max-h-40 overflow-y-auto p-3 rounded-xl bg-[#F5F8FF]/60 border border-slate-200/80 flex flex-wrap gap-1.5">
              {filteredTopics.map((topic) => {
                const picked = selectedTopicIds.some((id) => String(id) === String(topic.id));
                const disabledPick = !picked && selectedTopicIds.length >= 5;
                return (
                  <button
                    key={String(topic.id)}
                    type="button"
                    disabled={disabledPick}
                    onClick={() => toggleTopic(topic.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      picked
                        ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:border-[#1E40AF]/50"
                    }`}
                  >
                    {picked && <Check size={11} />}
                    <span>{topic.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
            <span className="text-[11px] font-medium text-slate-500">
              {!title.trim()
                ? "Isi nama Study Pod terlebih dahulu."
                : selectedTopicIds.length === 0
                ? "Pilih minimal 1 topik belajar."
                : "Siap dibuka untuk mahasiswa UNPAM lintas jurusan."}
            </span>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!canSubmitCreate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {creating && <Loader2 size={14} className="animate-spin" />}
                <span>Buat &amp; Buka Ruang</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
