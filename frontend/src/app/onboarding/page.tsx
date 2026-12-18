"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  GraduationCap,
  Loader2,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { HobbyBadge } from "@/components/ui/HobbyBadge";
import { SlotPicker } from "@/components/ui/SlotPicker";
import { api, ApiError } from "@/lib/api";
import { getFallbackAvatar } from "@/lib/avatars";
import { useAuth } from "@/lib/auth-context";
import { HOBBY_CATALOG, HOBBY_CATEGORIES, type HobbyCategory } from "@/lib/hobbies";
import {
  CAMPUS_OPTIONS,
  CLASS_TYPE_OPTIONS,
  COLLABORATION_MODES,
  type AvailabilitySlot,
  type CollaborationMode,
  type UnpamCatalog,
} from "@/lib/types";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAuthenticated, refreshUser } = useAuth();

  const [catalog, setCatalog] = useState<UnpamCatalog | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [nim, setNim] = useState("");
  const [semester, setSemester] = useState<number>(3);
  const [facultyId, setFacultyId] = useState<string>("");
  const [majorId, setMajorId] = useState<string>("");
  const [campus, setCampus] = useState<string>("Viktor");
  const [classType, setClassType] = useState<string>("Reg A");
  const [bio, setBio] = useState("");
  const [avatarPath, setAvatarPath] = useState<string>("/avatars/unpam-05.png");
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [hobbyCategory, setHobbyCategory] = useState<"Semua" | HobbyCategory>("Semua");
  const [activeModes, setActiveModes] = useState<CollaborationMode[]>(["study", "project"]);
  const [seekingTopicIds, setSeekingTopicIds] = useState<string[]>([]);
  const [offeringTopicIds, setOfferingTopicIds] = useState<string[]>([]);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([
    { day_of_week: "selasa", time_block: "malam", mode_pref: "online" },
    { day_of_week: "sabtu", time_block: "siang", mode_pref: "hybrid" },
  ]);

  const [topicSearch, setTopicSearch] = useState("");
  const [topicTab, setTopicTab] = useState<"seeking" | "offering">("seeking");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    let active = true;
    api
      .getCatalog()
      .then((data) => {
        if (!active) return;
        setCatalog(data);
        if (data.faculties.length > 0 && !facultyId) {
          const defaultFac = data.faculties[0];
          setFacultyId(String(defaultFac.id));
          const facMajors = data.majors.filter(
            (m) => String(m.faculty_id) === String(defaultFac.id)
          );
          if (facMajors.length > 0) {
            setMajorId(String(facMajors[0].id));
          }
        }
      })
      .catch(() => {
        if (active) {
          setError("Gagal memuat katalog fakultas & prodi UNPAM. Pastikan backend aktif.");
        }
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Pre-fill existing user profile data when available
  useEffect(() => {
    if (!user) return;
    if (user.full_name) setFullName(user.full_name);
    if (user.nim) setNim(user.nim);
    if (user.semester) setSemester(user.semester);
    if (user.campus) setCampus(user.campus);
    if (user.class_type) {
      const normalized = user.class_type
        .replace(/^Reguler\s+/i, "Reg ")
        .trim();
      setClassType(normalized);
    }
    if (user.bio) setBio(user.bio);
    setAvatarPath(
      user.avatar_path && user.avatar_path.startsWith("/avatars/")
        ? user.avatar_path
        : getFallbackAvatar(String(user.id || user.full_name))
    );
    setHobbies(Array.isArray(user.hobbies) ? user.hobbies.slice(0, 6) : []);
    if (user.active_modes && user.active_modes.length > 0) {
      setActiveModes(user.active_modes as CollaborationMode[]);
    }
    if (user.faculty_id) setFacultyId(String(user.faculty_id));
    if (user.major_id) setMajorId(String(user.major_id));
    if (user.topics && user.topics.length > 0) {
      setSeekingTopicIds(
        user.topics
          .filter((t) => t.relation_type === "seeking")
          .map((t) => String(t.topic_id))
      );
      setOfferingTopicIds(
        user.topics
          .filter((t) => t.relation_type === "offering")
          .map((t) => String(t.topic_id))
      );
    }
    if (user.availability_slots && user.availability_slots.length > 0) {
      setSlots(user.availability_slots);
    }
  }, [user]);

  const filteredMajors = useMemo(() => {
    if (!catalog) return [];
    if (!facultyId) return catalog.majors;
    return catalog.majors.filter((m) => String(m.faculty_id) === String(facultyId));
  }, [catalog, facultyId]);

  const filteredTopics = useMemo(() => {
    if (!catalog) return [];
    const q = topicSearch.trim().toLowerCase();
    return catalog.topics.filter((t) => {
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.category && t.category.toLowerCase().includes(q))
      );
    });
  }, [catalog, topicSearch]);

  const handleFacultyChange = (nextFacultyId: string) => {
    setFacultyId(nextFacultyId);
    if (!catalog) return;
    const majorsForFac = catalog.majors.filter(
      (m) => String(m.faculty_id) === String(nextFacultyId)
    );
    setMajorId(majorsForFac.length > 0 ? String(majorsForFac[0].id) : "");
  };

  const toggleMode = (mode: CollaborationMode) => {
    setActiveModes((prev) =>
      prev.includes(mode)
        ? prev.length > 1
          ? prev.filter((m) => m !== mode)
          : prev
        : [...prev, mode]
    );
  };

  const toggleTopic = (idStr: string, listType: "seeking" | "offering") => {
    if (listType === "seeking") {
      setSeekingTopicIds((prev) =>
        prev.includes(idStr) ? prev.filter((x) => x !== idStr) : [...prev, idStr]
      );
    } else {
      setOfferingTopicIds((prev) =>
        prev.includes(idStr) ? prev.filter((x) => x !== idStr) : [...prev, idStr]
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Nama lengkap wajib diisi minimal 2 karakter.");
      return;
    }
    const cleanNim = nim.trim();
    if (cleanNim && !/^\d{8,16}$/.test(cleanNim)) {
      setError("Format NIM UNPAM harus berupa 8-16 digit angka (contoh: 221011400123).");
      return;
    }
    if (!majorId) {
      setError("Pilih Fakultas dan Program Studi terlebih dahulu.");
      return;
    }
    if (seekingTopicIds.length === 0 && offeringTopicIds.length === 0) {
      setError("Pilih minimal 1 topik yang sedang dicari atau skill yang kamu kuasai.");
      return;
    }
    if (slots.length === 0) {
      setError("Pilih minimal 1 slot waktu luang agar algoritma bisa mencocokkan jadwalmu.");
      return;
    }

    const parsedMajorId = Number.isNaN(Number(majorId)) ? majorId : Number(majorId);
    const topicsPayload = [
      ...seekingTopicIds.map((tid) => ({
        topic_id: Number.isNaN(Number(tid)) ? tid : Number(tid),
        relation_type: "seeking" as const,
        proficiency_level: 2,
      })),
      ...offeringTopicIds.map((tid) => ({
        topic_id: Number.isNaN(Number(tid)) ? tid : Number(tid),
        relation_type: "offering" as const,
        proficiency_level: 4,
      })),
    ];

    setSubmitting(true);
    try {
      await api.updateOnboarding({
        full_name: fullName.trim(),
        nim: cleanNim || undefined,
        major_id: parsedMajorId,
        campus,
        class_type: classType,
        semester,
        bio: bio.trim() || undefined,
        avatar_path: avatarPath,
        hobbies,
        active_modes: activeModes,
        topics: topicsPayload,
        availability_slots: slots.map((s) => ({
          day_of_week: s.day_of_week,
          time_block: s.time_block,
          mode_pref: s.mode_pref,
        })),
      });
      await refreshUser();
      router.push("/discover");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "Gagal menyimpan profil onboarding. Coba lagi sebentar."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || catalogLoading) {
    return (
      <div className="min-h-screen bg-[#F5F8FF] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-[#1E40AF]" />
        <p className="text-sm font-semibold text-[#0A192F]">
          Menyiapkan data 10 fakultas & 25+ prodi UNPAM...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F8FF] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4">
          <UnpamPrideLogo variant="light" size="md" />
          <Badge variant="gold" size="md">
            <Sparkles size={13} />
            <span>Onboarding 15 Detik</span>
          </Badge>
        </div>

        {/* Welcome Header Banner */}
        <div className="bg-[#1E40AF] text-white rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-6 shadow-[0_14px_34px_rgba(30,64,175,0.22)]">
          <PrideMascot size="sm" mood="study" className="shrink-0" />
          <div className="text-center sm:text-left">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Kenalkan dirimu ke ekosistem UNPAM PRIDE
            </h1>
            <p className="text-sm text-blue-100/90 mt-1.5 leading-relaxed">
              Pilih fakultas, prodi, topik belajar, dan jam luangmu. Algoritma kami akan langsung
              menghitung kecocokan dengan partner belajar, Study Pod, dan tim lomba terbaik.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold flex items-start gap-2.5">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Identitas Akademik UNPAM */}
          <Card padding="lg">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#1E40AF] flex items-center justify-center">
                <GraduationCap size={19} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0A192F]">
                  1. Identitas Akademik UNPAM
                </h2>
                <p className="text-xs text-slate-500">
                  Mencakup seluruh {catalog?.faculties.length ?? 10} fakultas dan{" "}
                  {catalog?.majors.length ?? 25}+ program studi resmi Universitas Pamulang
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ob-name"
                  className="block text-xs font-bold text-[#0A192F] mb-1.5"
                >
                  Nama Lengkap
                </label>
                <input
                  id="ob-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama sesuai KTM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label
                    htmlFor="ob-nim"
                    className="block text-xs font-bold text-[#0A192F] mb-1.5"
                  >
                    NIM UNPAM
                  </label>
                  <input
                    id="ob-nim"
                    type="text"
                    inputMode="numeric"
                    value={nim}
                    onChange={(e) => setNim(e.target.value.replace(/\D/g, ""))}
                    placeholder="221011400123"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ob-semester"
                    className="block text-xs font-bold text-[#0A192F] mb-1.5"
                  >
                    Semester
                  </label>
                  <select
                    id="ob-semester"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                      <option key={s} value={s}>
                        Smt {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="ob-faculty"
                  className="block text-xs font-bold text-[#0A192F] mb-1.5"
                >
                  Fakultas
                </label>
                <select
                  id="ob-faculty"
                  value={facultyId}
                  onChange={(e) => handleFacultyChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                >
                  {catalog?.faculties.map((f) => (
                    <option key={String(f.id)} value={String(f.id)}>
                      {f.code} — {f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ob-major"
                  className="block text-xs font-bold text-[#0A192F] mb-1.5"
                >
                  Program Studi
                </label>
                <select
                  id="ob-major"
                  value={majorId}
                  onChange={(e) => setMajorId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                >
                  {filteredMajors.map((m) => (
                    <option key={String(m.id)} value={String(m.id)}>
                      {m.degree ? `${m.degree} ` : ""}
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Campus & Class */}
            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-2">
                  Lokasi Kampus Utama
                </label>
                <div className="flex flex-wrap gap-2">
                  {CAMPUS_OPTIONS.map((c) => {
                    const selected = campus === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCampus(c)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          selected
                            ? "bg-[#1E40AF] text-white border-[#1E40AF] shadow-xs"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#1E40AF]/50"
                        }`}
                      >
                        <Building2 size={13} />
                        <span>{c}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-2">
                  Pola Kelas UNPAM
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CLASS_TYPE_OPTIONS.map((opt) => {
                    const selected = classType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setClassType(opt.value)}
                        className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                          selected
                            ? "bg-[#1E40AF]/8 border-[#1E40AF] text-[#1E40AF]"
                            : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.value}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                          {opt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 pt-5 border-t border-slate-100">
              <p className="text-xs font-bold text-[#0A192F] mb-2">
                Pilih Karakter Avatar Kamu
              </p>
              <AvatarPicker value={avatarPath} onChange={setAvatarPath} compact />
            </div>
          </Card>

          {/* Section 2: Mode Kolaborasi Aktif */}
          <Card padding="lg">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Users size={19} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0A192F]">
                  2. Mode Kolaborasi yang Kamu Cari
                </h2>
                <p className="text-xs text-slate-500">
                  Pilih satu atau lebih mode dalam 1 profil terpadu
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {COLLABORATION_MODES.map((m) => {
                const active = activeModes.includes(m.id);
                const Icon =
                  m.id === "study" ? BookOpen : m.id === "project" ? Briefcase : Users;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMode(m.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      active
                        ? "bg-[#1E40AF]/6 border-[#1E40AF] ring-1 ring-[#1E40AF]/20"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          active
                            ? "bg-[#1E40AF] text-white"
                            : "bg-[#F5F8FF] text-slate-500"
                        }`}
                      >
                        <Icon size={16} />
                      </div>
                      {active && (
                        <span className="w-5 h-5 rounded-full bg-[#1E40AF] text-white flex items-center justify-center">
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-bold text-[#0A192F]">{m.label}</div>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {m.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Section 3: Topik Dicari & Skill Dikuasai */}
          <Card padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-[#92610A] flex items-center justify-center">
                  <BookOpen size={19} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0A192F]">
                    3. Topik Belajar & Skill
                  </h2>
                  <p className="text-xs text-slate-500">
                    Dipakai mesin Cosine Similarity untuk mencari partner sefrekuensi atau saling
                    melengkapi
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="sky" size="md">
                  Dicari: {seekingTopicIds.length}
                </Badge>
                <Badge variant="mint" size="md">
                  Dikuasai: {offeringTopicIds.length}
                </Badge>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
              <div className="inline-flex p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setTopicTab("seeking")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    topicTab === "seeking"
                      ? "bg-[#1E40AF] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0A192F]"
                  }`}
                >
                  Ingin Dipelajari / Dicari ({seekingTopicIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTopicTab("offering")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    topicTab === "offering"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0A192F]"
                  }`}
                >
                  Skill yang Dikuasai ({offeringTopicIds.length})
                </button>
              </div>

              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Cari topik (mis. Statistika, Web, Hukum)..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-xs text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto p-1">
              {filteredTopics.map((topic) => {
                const idStr = String(topic.id);
                const selected =
                  topicTab === "seeking"
                    ? seekingTopicIds.includes(idStr)
                    : offeringTopicIds.includes(idStr);
                return (
                  <button
                    key={idStr}
                    type="button"
                    onClick={() => toggleTopic(idStr, topicTab)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      selected
                        ? topicTab === "seeking"
                          ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                          : "bg-emerald-600 text-white border-emerald-600"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#1E40AF]/50 hover:bg-[#F5F8FF]"
                    }`}
                  >
                    {selected && <Check size={12} strokeWidth={3} />}
                    <span>{topic.name}</span>
                  </button>
                );
              })}
              {filteredTopics.length === 0 && (
                <p className="text-xs text-slate-400 py-4">
                  Topik tidak ditemukan untuk kata kunci tersebut.
                </p>
              )}
            </div>
          </Card>

          {/* Section 4: Slot Waktu Luang & Bio Singkat */}
          <Card padding="lg">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <CalendarClock size={19} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0A192F]">
                  4. Slot Waktu Luang & Bio Singkat
                </h2>
                <p className="text-xs text-slate-500">
                  Bantu mahasiswa kelas Reg A, B (malam), maupun C (akhir pekan) ketemu di jam yang
                  pas
                </p>
              </div>
            </div>

            <SlotPicker value={slots} onChange={setSlots} />

            <div className="mt-5">
              <label htmlFor="ob-bio" className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Bio Singkat (Opsional)
              </label>
              <textarea
                id="ob-bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Contoh: Lagi fokus skripsi & cari teman diskusi Statistika atau tim lomba UI/UX."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/40 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
              />
            </div>
            <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0A192F]">Hobi & Minat Santai (Opsional)</p>
                  <p className="text-[11px] text-slate-500">Pilih maks 6 hobi biar makin nyambung di Campus Connect.</p>
                </div>
                <Badge variant={hobbies.length >= 6 ? "amber" : "sky"} size="sm">
                  {hobbies.length}/6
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
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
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
                <div className="flex flex-wrap gap-1.5">
                  {hobbies.map((slug) => (
                    <button
                      key={`ob-h-${slug}`}
                      type="button"
                      onClick={() => setHobbies((prev) => prev.filter((h) => h !== slug))}
                      className="cursor-pointer"
                    >
                      <HobbyBadge hobby={slug} size="sm" highlighted />
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {HOBBY_CATALOG.filter(
                  (item) => hobbyCategory === "Semua" || item.category === hobbyCategory
                ).map((item) => {
                  const selected = hobbies.includes(item.slug);
                  const disabled = !selected && hobbies.length >= 6;
                  return (
                    <button
                      key={`ob-${item.slug}`}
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
                      className={`flex flex-col items-center gap-0.5 p-1.5 rounded-xl border text-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        selected
                          ? "bg-[#FFFBEB] border-[#FFB800] ring-1 ring-[#FFB800]/40"
                          : "bg-white border-slate-200/80 hover:bg-[#F5F8FF]"
                      }`}
                    >
                      <img
                        src={item.icon}
                        alt={item.label}
                        width={28}
                        height={28}
                        className="w-7 h-7 object-contain select-none"
                        loading="lazy"
                      />
                      <span className="text-[9px] font-bold text-[#0A192F] leading-tight line-clamp-1">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* Sticky Action Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
            <div className="text-xs text-slate-500">
              Kamu selalu bisa memperbarui profil, slot jadwal, dan verifikasi KTM kapan saja di
              halaman <strong>Profile & Verification</strong>.
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-sm font-bold shadow-[0_8px_22px_rgba(30,64,175,0.28)] transition-all cursor-pointer disabled:opacity-60 shrink-0"
            >
              {submitting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <>
                  <span>Simpan & Mulai Discover</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
