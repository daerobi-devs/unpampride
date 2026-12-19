"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { HobbyBadge } from "@/components/ui/HobbyBadge";
import { PushToggleButton } from "@/components/pwa/PushToggleButton";
import { SlotPicker } from "@/components/ui/SlotPicker";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError } from "@/lib/api";
import { getFallbackAvatar } from "@/lib/avatars";
import { useAuth } from "@/lib/auth-context";
import { HOBBY_CATALOG, HOBBY_CATEGORIES, type HobbyCategory } from "@/lib/hobbies";
import { CAMPUS_OPTIONS, CLASS_TYPE_OPTIONS, COLLABORATION_MODES } from "@/lib/types";
import type {
  AvailabilitySlot,
  BlockedUserItem,
  Faculty,
  Major,
  Topic,
  TopicRelationType,
  VerificationStatus,
} from "@/lib/types";

interface SelectedTopicItem {
  topic_id: number | string;
  relation_type: TopicRelationType;
  proficiency_level: number;
}

type ProfileSectionTab = "profil" | "avatar" | "hobi" | "jadwal" | "verifikasi";

const PROFILE_TABS: {
  id: ProfileSectionTab;
  label: string;
  shortLabel: string;
  icon: typeof User;
}[] = [
  { id: "profil", label: "Akademik", shortLabel: "Profil", icon: User },
  { id: "avatar", label: "Avatar", shortLabel: "Avatar", icon: Sparkles },
  { id: "hobi", label: "Hobi", shortLabel: "Hobi", icon: Star },
  { id: "jadwal", label: "Topik & Jadwal", shortLabel: "Jadwal", icon: Clock },
  { id: "verifikasi", label: "Verifikasi", shortLabel: "KTM", icon: ShieldCheck },
];

