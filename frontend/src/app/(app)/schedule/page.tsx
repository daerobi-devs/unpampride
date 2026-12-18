"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Star,
  Users,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { api, ApiError } from "@/lib/api";
import type { SessionStatus, StudySessionItem } from "@/lib/types";

const REVIEW_TAG_OPTIONS = [
  "Penjelasannya enak",
  "Tepat waktu",
  "Komunikatif",
  "Siap materi",
  "Sangat membantu",
  "Kolaboratif",
];

function formatDateBadge(iso: string): { day: string; month: string; weekday: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { day: "--", month: "---", weekday: "-", time: "--:--" };
  }
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: d.toLocaleDateString("id-ID", { month: "short" }).toUpperCase(),
    weekday: d.toLocaleDateString("id-ID", { weekday: "long" }),
    time: d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
  };
}

function getStatusBadge(status: SessionStatus) {
  switch (status) {
    case "scheduled":
      return <Badge variant="sky">Terjadwal</Badge>;
    case "rescheduled":
      return <Badge variant="amber">Dijadwal Ulang</Badge>;
    case "completed":
      return <Badge variant="mint">Selesai</Badge>;
    case "cancelled":
      return <Badge variant="rose">Dibatalkan</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
}

export default function SchedulePage() {
  const [upcoming, setUpcoming] = useState<StudySessionItem[]>([]);
  const [past, setPast] = useState<StudySessionItem[]>([]);
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Graceful Cancel / Reschedule Modal
  const [cancelSession, setCancelSession] = useState<StudySessionItem | null>(null);
  const [cancelMode, setCancelMode] = useState<"cancelled" | "rescheduled">("cancelled");
  const [cancelReason, setCancelReason] = useState("");
  const [newDateTime, setNewDateTime] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Peer-Review Modal
  const [reviewSession, setReviewSession] = useState<StudySessionItem | null>(null);
  const [revieweeId, setRevieweeId] = useState<string>("");
  const [rating, setRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(["Komunikatif", "Tepat waktu"]);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getSessions();
      if (Array.isArray(res)) {
        const now = Date.now();
        const up = res.filter(
          (s) =>
            new Date(s.scheduled_at).getTime() >= now &&
            (s.status === "scheduled" || s.status === "rescheduled")
        );
        const pa = res.filter((s) => !up.includes(s));
        setUpcoming(up);
        setPast(pa);
      } else {
        setUpcoming(res.upcoming || []);
        setPast(res.past || []);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal memuat jadwal sesi kolaborasi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const displayedSessions = useMemo(
    () => (activeTab === "upcoming" ? upcoming : past),
    [activeTab, upcoming, past]
  );

  const openCancelModal = (session: StudySessionItem) => {
    setCancelSession(session);
    setCancelMode("cancelled");
    setCancelReason("");
    const d = new Date(session.scheduled_at);
    d.setDate(d.getDate() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    setNewDateTime(
      Number.isNaN(d.getTime())
        ? ""
        : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
    );
  };

  const handleSubmitStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelSession) return;
    setUpdatingStatus(true);
    setToast(null);
    try {
      await api.updateSessionStatus(cancelSession.id, {
        status: cancelMode,
        reason: cancelReason.trim(),
        scheduled_at:
          cancelMode === "rescheduled" && newDateTime
            ? new Date(newDateTime).toISOString()
            : undefined,
      });
      setCancelSession(null);
      setToast({
        type: "success",
        text:
          cancelMode === "rescheduled"
            ? "Jadwal sesi berhasil diperbarui dan pemberitahuan dikirim ke ruang chat."
            : "Sesi dibatalkan secara sopan. Alasanmu telah disampaikan ke ruang chat.",
      });
      loadSessions();
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal memperbarui status sesi.",
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMarkComplete = async (session: StudySessionItem) => {
    setToast(null);
    try {
      await api.updateSessionStatus(session.id, { status: "completed" });
      setToast({
        type: "success",
        text: `Sesi "${session.title}" ditandai selesai. Kamu sekarang bisa memberi Peer-Review.`,
      });
      await loadSessions();
      setActiveTab("past");
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal menandai sesi selesai.",
      });
    }
  };

  const openReviewModal = (session: StudySessionItem) => {
    const members = session.members || [];
    setReviewSession(session);
    setRevieweeId(members[0] ? String(members[0].user_id) : "");
    setRating(5);
    setSelectedTags(["Komunikatif", "Tepat waktu"]);
    setReviewComment("");
  };

  const toggleReviewTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewSession || !revieweeId) return;
    setSubmittingReview(true);
    setToast(null);
    try {
      await api.submitPeerReview(reviewSession.id, {
        reviewee_id: revieweeId,
        rating,
        tags: selectedTags,
        comment: reviewComment.trim(),
      });
      setReviewSession(null);
      setToast({
        type: "success",
        text: "Peer-Review berhasil dikirim dan meningkatkan skor trust rekan kolaborasimu.",
      });
      loadSessions();
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof ApiError ? err.detail : "Gagal mengirim Peer-Review.",
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-blue-200/80 text-xs font-bold text-[#1E40AF] mb-2">
            <Calendar size={13} />
            <span>Anti-Ghosting Scheduler & Peer-Review</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Jadwal Sesi Kolaborasi
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pantau seluruh jadwal Google Meet dan titik ketemu kampus UNPAM, ajukan reschedule sopan, dan beri ulasan pasca-sesi.
          </p>
        </div>

        <Link
          href="/messages"
          className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors"
        >
          <MessageSquare size={15} />
          <span>Buat Jadwal via Chat</span>
        </Link>
      </div>

      {/* Tabs + Counters */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("upcoming")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-2 ${
              activeTab === "upcoming"
                ? "bg-[#1E40AF] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0A192F]"
            }`}
          >
            <span>Sesi Mendatang</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === "upcoming"
                  ? "bg-white/20 text-white"
                  : "bg-[#F5F8FF] text-[#1E40AF]"
              }`}
            >
              {upcoming.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("past")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-2 ${
              activeTab === "past"
                ? "bg-[#1E40AF] text-white shadow-xs"
                : "text-slate-600 hover:text-[#0A192F]"
            }`}
          >
            <span>Riwayat & Peer-Review</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                activeTab === "past"
                  ? "bg-white/20 text-white"
                  : "bg-[#F5F8FF] text-slate-600"
              }`}
            >
              {past.length}
            </span>
          </button>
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

      {/* Sessions List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} padding="md" className="animate-pulse flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-slate-200 shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-56 bg-slate-200 rounded" />
                <div className="h-3 w-72 bg-slate-100 rounded" />
              </div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card padding="lg" className="border-rose-200 bg-rose-50/70 text-center space-y-3">
          <p className="text-sm font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadSessions}
            className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
          >
            Muat Ulang
          </button>
        </Card>
      ) : displayedSessions.length === 0 ? (
        <Card padding="lg" className="text-center py-10">
          <div className="flex flex-col items-center max-w-md mx-auto">
            <PrideMascot size="md" mood="study" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {activeTab === "upcoming"
                ? "Belum Ada Sesi Mendatang"
                : "Belum Ada Riwayat Sesi"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              Buka salah satu ruang Study Pod, Project Tim, atau Direct Chat di Messages lalu klik tombol &ldquo;Jadwalkan Sesi&rdquo;.
            </p>
            <Link
              href="/messages"
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold"
            >
              <MessageSquare size={14} />
              <span>Buka Messages</span>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {displayedSessions.map((session) => {
            const dt = formatDateBadge(session.scheduled_at);
            const isGmeet = session.meeting_type === "gmeet";
            const isLink =
              session.meeting_location.startsWith("http://") ||
              session.meeting_location.startsWith("https://");
            const canCancel = session.status === "scheduled" || session.status === "rescheduled";
            const peers = session.members || [];
            const canReview =
              (session.status === "completed" || activeTab === "past") &&
              session.status !== "cancelled" &&
              peers.length > 0;

            return (
              <Card key={String(session.id)} hoverable padding="md">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    {/* Calendar Date Block */}
                    <div className="w-16 h-16 rounded-2xl bg-[#F5F8FF] border border-blue-200/80 flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-extrabold text-[#1E40AF] tracking-wider">
                        {dt.month}
                      </span>
                      <span className="text-2xl font-extrabold text-[#0A192F] leading-none mt-0.5">
                        {dt.day}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold text-[#0A192F]">{session.title}</h3>
                        {getStatusBadge(session.status)}
                        {session.has_reviewed && (
                          <Badge variant="gold" size="sm">
                            <Star size={10} className="fill-[#FFB800] text-[#E5A93B]" />
                            <span>Sudah Direview</span>
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Clock size={13} className="text-[#1E40AF]" />
                          {dt.weekday}, {dt.time} WIB ({session.duration_mins} menit)
                        </span>
                        {session.room_title && (
                          <span className="inline-flex items-center gap-1.5">
                            <Users size={13} className="text-slate-400" />
                            {session.room_title}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        {isGmeet ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-[#1E40AF] font-semibold">
                            <Video size={13} />
                            <span className="truncate max-w-[260px]">
                              {session.meeting_location}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-[#92610A] font-semibold">
                            <MapPin size={13} className="text-[#E5A93B]" />
                            <span>{session.meeting_location}</span>
                          </span>
                        )}
                      </div>

                      {session.cancel_reason && (
                        <p className="text-xs text-rose-700 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-100">
                          Catatan pembatalan/reschedule: {session.cancel_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end">
                    {isGmeet && isLink && canCancel && (
                      <a
                        href={session.meeting_location}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <Video size={14} />
                        <span>Join Google Meet</span>
                        <ExternalLink size={12} />
                      </a>
                    )}

                    <Link
                      href={`/messages?room=${encodeURIComponent(String(session.room_id))}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F8FF] hover:bg-blue-100/70 border border-blue-200 text-[#1E40AF] text-xs font-bold transition-colors"
                    >
                      <MessageSquare size={14} />
                      <span>Chat</span>
                    </Link>

                    {canCancel && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleMarkComplete(session)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Check size={14} />
                          <span>Selesai</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openCancelModal(session)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <CalendarClock size={14} />
                          <span>Tunda / Berhalangan</span>
                        </button>
                      </>
                    )}

                    {canReview && !session.has_reviewed && (
                      <button
                        type="button"
                        onClick={() => openReviewModal(session)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFB800] hover:bg-[#E5A93B] text-[#0A192F] text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                      >
                        <Star size={14} className="fill-[#0A192F]" />
                        <span>Beri Peer-Review</span>
                      </button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Graceful Cancel / Reschedule Modal */}
      <Modal
        open={Boolean(cancelSession)}
        onClose={() => setCancelSession(null)}
        title="Tunda atau Berhalangan Hadir"
        description="Hindari ghosting. Sampaikan alasan sopan agar partner belajarmu tahu kabar terbaru."
        size="md"
      >
        {cancelSession && (
          <form onSubmit={handleSubmitStatusChange} className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancelMode("rescheduled")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  cancelMode === "rescheduled"
                    ? "bg-blue-50 border-[#1E40AF] ring-1 ring-[#1E40AF]"
                    : "bg-white border-slate-200 hover:bg-[#F5F8FF]"
                }`}
              >
                <CalendarClock size={16} className="text-[#1E40AF] mb-1" />
                <div className="text-xs font-bold text-[#0A192F]">Ajukan Jadwal Ulang</div>
                <div className="text-[11px] text-slate-500">Pindahkan ke jam baru</div>
              </button>

              <button
                type="button"
                onClick={() => setCancelMode("cancelled")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  cancelMode === "cancelled"
                    ? "bg-rose-50 border-rose-500 ring-1 ring-rose-500"
                    : "bg-white border-slate-200 hover:bg-[#F5F8FF]"
                }`}
              >
                <XCircle size={16} className="text-rose-600 mb-1" />
                <div className="text-xs font-bold text-[#0A192F]">Berhalangan / Batal</div>
                <div className="text-[11px] text-slate-500">Batalkan sesi ini</div>
              </button>
            </div>

            {cancelMode === "rescheduled" && (
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Usulan Waktu Baru
                </label>
                <input
                  type="datetime-local"
                  value={newDateTime}
                  onChange={(e) => setNewDateTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-sm text-[#0A192F]"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Alasan Singkat
              </label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Contoh: Ada kelas pengganti mendadak di Kampus Viktor, mohon izin geser ke besok sore."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-sm text-[#0A192F]"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setCancelSession(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={updatingStatus || !cancelReason.trim()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer ${
                  cancelMode === "rescheduled"
                    ? "bg-[#1E40AF] hover:bg-[#2563EB]"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {updatingStatus && <Loader2 size={14} className="animate-spin" />}
                <span>
                  {cancelMode === "rescheduled" ? "Simpan Jadwal Baru" : "Konfirmasi Berhalangan"}
                </span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Peer-Review Modal */}
      <Modal
        open={Boolean(reviewSession)}
        onClose={() => setReviewSession(null)}
        title="Beri Peer-Review Pasca-Sesi"
        description="Ulasanmu membantu membangun ekosistem kolaborasi terpercaya dan masuk ke skor Trust matchmaking."
        size="md"
      >
        {reviewSession && (
          <form onSubmit={handleSubmitReview} className="space-y-4">
            {(reviewSession.members || []).length > 0 && (
              <div>
                <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Pilih Rekan yang Direview
                </label>
                <div className="space-y-1.5">
                  {(reviewSession.members || []).map((peer) => {
                    const active = revieweeId === String(peer.user_id);
                    return (
                      <button
                        key={String(peer.user_id)}
                        type="button"
                        onClick={() => setRevieweeId(String(peer.user_id))}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                          active
                            ? "bg-blue-50 border-[#1E40AF] ring-1 ring-[#1E40AF]"
                            : "bg-white border-slate-200 hover:bg-[#F5F8FF]"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#0A192F]">
                              {peer.full_name}
                            </span>
                            <VerifiedBadge verified={Boolean(peer.is_verified)} showLabel={false} />
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {[peer.faculty_code, peer.major_name].filter(Boolean).join(" - ") ||
                              peer.role_label ||
                              "Anggota"}
                          </p>
                        </div>
                        {active && <Check size={15} className="text-[#1E40AF]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-2">
                Rating Kolaborasi ({rating}/5)
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    aria-label={`Beri ${starVal} bintang`}
                    className="p-1.5 rounded-xl hover:bg-amber-50 transition-transform hover:scale-110 cursor-pointer"
                  >
                    <Star
                      size={28}
                      className={
                        starVal <= rating
                          ? "text-[#FFB800] fill-[#FFB800]"
                          : "text-slate-300"
                      }
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-2">
                Tag Apresiasi
              </label>
              <div className="flex flex-wrap gap-1.5">
                {REVIEW_TAG_OPTIONS.map((tag) => {
                  const picked = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleReviewTag(tag)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                        picked
                          ? "bg-[#FFB800]/20 border-[#FFB800] text-[#784F00]"
                          : "bg-white border-slate-200 text-slate-600 hover:bg-[#F5F8FF]"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Komentar Singkat (Opsional)
              </label>
              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Ceritakan pengalaman belajar atau kerja tim bareng..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-sm text-[#0A192F]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReviewSession(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingReview || !revieweeId}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {submittingReview && <Loader2 size={14} className="animate-spin" />}
                <span>Kirim Peer-Review</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
