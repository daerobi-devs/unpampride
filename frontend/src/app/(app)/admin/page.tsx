"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Eye,
  Flag,
  GraduationCap,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError, buildPublicMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AdminAnalytics, ReportItem, VerificationRequestItem } from "@/lib/types";

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "mitra_admin";

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [verifications, setVerifications] = useState<VerificationRequestItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // KTM Preview & Review Modal
  const [previewReq, setPreviewReq] = useState<VerificationRequestItem | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [ana, ver, rep] = await Promise.all([
        api.getAdminAnalytics(),
        api.getAdminVerifications(),
        api.getAdminReports(),
      ]);
      setAnalytics(ana);
      setVerifications(Array.isArray(ver) ? ver : ver.verifications || []);
      setReports(Array.isArray(rep) ? rep : rep.reports || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal memuat data monitoring Mitra Admin.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleReviewKtm = async (
    req: VerificationRequestItem,
    action: "approve" | "reject"
  ) => {
    setReviewingId(String(req.id));
    setToast(null);
    try {
      await api.reviewAdminVerification(req.id, action, reviewNote.trim() || undefined);
      setPreviewReq(null);
      setReviewNote("");
      setToast({
        type: "success",
        text:
          action === "approve"
            ? `Verifikasi ${req.full_name || "mahasiswa"} disetujui & foto KTM otomatis dihapus dari server S3.`
            : `Pengajuan KTM ${req.full_name || "mahasiswa"} ditolak & foto KTM otomatis dihapus dari server S3.`,
      });
      loadAdminData();
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memproses verifikasi KTM.",
      });
    } finally {
      setReviewingId(null);
    }
  };

  const handleUpdateReport = async (
    report: ReportItem,
    status: "resolved" | "dismissed"
  ) => {
    setUpdatingReportId(String(report.id));
    setToast(null);
    try {
      await api.updateAdminReport(report.id, status);
      setReports((prev) =>
        prev.map((r) => (String(r.id) === String(report.id) ? { ...r, status } : r))
      );
      setToast({
        type: "success",
        text:
          status === "resolved"
            ? "Laporan ditandai selesai ditindaklanjuti (Resolved)."
            : "Laporan diarsipkan (Dismissed).",
      });
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memperbarui status laporan.",
      });
    } finally {
      setUpdatingReportId(null);
    }
  };

  const topTopicsMax = useMemo(() => {
    const counts = (analytics?.top_topics || []).map((t) => t.count);
    return Math.max(1, ...counts);
  }, [analytics]);

  const facultyMax = useMemo(() => {
    const counts = (analytics?.students_by_faculty || []).map((f) => f.count);
    return Math.max(1, ...counts);
  }, [analytics]);

  const pendingVerifications = useMemo(
    () => verifications.filter((v) => v.status === "pending"),
    [verifications]
  );

  // Non-admin guard
  if (!isAdmin) {
    return (
      <Card padding="lg" className="max-w-xl mx-auto mt-8 text-center py-12">
        <div className="flex flex-col items-center">
          <PrideMascot size="md" mood="study" />
          <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-[#92610A]">
            <Lock size={13} />
            <span>Akses Terbatas - Mitra & Admin UNPAM PRIDE</span>
          </div>
          <h1 className="text-xl font-extrabold text-[#0A192F] mt-3">
            Halaman Khusus Mitra & Administrator
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-md">
            Dashboard monitoring statistik topik, antrean verifikasi KTM, dan moderasi laporan hanya dapat diakses oleh akun berstatus <code className="font-bold text-[#1E40AF]">mitra_admin</code>.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/discover"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold"
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Discover</span>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-200 text-xs font-bold text-[#92610A] mb-2">
            <ShieldCheck size={13} className="text-[#E5A93B]" />
            <span>Mitra & Admin Monitoring Dashboard</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Monitoring Ekosistem UNPAM PRIDE
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Statistik keterlibatan mahasiswa lintas 10 fakultas, antrean verifikasi KTM auto-delete, dan moderasi keamanan.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          disabled={loading}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-xs font-bold text-[#0A192F] shadow-xs cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? "animate-spin text-[#1E40AF]" : "text-[#1E40AF]"} />
          <span>Segarkan Data</span>
        </button>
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

      {error && (
        <Card padding="md" className="border-rose-200 bg-rose-50/70 flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-rose-800">{error}</span>
          <button
            type="button"
            onClick={loadAdminData}
            className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Coba Lagi
          </button>
        </Card>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Mahasiswa",
            value: analytics?.total_students ?? 0,
            sub: "Akun mahasiswa aktif",
            icon: Users,
            tone: "bg-sky-50 text-[#1E40AF] border-sky-200/80",
          },
          {
            label: "Verified UNPAM",
            value: analytics?.verified_students ?? 0,
            sub: "Terverifikasi via KTM",
            icon: ShieldCheck,
            tone: "bg-amber-50 text-[#92610A] border-amber-200/80",
          },
          {
            label: "Study Pods & Proyek Aktif",
            value: analytics?.active_pods_and_projects ?? 0,
            sub: "Ruang kolaborasi terbuka",
            icon: BookOpen,
            tone: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
          },
          {
            label: "Total Sesi Kolaborasi",
            value: analytics?.total_sessions ?? 0,
            sub: "Online Meet & Kampus",
            icon: CalendarCheck,
            tone: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} padding="md" className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{kpi.label}</span>
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${kpi.tone}`}>
                  <Icon size={17} />
                </div>
              </div>
              <div>
                <div className="text-3xl font-extrabold text-[#0A192F] tracking-tight">
                  {loading ? "-" : kpi.value}
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-0.5">{kpi.sub}</div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Visual Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Topik Paling Banyak Dicari */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 size={17} className="text-[#1E40AF]" />
              <h2 className="text-base font-extrabold text-[#0A192F]">
                Topik Paling Banyak Dicari
              </h2>
            </div>
            <Badge variant="sky" size="sm">
              Top {(analytics?.top_topics || []).length}
            </Badge>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-8 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (analytics?.top_topics || []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Belum ada data topik tercatat.</p>
          ) : (
            <div className="space-y-3">
              {(analytics?.top_topics || []).slice(0, 8).map((item, idx) => {
                const widthPct = Math.max(8, Math.round((item.count / topTopicsMax) * 100));
                return (
                  <div key={`${item.name}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0A192F] truncate pr-2">{item.name}</span>
                      <span className="font-extrabold text-[#1E40AF] shrink-0">
                        {item.count} minat
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F5F8FF] border border-blue-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0 ? "bg-[#FFB800]" : "bg-[#1E40AF]"
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Distribusi Mahasiswa per Fakultas */}
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <GraduationCap size={17} className="text-[#1E40AF]" />
              <h2 className="text-base font-extrabold text-[#0A192F]">
                Distribusi Mahasiswa per Fakultas
              </h2>
            </div>
            <Badge variant="indigo" size="sm">
              10 Fakultas UNPAM
            </Badge>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-8 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (analytics?.students_by_faculty || []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Belum ada data distribusi fakultas.
            </p>
          ) : (
            <div className="space-y-3">
              {(analytics?.students_by_faculty || []).map((fac) => {
                const widthPct =
                  fac.count > 0 ? Math.max(8, Math.round((fac.count / facultyMax) * 100)) : 2;
                return (
                  <div key={fac.faculty_code} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-[#0A192F] truncate">
                        <span className="text-[#1E40AF]">{fac.faculty_code}</span> -{" "}
                        {fac.faculty_name}
                      </span>
                      <span className="font-extrabold text-[#0A192F] shrink-0">
                        {fac.count} mhs
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#F5F8FF] border border-slate-200/70 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1E40AF] to-[#3B82F6] transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Antrean Verifikasi KTM */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#E5A93B]" />
            <div>
              <h2 className="text-base font-extrabold text-[#0A192F]">
                Antrean Verifikasi KTM ({pendingVerifications.length} Menunggu)
              </h2>
              <p className="text-xs text-slate-500">
                Begitu disetujui atau ditolak, file bukti KTM otomatis dihapus permanen dari S3 bucket.
              </p>
            </div>
          </div>
          <Badge variant="gold" size="sm">
            Privasi Auto-Delete S3 Aktif
          </Badge>
        </div>

        {loading ? (
          <div className="py-8 flex justify-center">
            <Loader2 size={20} className="animate-spin text-[#1E40AF]" />
          </div>
        ) : verifications.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Belum ada pengajuan verifikasi KTM yang masuk.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 px-3">Mahasiswa</th>
                  <th className="py-2.5 px-3">NIM & Prodi</th>
                  <th className="py-2.5 px-3">Kampus</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {verifications.map((req) => {
                  const busy = reviewingId === String(req.id);
                  return (
                    <tr key={String(req.id)} className="hover:bg-[#F5F8FF]/60">
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#0A192F]">
                          {req.full_name || "Mahasiswa UNPAM"}
                        </div>
                        <div className="text-[11px] text-slate-500">{req.email || "-"}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#0A192F]">{req.nim || "-"}</div>
                        <div className="text-[11px] text-slate-500">
                          {[req.faculty_code, req.major_name].filter(Boolean).join(" - ") || "-"}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-medium">
                        {req.campus || "-"}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            req.status === "approved"
                              ? "mint"
                              : req.status === "rejected"
                              ? "rose"
                              : "amber"
                          }
                          size="sm"
                        >
                          {req.status === "approved"
                            ? "Disetujui"
                            : req.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {req.status === "pending" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewReq(req);
                                setReviewNote("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F5F8FF] hover:bg-blue-100 border border-blue-200 text-[#1E40AF] font-bold cursor-pointer"
                            >
                              <Eye size={13} />
                              <span>Tinjau KTM</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReviewKtm(req, "approve")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Check size={13} />
                              <span>Setujui</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                            <Trash2 size={11} />
                            <span>KTM dihapus dari S3</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Moderasi Laporan */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-rose-600" />
            <div>
              <h2 className="text-base font-extrabold text-[#0A192F]">
                Moderasi Laporan Keamanan ({reports.filter((r) => r.status === "open").length} Terbuka)
              </h2>
              <p className="text-xs text-slate-500">
                Tinjau laporan spam, perilaku tidak pantas, atau pelanggaran privasi di dalam platform.
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-8 flex justify-center">
            <Loader2 size={20} className="animate-spin text-[#1E40AF]" />
          </div>
        ) : reports.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Tidak ada laporan masuk. Komunitas UNPAM PRIDE dalam kondisi kondusif.
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => {
              const busy = updatingReportId === String(rep.id);
              const isOpen =
                rep.status === "open" || rep.status === "reviewing" || rep.status === "reviewed";
              return (
                <div
                  key={String(rep.id)}
                  className="p-4 rounded-2xl bg-[#F5F8FF] border border-slate-200/80 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Flag size={13} className="text-rose-600 shrink-0" />
                      <span className="text-xs font-extrabold text-[#0A192F]">
                        Pelapor: {rep.reporter_name || "Mahasiswa UNPAM"}
                      </span>
                      {rep.target_user_name && (
                        <Badge variant="rose" size="sm">
                          Target: {rep.target_user_name}
                        </Badge>
                      )}
                      {rep.room_title && (
                        <Badge variant="sky" size="sm">
                          Ruang: {rep.room_title}
                        </Badge>
                      )}
                      <Badge
                        variant={
                          rep.status === "resolved"
                            ? "mint"
                            : rep.status === "dismissed"
                            ? "neutral"
                            : "amber"
                        }
                        size="sm"
                      >
                        {rep.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{rep.reason}</p>
                  </div>

                  {isOpen && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdateReport(rep, "dismissed")}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer disabled:opacity-50"
                      >
                        Abaikan (Dismiss)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleUpdateReport(rep, "resolved")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                        <span>Selesaikan (Resolve)</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* KTM Preview & Review Modal */}
      <Modal
        open={Boolean(previewReq)}
        onClose={() => setPreviewReq(null)}
        title="Tinjau Bukti KTM Mahasiswa"
        description="Setelah kamu klik Setujui atau Tolak, file KTM otomatis dihapus permanen dari penyimpanan S3."
        size="md"
      >
        {previewReq && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F5F8FF] border border-blue-100 text-xs space-y-1">
              <div className="font-extrabold text-[#0A192F] text-sm">
                {previewReq.full_name || "Mahasiswa UNPAM"}
              </div>
              <div className="text-slate-600">
                NIM: <strong>{previewReq.nim || "-"}</strong> |{" "}
                {[previewReq.faculty_code, previewReq.major_name, previewReq.campus]
                  .filter(Boolean)
                  .join(" - ")}
              </div>
            </div>

            {previewReq.evidence_url || previewReq.evidence_path ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    previewReq.evidence_url ||
                    buildPublicMediaUrl(previewReq.evidence_path, { width: 900, quality: 85 }) ||
                    ""
                  }
                  alt="Foto KTM Mahasiswa"
                  className="max-h-72 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                Pratinjau gambar tidak tersedia atau sudah dihapus dari server.
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Catatan Review (Opsional)
              </label>
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Contoh: NIM dan nama sesuai KTM aktif"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-xs text-[#0A192F]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={reviewingId === String(previewReq.id)}
                onClick={() => handleReviewKtm(previewReq, "reject")}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Tolak & Hapus KTM
              </button>
              <button
                type="button"
                disabled={reviewingId === String(previewReq.id)}
                onClick={() => handleReviewKtm(previewReq, "approve")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {reviewingId === String(previewReq.id) ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Check size={13} />
                )}
                <span>Setujui & Hapus KTM</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