export default function ProfilePage() {
  const router = useRouter();
  const { user, refreshUser, logout } = useAuth();

  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>("profil");

  // Catalog
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [nim, setNim] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [majorId, setMajorId] = useState("");
  const [campus, setCampus] = useState("Viktor");
  const [classType, setClassType] = useState("Reg A");
  const [semester, setSemester] = useState<number>(5);
  const [bio, setBio] = useState("");
  const [avatarPath, setAvatarPath] = useState<string>("/avatars/unpam-05.png");
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [hobbyCategory, setHobbyCategory] = useState<"Semua" | HobbyCategory>("Semua");
  const [activeModes, setActiveModes] = useState<string[]>(["study"]);
  const [userTopics, setUserTopics] = useState<SelectedTopicItem[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [topicFilter, setTopicFilter] = useState("");
  const [topicRelationTab, setTopicRelationTab] = useState<TopicRelationType>("seeking");

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // KTM Verification state
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>("none");
  const [ktmFile, setKtmFile] = useState<File | null>(null);
  const [ktmPreview, setKtmPreview] = useState<string | null>(null);
  const [uploadingKtm, setUploadingKtm] = useState(false);
  const ktmInputRef = useRef<HTMLInputElement | null>(null);

  // Blocked users state
  const [blockedUsers, setBlockedUsers] = useState<BlockedUserItem[]>([]);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  // Password setup / change state (enables email+password login for Google accounts)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (user?.has_password && !currentPassword) {
      setPasswordMsg({ type: "error", text: "Masukkan kata sandi saat ini terlebih dahulu." });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ type: "error", text: "Kata sandi baru minimal 6 karakter." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordMsg({ type: "error", text: "Konfirmasi kata sandi tidak cocok." });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.updatePassword({
        ...(user?.has_password ? { current_password: currentPassword } : {}),
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordMsg({ type: "success", text: res.message });
      await refreshUser();
    } catch (err) {
      setPasswordMsg({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal menyimpan kata sandi.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  // Permanent account deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "HAPUS") return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      await api.deleteAccount();
      logout();
      router.replace("/");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.detail
          : "Gagal menghapus akun. Silakan coba lagi."
      );
      setDeletingAccount(false);
    }
  };

  const loadAuxData = useCallback(async () => {
    try {
      const [cat, ver, blk] = await Promise.all([
        api.getCatalog(),
        api.getVerificationStatus().catch(() => null),
        api.getBlockedUsers().catch(() => ({ blocks: [] })),
      ]);
      setFaculties(cat.faculties || []);
      setMajors(cat.majors || []);
      setTopics(cat.topics || []);

      if (ver) {
        setVerificationStatus(ver.is_verified ? "approved" : ver.status || "none");
      }
      const blocksList = Array.isArray(blk) ? blk : blk.blocks || [];
      setBlockedUsers(blocksList);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadAuxData();
  }, [loadAuxData]);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || "");
    setNim(user.nim || "");
    setMajorId(user.major_id ? String(user.major_id) : "");
    setFacultyId(user.faculty_id ? String(user.faculty_id) : "");
    setCampus(user.campus || "Viktor");
    const normClass = (user.class_type || "Reg A").replace(/^Reguler\s+/i, "Reg ");
    setClassType(CLASS_TYPE_OPTIONS.some((c) => c.value === normClass) ? normClass : "Reg A");
    setSemester(user.semester || 5);
    setBio(user.bio || "");
    setAvatarPath(
      user.avatar_path && user.avatar_path.startsWith("/avatars/")
        ? user.avatar_path
        : getFallbackAvatar(String(user.id || user.full_name))
    );
    setHobbies(Array.isArray(user.hobbies) ? user.hobbies.slice(0, 6) : []);
    setActiveModes(user.active_modes && user.active_modes.length > 0 ? user.active_modes : ["study"]);
    setUserTopics(
      (user.topics || []).map((t) => ({
        topic_id: t.topic_id,
        relation_type: t.relation_type,
        proficiency_level: t.proficiency_level || 3,
      }))
    );
    setSlots(user.availability_slots || []);
    if (user.is_verified) {
      setVerificationStatus("approved");
    } else if (user.verification_status) {
      setVerificationStatus(user.verification_status);
    }
  }, [user]);

  useEffect(() => {
    if (!facultyId && majorId && majors.length > 0) {
      const m = majors.find((item) => String(item.id) === String(majorId));
      if (m) setFacultyId(String(m.faculty_id));
    }
  }, [facultyId, majorId, majors]);

  useEffect(() => {
    return () => {
      if (ktmPreview) URL.revokeObjectURL(ktmPreview);
    };
  }, [ktmPreview]);

  const filteredMajors = useMemo(() => {
    if (!facultyId) return majors;
    return majors.filter((m) => String(m.faculty_id) === String(facultyId));
  }, [majors, facultyId]);

  const selectedFaculty = useMemo(
    () => faculties.find((f) => String(f.id) === String(facultyId)),
    [faculties, facultyId]
  );
  const selectedMajor = useMemo(
    () => majors.find((m) => String(m.id) === String(majorId)),
    [majors, majorId]
  );

  const filteredCatalogTopics = useMemo(() => {
    const q = topicFilter.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.category || "").toLowerCase().includes(q)
    );
  }, [topics, topicFilter]);

  const filteredHobbies = useMemo(
    () =>
      HOBBY_CATALOG.filter(
        (item) => hobbyCategory === "Semua" || item.category === hobbyCategory
      ),
    [hobbyCategory]
  );

  const toggleMode = (mode: string) => {
    setActiveModes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  };

  const toggleUserTopic = (topicId: number | string) => {
    setUserTopics((prev) => {
      const exists = prev.some(
        (t) => String(t.topic_id) === String(topicId) && t.relation_type === topicRelationTab
      );
      if (exists) {
        return prev.filter(
          (t) => !(String(t.topic_id) === String(topicId) && t.relation_type === topicRelationTab)
        );
      }
      return [
        ...prev,
        {
          topic_id: topicId,
          relation_type: topicRelationTab,
          proficiency_level: topicRelationTab === "offering" ? 4 : 3,
        },
      ];
    });
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      await api.updateOnboarding({
        full_name: fullName.trim() || undefined,
        nim: nim.trim() || undefined,
        major_id: majorId ? Number(majorId) || majorId : undefined,
        campus,
        class_type: classType,
        semester,
        bio: bio.trim(),
        avatar_path: avatarPath,
        hobbies,
        active_modes: activeModes,
        topics: userTopics.map((t) => ({
          topic_id: Number(t.topic_id) || t.topic_id,
          relation_type: t.relation_type,
          proficiency_level: t.proficiency_level,
        })),
        availability_slots: slots.map((s) => ({
          day_of_week: s.day_of_week,
          time_block: s.time_block,
          mode_pref: s.mode_pref,
        })),
      });
      await refreshUser();
      setToast({
        type: "success",
        text: "Profil berhasil disimpan dan langsung aktif di kartu Discover & Campus Connect.",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal menyimpan perubahan profil.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSelectKtmFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setToast({ type: "error", text: "Ukuran foto KTM maksimal 5 MB." });
      return;
    }
    if (ktmPreview) URL.revokeObjectURL(ktmPreview);
    setKtmFile(file);
    setKtmPreview(URL.createObjectURL(file));
  };

  const handleUploadKtm = async () => {
    if (!ktmFile) return;
    setUploadingKtm(true);
    setToast(null);
    try {
      await api.uploadKtmVerification(ktmFile);
      setKtmFile(null);
      if (ktmPreview) {
        URL.revokeObjectURL(ktmPreview);
        setKtmPreview(null);
      }
      setVerificationStatus("pending");
      setToast({
        type: "success",
        text: "Foto KTM berhasil dikirim untuk verifikasi. Foto otomatis dihapus setelah direview admin.",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengunggah foto KTM.",
      });
    } finally {
      setUploadingKtm(false);
    }
  };

  const handleUnblock = async (blockedId: number | string) => {
    setUnblockingId(String(blockedId));
    try {
      await api.unblockUser(blockedId);
      setBlockedUsers((prev) => prev.filter((b) => String(b.blocked_id) !== String(blockedId)));
      setToast({ type: "success", text: "Blokir pengguna berhasil dibuka." });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal membuka blokir pengguna.",
      });
    } finally {
      setUnblockingId(null);
    }
  };

  const reliabilityPct = Math.round(
    (user?.reliability_score ?? 1) <= 1
      ? (user?.reliability_score ?? 1) * 100
      : user?.reliability_score ?? 100
  );

  const facCode = (selectedFaculty?.code || user?.faculty_code || "UNPAM").toUpperCase();
  const displayMajor = selectedMajor?.name || user?.major_name || "Universitas Pamulang";

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Clean Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
          Profil Saya
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Atur identitas, avatar karakter, hobi, topik belajar, dan jadwal luangmu.
        </p>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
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

      {/* Main Responsive Layout: Live Collectible Preview + Clean Tabbed Editor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Left/Top: Live Collectible Student Card Preview */}
        <div className="xl:col-span-4 xl:sticky xl:top-20">
          <div className="rounded-2xl bg-gradient-to-br from-[#EFF6FF] via-white to-[#FFFBEB]/80 p-1 border border-blue-200/85 shadow-xs">
            <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-4 space-y-3.5">
              {/* Chrome bar */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0A192F]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1E40AF]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FFB800]" />
                  <span className="text-[10px] font-extrabold tracking-widest uppercase text-slate-500 ml-1">
                    SEM {semester} &bull; {facCode}
                  </span>
                </div>
                <span className="text-[10px] font-extrabold text-[#1E40AF] uppercase tracking-wider">
                  Live Preview
                </span>
              </div>

              {/* Avatar + Identity */}
              <div className="flex items-center gap-3.5">
                <StudentAvatar
                  src={avatarPath}
                  name={fullName || user?.full_name}
                  seed={user?.id}
                  size="xl"
                  verified={Boolean(user?.is_verified)}
                  rounded="xl"
                  className="shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-extrabold text-[#0A192F] truncate">
                      {fullName || "Mahasiswa UNPAM"}
                    </h2>
                    <VerifiedBadge verified={Boolean(user?.is_verified)} showLabel={false} />
                  </div>
                  <p className="text-xs font-semibold text-slate-600 truncate mt-0.5">
                    {displayMajor}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 mt-1 flex items-center gap-1.5 truncate">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0A192F]">
                      <MapPin size={10} className="text-[#1E40AF]" />
                      {campus}
                    </span>
                    <span>&bull;</span>
                    <span>{classType}</span>
                  </p>
                </div>
              </div>

              {/* Bio */}
              <div className="px-3 py-2.5 rounded-xl bg-[#F5F8FF]/80 border border-blue-100/80 text-xs text-slate-600 leading-relaxed">
                {bio.trim() || "Tambahkan bio singkat agar mahasiswa lain mudah mengenalmu."}
              </div>

              {/* Selected Hobbies */}
              {hobbies.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Hobi ({hobbies.length}/6)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {hobbies.map((slug) => (
                      <HobbyBadge key={`prev-${slug}`} hobby={slug} size="sm" />
                    ))}
                  </div>
                </div>
              )}

              {/* Stats Strip */}
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100">
                <div className="p-2 rounded-xl bg-[#F5F8FF] text-center">
                  <div className="text-[10px] font-bold text-slate-500">Trust</div>
                  <div className="text-sm font-extrabold text-[#0A192F]">{reliabilityPct}%</div>
                </div>
                <div className="p-2 rounded-xl bg-[#FFFBEB] text-center">
                  <div className="text-[10px] font-bold text-[#92610A]">Rating</div>
                  <div className="text-sm font-extrabold text-[#0A192F] inline-flex items-center justify-center gap-0.5">
                    <Star size={11} className="text-[#FFB800] fill-[#FFB800]" />
                    {(user?.avg_rating ?? 0).toFixed(1)}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 text-center">
                  <div className="text-[10px] font-bold text-emerald-700">Topik</div>
                  <div className="text-sm font-extrabold text-emerald-800">{userTopics.length}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Clean Tabbed Editor Workspace */}
        <div className="xl:col-span-8 space-y-4">
          {/* Sub-Tab Bar (Zero Scrollbar, Fits Cleanly on Mobile & Desktop) */}
          <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs">
            {PROFILE_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = sectionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSectionTab(tab.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-3 py-2 rounded-xl text-[10px] sm:text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? "bg-[#1E40AF] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
                  }`}
                >
                  <Icon size={14} className="shrink-0" />
                  <span className="sm:hidden truncate max-w-full">{tab.shortLabel}</span>
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB: Akademik */}
          {sectionTab === "profil" && (
            <Card padding="lg" className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">NIM UNPAM</label>
                  <input
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    placeholder="Contoh: 231011400123"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">Fakultas</label>
                  <select
                    value={facultyId}
                    onChange={(e) => {
                      setFacultyId(e.target.value);
                      setMajorId("");
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                  >
                    <option value="">Pilih Fakultas</option>
                    {faculties.map((f) => (
                      <option key={String(f.id)} value={String(f.id)}>
                        {f.code} - {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">
                    Program Studi
                  </label>
                  <select
                    value={majorId}
                    onChange={(e) => setMajorId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                  >
                    <option value="">Pilih Program Studi</option>
                    {filteredMajors.map((m) => (
                      <option key={String(m.id)} value={String(m.id)}>
                        {m.degree ? `${m.degree} ` : ""}
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">
                    Kampus Utama
                  </label>
                  <select
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                  >
                    {CAMPUS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#0A192F] mb-1">Kelas</label>
                    <select
                      value={classType}
                      onChange={(e) => setClassType(e.target.value)}
                      className="w-full px-2.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                    >
                      {CLASS_TYPE_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0A192F] mb-1">Semester</label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={semester}
                      onChange={(e) =>
                        setSemester(Math.max(1, Math.min(14, Number(e.target.value) || 1)))
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1">Bio Singkat</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Ceritakan target kuliah, proyek yang digarap, atau minat belajarmu..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-2">
                  Mode Kolaborasi Aktif
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {COLLABORATION_MODES.map((m) => {
                    const picked = activeModes.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMode(m.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          picked
                            ? "bg-blue-50 border-[#1E40AF] ring-1 ring-[#1E40AF]"
                            : "bg-white border-slate-200 hover:bg-[#F5F8FF]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0A192F]">{m.label}</span>
                          {picked && <Check size={14} className="text-[#1E40AF]" />}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                          {m.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProfile()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </Card>
          )}

          {/* TAB: Avatar (Spacious Full Width) */}
          {sectionTab === "avatar" && (
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#0A192F]">
                    Pilih Karakter Avatar
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Langsung terupdate di Live Preview dan akan tampil di Discover, Pods, dan Chat.
                  </p>
                </div>
                <Badge variant="sky" size="sm">166 Karakter</Badge>
              </div>
              <AvatarPicker value={avatarPath} onChange={setAvatarPath} />
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProfile()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Simpan Avatar</span>
                </button>
              </div>
            </Card>
          )}

          {/* TAB: Hobi (Spacious Full Width, No Cramped Box) */}
          {sectionTab === "hobi" && (
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-extrabold text-[#0A192F]">
                    Hobi & Minat Santai
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih maksimal 6 hobi agar teman satu frekuensi mudah menemukanmu.
                  </p>
                </div>
                <Badge variant={hobbies.length >= 6 ? "amber" : "sky"} size="sm">
                  {hobbies.length}/6 Dipilih
                </Badge>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {HOBBY_CATEGORIES.map((cat) => {
                  const active = hobbyCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setHobbyCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-[#F5F8FF]"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {hobbies.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-[#F5F8FF] border border-blue-100/80">
                  {hobbies.map((slug) => (
                    <button
                      key={`sel-${slug}`}
                      type="button"
                      onClick={() => setHobbies((prev) => prev.filter((h) => h !== slug))}
                      className="cursor-pointer hover:opacity-80"
                      title="Klik untuk menghapus"
                    >
                      <HobbyBadge hobby={slug} size="md" highlighted />
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                {filteredHobbies.map((item) => {
                  const selected = hobbies.includes(item.slug);
                  const disabled = !selected && hobbies.length >= 6;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        setHobbies((prev) =>
                          prev.includes(item.slug)
                            ? prev.filter((h) => h !== item.slug)
                            : prev.length < 6
                            ? [...prev, item.slug]
                            : prev
                        )
                      }
                      className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border text-center transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        selected
                          ? "bg-[#FFFBEB] border-[#FFB800] ring-2 ring-[#FFB800]/30 shadow-xs"
                          : "bg-white border-slate-200/80 hover:bg-[#F5F8FF] hover:border-blue-200"
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#FFB800] text-[#0A192F] flex items-center justify-center">
                          <Check size={10} strokeWidth={3} />
                        </span>
                      )}
                      <img
                        src={item.icon}
                        alt={item.label}
                        width={44}
                        height={44}
                        className="w-11 h-11 object-contain select-none"
                        loading="lazy"
                      />
                      <span className="text-[11px] font-bold text-[#0A192F] leading-tight line-clamp-1">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveProfile()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Simpan Hobi</span>
                </button>
              </div>
            </Card>
          )}

          {/* TAB: Topik & Jadwal */}
          {sectionTab === "jadwal" && (
            <div className="space-y-4">
              <Card padding="lg" className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#0A192F]">
                      Topik, Skill & Minat ({userTopics.length} dipilih)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Dipakai algoritma matchmaking untuk mencari partner yang nyambung.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={topicFilter}
                    onChange={(e) => setTopicFilter(e.target.value)}
                    placeholder="Cari topik..."
                    className="px-3 py-1.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-xs text-[#0A192F] w-full sm:w-44"
                  />
                </div>

                <div className="inline-flex p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80 gap-1 overflow-x-auto max-w-full">
                  {(
                    [
                      { id: "seeking", label: "Ingin Dipelajari" },
                      { id: "offering", label: "Bisa Bantu" },
                      { id: "interest", label: "Minat Umum" },
                    ] as { id: TopicRelationType; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTopicRelationTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        topicRelationTab === tab.id
                          ? "bg-[#1E40AF] text-white"
                          : "text-slate-600 hover:text-[#0A192F]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-[#F5F8FF]/60 border border-slate-200/80">
                  {filteredCatalogTopics.map((topic) => {
                    const picked = userTopics.some(
                      (t) =>
                        String(t.topic_id) === String(topic.id) &&
                        t.relation_type === topicRelationTab
                    );
                    return (
                      <button
                        key={String(topic.id)}
                        type="button"
                        onClick={() => toggleUserTopic(topic.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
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
              </Card>

              <Card padding="lg" className="space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Clock size={16} className="text-[#1E40AF]" />
                  <div>
                    <h2 className="text-base font-extrabold text-[#0A192F]">Slot Waktu Luang</h2>
                    <p className="text-xs text-slate-500">
                      Pilih jadwal kosong di luar jam kuliah atau kerja (Reg A/B/C).
                    </p>
                  </div>
                </div>
                <SlotPicker value={slots} onChange={setSlots} />
                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveProfile()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all cursor-pointer disabled:opacity-50"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    <span>Simpan Topik & Jadwal</span>
                  </button>
                </div>
              </Card>
            </div>
          )}

          {/* TAB: Verifikasi & Blokir */}
          {sectionTab === "verifikasi" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              <Card padding="lg" className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#FFB800]/20 text-[#92610A] flex items-center justify-center shrink-0">
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-[#0A192F]">
                        Verifikasi KTM (Opsional)
                      </h2>
                      <p className="text-[11px] text-slate-500">Dapatkan Badge Verified</p>
                    </div>
                  </div>
                  {verificationStatus === "approved" ? (
                    <Badge variant="gold">Terverifikasi</Badge>
                  ) : verificationStatus === "pending" ? (
                    <Badge variant="amber">Menunggu</Badge>
                  ) : verificationStatus === "rejected" ? (
                    <Badge variant="rose">Ditolak</Badge>
                  ) : (
                    <Badge variant="neutral">Belum</Badge>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#F5F8FF] border border-blue-200/70 flex items-start gap-2.5">
                  <Lock size={15} className="text-[#1E40AF] shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-700 leading-relaxed font-medium">
                    Foto KTM otomatis dihapus dari server segera setelah diverifikasi admin.
                  </p>
                </div>

                {verificationStatus === "approved" ? (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>Akunmu sudah terverifikasi dan mendapat bonus skor Trust.</span>
                  </div>
                ) : verificationStatus === "pending" ? (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                    Pengajuan KTM kamu sedang ditinjau Mitra Admin.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      ref={ktmInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleSelectKtmFile}
                      className="hidden"
                    />
                    {ktmPreview ? (
                      <div className="relative rounded-xl overflow-hidden border border-slate-200">
                        <img
                          src={ktmPreview}
                          alt="Pratinjau KTM"
                          className="w-full max-h-44 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setKtmFile(null);
                            if (ktmPreview) URL.revokeObjectURL(ktmPreview);
                            setKtmPreview(null);
                          }}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-[#0A192F]/75 text-white cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => ktmInputRef.current?.click()}
                        className="w-full py-6 px-4 rounded-xl border-2 border-dashed border-blue-200 hover:border-[#1E40AF] bg-[#F5F8FF]/60 hover:bg-blue-50/70 transition-colors flex flex-col items-center gap-2 cursor-pointer"
                      >
                        <Upload size={20} className="text-[#1E40AF]" />
                        <span className="text-xs font-bold text-[#0A192F]">
                          Pilih Foto KTM (JPG / PNG / WebP)
                        </span>
                        <span className="text-[11px] text-slate-500">Maksimal 5 MB</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!ktmFile || uploadingKtm}
                      onClick={handleUploadKtm}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {uploadingKtm ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <ShieldCheck size={15} />
                      )}
                      <span>Ajukan Verifikasi KTM</span>
                    </button>
                  </div>
                )}
              </Card>

              <Card padding="lg" className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Ban size={16} className="text-rose-600" />
                    <h2 className="text-sm font-extrabold text-[#0A192F]">Pengguna Diblokir</h2>
                  </div>
                  <Badge variant="neutral" size="sm">
                    {blockedUsers.length}
                  </Badge>
                </div>

                {blockedUsers.length === 0 ? (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Tidak ada pengguna yang diblokir. Kamu bisa memblokir pengguna dari menu keamanan di ruang chat.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {blockedUsers.map((blk) => (
                      <div
                        key={String(blk.blocked_id)}
                        className="p-3 rounded-xl bg-[#F5F8FF] border border-slate-200/80 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0A192F] truncate">
                            {blk.full_name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {[blk.faculty_code, blk.major_name].filter(Boolean).join(" - ") ||
                              "Mahasiswa UNPAM"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={unblockingId === String(blk.blocked_id)}
                          onClick={() => handleUnblock(blk.blocked_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-xs font-bold text-slate-700 hover:text-rose-700 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {unblockingId === String(blk.blocked_id) ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Trash2 size={12} />
                          )}
                          <span>Buka Blokir</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card padding="lg" className="space-y-3 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-extrabold text-[#0A192F]">
                      Notifikasi Push PWA
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Terima notifikasi pesan baru langsung ke HP/laptop meski aplikasi ditutup (iPhone wajib Add to Home Screen).
                    </p>
                  </div>
                </div>
                <PushToggleButton />
              </Card>

              <Card padding="lg" className="space-y-4 md:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1E40AF]/10 text-[#1E40AF]">
                      <KeyRound size={17} />
                    </div>
                    <div>
                      <h2 className="text-sm font-extrabold text-[#0A192F]">
                        Kata Sandi Akun
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {user?.has_password
                          ? "Perbarui kata sandi untuk login dengan email & kata sandi."
                          : "Kamu masuk dengan Google. Buat kata sandi agar nanti bisa login pakai email + kata sandi (praktis untuk iOS/Android PWA)."}
                      </p>
                    </div>
                  </div>
                  <Badge variant={user?.has_password ? "mint" : "amber"} size="sm">
                    {user?.has_password ? "Aktif" : "Belum Diatur"}
                  </Badge>
                </div>

                <form onSubmit={handleSavePassword} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {user?.has_password && (
                      <div>
                        <label
                          htmlFor="currentPassword"
                          className="block text-[11px] font-bold text-[#0A192F] mb-1"
                        >
                          Kata Sandi Saat Ini
                        </label>
                        <input
                          id="currentPassword"
                          type={showPasswords ? "text" : "password"}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Kata sandi lama"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                        />
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="newPassword"
                        className="block text-[11px] font-bold text-[#0A192F] mb-1"
                      >
                        Kata Sandi Baru
                      </label>
                      <input
                        id="newPassword"
                        type={showPasswords ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirmNewPassword"
                        className="block text-[11px] font-bold text-[#0A192F] mb-1"
                      >
                        Ulangi Kata Sandi Baru
                      </label>
                      <input
                        id="confirmNewPassword"
                        type={showPasswords ? "text" : "password"}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Ketik ulang"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                      />
                    </div>
                  </div>

                  {passwordMsg && (
                    <div
                      className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                        passwordMsg.type === "success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                    >
                      {passwordMsg.type === "success" ? (
                        <CheckCircle2 size={14} className="shrink-0" />
                      ) : (
                        <AlertCircle size={14} className="shrink-0" />
                      )}
                      <span>{passwordMsg.text}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPasswords((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#1E40AF] cursor-pointer"
                    >
                      {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />}
                      <span>{showPasswords ? "Sembunyikan" : "Tampilkan"} sandi</span>
                    </button>

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.2)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {savingPassword ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>
                        {user?.has_password ? "Perbarui Kata Sandi" : "Simpan Kata Sandi"}
                      </span>
                    </button>
                  </div>
                </form>
              </Card>

              <Card
                padding="lg"
                className="space-y-3 md:col-span-2 border-rose-200/80 bg-rose-50/40"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-rose-800">
                      Hapus Akun Permanen
                    </h2>
                    <p className="text-xs text-rose-700/85 mt-0.5 leading-relaxed">
                      Menghapus profil, topik, jadwal, dan keanggotaan ruangmu secara permanen. Tindakan ini tidak dapat dibatalkan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmText("");
                      setDeleteError(null);
                      setShowDeleteModal(true);
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-600 border border-rose-300 hover:border-rose-600 text-rose-700 hover:text-white text-xs font-bold transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>Hapus Akun</span>
                  </button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Popup Modal for Permanent Account Deletion */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
                  <AlertCircle size={20} />
                </div>
                <div>
                  <h3
                    id="delete-account-title"
                    className="text-base font-extrabold text-[#0A192F]"
                  >
                    Yakin hapus akun permanen?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Data akunmu akan dihapus dan tidak bisa dikembalikan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteModal(false)}
                aria-label="Tutup popup"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0A192F] cursor-pointer disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-xs text-rose-800 leading-relaxed">
              Ketik <strong className="font-extrabold">HAPUS</strong> di bawah ini untuk
              mengonfirmasi penghapusan akun <strong className="font-bold">{user?.email}</strong>.
            </div>

            <input
              type="text"
              autoFocus
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Ketik HAPUS"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-sm font-bold text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-rose-400"
            />

            {deleteError && (
              <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                <AlertCircle size={14} className="shrink-0" />
                <span>{deleteError}</span>
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  deletingAccount || deleteConfirmText.trim().toUpperCase() !== "HAPUS"
                }
                onClick={handleConfirmDeleteAccount}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {deletingAccount ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Trash2 size={14} />
                )}
                <span>Ya, Hapus Permanen</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
