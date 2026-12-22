"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CAMPUS_OPTIONS } from "@/lib/types";

interface CareerListing {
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
}

const SERVICE_CATEGORIES = [
  { id: "desain", label: "Desain & UI" },
  { id: "coding", label: "Coding & Web" },
  { id: "video_foto", label: "Video & Foto" },
  { id: "menulis", label: "Menulis & Translate" },
  { id: "les_privat", label: "Les Privat" },
  { id: "mc_event", label: "MC & Event" },
  { id: "lainnya", label: "Lainnya" },
];

const OPPORTUNITY_CATEGORIES = [
  { id: "magang", label: "Magang / KP" },
  { id: "part_time", label: "Part-Time" },
  { id: "desain", label: "Freelance Desain" },
  { id: "coding", label: "Freelance Dev" },
  { id: "video_foto", label: "Freelance Kreatif" },
  { id: "lainnya", label: "Lainnya" },
];

function getCategoryLabel(cat: string): string {
  const found = [...SERVICE_CATEGORIES, ...OPPORTUNITY_CATEGORIES].find((c) => c.id === cat);
  return found ? found.label : "Lainnya";
}

export default function KarierPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [tab, setTab] = useState<"service" | "opportunity">("service");
  const [mineOnly, setMineOnly] = useState(false);
  const [category, setCategory] = useState("");
  const [campus, setCampus] = useState("");
  const [search, setSearch] = useState("");

  const [listings, setListings] = useState<CareerListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [contactingId, setContactingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [formKind, setFormKind] = useState<"service" | "opportunity">("service");
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState("desain");
  const [formPrice, setFormPrice] = useState("");
  const [formOrg, setFormOrg] = useState("");
  const [formCampus, setFormCampus] = useState("Online");
  const [formUrl, setFormUrl] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCareerListings({
        kind: tab,
        category: category || undefined,
        campus: campus || undefined,
        search: search.trim() || undefined,
        mine: mineOnly || undefined,
      });
      setListings(res.listings || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal memuat daftar Karier & Jasa.");
    } finally {
      setLoading(false);
    }
  }, [tab, category, campus, search, mineOnly]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  const activeCategories = useMemo(
    () => (tab === "service" ? SERVICE_CATEGORIES : OPPORTUNITY_CATEGORIES),
    [tab]
  );

  const openCreateModal = () => {
    setFormKind(tab);
    setFormTitle("");
    setFormCategory(tab === "service" ? "desain" : "magang");
    setFormPrice("");
    setFormOrg("");
    setFormCampus("Online");
    setFormUrl("");
    setFormDesc("");
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formTitle.trim().length < 3) {
      setFormError("Judul minimal 3 karakter.");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await api.createCareerListing({
        kind: formKind,
        title: formTitle.trim(),
        category: formCategory,
        description: formDesc.trim(),
        price_label: formPrice.trim(),
        company_or_org: formOrg.trim(),
        campus: formCampus,
        external_url: formUrl.trim(),
      });
      setCreateOpen(false);
      setTab(formKind);
      setToast({
        type: "success",
        text:
          formKind === "service"
            ? "Jasa skill berhasil dipublikasikan."
            : "Info magang / part-time berhasil dipublikasikan.",
      });
      await fetchListings();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.detail : "Gagal menyimpan postingan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleContact = async (item: CareerListing) => {
    setContactingId(item.id);
    try {
      const res = await api.contactCareerOwner(item.id);
      router.push(`/messages?room=${encodeURIComponent(res.room_id)}`);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal membuka ruang obrolan.",
      });
    } finally {
      setContactingId(null);
    }
  };

  const handleToggleStatus = async (item: CareerListing) => {
    setBusyId(item.id);
    const nextStatus = item.status === "open" ? "closed" : "open";
    try {
      await api.updateCareerListingStatus(item.id, nextStatus);
      setListings((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, status: nextStatus } : l))
      );
      setToast({
        type: "success",
        text: nextStatus === "open" ? "Postingan dibuka kembali." : "Postingan ditutup sementara.",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengubah status.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: CareerListing) => {
    setBusyId(item.id);
    try {
      await api.deleteCareerListing(item.id);
      setListings((prev) => prev.filter((l) => l.id !== item.id));
      setToast({ type: "success", text: "Postingan berhasil dihapus." });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal menghapus postingan.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Sub-tabs + CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Karier &amp; Jasa Mahasiswa
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Tawarkan skill legalmu untuk bangun portofolio atau temukan info magang &amp; part-time ramah kuliah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setTab("service");
                setCategory("");
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                tab === "service"
                  ? "bg-[#1E40AF] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
              }`}
            >
              <Store size={14} />
              <span>Jasa Mahasiswa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("opportunity");
                setCategory("");
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                tab === "opportunity"
                  ? "bg-[#1E40AF] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
              }`}
            >
              <Briefcase size={14} />
              <span>Magang &amp; Part-Time</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-[0_6px_18px_rgba(30,64,175,0.22)] transition-all hover:-translate-y-0.5 cursor-pointer shrink-0"
          >
            <Plus size={15} />
            <span>{tab === "service" ? "Pasang Jasa" : "Posting Peluang"}</span>
          </button>
        </div>
      </div>

      {/* Healthy Community Rule Notice */}
      <div className="rounded-2xl border border-blue-200/70 bg-white px-4 py-2.5 flex items-center gap-2.5 text-xs text-slate-600">
        <ShieldCheck size={16} className="shrink-0 text-[#1E40AF]" />
        <span>
          <strong className="text-[#0A192F]">Ruang Skill Legal:</strong> Khusus jasa kreatif, teknis, les privat, dan portofolio mahasiswa. Dilarang mempromosikan joki tugas atau ujian.
        </span>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-2 text-xs font-semibold ${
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

      {/* Search & Filters */}
      <div className="p-2.5 sm:p-3 rounded-2xl bg-white border border-slate-200/85 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "service"
                  ? "Cari jasa desain, web, foto, les privat..."
                  : "Cari magang, KP, part-time, atau instansi..."
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              aria-label="Filter Kampus"
              className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-semibold text-[#0A192F] cursor-pointer"
            >
              <option value="">Semua Lokasi</option>
              {CAMPUS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMineOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                mineOnly
                  ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-[#F5F8FF]"
              }`}
            >
              Milik Saya
            </button>

            <button
              type="button"
              onClick={fetchListings}
              disabled={loading}
              title="Muat ulang"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-slate-600 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setCategory("")}
            className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
              category === ""
                ? "bg-[#0A192F] border-[#0A192F] text-white"
                : "bg-white border-slate-200 text-slate-600 hover:border-blue-300"
            }`}
          >
            Semua
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                category === cat.id
                  ? "bg-[#0A192F] border-[#0A192F] text-white"
                  : "bg-white border-slate-200 text-slate-600 hover:border-blue-300"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Listing Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-white border border-slate-200/80 animate-pulse p-4" />
          ))}
        </div>
      ) : error ? (
        <Card padding="lg" className="border-rose-200 bg-rose-50/70 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={fetchListings}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Muat Ulang
          </button>
        </Card>
      ) : listings.length === 0 ? (
        <Card padding="lg" className="text-center py-12 space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F8FF] text-[#1E40AF]">
            {tab === "service" ? <Store size={22} /> : <Briefcase size={22} />}
          </div>
          <h3 className="text-base font-extrabold text-[#0A192F]">
            {mineOnly
              ? "Kamu belum punya postingan di kategori ini"
              : tab === "service"
              ? "Belum ada jasa mahasiswa yang cocok"
              : "Belum ada info magang atau part-time"}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {tab === "service"
              ? "Jadilah yang pertama menawarkan keahlianmu untuk sesama mahasiswa UNPAM."
              : "Bagikan info magang, KP, atau part-time ramah kuliah supaya teman lain bisa ikut terbantu."}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} />
            <span>{tab === "service" ? "Pasang Jasa Sekarang" : "Posting Peluang"}</span>
          </button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {listings.map((item) => {
            const isOwner = String(item.user_id) === String(user?.id);
            const isService = item.kind === "service";
            const isClosed = item.status === "closed";

            return (
              <div
                key={item.id}
                className={`group rounded-2xl p-1 border shadow-xs hover:shadow-[0_12px_26px_rgba(10,25,47,0.08)] transition-all hover:-translate-y-0.5 flex flex-col ${
                  isService
                    ? "bg-gradient-to-br from-[#F5F8FF] via-white to-[#EFF6FF] border-blue-200/80"
                    : "bg-gradient-to-br from-[#FFFBEB]/85 via-white to-[#F5F8FF] border-amber-200/80"
                } ${isClosed ? "opacity-65" : ""}`}
              >
                <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-4 flex flex-col justify-between flex-1 gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={isService ? "sky" : "amber"} size="sm">
                          <Tag size={10} />
                          <span>{getCategoryLabel(item.category)}</span>
                        </Badge>
                        {isClosed ? (
                          <Badge variant="rose" size="sm">Ditutup</Badge>
                        ) : (
                          <Badge variant="mint" size="sm">Tersedia</Badge>
                        )}
                      </div>
                      {item.price_label && (
                        <span className="text-xs font-extrabold text-[#1E40AF] shrink-0">
                          {item.price_label}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-[#0A192F] leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      {item.company_or_org && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                          <Building2 size={12} className="text-slate-400" />
                          <span>{item.company_or_org}</span>
                        </p>
                      )}
                      {item.description && (
                        <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <StudentAvatar
                          src={item.owner_avatar}
                          name={item.owner_name}
                          seed={item.user_id}
                          size="xs"
                          verified={Boolean(item.owner_verified)}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0A192F] truncate">
                            {item.owner_name}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {[item.owner_faculty_code, item.campus].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 shrink-0">
                        <MapPin size={10} />
                        {item.campus}
                      </span>
                    </div>

                    {isOwner ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleToggleStatus(item)}
                          className="flex-1 py-2 rounded-xl border border-slate-200 bg-[#F5F8FF] hover:bg-blue-100/70 text-xs font-bold text-[#0A192F] cursor-pointer disabled:opacity-50"
                        >
                          {isClosed ? "Buka Kembali" : "Tutup Sementara"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => handleDelete(item)}
                          aria-label="Hapus postingan"
                          className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {item.external_url && (
                          <a
                            href={item.external_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0A192F]"
                          >
                            <ExternalLink size={13} />
                            <span>Detail</span>
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={contactingId === item.id || isClosed}
                          onClick={() => handleContact(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {contactingId === item.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <MessageSquare size={13} />
                          )}
                          <span>{isService ? "Hubungi / Pesan" : "Tanya Info"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Listing Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#0A192F]">
                  {formKind === "service" ? "Pasang Jasa Mahasiswa" : "Posting Info Magang / Part-Time"}
                </h2>
                <p className="text-xs text-slate-500">
                  Khusus skill legal, portofolio, dan peluang kerja ramah mahasiswa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80">
              <button
                type="button"
                onClick={() => {
                  setFormKind("service");
                  setFormCategory("desain");
                }}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  formKind === "service" ? "bg-[#1E40AF] text-white" : "text-slate-600"
                }`}
              >
                Jasa Skill
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormKind("opportunity");
                  setFormCategory("magang");
                }}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  formKind === "opportunity" ? "bg-[#1E40AF] text-white" : "text-slate-600"
                }`}
              >
                Magang / Part-Time
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1">
                  Judul {formKind === "service" ? "Jasa" : "Lowongan / Info"}
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={
                    formKind === "service"
                      ? "Contoh: Jasa Desain Poster & Feed Instagram"
                      : "Contoh: Magang Frontend Developer (Remote)"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">Kategori</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-xs font-semibold text-[#0A192F]"
                  >
                    {(formKind === "service" ? SERVICE_CATEGORIES : OPPORTUNITY_CATEGORIES).map(
                      (c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">Lokasi / Mode</label>
                  <select
                    value={formCampus}
                    onChange={(e) => setFormCampus(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-xs font-semibold text-[#0A192F]"
                  >
                    {CAMPUS_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0A192F] mb-1">
                    {formKind === "service" ? "Estimasi Harga (opsional)" : "Uang Saku / Gaji (opsional)"}
                  </label>
                  <input
                    type="text"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder={formKind === "service" ? "Mulai Rp 50rb / Nego" : "Paid / Unpaid"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F]"
                  />
                </div>

                {formKind === "opportunity" && (
                  <div>
                    <label className="block text-xs font-bold text-[#0A192F] mb-1">
                      Instansi / Perusahaan
                    </label>
                    <input
                      type="text"
                      value={formOrg}
                      onChange={(e) => setFormOrg(e.target.value)}
                      placeholder="Nama perusahaan / UMKM"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Jelaskan hasil yang didapat, estimasi waktu, atau syarat singkat..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1">
                  Link Portofolio / Daftar (opsional)
                </label>
                <input
                  type="text"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-base sm:text-xs font-medium text-[#0A192F]"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-rose-600">{formError}</p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                <span>Publikasikan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
