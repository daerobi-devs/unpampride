"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Filter,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Star,
  X,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { HobbyBadge } from "@/components/ui/HobbyBadge";
import { Modal } from "@/components/ui/Modal";
import { formatSlotLabel } from "@/components/ui/SlotPicker";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError, clearApiCache } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getHobbyLabel } from "@/lib/hobbies";
import { CAMPUS_OPTIONS, CLASS_TYPE_OPTIONS } from "@/lib/types";
import type { Faculty, MatchRequestItem, UserProfile } from "@/lib/types";

type ConnectTab = "all" | "verified" | "connected";

interface RelationInfo {
  status: "none" | "pending_out" | "pending_in" | "accepted";
  requestId?: string;
}

const FACULTY_THEMES: Record<
  string,
  { frameBg: string; accentBorder: string; tagBg: string; tagText: string }
> = {
  FIKOM: {
    frameBg: "from-[#EFF6FF] via-white to-[#DBEAFE]/70",
    accentBorder: "border-blue-200/90",
    tagBg: "bg-[#1E40AF]",
    tagText: "text-white",
  },
  FEB: {
    frameBg: "from-[#FFFBEB] via-white to-[#FEF3C7]/70",
    accentBorder: "border-amber-200/90",
    tagBg: "bg-[#0A192F]",
    tagText: "text-[#FFB800]",
  },
  FT: {
    frameBg: "from-[#ECFDF5] via-white to-[#D1FAE5]/70",
    accentBorder: "border-emerald-200/90",
    tagBg: "bg-emerald-700",
    tagText: "text-white",
  },
  FKD: {
    frameBg: "from-[#EEF2FF] via-white to-[#E0E7FF]/70",
    accentBorder: "border-indigo-200/90",
    tagBg: "bg-indigo-700",
    tagText: "text-white",
  },
  FH: {
    frameBg: "from-[#F8FAFC] via-white to-[#E2E8F0]/70",
    accentBorder: "border-slate-300/90",
    tagBg: "bg-[#0A192F]",
    tagText: "text-white",
  },
};

const DEFAULT_THEME = {
  frameBg: "from-[#F5F8FF] via-white to-[#E8F0FE]/70",
  accentBorder: "border-blue-200/80",
  tagBg: "bg-[#1E40AF]",
  tagText: "text-white",
};

const ICEBREAKERS = [
  "Salam kenal lintas jurusan! Mau diskusi santai & tukar insight.",
  "Lihat skill kamu keren, mau ajak kolaborasi belajar bareng nih.",
  "Lagi cari partner buat proyek/lomba, tertarik kenalan?",
];

function getTopicLabel(t: { topic_name?: string | null; name?: string }): string {
  return t.topic_name || t.name || "Topik";
}

