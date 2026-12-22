"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Image as ImageIcon,
  MessageSquare,
  Search,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { PushToggleButton } from "@/components/pwa/PushToggleButton";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { ChatNotesStrip } from "./ChatNotesStrip";
import { useAuth } from "@/lib/auth-context";
import type { RoomItem } from "@/lib/types";

type SidebarFilter = "all" | "groups" | "direct";

function formatShortTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return "Kemarin";
  }
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function summarizeLastMessage(room: RoomItem): string {
  const lm = room.last_message;
  if (!lm) return "Belum ada pesan. Mulai diskusi sekarang.";
  if (lm.message_type === "image") {
    return lm.content ? `Gambar: ${lm.content}` : "Mengirim lampiran gambar";
  }
  if (lm.message_type === "session_card") {
    try {
      const parsed = JSON.parse(lm.content);
      if (parsed?.title) return `Jadwal Sesi: ${parsed.title}`;
    } catch {
      // ignore
    }
    return "Menjadwalkan sesi baru";
  }
  if (lm.message_type === "system_agenda") {
    try {
      const parsed = JSON.parse(lm.content);
      if (parsed?.title) return parsed.title;
    } catch {
      // ignore
    }
    return lm.content || "Agenda pembuka siap digunakan";
  }
  return lm.content?.replace(/^>\s*[^:\n]+:\s*[^\n]*\n?/, "") || "Pesan baru";
}

export interface ChatSidebarProps {
  rooms: RoomItem[];
  selectedRoomId: string | null;
  onSelectRoom: (room: RoomItem) => void;
  loading?: boolean;
}

