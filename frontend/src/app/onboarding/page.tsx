"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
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

const STEPS = [
  { id: 1, title: "Identitas", subtitle: "Data akademik & kampus UNPAM", icon: GraduationCap },
  { id: 2, title: "Karakter", subtitle: "Pilih avatar yang mewakili kamu", icon: Sparkles },
  { id: 3, title: "Topik & Mode", subtitle: "Apa yang sedang kamu cari atau kuasai", icon: BookOpen },
  { id: 4, title: "Minat & Opsional", subtitle: "Hobi, bio, dan jadwal luang", icon: CalendarClock },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAuthenticated, refreshUser } = useAuth();

  const [step, setStep] = useState<number>(1);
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
  const [showSlotEditor, setShowSlotEditor] = useState(false);
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);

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

  useEffect(() => {
    if (!user) return;
    if (user.full_name) setFullName(user.full_name);
    if (user.nim) setNim(user.nim);
    if (user.semester) setSemester(user.semester);
    if (user.campus) setCampus(user.campus);
    if (user.class_type) {
      setClassType(user.class_type.replace(/^Reguler\s+/i, "Reg ").trim());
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
        user.topics.filter((t) => t.relation_type === "seeking").map((t) => String(t.topic_id))
      );
      setOfferingTopicIds(
        user.topics.filter((t) => t.relation_type === "offering").map((t) => String(t.topic_id))
      );
    }
    if (user.availability_slots && user.availability_slots.length > 0) {
      setSlots(user.availability_slots);
      setShowSlotEditor(true);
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

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (targetStep === 1) {
      if (fullName.trim().length < 2) {
        setError("Nama lengkap wajib diisi minimal 2 karakter.");
        return false;
      }
      const cleanNim = nim.trim();
      if (cleanNim && !/^\d{8,16}$/.test(cleanNim)) {
        setError("Format NIM UNPAM harus 8–16 digit angka.");
        return false;
      }
      if (!majorId) {
        setError("Pilih Fakultas dan Program Studi terlebih dahulu.");
        return false;
      }
    }
    if (targetStep === 3) {
      if (seekingTopicIds.length === 0 && offeringTopicIds.length === 0) {
        setError("Pilih minimal 1 topik yang ingin dipelajari atau dikuasai.");
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const handleSubmit = async () => {
    if (!validateStep(1) || !validateStep(3)) return;

    const cleanNim = nim.trim();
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
    setError(null);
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
        availability_slots:
          slots.length > 0
            ? slots.map((s) => ({
                day_of_week: s.day_of_week,
                time_block: s.time_block,
                mode_pref: s.mode_pref,
              }))
            : undefined,
      });
      await refreshUser();
      router.push("/profile");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "Gagal menyimpan profil. Silakan coba lagi sebentar."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || catalogLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#F5F8FF] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-[#1E40AF]" />
        <p className="text-sm font-semibold text-[#0A192F]">
          Menyiapkan data fakultas & prodi UNPAM...
        </p>
      </div>
    );
  }

  const currentMeta = STEPS[step - 1];
  const progressPct = Math.round((step / STEPS.length) * 100);

  return (
    <div className="min-h-[100dvh] bg-[#F5F8FF] flex flex-col justify-between py-5 px-3.5 sm:px-6">
      <div className="w-full max-w-2xl mx-auto space-y-4">
        {/* Clean Top Bar (No yellow pill badge) */}
        <div className="flex items-center justify-between gap-3">
          <UnpamPrideLogo variant="light" size="md" />
          <span className="text-xs font-extrabold text-[#1E40AF]">
            Langkah {step} / {STEPS.length}
          </span>
        </div>

        {/* Crisp Step Progress Bar */}
        <div className="space-y-2">
          <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1E40AF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="grid grid-cols-4 gap-1">
            {STEPS.map((s) => {
              const done = s.id < step;
              const active = s.id === step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step) {
                      setError(null);
                      setStep(s.id);
                    }
                  }}
                  className={`text-[10px] sm:text-xs font-bold text-center truncate py-1 rounded-lg transition-colors ${
                    active
                      ? "text-[#1E40AF] bg-blue-50"
                      : done
                      ? "text-emerald-700 cursor-pointer hover:bg-emerald-50"
                      : "text-slate-400 cursor-default"
                  }`}
                >
                  {s.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Wizard Card */}
        <Card padding="lg" className="space-y-5 shadow-[0_12px_32px_rgba(10,25,47,0.06)]">
          <div className="border-b border-slate-100 pb-3">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0A192F] tracking-tight">
              {currentMeta.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{currentMeta.subtitle}</p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Identitas Akademik */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="ob-name" className="block text-xs font-bold text-[#0A192F] mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="ob-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama sesuai KTM"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label htmlFor="ob-nim" className="block text-xs font-bold text-[#0A192F] mb-1">
                    NIM UNPAM <span className="text-slate-400 font-normal">(opsional)</span>
                  </label>
                  <input
                    id="ob-nim"
                    type="text"
                    inputMode="numeric"
                    value={nim}
                    onChange={(e) => setNim(e.target.value.replace(/\D/g, ""))}
                    placeholder="221011400123"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ob-semester"
                    className="block text-xs font-bold text-[#0A192F] mb-1"
                  >
                    Semester
                  </label>
                  <select
                    id="ob-semester"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                      <option key={s} value={s}>
                        Smt {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="ob-faculty"
                    className="block text-xs font-bold text-[#0A192F] mb-1"
                  >
                    Fakultas
                  </label>
                  <select
                    id="ob-faculty"
                    value={facultyId}
                    onChange={(e) => handleFacultyChange(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F]"
                  >
                    {catalog?.faculties.map((f) => (
                      <option key={String(f.id)} value={String(f.id)}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ob-major" className="block text-xs font-bold text-[#0A192F] mb-1">
                    Program Studi
                  </label>
                  <select
                    id="ob-major"
                    value={majorId}
                    onChange={(e) => setMajorId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F]"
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

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Lokasi Kampus
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CAMPUS_OPTIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCampus(c)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        campus === c
                          ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-[#F5F8FF]"
                      }`}
                    >
                      <Building2 size={12} />
                      <span>{c}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">Pola Kelas</label>
                <div className="grid grid-cols-3 gap-2">
                  {CLASS_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setClassType(opt.value)}
                      className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                        classType === opt.value
                          ? "bg-[#1E40AF]/8 border-[#1E40AF] text-[#1E40AF]"
                          : "bg-white border-slate-200 text-slate-600"
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.value}</div>
                      <div className="text-[10px] text-slate-500 leading-tight truncate">
                        {opt.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Pilih Karakter Avatar (1x saja!) */}
          {step === 2 && <AvatarPicker value={avatarPath} onChange={setAvatarPath} />}

          {/* STEP 3: Mode & Topik */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {COLLABORATION_MODES.map((m) => {
                  const active = activeModes.includes(m.id);
                  const Icon =
                    m.id === "study" ? BookOpen : m.id === "project" ? Briefcase : Users;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMode(m.id)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1 ${
                        active
                          ? "bg-[#1E40AF]/8 border-[#1E40AF] text-[#1E40AF]"
                          : "bg-white border-slate-200 text-slate-600"
                      }`}
                    >
                      <Icon size={16} />
                      <span className="text-[11px] font-extrabold leading-tight">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setTopicTab("seeking")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      topicTab === "seeking" ? "bg-[#1E40AF] text-white" : "text-slate-600"
                    }`}
                  >
                    Dicari ({seekingTopicIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopicTab("offering")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      topicTab === "offering" ? "bg-emerald-600 text-white" : "text-slate-600"
                    }`}
                  >
                    Dikuasai ({offeringTopicIds.length})
                  </button>
                </div>

                <div className="relative flex-1 sm:max-w-[200px]">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={topicSearch}
                    onChange={(e) => setTopicSearch(e.target.value)}
                    placeholder="Cari topik..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-xs text-[#0A192F]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto p-1">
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
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                        selected
                          ? topicTab === "seeking"
                            ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                            : "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-[#F5F8FF]"
                      }`}
                    >
                      {selected && <Check size={11} strokeWidth={3} />}
                      <span>{topic.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Minat / Hobi + Bio + Jadwal (Semua Opsional) */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0A192F]">
                    Hobi &amp; Minat <span className="text-slate-400 font-normal">(opsional)</span>
                  </span>
                  <Badge variant={hobbies.length >= 6 ? "amber" : "sky"} size="sm">
                    {hobbies.length}/6
                  </Badge>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {HOBBY_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setHobbyCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                        hobbyCategory === cat
                          ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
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

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-44 overflow-y-auto pr-1">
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
                        className={`flex flex-col items-center gap-0.5 p-1.5 rounded-xl border text-center cursor-pointer disabled:opacity-40 ${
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

              <div>
                <label htmlFor="ob-bio" className="block text-xs font-bold text-[#0A192F] mb-1">
                  Bio Singkat <span className="text-slate-400 font-normal">(opsional)</span>
                </label>
                <textarea
                  id="ob-bio"
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Contoh: Lagi fokus skripsi & cari teman diskusi."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-sm text-[#0A192F]"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowSlotEditor((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-blue-100 text-xs font-bold text-[#1E40AF] cursor-pointer"
                >
                  <span>
                    Waktu Luang (Opsional) {slots.length > 0 ? `• ${slots.length} dipilih` : ""}
                  </span>
                  <span>{showSlotEditor ? "Tutup" : "Atur Sekarang"}</span>
                </button>
                {showSlotEditor && <SlotPicker value={slots} onChange={setSlots} />}
              </div>
            </div>
          )}

          {/* Clean Wizard Action Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((s) => Math.max(1, s - 1));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Kembali</span>
              </button>
            ) : (
              <span />
            )}

            {step < STEPS.length ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] cursor-pointer"
              >
                <span>Lanjut</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <>
                    <span>Selesai &amp; Lihat Profil</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