export default function CampusConnectPage() {
  const router = useRouter();
  const { user } = useAuth();
  const myHobbies = useMemo(
    () => new Set((user?.hobbies || []).map((h) => h.toLowerCase())),
    [user?.hobbies]
  );
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [relations, setRelations] = useState<Record<string, RelationInfo>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<ConnectTab>("all");
  const [search, setSearch] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [campus, setCampus] = useState("");
  const [classType, setClassType] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Modals
  const [detailStudent, setDetailStudent] = useState<UserProfile | null>(null);
  const [targetStudent, setTargetStudent] = useState<UserProfile | null>(null);
  const [greetMessage, setGreetMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  const loadRelations = useCallback(async () => {
    try {
      const res = await api.getMatchRequests();
      const map: Record<string, RelationInfo> = {};

      for (const r of (res.outgoing || []) as MatchRequestItem[]) {
        const uid = String(r.receiver_id);
        if (r.status === "accepted") {
          map[uid] = { status: "accepted", requestId: String(r.id) };
        } else if (r.status === "pending" && map[uid]?.status !== "accepted") {
          map[uid] = { status: "pending_out", requestId: String(r.id) };
        }
      }

      for (const r of (res.incoming || []) as MatchRequestItem[]) {
        const uid = String(r.sender_id);
        if (r.status === "accepted") {
          map[uid] = { status: "accepted", requestId: String(r.id) };
        } else if (r.status === "pending" && map[uid]?.status !== "accepted") {
          map[uid] = { status: "pending_in", requestId: String(r.id) };
        }
      }

      setRelations(map);
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    api
      .getCatalog()
      .then((cat) => setFaculties(cat.faculties || []))
      .catch(() => {});

    loadRelations();
  }, [loadRelations]);

  const fetchStudents = useCallback(
    async (bypassCache = false) => {
      if (bypassCache) {
        clearApiCache();
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await api.getCampusConnect({
          faculty_id: facultyId || undefined,
          campus: campus || undefined,
          class_type: classType || undefined,
          search: search.trim() || undefined,
        });
        const list = Array.isArray(res) ? res : res.students || [];
        setStudents(list);
        if (bypassCache) {
          await loadRelations();
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.detail : "Gagal memuat direktori mahasiswa UNPAM.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [facultyId, campus, classType, search, loadRelations]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStudents();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const tabCounts = useMemo(() => {
    const verified = students.filter((s) => Boolean(s.is_verified)).length;
    const connected = students.filter(
      (s) => relations[String(s.id)]?.status === "accepted"
    ).length;
    return { all: students.length, verified, connected };
  }, [students, relations]);

  const displayedStudents = useMemo(() => {
    if (activeTab === "verified") return students.filter((s) => Boolean(s.is_verified));
    if (activeTab === "connected") {
      return students.filter((s) => relations[String(s.id)]?.status === "accepted");
    }
    return students;
  }, [students, activeTab, relations]);

  const activeFilterCount = (facultyId ? 1 : 0) + (campus ? 1 : 0) + (classType ? 1 : 0);

  const openGreetModal = (student: UserProfile) => {
    setDetailStudent(null);
    setTargetStudent(student);
    const firstName = student.full_name.split(" ")[0] || "teman";
    const shared = (student.hobbies || []).filter((h) => myHobbies.has(h.toLowerCase()));
    if (shared.length > 0) {
      setGreetMessage(
        `Halo ${firstName}, salam kenal sesama mahasiswa UNPAM! Kita sama-sama suka ${getHobbyLabel(shared[0])} nih, yuk ngobrol santai.`
      );
    } else {
      setGreetMessage(
        `Halo ${firstName}, salam kenal sesama mahasiswa UNPAM! Aku tertarik kenalan dan diskusi bareng.`
      );
    }
  };

  const handleSendGreet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStudent) return;
    setSending(true);
    setToast(null);
    try {
      await api.sendMatchRequest({
        receiver_id: targetStudent.id,
        mode: "connect",
        message: greetMessage.trim(),
      });
      setRelations((prev) => ({
        ...prev,
        [String(targetStudent.id)]: { status: "pending_out" },
      }));
      setTargetStudent(null);
      setToast({
        type: "success",
        text: `Sapaan terkirim ke ${targetStudent.full_name}. Jika diterima, obrolan langsung terbuka di Messages.`,
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengirim sapaan.",
      });
    } finally {
      setSending(false);
    }
  };

  const handleAcceptIncoming = async (student: UserProfile, requestId: string) => {
    setRespondingId(requestId);
    setToast(null);
    try {
      const res = await api.respondMatchRequest(requestId, "accept");
      setRelations((prev) => ({
        ...prev,
        [String(student.id)]: { status: "accepted", requestId },
      }));
      setDetailStudent(null);
      setToast({
        type: "success",
        text: `Kamu sekarang terhubung dengan ${student.full_name}.`,
      });
      if (res?.room_id) {
        router.push(`/messages?room=${encodeURIComponent(String(res.room_id))}`);
      }
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal menerima permintaan koneksi.",
      });
    } finally {
      setRespondingId(null);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setFacultyId("");
    setCampus("");
    setClassType("");
  };

  const hasActiveFilter = Boolean(search || facultyId || campus || classType);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Header + Quick Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Campus Connect UNPAM
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Direktori lintas 10 fakultas, 4 kampus, dan kelas Reguler A, B, maupun C.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
          {(
            [
              { id: "all", label: `Semua (${tabCounts.all})` },
              { id: "verified", label: `Verified (${tabCounts.verified})` },
              { id: "connected", label: `Terhubung (${tabCounts.connected})` },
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
              placeholder="Cari nama, prodi, bio, atau skill..."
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
            onClick={() => fetchStudents(true)}
            disabled={refreshing}
            aria-label="Muat ulang direktori mahasiswa"
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-slate-600 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>

        <div
          className={`${
            mobileFiltersOpen ? "grid" : "hidden"
          } lg:flex grid-cols-1 sm:grid-cols-3 items-center gap-2`}
        >
          <div className="relative lg:w-44">
            <Compass
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={facultyId}
              onChange={(e) => setFacultyId(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F]"
            >
              <option value="">Semua Fakultas</option>
              {faculties.map((f) => (
                <option key={String(f.id)} value={String(f.id)}>
                  {f.code} - {f.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative lg:w-36">
            <MapPin
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F]"
            >
              <option value="">Semua Kampus</option>
              {CAMPUS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="relative lg:w-36">
            <Clock
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={classType}
              onChange={(e) => setClassType(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F]"
            >
              <option value="">Semua Kelas</option>
              {CLASS_TYPE_OPTIONS.map((ct) => (
                <option key={ct.value} value={ct.value}>
                  {ct.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
            >
              Reset
            </button>
          )}
        </div>
      </div>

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
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Collectible Directory Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} padding="md" className="animate-pulse space-y-3">
              <div className="h-4 w-28 bg-slate-200 rounded-full" />
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl bg-slate-200 shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-100 rounded" />
                </div>
              </div>
              <div className="h-10 bg-slate-100 rounded-xl" />
              <div className="h-8 bg-slate-200 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card padding="lg" className="border-rose-200 bg-rose-50/70 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => fetchStudents(true)}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Muat Ulang
          </button>
        </Card>
      ) : displayedStudents.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <div className="flex flex-col items-center max-w-md mx-auto">
            <PrideMascot size="md" mood="wave" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {activeTab === "connected"
                ? "Belum Ada Koneksi Diterima"
                : "Tidak Ada Mahasiswa Sesuai Filter"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5">
              {activeTab === "connected"
                ? "Mulai sapa teman lintas jurusan di tab Semua untuk membangun jaringan kampusmu."
                : "Coba longgarkan pilihan fakultas, kampus, atau kata kunci pencarianmu."}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 rounded-xl bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                Tampilkan Semua Mahasiswa
              </button>
            )}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {displayedStudents.map((student) => {
            const facCode = (student.faculty_code || "UNPAM").toUpperCase();
            const theme = FACULTY_THEMES[facCode] || DEFAULT_THEME;
            const rel = relations[String(student.id)] || { status: "none" };
            const topicsList = student.topics || [];
            const offeringTopic = topicsList.find((t) => t.relation_type === "offering");
            const seekingTopic = topicsList.find((t) => t.relation_type === "seeking");
            const offeringLabel = offeringTopic ? getTopicLabel(offeringTopic) : "";
            const seekingLabel = seekingTopic ? getTopicLabel(seekingTopic) : "";
            const slotsList = student.availability_slots || [];
            const avatarSrc = student.avatar_url || student.avatar_path;
            const ratingVal =
              typeof student.avg_rating === "number" && student.avg_rating > 0
                ? student.avg_rating.toFixed(1)
                : "Baru";
            const busy = rel.requestId ? respondingId === rel.requestId : false;

            return (
              <div
                key={String(student.id)}
                className={`group relative rounded-2xl bg-gradient-to-br ${theme.frameBg} p-0.5 sm:p-1 border ${theme.accentBorder} shadow-xs hover:shadow-[0_10px_24px_rgba(10,25,47,0.08)] transition-all duration-200 hover:-translate-y-0.5 flex flex-col`}
              >
                <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-2.5 sm:p-3.5 flex flex-col justify-between h-full gap-2 sm:gap-3">
                  {/* Top Spec Window Chrome */}
                  <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0A192F]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1E40AF]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FFB800]" />
                      </span>
                      <span className="text-[10px] font-extrabold tracking-widest uppercase text-slate-500 truncate">
                        {student.semester ? `SEM ${student.semester}` : "UNPAM"} &bull; {facCode}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {rel.status === "accepted" && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-extrabold uppercase">
                          Terhubung
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#F5F8FF] border border-blue-100 text-[10px] font-bold text-[#0A192F]">
                        <Star size={9} className="text-[#FFB800] fill-[#FFB800]" />
                        {ratingVal}
                      </span>
                    </div>
                  </div>

                  {/* Editorial Header: Blueprint Avatar Box + Identity */}
                  <button
                    type="button"
                    onClick={() => setDetailStudent(student)}
                    className="flex items-center gap-2.5 sm:gap-3 text-left w-full cursor-pointer group/head"
                  >
                    <div className="relative w-14 h-14 sm:w-[68px] sm:h-[68px] shrink-0 rounded-xl border border-slate-200/90 bg-[#F5F8FF] flex items-center justify-center overflow-hidden">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-45"
                        style={{
                          backgroundImage:
                            "linear-gradient(to right, rgba(30,64,175,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,64,175,0.08) 1px, transparent 1px)",
                          backgroundSize: "10px 10px",
                        }}
                      />
                      <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l border-[#0A192F]/35" />
                      <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r border-[#0A192F]/35" />
                      <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l border-[#0A192F]/35" />
                      <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r border-[#0A192F]/35" />
                      <StudentAvatar
                        src={avatarSrc}
                        name={student.full_name}
                        seed={student.id}
                        size="lg"
                        verified={Boolean(student.is_verified)}
                        rounded="xl"
                        className="relative z-10 scale-[0.78] sm:scale-90"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-sm font-extrabold tracking-tight text-[#0A192F] group-hover/head:text-[#1E40AF] transition-colors truncate">
                          {student.full_name}
                        </h3>
                        <VerifiedBadge
                          verified={Boolean(student.is_verified)}
                          showLabel={false}
                          size="sm"
                        />
                      </div>
                      <p className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                        {student.major_name || "Mahasiswa UNPAM"}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
                        <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                          <MapPin size={10} className="text-[#1E40AF]" />
                          {student.campus || "Viktor"}
                        </span>
                        <span>&bull;</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={10} className="text-slate-400" />
                          {student.class_type || "Reg A"}
                        </span>
                      </p>
                    </div>
                  </button>

                  {/* Concise Bio Box */}
                  <div className="px-2.5 py-2 rounded-xl bg-[#F5F8FF]/75 border border-blue-100/70 min-h-[44px] flex items-center">
                    <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
                      {student.bio ||
                        "Terbuka untuk kenalan, diskusi tugas, dan kolaborasi lintas jurusan UNPAM."}
                    </p>
                  </div>

                  {/* Hobby Sticker Chips */}
                  {student.hobbies && student.hobbies.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {student.hobbies.slice(0, 3).map((hobby) => (
                        <HobbyBadge
                          key={hobby}
                          hobby={hobby}
                          size="sm"
                          highlighted={myHobbies.has(hobby.toLowerCase())}
                        />
                      ))}
                      {student.hobbies.length > 3 && (
                        <span className="text-[10px] font-bold text-slate-400">
                          +{student.hobbies.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Bantu / Cari Skill Highlights */}
                  <div className="flex items-center gap-1.5 flex-wrap min-h-[24px]">
                    {offeringLabel && (
                      <span
                        title={`Bisa Bantu: ${offeringLabel}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-800 max-w-[160px] truncate"
                      >
                        <span className="text-emerald-600 font-extrabold shrink-0">Bantu:</span>
                        <span className="truncate">{offeringLabel}</span>
                      </span>
                    )}
                    {seekingLabel && (
                      <span
                        title={`Cari: ${seekingLabel}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-[#0A192F] max-w-[160px] truncate"
                      >
                        <span className="text-[#1E40AF] font-extrabold shrink-0">Cari:</span>
                        <span className="truncate">{seekingLabel}</span>
                      </span>
                    )}
                    {!offeringLabel && !seekingLabel && topicsList[0] && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-[#0A192F] truncate">
                        {getTopicLabel(topicsList[0])}
                      </span>
                    )}
                  </div>

                  {/* KTM Barcode Strip + Smart Actions */}
                  <div className="pt-2 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <svg
                        width="34"
                        height="14"
                        viewBox="0 0 34 14"
                        fill="none"
                        aria-hidden="true"
                        className="shrink-0 opacity-75"
                      >
                        <rect x="0" y="1" width="2" height="12" fill="#0A192F" />
                        <rect x="3.5" y="1" width="1" height="12" fill="#0A192F" />
                        <rect x="6" y="1" width="2.5" height="12" fill="#1E40AF" />
                        <rect x="10" y="1" width="1.2" height="12" fill="#0A192F" />
                        <rect x="12.5" y="1" width="2" height="12" fill="#0A192F" />
                        <rect x="16" y="1" width="1" height="12" fill="#0A192F" />
                        <rect x="18.5" y="1" width="2.5" height="12" fill="#1E40AF" />
                        <rect x="22.5" y="1" width="1.2" height="12" fill="#0A192F" />
                        <rect x="25" y="1" width="2" height="12" fill="#0A192F" />
                        <rect x="28.5" y="1" width="1" height="12" fill="#0A192F" />
                        <rect x="31" y="1" width="2" height="12" fill="#FFB800" />
                      </svg>
                      <span className="text-[10px] font-medium text-slate-500 truncate">
                        {slotsList.length > 0 ? formatSlotLabel(slotsList[0]) : "Fleksibel"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailStudent(student)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] hover:border-blue-200 text-[11px] font-bold text-[#0A192F] transition-colors cursor-pointer"
                      >
                        <Eye size={12} className="text-[#1E40AF]" />
                        <span>Detail</span>
                      </button>

                      {rel.status === "accepted" ? (
                        <button
                          type="button"
                          onClick={() => router.push("/messages")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                        >
                          <MessageSquare size={12} />
                          <span>Chat</span>
                        </button>
                      ) : rel.status === "pending_in" && rel.requestId ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAcceptIncoming(student, rel.requestId!)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFB800] hover:bg-[#E5A93B] text-[#0A192F] text-[11px] font-extrabold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <ArrowRight size={12} />
                          )}
                          <span>Terima</span>
                        </button>
                      ) : rel.status === "pending_out" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                          <Check size={12} />
                          <span>Menunggu</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openGreetModal(student)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                        >
                          <Send size={12} />
                          <span>Sapa</span>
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

      {/* Detail Profile Preview Modal */}
      <Modal
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title="Profil Mahasiswa UNPAM"
        description={
          detailStudent
            ? `${detailStudent.major_name || "Universitas Pamulang"} · ${
                detailStudent.campus || "Viktor"
              }`
            : undefined
        }
        size="md"
      >
        {detailStudent && (() => {
          const rel = relations[String(detailStudent.id)] || { status: "none" };
          const topicsList = detailStudent.topics || [];
          const offeringList = topicsList.filter((t) => t.relation_type === "offering");
          const seekingList = topicsList.filter((t) => t.relation_type === "seeking");
          const slotsList = detailStudent.availability_slots || [];
          const busy = rel.requestId ? respondingId === rel.requestId : false;

          return (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#F5F8FF] border border-blue-100">
                <StudentAvatar
                  src={detailStudent.avatar_url || detailStudent.avatar_path}
                  name={detailStudent.full_name}
                  seed={detailStudent.id}
                  size="lg"
                  verified={Boolean(detailStudent.is_verified)}
                  rounded="xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-base font-extrabold text-[#0A192F]">
                      {detailStudent.full_name}
                    </h3>
                    <VerifiedBadge verified={Boolean(detailStudent.is_verified)} />
                  </div>
                  <p className="text-xs font-semibold text-slate-600 mt-0.5">
                    {[detailStudent.faculty_code, detailStudent.major_name]
                      .filter(Boolean)
                      .join(" - ") || "Mahasiswa UNPAM"}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {detailStudent.campus && (
                      <Badge variant="sky" size="sm">
                        <MapPin size={10} />
                        <span>{detailStudent.campus}</span>
                      </Badge>
                    )}
                    {detailStudent.class_type && (
                      <Badge variant="neutral" size="sm">
                        {detailStudent.class_type}
                      </Badge>
                    )}
                    {detailStudent.semester && (
                      <Badge variant="indigo" size="sm">
                        Sem {detailStudent.semester}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Tentang
                </h4>
                <p className="text-xs text-slate-700 leading-relaxed bg-white p-3 rounded-xl border border-slate-200/80">
                  {detailStudent.bio ||
                    "Terbuka untuk kenalan, diskusi mata kuliah, dan kolaborasi lintas jurusan di UNPAM."}
                </p>
              </div>

              {detailStudent.hobbies && detailStudent.hobbies.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Hobi & Minat
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {detailStudent.hobbies.map((hobby) => (
                      <HobbyBadge
                        key={hobby}
                        hobby={hobby}
                        size="md"
                        highlighted={myHobbies.has(hobby.toLowerCase())}
                      />
                    ))}
                  </div>
                </div>
              )}

              {offeringList.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 mb-1.5">
                    Bisa Bantu
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {offeringList.map((t, idx) => (
                      <Badge key={`off-${t.topic_id}-${idx}`} variant="mint" size="sm">
                        {getTopicLabel(t)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {seekingList.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E40AF] mb-1.5">
                    Lagi Cari
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {seekingList.map((t, idx) => (
                      <Badge key={`seek-${t.topic_id}-${idx}`} variant="sky" size="sm">
                        {getTopicLabel(t)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {slotsList.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Jadwal Luang
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {slotsList.map((slot, idx) => (
                      <Badge key={idx} variant="neutral" size="sm">
                        {formatSlotLabel(slot)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDetailStudent(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Tutup
                </button>
                {rel.status === "accepted" ? (
                  <button
                    type="button"
                    onClick={() => router.push("/messages")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <MessageSquare size={14} />
                    <span>Buka Chat</span>
                  </button>
                ) : rel.status === "pending_in" && rel.requestId ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAcceptIncoming(detailStudent, rel.requestId!)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFB800] hover:bg-[#E5A93B] text-[#0A192F] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <ArrowRight size={14} />
                    )}
                    <span>Terima Sapaan</span>
                  </button>
                ) : rel.status === "pending_out" ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                    <Check size={14} />
                    <span>Sapaan Terkirim</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openGreetModal(detailStudent)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                  >
                    <Send size={14} />
                    <span>Sapa Sekarang</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Sapa / Match Modal */}
      <Modal
        open={Boolean(targetStudent)}
        onClose={() => setTargetStudent(null)}
        title="Sapa Mahasiswa UNPAM"
        description={
          targetStudent
            ? `Kirim sapaan singkat ke ${targetStudent.full_name} tanpa membocorkan nomor WA pribadi.`
            : undefined
        }
        size="md"
      >
        {targetStudent && (
          <form onSubmit={handleSendGreet} className="space-y-4">
            <div className="p-3 rounded-2xl bg-[#F5F8FF] border border-blue-100 flex items-center gap-3">
              <StudentAvatar
                src={targetStudent.avatar_url || targetStudent.avatar_path}
                name={targetStudent.full_name}
                seed={targetStudent.id}
                size="md"
                verified={Boolean(targetStudent.is_verified)}
                rounded="xl"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-bold text-[#0A192F]">
                    {targetStudent.full_name}
                  </span>
                  <VerifiedBadge verified={Boolean(targetStudent.is_verified)} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {[targetStudent.faculty_code, targetStudent.major_name, targetStudent.campus]
                    .filter(Boolean)
                    .join(" - ")}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                Ice-Breaker Cepat
              </label>
              <div className="flex flex-wrap gap-1.5">
                {ICEBREAKERS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setGreetMessage(chip)}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#F5F8FF] border border-slate-200 hover:border-blue-200 text-[11px] font-semibold text-slate-700 text-left cursor-pointer transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Pesan Sapaan
              </label>
              <textarea
                rows={3}
                value={greetMessage}
                onChange={(e) => setGreetMessage(e.target.value)}
                placeholder="Perkenalkan dirimu, prodi, dan topik yang ingin didiskusikan..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setTargetStudent(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sending || !greetMessage.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Kirim Sapaan</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
