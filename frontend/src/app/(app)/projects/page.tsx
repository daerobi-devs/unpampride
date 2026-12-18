"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  Filter,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError, clearApiCache } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CAMPUS_OPTIONS } from "@/lib/types";
import type { ProjectRole, RoomItem, RoomJoinRequestItem, Topic } from "@/lib/types";

interface RoleDraft {
  role_name: string;
  topic_id: string;
  quota: number;
}

type ProjectTab = "all" | "mine" | "open";

const TITLE_MAX = 100;
const DESC_MAX = 500;

export default function ProjectsHubPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [projects, setProjects] = useState<RoomItem[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState<ProjectTab>("all");
  const [search, setSearch] = useState("");
  const [campus, setCampus] = useState("");
  const [roleTopicId, setRoleTopicId] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Detail Preview Modal
  const [detailProject, setDetailProject] = useState<RoomItem | null>(null);

  // Create Project Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projCampus, setProjCampus] = useState("Viktor");
  const [roleDrafts, setRoleDrafts] = useState<RoleDraft[]>([
    { role_name: "UI/UX Designer (DKV)", topic_id: "", quota: 1 },
    { role_name: "Backend Engineer (TI)", topic_id: "", quota: 1 },
  ]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Apply to Project Modal
  const [applyProject, setApplyProject] = useState<RoomItem | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>("");
  const [applyNote, setApplyNote] = useState("");
  const [applying, setApplying] = useState(false);

  // Owner Manage Applicants Drawer
  const [manageProject, setManageProject] = useState<RoomItem | null>(null);
  const [applicants, setApplicants] = useState<RoomJoinRequestItem[]>([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [respondingReqId, setRespondingReqId] = useState<string | null>(null);

  useEffect(() => {
    api
      .getCatalog()
      .then((cat) => setTopics(cat.topics || []))
      .catch(() => {});
  }, []);

  const fetchProjects = useCallback(
    async (bypassCache = false) => {
      if (bypassCache) {
        clearApiCache();
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await api.getProjects({
          search: search.trim() || undefined,
          campus: campus || undefined,
          role_topic_id: roleTopicId || undefined,
        });
        const list = Array.isArray(res) ? res : res.projects || [];
        setProjects(list);
      } catch (err) {
        setError(err instanceof ApiError ? err.detail : "Gagal memuat daftar Project Hub.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, campus, roleTopicId]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProjects();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchProjects]);

  const isProjOwner = useCallback(
    (proj: RoomItem) =>
      String(proj.created_by) === String(user?.id) ||
      (proj.members || []).some(
        (m) => String(m.user_id) === String(user?.id) && m.member_role === "owner"
      ),
    [user?.id]
  );

  const hasOpenProjectRole = (proj: RoomItem) => {
    const roles = proj.project_roles || [];
    return roles.length === 0 || roles.some((r) => r.filled_count < r.quota);
  };

  const tabCounts = useMemo(() => {
    const mine = projects.filter((p) => p.is_member || isProjOwner(p)).length;
    const open = projects.filter((p) => !p.is_member && hasOpenProjectRole(p)).length;
    return { all: projects.length, mine, open };
  }, [projects, isProjOwner]);

  const displayedProjects = useMemo(() => {
    if (activeTab === "mine") return projects.filter((p) => p.is_member || isProjOwner(p));
    if (activeTab === "open") return projects.filter((p) => !p.is_member && hasOpenProjectRole(p));
    return projects;
  }, [projects, activeTab, isProjOwner]);

  const activeFilterCount = (campus ? 1 : 0) + (roleTopicId ? 1 : 0);

  const addRoleDraft = () => {
    setRoleDrafts((prev) => [...prev, { role_name: "", topic_id: "", quota: 1 }]);
  };

  const updateRoleDraft = (idx: number, patch: Partial<RoleDraft>) => {
    setRoleDrafts((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRoleDraft = (idx: number) => {
    setRoleDrafts((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const validRoles = roleDrafts
      .map((r) => ({
        role_name: r.role_name.trim(),
        topic_id: r.topic_id ? Number(r.topic_id) || r.topic_id : null,
        quota: Math.max(1, Math.min(20, Number(r.quota) || 1)),
      }))
      .filter((r) => r.role_name.length > 0);

    if (!title.trim()) {
      setCreateError("Nama proyek atau lomba wajib diisi.");
      return;
    }
    if (validRoles.length === 0) {
      setCreateError("Tambahkan minimal 1 role tim yang dibutuhkan.");
      return;
    }

    setCreating(true);
    try {
      const totalSlots = validRoles.reduce((sum, r) => sum + r.quota, 1);
      const created = await api.createProject({
        title: title.trim(),
        description: description.trim(),
        campus: projCampus,
        max_members: Math.min(50, Math.max(totalSlots, 2)),
        roles: validRoles,
      });
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setRoleDrafts([
        { role_name: "UI/UX Designer (DKV)", topic_id: "", quota: 1 },
        { role_name: "Backend Engineer (TI)", topic_id: "", quota: 1 },
      ]);
      setToast({
        type: "success",
        text: `Proyek "${created.title}" berhasil dipublikasikan di Project Hub.`,
      });
      fetchProjects(true);
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.detail : "Gagal membuat proyek baru.");
    } finally {
      setCreating(false);
    }
  };

  const openApplyModal = (proj: RoomItem) => {
    const openRoles = (proj.project_roles || []).filter((r) => r.filled_count < r.quota);
    setSelectedRoleId(openRoles[0] ? String(openRoles[0].id) : "");
    setApplyNote("");
    setDetailProject(null);
    setApplyProject(proj);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyProject) return;
    setApplying(true);
    setToast(null);
    try {
      await api.requestJoinProject(applyProject.id, {
        project_role_id: selectedRoleId || null,
        note: applyNote.trim(),
      });
      setApplyProject(null);
      setToast({
        type: "success",
        text: `Pengajuan bergabung ke "${applyProject.title}" berhasil dikirim ke pemilik proyek.`,
      });
      fetchProjects(true);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengirim pengajuan bergabung.",
      });
    } finally {
      setApplying(false);
    }
  };

  const openManageDrawer = async (proj: RoomItem) => {
    setDetailProject(null);
    setManageProject(proj);
    setLoadingApplicants(true);
    setApplicants([]);
    try {
      const res = await api.getProjectRequests(proj.id);
      const list = Array.isArray(res) ? res : res.requests || [];
      setApplicants(list);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memuat daftar pelamar proyek.",
      });
    } finally {
      setLoadingApplicants(false);
    }
  };

  const handleRespondApplicant = async (req: RoomJoinRequestItem, action: "approve" | "reject") => {
    setRespondingReqId(String(req.id));
    try {
      await api.respondProjectRequest(req.id, action);
      setApplicants((prev) =>
        prev.map((a) =>
          String(a.id) === String(req.id)
            ? { ...a, status: action === "approve" ? "approved" : "rejected" }
            : a
        )
      );
      setToast({
        type: "success",
        text:
          action === "approve"
            ? "Pelamar disetujui dan otomatis ditambahkan ke ruang chat tim."
            : "Pengajuan pelamar telah ditolak.",
      });
      fetchProjects(true);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memproses pelamar.",
      });
    } finally {
      setRespondingReqId(null);
    }
  };

  const renderRoleRow = (role: ProjectRole, compact = true) => {
    const filled = role.filled_count >= role.quota;
    const pct = Math.min(100, Math.round((role.filled_count / Math.max(1, role.quota)) * 100));
    return (
      <div
        key={String(role.id)}
        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 ${
          compact ? "py-1.5" : "py-2"
        } ${
          filled
            ? "bg-slate-50 border-slate-200/80 text-slate-400"
            : "bg-white border-blue-100 text-[#0A192F]"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-bold truncate ${filled ? "line-through" : ""}`}>
              {role.role_name}
            </span>
            <span
              className={`text-[10px] font-extrabold shrink-0 ${
                filled ? "text-slate-400" : "text-[#1E40AF]"
              }`}
            >
              {role.filled_count}/{role.quota}
            </span>
          </div>
          {!compact && role.topic_name && (
            <div className="text-[10px] text-slate-500 truncate mt-0.5">{role.topic_name}</div>
          )}
          <div className="h-1 w-full rounded-full bg-slate-100 overflow-hidden mt-1">
            <div
              className={`h-full rounded-full transition-all ${
                filled ? "bg-slate-300" : "bg-[#1E40AF]"
              }`}
              style={{ width: `${Math.max(filled ? 100 : 12, pct)}%` }}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Header + Quick Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Project & Lomba Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Bangun tim lintas fakultas untuk PKM, lomba nasional, tugas besar, atau portofolio nyata.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
            {(
              [
                { id: "all", label: `Semua (${tabCounts.all})` },
                { id: "mine", label: `Proyek Saya (${tabCounts.mine})` },
                { id: "open", label: `Open Role (${tabCounts.open})` },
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
            <span>Buat Proyek Baru</span>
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
              placeholder="Cari proyek, lomba PKM, atau role dibutuhkan..."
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
            onClick={() => fetchProjects(true)}
            disabled={refreshing}
            aria-label="Muat ulang daftar proyek"
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-slate-600 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          </button>
        </div>

        <div
          className={`${
            mobileFiltersOpen ? "grid" : "hidden"
          } lg:flex grid-cols-1 sm:grid-cols-2 items-center gap-2`}
        >
          <div className="relative lg:w-52">
            <Briefcase
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={roleTopicId}
              onChange={(e) => setRoleTopicId(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F]"
            >
              <option value="">Semua Skill / Topik</option>
              {topics.map((t) => (
                <option key={String(t.id)} value={String(t.id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative lg:w-44">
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

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setCampus("");
                setRoleTopicId("");
              }}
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

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} padding="md" className="animate-pulse space-y-3">
              <div className="h-5 w-28 bg-slate-200 rounded-full" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded-xl" />
              <div className="h-12 w-full bg-slate-100 rounded-xl" />
              <div className="h-8 w-full bg-slate-200 rounded-xl" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card padding="lg" className="border-rose-200 bg-rose-50/70 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => fetchProjects(true)}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Muat Ulang
          </button>
        </Card>
      ) : displayedProjects.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <div className="flex flex-col items-center max-w-md mx-auto">
            <PrideMascot size="md" mood="wave" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {activeTab === "mine"
                ? "Kamu Belum Terdaftar di Proyek Mana Pun"
                : "Belum Ada Proyek Sesuai Filter"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5">
              {activeTab === "mine"
                ? "Cek tab Open Role untuk melamar posisi tim atau buat proyek barumu sendiri."
                : "Punya ide PKM, lomba UI/UX, hackathon, atau riset lintas fakultas? Posting kebutuhan timmu di sini."}
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={15} />
              <span>Buat Proyek Baru</span>
            </button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {displayedProjects.map((proj) => {
            const isOwner = isProjOwner(proj);
            const roles = proj.project_roles || [];
            const members = proj.members || [];
            const memberCount = proj.member_count ?? members.length ?? 1;
            const remaining = Math.max(0, proj.max_members - memberCount);
            const fillPct = Math.min(
              100,
              Math.round((memberCount / Math.max(1, proj.max_members)) * 100)
            );
            const hasOpenRole = hasOpenProjectRole(proj);
            const openSlotsCount = roles.reduce(
              (sum, r) => sum + Math.max(0, r.quota - r.filled_count),
              0
            );
            const pendingCount = Number(proj.pending_requests_count || 0);
            const facCodes = Array.from(
              new Set(members.map((m) => m.faculty_code).filter(Boolean))
            ) as string[];

            return (
              <div
                key={String(proj.id)}
                className="group rounded-2xl bg-gradient-to-br from-[#FFFBEB]/85 via-white to-[#F5F8FF] p-1 border border-amber-200/80 shadow-xs hover:shadow-[0_12px_26px_rgba(10,25,47,0.08)] transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-3.5 flex flex-col justify-between flex-1 gap-3">
                  <div className="space-y-2.5">
                    {/* Top Status Pills */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="sky" size="sm">
                          <MapPin size={10} />
                          <span>{proj.campus || "Hybrid"}</span>
                        </Badge>
                        {isOwner ? (
                          <Badge variant="navy" size="sm">
                            Owner
                          </Badge>
                        ) : proj.is_member ? (
                          <Badge variant="mint" size="sm">
                            Member
                          </Badge>
                        ) : hasOpenRole ? (
                          <Badge variant="amber" size="sm">
                            {openSlotsCount > 0 ? `${openSlotsCount} Slot` : "Open Role"}
                          </Badge>
                        ) : (
                          <Badge variant="rose" size="sm">
                            Penuh
                          </Badge>
                        )}
                      </div>
                      {typeof proj.match_percent === "number" && proj.match_percent > 0 && (
                        <Badge variant="gold" size="sm">
                          {proj.match_percent}% Cocok
                        </Badge>
                      )}
                    </div>

                    {/* Title & Description */}
                    <button
                      type="button"
                      onClick={() => setDetailProject(proj)}
                      className="text-left w-full cursor-pointer group/title"
                    >
                      <h3 className="text-sm sm:text-base font-extrabold text-[#0A192F] group-hover/title:text-[#1E40AF] transition-colors leading-snug line-clamp-1">
                        {proj.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                        {proj.description ||
                          "Kolaborasi proyek mahasiswa UNPAM lintas fakultas dan program studi."}
                      </p>
                    </button>

                    {/* Multi-Role Slot List */}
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
                          {roles.slice(0, 3).map((r) => renderRoleRow(r, true))}
                          {roles.length > 3 && (
                            <button
                              type="button"
                              onClick={() => setDetailProject(proj)}
                              className="w-full py-1 rounded-lg bg-white/80 hover:bg-white border border-blue-100 text-[10px] font-extrabold text-[#1E40AF] cursor-pointer"
                            >
                              +{roles.length - 3} role lainnya
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Stacked Avatars + Progress Bar + Actions */}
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
                            title={`${remaining} slot kosong`}
                            className="w-7 h-7 rounded-full border border-dashed border-[#E5A93B] bg-[#FFFBEB] text-[#92610A] flex items-center justify-center text-[10px] font-extrabold ring-2 ring-white"
                          >
                            +{remaining}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 min-w-0">
                        {facCodes.slice(0, 3).map((fc) => (
                          <span
                            key={fc}
                            className="px-1.5 py-0.5 rounded bg-[#FFFBEB] border border-amber-200/80 text-[9px] font-extrabold text-[#92610A]"
                          >
                            {fc}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Visual Capacity Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 font-medium truncate">
                          Lead:{" "}
                          <strong className="text-[#0A192F]">
                            {proj.creator_name || "Mahasiswa"}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-[#1E40AF] shrink-0">
                          <Users size={11} />
                          {memberCount}/{proj.max_members}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            !hasOpenRole
                              ? "bg-rose-500"
                              : remaining <= 1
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
                        onClick={() => setDetailProject(proj)}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-xs font-bold text-[#0A192F] cursor-pointer shrink-0"
                      >
                        <Eye size={13} className="text-[#1E40AF]" />
                        <span>Detail</span>
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openManageDrawer(proj)}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-[#FFB800]/20 hover:bg-[#FFB800]/30 border border-[#FFB800]/50 text-[#784F00] text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          <ClipboardList size={13} />
                          <span>Kelola</span>
                          {pendingCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#92610A] text-white text-[10px] leading-none">
                              {pendingCount}
                            </span>
                          )}
                        </button>
                      )}

                      {proj.is_member ? (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/messages?room=${encodeURIComponent(String(proj.id))}`)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <MessageSquare size={13} />
                          <span>Chat Tim</span>
                        </button>
                      ) : proj.has_pending_request ? (
                        <span className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                          <Check size={13} />
                          <span>Menunggu</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!hasOpenRole}
                          onClick={() => openApplyModal(proj)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          <UserPlus size={13} />
                          <span>{hasOpenRole ? "Ajukan" : "Penuh"}</span>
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

      {/* Project Detail Preview Modal */}
      <Modal
        open={Boolean(detailProject)}
        onClose={() => setDetailProject(null)}
        title={detailProject?.title || "Detail Proyek"}
        description={
          detailProject
            ? `Lokasi utama: ${detailProject.campus || "Hybrid"} · Lead: ${
                detailProject.creator_name || "Mahasiswa UNPAM"
              }`
            : undefined
        }
        size="lg"
      >
        {detailProject && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="amber" size="sm">
                <Briefcase size={10} />
                <span>Project Tim</span>
              </Badge>
              <Badge variant="sky" size="sm">
                <MapPin size={10} />
                <span>{detailProject.campus || "Hybrid"}</span>
              </Badge>
              {typeof detailProject.match_percent === "number" &&
                detailProject.match_percent > 0 && (
                  <Badge variant="gold" size="sm">
                    {detailProject.match_percent}% Cocok
                  </Badge>
                )}
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F8FF] border border-blue-100/80 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {detailProject.description ||
                "Kolaborasi proyek mahasiswa UNPAM lintas fakultas dan program studi."}
            </div>

            {/* Roles */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Kebutuhan Role Tim ({(detailProject.project_roles || []).length})
              </h4>
              {(detailProject.project_roles || []).length === 0 ? (
                <p className="text-xs text-slate-500">Terbuka untuk kontributor umum.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(detailProject.project_roles || []).map((r) => renderRoleRow(r, false))}
                </div>
              )}
            </div>

            {/* Members */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Anggota Tim Saat Ini ({detailProject.member_count ?? (detailProject.members || []).length}
                /{detailProject.max_members})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {(detailProject.members || []).map((m) => (
                  <div
                    key={String(m.user_id)}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-slate-200/80"
                  >
                    <StudentAvatar
                      src={m.avatar_url || m.avatar_path}
                      name={m.full_name}
                      seed={m.user_id}
                      size="sm"
                      verified={Boolean(m.is_verified)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-[#0A192F] truncate">
                          {m.full_name || "Mahasiswa UNPAM"}
                        </span>
                        <VerifiedBadge verified={Boolean(m.is_verified)} showLabel={false} />
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {[m.faculty_code, m.major_name].filter(Boolean).join(" · ") ||
                          "Universitas Pamulang"}
                      </p>
                    </div>
                    {m.member_role === "owner" && (
                      <Badge variant="navy" size="sm">
                        Lead
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Footer CTA */}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
              {isProjOwner(detailProject) && (
                <button
                  type="button"
                  onClick={() => openManageDrawer(detailProject)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFB800]/20 hover:bg-[#FFB800]/30 border border-[#FFB800]/50 text-[#784F00] text-xs font-bold cursor-pointer"
                >
                  <ClipboardList size={14} />
                  <span>Kelola Pelamar</span>
                </button>
              )}

              {detailProject.is_member ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/messages?room=${encodeURIComponent(String(detailProject.id))}`)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  <MessageSquare size={14} />
                  <span>Buka Chat Tim</span>
                </button>
              ) : detailProject.has_pending_request ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  <Check size={14} />
                  <span>Pengajuan Menunggu Review</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={!hasOpenProjectRole(detailProject)}
                  onClick={() => openApplyModal(detailProject)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  <UserPlus size={14} />
                  <span>
                    {hasOpenProjectRole(detailProject) ? "Ajukan Bergabung" : "Role Penuh"}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Create Project Modal with Dynamic Multi-Role Builder */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Proyek / Tim Lomba Baru"
        description="Definisikan banyak role lintas jurusan sekaligus. Pelamar akan kamu review terlebih dahulu."
        size="lg"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          {createError && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {createError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#0A192F]">Judul Proyek / Lomba</label>
              <span className="text-[11px] font-semibold text-slate-400">
                {title.length}/{TITLE_MAX}
              </span>
            </div>
            <input
              type="text"
              maxLength={TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Tim PKM-KC Aplikasi Edukasi Keuangan UMKM"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0A192F] mb-1.5">Lokasi Utama</label>
            <div className="flex flex-wrap gap-1.5">
              {CAMPUS_OPTIONS.map((c) => {
                const active = projCampus === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setProjCampus(c)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "bg-[#1E40AF] text-white border-[#1E40AF] shadow-xs"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-[#F5F8FF]"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#0A192F]">
                Deskripsi Proyek & Target Output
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
              placeholder="Jelaskan ide proyek, deadline lomba, dan ekspektasi kontribusi tim..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#0A192F]">
                Daftar Role Dibutuhkan ({roleDrafts.length})
              </label>
              <button
                type="button"
                onClick={addRoleDraft}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F5F8FF] hover:bg-blue-100/80 border border-blue-200 text-[#1E40AF] text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                <span>Tambah Role</span>
              </button>
            </div>

            <div className="space-y-2">
              {roleDrafts.map((role, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#F5F8FF] border border-slate-200/80 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <input
                    type="text"
                    value={role.role_name}
                    onChange={(e) => updateRoleDraft(idx, { role_name: e.target.value })}
                    placeholder="Nama Role (mis. UI/UX DKV)"
                    className="sm:col-span-5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[#0A192F]"
                    required
                  />
                  <select
                    value={role.topic_id}
                    onChange={(e) => updateRoleDraft(idx, { topic_id: e.target.value })}
                    className="sm:col-span-4 px-2.5 py-2 rounded-lg bg-white border border-slate-200 text-xs text-[#0A192F]"
                  >
                    <option value="">Topik Skill (Opsional)</option>
                    {topics.map((t) => (
                      <option key={String(t.id)} value={String(t.id)}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <span className="text-[11px] font-semibold text-slate-500">Kuota</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={role.quota}
                      onChange={(e) =>
                        updateRoleDraft(idx, { quota: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full px-2 py-2 rounded-lg bg-white border border-slate-200 text-xs font-bold text-center text-[#0A192F]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeRoleDraft(idx)}
                      disabled={roleDrafts.length <= 1}
                      aria-label="Hapus role"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {creating && <Loader2 size={14} className="animate-spin" />}
              <span>Publikasikan Proyek</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Apply to Join Modal */}
      <Modal
        open={Boolean(applyProject)}
        onClose={() => setApplyProject(null)}
        title="Ajukan Bergabung ke Tim"
        description={
          applyProject ? `Pilih role yang sesuai di proyek "${applyProject.title}".` : undefined
        }
        size="md"
      >
        {applyProject && (
          <form onSubmit={handleApplySubmit} className="space-y-4">
            {(applyProject.project_roles || []).length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Pilih Role Target
                </label>
                <div className="space-y-2">
                  {(applyProject.project_roles || []).map((r) => {
                    const isFull = r.filled_count >= r.quota;
                    const active = selectedRoleId === String(r.id);
                    return (
                      <button
                        key={String(r.id)}
                        type="button"
                        disabled={isFull}
                        onClick={() => setSelectedRoleId(String(r.id))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          active
                            ? "bg-blue-50 border-[#1E40AF] ring-1 ring-[#1E40AF]"
                            : "bg-white border-slate-200 hover:bg-[#F5F8FF]"
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-[#0A192F]">{r.role_name}</div>
                          {r.topic_name && (
                            <div className="text-[11px] text-slate-500">Topik: {r.topic_name}</div>
                          )}
                        </div>
                        <Badge variant={isFull ? "neutral" : "sky"} size="sm">
                          {r.filled_count}/{r.quota} Terisi
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Catatan Singkat / Portofolio
              </label>
              <textarea
                rows={3}
                value={applyNote}
                onChange={(e) => setApplyNote(e.target.value)}
                placeholder="Ceritakan pengalaman singkat, skill utama, atau link karya/GitHub kamu..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setApplyProject(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={applying}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {applying ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Kirim Pengajuan</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Owner Manage Applicants Drawer */}
      {manageProject && (
        <div
          className="fixed inset-0 z-50 bg-[#0A192F]/45 backdrop-blur-[2px] flex justify-end"
          onClick={() => setManageProject(null)}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <Badge variant="amber" size="sm">
                  Panel Pemilik Proyek
                </Badge>
                <h2 className="text-lg font-extrabold text-[#0A192F] mt-1">
                  Kelola Pelamar Tim
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{manageProject.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setManageProject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#0A192F] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {loadingApplicants ? (
                <div className="flex flex-col items-center justify-center py-16 gap-2 text-slate-500">
                  <Loader2 size={22} className="animate-spin text-[#1E40AF]" />
                  <span className="text-xs font-semibold">Memuat daftar pelamar...</span>
                </div>
              ) : applicants.length === 0 ? (
                <div className="text-center py-14 space-y-2">
                  <ClipboardList size={32} className="mx-auto text-slate-300" />
                  <p className="text-sm font-bold text-[#0A192F]">Belum Ada Pelamar Masuk</p>
                  <p className="text-xs text-slate-500">
                    Pengajuan mahasiswa yang tertarik dengan role proyekmu akan muncul di sini.
                  </p>
                </div>
              ) : (
                applicants.map((req) => {
                  const name = req.user?.full_name || req.full_name || "Mahasiswa UNPAM";
                  const major = req.user?.major_name || req.major_name;
                  const fac = req.user?.faculty_code || req.faculty_code;
                  const verified = Boolean(req.user?.is_verified ?? req.is_verified);
                  const avatarSrc = req.user?.avatar_url || req.user?.avatar_path;
                  const busy = respondingReqId === String(req.id);

                  return (
                    <div
                      key={String(req.id)}
                      className="p-4 rounded-2xl bg-[#F5F8FF] border border-slate-200/80 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StudentAvatar
                            src={avatarSrc}
                            name={name}
                            seed={req.user?.id || req.id}
                            size="sm"
                            verified={verified}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-[#0A192F] truncate">
                                {name}
                              </span>
                              <VerifiedBadge verified={verified} showLabel={false} />
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {[fac, major].filter(Boolean).join(" - ") || "Mahasiswa UNPAM"}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            req.status === "approved"
                              ? "mint"
                              : req.status === "rejected"
                              ? "rose"
                              : "gold"
                          }
                          size="sm"
                        >
                          {req.status === "approved"
                            ? "Disetujui"
                            : req.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"}
                        </Badge>
                      </div>

                      {req.role_name && (
                        <div>
                          <Badge variant="sky" size="sm">
                            Role: {req.role_name}
                          </Badge>
                        </div>
                      )}

                      {req.note && (
                        <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200/70 leading-relaxed">
                          &ldquo;{req.note}&rdquo;
                        </p>
                      )}

                      {req.status === "pending" && (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRespondApplicant(req, "reject")}
                            className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Tolak
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRespondApplicant(req, "approve")}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {busy ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Check size={13} />
                            )}
                            <span>Setujui & Masuk Tim</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