export function ChatSidebar({
  rooms,
  selectedRoomId,
  onSelectRoom,
  loading = false,
}: ChatSidebarProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SidebarFilter>("all");

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rooms.filter((r) => {
      if (filter === "groups" && r.type === "direct") return false;
      if (filter === "direct" && r.type !== "direct") return false;
      if (!q) return true;
      return (
        (r.display_title || "").toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        (r.campus || "").toLowerCase().includes(q) ||
        (r.members || []).some((m) => m.full_name.toLowerCase().includes(q))
      );
    });
  }, [rooms, query, filter]);

  const groupRooms = useMemo(
    () => filteredRooms.filter((r) => r.type === "study_pod" || r.type === "project_team"),
    [filteredRooms]
  );

  const directRooms = useMemo(
    () => filteredRooms.filter((r) => r.type === "direct"),
    [filteredRooms]
  );

  const totalGroups = useMemo(
    () => rooms.filter((r) => r.type !== "direct").length,
    [rooms]
  );
  const totalDirect = useMemo(
    () => rooms.filter((r) => r.type === "direct").length,
    [rooms]
  );

  const renderRoomItem = (room: RoomItem) => {
    const active = String(room.id) === String(selectedRoomId);
    const preview = summarizeLastMessage(room);
    const timeLabel = formatShortTime(room.last_message?.created_at || room.created_at);
    const isPod = room.type === "study_pod";
    const isProject = room.type === "project_team";
    const otherMember =
      !isPod && !isProject
        ? (room.members || []).find((m) => String(m.user_id) !== String(user?.id)) ||
          room.other_user
        : null;
    const roomLabel =
      !isPod && !isProject
        ? room.display_title || otherMember?.full_name || room.title
        : room.title;

    return (
      <button
        key={String(room.id)}
        type="button"
        onClick={() => onSelectRoom(room)}
        className={`w-full text-left p-3 rounded-xl transition-all border cursor-pointer flex items-start gap-3 ${
          active
            ? "bg-[#1E40AF] text-white border-[#1E40AF] shadow-[0_6px_18px_rgba(30,64,175,0.22)]"
            : "bg-white hover:bg-[#F5F8FF] text-[#0A192F] border-transparent hover:border-blue-200/70"
        }`}
      >
        {!isPod && !isProject ? (
          <StudentAvatar
            src={otherMember?.avatar_url || otherMember?.avatar_path}
            name={otherMember?.full_name || roomLabel}
            seed={otherMember?.user_id || room.id}
            size="md"
            verified={Boolean(otherMember?.is_verified)}
            rounded="xl"
          />
        ) : (
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm ${
              active
                ? "bg-white/20 text-white"
                : isProject
                ? "bg-amber-50 text-[#92610A] border border-amber-200/80"
                : "bg-sky-50 text-[#1E40AF] border border-sky-200/80"
            }`}
          >
            {isProject ? (
              <Briefcase size={18} />
            ) : isPod ? (
              <BookOpen size={18} />
            ) : (
              <MessageSquare size={17} />
            )}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h4
              className={`text-sm font-bold truncate ${
                active ? "text-white" : "text-[#0A192F]"
              }`}
            >
              {roomLabel}
            </h4>
            {timeLabel && (
              <span
                className={`text-[10px] font-semibold shrink-0 ${
                  active ? "text-blue-100" : "text-slate-400"
                }`}
              >
                {timeLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 mt-0.5">
            {room.last_message?.message_type === "image" && (
              <ImageIcon
                size={12}
                className={active ? "text-blue-200 shrink-0" : "text-slate-400 shrink-0"}
              />
            )}
            <p
              className={`text-xs truncate ${
                active ? "text-blue-100" : "text-slate-500"
              }`}
            >
              {preview}
            </p>
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
            {room.type !== "direct" && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  active
                    ? "bg-white/15 text-white"
                    : "bg-[#F5F8FF] text-slate-600 border border-slate-200/70"
                }`}
              >
                <Users size={10} />
                <span>
                  {room.member_count ?? room.members?.length ?? 1}/{room.max_members}
                </span>
              </span>
            )}
            {room.campus && (
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  active
                    ? "bg-white/15 text-blue-50"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {room.campus}
              </span>
            )}
            {room.unread_count && room.unread_count > 0 ? (
              <span className="ml-auto px-1.5 py-0.5 rounded-full bg-[#FFB800] text-[#0A192F] text-[10px] font-extrabold">
                {room.unread_count}
              </span>
            ) : null}
          </div>
        </div>
      </button>
    );
  };

  return (
    <aside className="w-full md:w-80 lg:w-[340px] shrink-0 bg-white md:border-r md:border-slate-200/80 flex flex-col h-full">
      <div className="p-3.5 sm:p-4 border-b border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0A192F] tracking-tight">
            Ruang Obrolan
          </h2>
          <div className="flex items-center gap-1.5">
            <PushToggleButton compact />
            <Badge variant="sky" size="sm">
              {rooms.length} Ruang
            </Badge>
          </div>
        </div>

        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari pod, tim, atau teman..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
          />
        </div>

        {/* Quick Filter Chips */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-blue-100/80">
          {(
            [
              { id: "all", label: `Semua (${rooms.length})` },
              { id: "groups", label: `Grup (${totalGroups})` },
              { id: "direct", label: `Direct (${totalDirect})` },
            ] as const
          ).map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer truncate ${
                  active
                    ? "bg-[#1E40AF] text-white shadow-2xs"
                    : "text-slate-600 hover:text-[#0A192F]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Instagram DM-style 24-hour Status Notes Strip */}
      <ChatNotesStrip />

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-18 rounded-xl bg-[#F5F8FF] animate-pulse border border-slate-100"
              />
            ))}
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <p className="text-sm font-bold text-[#0A192F]">Tidak ada ruang chat</p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {query.trim()
                ? "Coba kata kunci pencarian lain atau ubah filter."
                : "Gabung Study Pod, ajukan masuk tim di Project Hub, atau terima match di Discover."}
            </p>
          </div>
        ) : (
          <>
            {filter !== "direct" && groupRooms.length > 0 && (
              <div>
                <div className="px-2 mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Study Pods &amp; Tim
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    {groupRooms.length}
                  </span>
                </div>
                <div className="space-y-1.5">{groupRooms.map(renderRoomItem)}</div>
              </div>
            )}

            {filter !== "groups" && directRooms.length > 0 && (
              <div>
                <div className="px-2 mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Direct Messages
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    {directRooms.length}
                  </span>
                </div>
                <div className="space-y-1.5">{directRooms.map(renderRoomItem)}</div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
