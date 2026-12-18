"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Clock, Loader2, MapPin, Video } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/api";
import type { MeetingType, StudySessionItem } from "@/lib/types";

const CAMPUS_SPOT_PRESETS = [
  "Perpus Viktor Lt. 2",
  "Kantin Kampus Pusat",
  "Ruang Diskusi Witana Harja",
  "Gazebo Kampus Serang",
  "Co-Working Area Viktor",
];

const DURATION_OPTIONS = [30, 45, 60, 90, 120];

function getDefaultDateTimeLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(16, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface SessionModalProps {
  open: boolean;
  onClose: () => void;
  roomId: number | string;
  roomTitle?: string;
  onCreated?: (session: StudySessionItem) => void;
}

export function SessionModal({
  open,
  onClose,
  roomId,
  roomTitle,
  onCreated,
}: SessionModalProps) {
  const defaultDt = useMemo(() => getDefaultDateTimeLocal(), []);
  const [title, setTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState(defaultDt);
  const [durationMins, setDurationMins] = useState<number>(45);
  const [meetingType, setMeetingType] = useState<MeetingType>("gmeet");
  const [meetingLocation, setMeetingLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Judul sesi wajib diisi.");
      return;
    }
    if (!scheduledAt) {
      setError("Tanggal dan jam sesi wajib dipilih.");
      return;
    }
    if (!meetingLocation.trim()) {
      setError(
        meetingType === "gmeet"
          ? "Masukkan tautan Google Meet / Zoom / Discord."
          : "Masukkan lokasi titik ketemu di kampus UNPAM."
      );
      return;
    }

    setSubmitting(true);
    try {
      const isoString = new Date(scheduledAt).toISOString();
      const created = await api.createSession(roomId, {
        title: title.trim(),
        scheduled_at: isoString,
        duration_mins: durationMins,
        meeting_type: meetingType,
        meeting_location: meetingLocation.trim(),
      });
      setTitle("");
      setMeetingLocation("");
      onCreated?.(created);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal menjadwalkan sesi. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Jadwalkan Sesi Kolaborasi"
      description={
        roomTitle
          ? `Kartu jadwal akan langsung dikirim ke ruang "${roomTitle}" dan muncul di halaman Schedule.`
          : "Tentukan waktu dan lokasi diskusi online atau di area kampus UNPAM."
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
            Judul Sesi
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Bedah Soal Statistika Bab 4 atau Sprint UI/UX"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25 focus:border-[#1E40AF]"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} className="text-[#1E40AF]" />
                Tanggal & Waktu
              </span>
            </label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25 focus:border-[#1E40AF]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} className="text-[#1E40AF]" />
                Durasi Sesi
              </span>
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMins(mins)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    durationMins === mins
                      ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                      : "bg-white border-slate-200 text-slate-600 hover:border-[#1E40AF]/40"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
            Mode Pertemuan
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMeetingType("gmeet");
                setMeetingLocation("");
              }}
              className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                meetingType === "gmeet"
                  ? "bg-blue-50/90 border-[#1E40AF] text-[#0A192F] ring-1 ring-[#1E40AF]"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-[#F5F8FF]"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  meetingType === "gmeet"
                    ? "bg-[#1E40AF] text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <Video size={17} />
              </div>
              <div>
                <div className="text-xs font-bold">Google Meet / Online</div>
                <div className="text-[11px] text-slate-500">Tautan video call</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setMeetingType("campus");
                setMeetingLocation("");
              }}
              className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                meetingType === "campus"
                  ? "bg-blue-50/90 border-[#1E40AF] text-[#0A192F] ring-1 ring-[#1E40AF]"
                  : "bg-white border-slate-200 text-slate-600 hover:bg-[#F5F8FF]"
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  meetingType === "campus"
                    ? "bg-[#1E40AF] text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                <MapPin size={17} />
              </div>
              <div>
                <div className="text-xs font-bold">Titik Kampus UNPAM</div>
                <div className="text-[11px] text-slate-500">Perpus / Gazebo / Kantin</div>
              </div>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
            {meetingType === "gmeet" ? "Tautan Google Meet / Online" : "Titik Ketemu Kampus"}
          </label>
          <input
            type="text"
            value={meetingLocation}
            onChange={(e) => setMeetingLocation(e.target.value)}
            placeholder={
              meetingType === "gmeet"
                ? "https://meet.google.com/abc-defg-hij"
                : "Contoh: Perpus Viktor Lt. 2"
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF]/60 border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/25 focus:border-[#1E40AF]"
            required
          />

          {meetingType === "campus" && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CAMPUS_SPOT_PRESETS.map((spot) => (
                <button
                  key={spot}
                  type="button"
                  onClick={() => setMeetingLocation(spot)}
                  className="px-2.5 py-1 rounded-full bg-[#F5F8FF] hover:bg-blue-100/80 border border-blue-200/70 text-[11px] font-semibold text-[#1E40AF] transition-colors cursor-pointer"
                >
                  {spot}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            <span>Simpan & Kirim Jadwal</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
