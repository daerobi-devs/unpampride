"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Send, Trash2, X } from "lucide-react";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface NoteItem {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  expires_at: string;
  full_name: string;
  avatar_path?: string | null;
  campus?: string | null;
  is_verified?: boolean;
  faculty_code?: string | null;
  major_name?: string | null;
}

export function ChatNotesStrip() {
  const { user } = useAuth();
  const router = useRouter();
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [myNoteModalOpen, setMyNoteModalOpen] = useState(false);
  const [draftNote, setDraftNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const [replyTarget, setReplyTarget] = useState<NoteItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const res = await api.getNotes();
      setNotes(res.notes || []);
    } catch {
      // Non-blocking strip
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const myNote = notes.find((n) => String(n.user_id) === String(user?.id)) || null;
  const otherNotes = notes.filter((n) => String(n.user_id) !== String(user?.id));

  const openMyNoteEditor = () => {
    setDraftNote(myNote?.content || "");
    setNoteError(null);
    setMyNoteModalOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftNote.trim();
    if (!clean) {
      setNoteError("Tulis catatan singkat terlebih dahulu.");
      return;
    }
    setSavingNote(true);
    setNoteError(null);
    try {
      await api.upsertMyNote(clean);
      setMyNoteModalOpen(false);
      await loadNotes();
    } catch (err) {
      setNoteError(err instanceof ApiError ? err.detail : "Gagal menyimpan catatan.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async () => {
    setSavingNote(true);
    try {
      await api.deleteMyNote();
      setMyNoteModalOpen(false);
      setDraftNote("");
      await loadNotes();
    } catch {
      // ignore
    } finally {
      setSavingNote(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await api.replyToNote(replyTarget.user_id, replyText.trim());
      setReplyTarget(null);
      setReplyText("");
      router.push(`/messages?room=${encodeURIComponent(res.room_id)}`);
    } catch (err) {
      setNoteError(err instanceof ApiError ? err.detail : "Gagal mengirim balasan.");
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <>
      <div className="border-b border-slate-100 bg-[#F5F8FF]/55 px-3 py-2.5">
        <div className="flex items-start gap-3 overflow-x-auto pb-1 no-scrollbar">
          {/* Current user's Note bubble */}
          <button
            type="button"
            onClick={openMyNoteEditor}
            className="group relative flex w-16 shrink-0 flex-col items-center pt-5 text-center cursor-pointer"
          >
            <span
              className={`absolute top-0 left-1/2 -translate-x-1/2 max-w-[74px] truncate rounded-xl border px-2 py-0.5 text-[9.5px] font-bold shadow-2xs transition-transform group-hover:-translate-y-0.5 ${
                myNote
                  ? "border-blue-200 bg-white text-[#0A192F]"
                  : "border-dashed border-slate-300 bg-white text-slate-400"
              }`}
            >
              {myNote ? myNote.content : "Catatan"}
            </span>
            <div className="relative">
              <StudentAvatar
                src={user?.avatar_url || user?.avatar_path}
                name={user?.full_name}
                seed={user?.id}
                size="md"
                rounded="full"
              />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-white bg-[#1E40AF] text-white">
                <Plus size={10} strokeWidth={3} />
              </span>
            </div>
            <span className="mt-1 w-full truncate text-[10px] font-bold text-[#0A192F]">
              Kamu
            </span>
          </button>

          {/* Classmates' Active 24h Notes */}
          {otherNotes.map((note) => {
            const firstName = (note.full_name || "Teman").split(" ")[0];
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => {
                  setReplyTarget(note);
                  setReplyText("");
                  setNoteError(null);
                }}
                className="group relative flex w-16 shrink-0 flex-col items-center pt-5 text-center cursor-pointer"
              >
                <span className="absolute top-0 left-1/2 -translate-x-1/2 max-w-[76px] truncate rounded-xl border border-slate-200/90 bg-white px-2 py-0.5 text-[9.5px] font-semibold text-[#0A192F] shadow-2xs transition-transform group-hover:-translate-y-0.5">
                  {note.content}
                </span>
                <StudentAvatar
                  src={note.avatar_path}
                  name={note.full_name}
                  seed={note.user_id}
                  size="md"
                  verified={Boolean(note.is_verified)}
                  rounded="full"
                />
                <span className="mt-1 w-full truncate text-[10px] font-semibold text-slate-600">
                  {firstName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Modal: Create / Edit My 24h Note */}
      {myNoteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveNote}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#0A192F]">
                  Catatan Singkat 24 Jam
                </h3>
                <p className="text-[11px] text-slate-500">
                  Bagikan status belajar atau ajakan santai (otomatis hilang 24 jam).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMyNoteModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <input
                type="text"
                autoFocus
                maxLength={80}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Contoh: Lagi nugas di Perpus Viktor lt 2"
                className="w-full rounded-xl border border-slate-200 bg-[#F5F8FF]/60 px-3.5 py-2.5 text-base sm:text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
              />
              <div className="mt-1 flex justify-end text-[10px] font-semibold text-slate-400">
                {draftNote.length}/80
              </div>
            </div>

            {noteError && (
              <p className="text-xs font-semibold text-rose-600">{noteError}</p>
            )}

            <div className="flex items-center justify-between gap-2">
              {myNote ? (
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={handleDeleteNote}
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Hapus</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMyNoteModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingNote || !draftNote.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E40AF] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 cursor-pointer"
                >
                  {savingNote && <Loader2 size={13} className="animate-spin" />}
                  <span>Bagikan</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reply to Friend's Note directly in DM */}
      {replyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSendReply}
            className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <StudentAvatar
                  src={replyTarget.avatar_path}
                  name={replyTarget.full_name}
                  seed={replyTarget.user_id}
                  size="sm"
                  verified={Boolean(replyTarget.is_verified)}
                />
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-[#0A192F]">
                    {replyTarget.full_name}
                  </h3>
                  <p className="truncate text-[11px] text-slate-500">
                    {[replyTarget.faculty_code, replyTarget.campus]
                      .filter(Boolean)
                      .join(" · ") || "Mahasiswa UNPAM"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="rounded-2xl border border-blue-100 bg-[#F5F8FF] p-3 text-xs font-semibold text-[#0A192F]">
              &ldquo;{replyTarget.content}&rdquo;
            </div>

            <input
              type="text"
              autoFocus
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Balas catatan ${replyTarget.full_name.split(" ")[0]}...`}
              className="w-full rounded-xl border border-slate-200 bg-[#F5F8FF]/60 px-3.5 py-2.5 text-base sm:text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
            />

            {noteError && (
              <p className="text-xs font-semibold text-rose-600">{noteError}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E40AF] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 cursor-pointer"
              >
                {sendingReply ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Send size={13} />
                )}
                <span>Kirim Balasan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
