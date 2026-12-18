"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, BookOpen, Briefcase, Compass, Loader2, RefreshCw } from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWindow } from "@/components/chat/ChatWindow";
import { api, ApiError } from "@/lib/api";
import type { RoomItem } from "@/lib/types";

function MessagesWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedRoomId = searchParams.get("room");

  const [rooms, setRooms] = useState<RoomItem[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(requestedRoomId);
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(requestedRoomId));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await api.getRooms();
        const list = Array.isArray(res) ? res : res.rooms || [];
        setRooms(list);

        if (requestedRoomId && list.some((r) => String(r.id) === String(requestedRoomId))) {
          setSelectedRoomId(String(requestedRoomId));
          setMobileShowChat(true);
        } else if (!selectedRoomId && list.length > 0) {
          setSelectedRoomId(String(list[0].id));
        }
      } catch (err) {
        if (!silent) {
          setError(err instanceof ApiError ? err.detail : "Gagal memuat daftar ruang obrolan.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [requestedRoomId, selectedRoomId]
  );

  useEffect(() => {
    loadRooms(false);
  }, [loadRooms]);

  useEffect(() => {
    if (requestedRoomId) {
      setSelectedRoomId(requestedRoomId);
      setMobileShowChat(true);
    }
  }, [requestedRoomId]);

  const activeRoom = useMemo(
    () => rooms.find((r) => String(r.id) === String(selectedRoomId)) || null,
    [rooms, selectedRoomId]
  );

  const handleSelectRoom = (room: RoomItem) => {
    const id = String(room.id);
    setSelectedRoomId(id);
    setMobileShowChat(true);
    router.replace(`/messages?room=${encodeURIComponent(id)}`, { scroll: false });
  };

  const handleBlockedPeer = (blockedRoomId: string) => {
    setRooms((prev) => prev.filter((r) => String(r.id) !== blockedRoomId));
    setSelectedRoomId(null);
    setMobileShowChat(false);
    router.replace("/messages", { scroll: false });
  };

  if (error) {
    return (
      <div className="rounded-2xl bg-white border border-rose-200 p-8 text-center space-y-3">
        <AlertCircle size={28} className="mx-auto text-rose-500" />
        <p className="text-sm font-bold text-[#0A192F]">{error}</p>
        <button
          type="button"
          onClick={() => loadRooms(false)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
        >
          <RefreshCw size={13} />
          <span>Muat Ulang Ruang Chat</span>
        </button>
      </div>
    );
  }

  return (
    <div className="h-full bg-white overflow-hidden flex">
      {/* Middle Column: Rooms Sidebar */}
      <div
        className={`${
          mobileShowChat ? "hidden md:flex" : "flex"
        } w-full md:w-auto h-full shrink-0`}
      >
        <ChatSidebar
          rooms={rooms}
          selectedRoomId={selectedRoomId}
          onSelectRoom={handleSelectRoom}
          loading={loading}
        />
      </div>

      {/* Right Column: Active ChatWindow or Empty State */}
      <div
        className={`${
          mobileShowChat ? "flex" : "hidden md:flex"
        } flex-1 min-w-0 h-full flex-col`}
      >
        {activeRoom ? (
          <ChatWindow
            room={activeRoom}
            onBackMobile={() => setMobileShowChat(false)}
            onRoomUpdated={() => loadRooms(true)}
            onBlockedPeer={handleBlockedPeer}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#F5F8FF]/50">
            <PrideMascot size="md" mood="wave" />
            <h3 className="text-lg font-extrabold text-[#0A192F] mt-4">
              {loading ? "Memuat Percakapan..." : "Pilih atau Mulai Ruang Kolaborasi"}
            </h3>
            <p className="text-sm text-slate-600 mt-1.5 max-w-md leading-relaxed">
              Diskusi real-time, kirim foto catatan/soal, dan atur jadwal sesi tanpa harus membagikan nomor WA pribadi.
            </p>

            {!loading && (
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors"
                >
                  <Compass size={14} />
                  <span>Cari Match</span>
                </Link>
                <Link
                  href="/pods"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-[#0A192F] text-xs font-bold transition-colors"
                >
                  <BookOpen size={14} className="text-[#1E40AF]" />
                  <span>Gabung Study Pod</span>
                </Link>
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-[#0A192F] text-xs font-bold transition-colors"
                >
                  <Briefcase size={14} className="text-[#E5A93B]" />
                  <span>Project Hub</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-full rounded-none lg:rounded-2xl bg-white border-0 lg:border lg:border-slate-200/80 flex items-center justify-center gap-2 text-slate-500">
          <Loader2 size={20} className="animate-spin text-[#1E40AF]" />
          <span className="text-sm font-semibold">Menyiapkan ruang chat...</span>
        </div>
      }
    >
      <MessagesWorkspaceInner />
    </Suspense>
  );
}
