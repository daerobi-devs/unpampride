"use client";

import React from "react";
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Eye,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Star,
} from "lucide-react";
import { HobbyBadge } from "@/components/ui/HobbyBadge";
import { MatchScoreRing } from "@/components/ui/MatchScoreRing";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import type { PeerMatchCandidate, UserProfile } from "@/lib/types";

export interface CollectibleStudentCardProps {
  item: PeerMatchCandidate;
  profile: UserProfile;
  isTopMatch?: boolean;
  alreadySent?: boolean;
  respondingBusy?: boolean;
  onOpenDetail: (item: PeerMatchCandidate, profile: UserProfile) => void;
  onOpenMatchModal: (item: PeerMatchCandidate) => void;
  onAcceptIncoming?: (requestId: string) => void;
  onOpenDirectChat?: (roomId: string) => void;
}

const FACULTY_THEMES: Record<
  string,
  { frameBg: string; accentBorder: string; tagBg: string; tagText: string; barColor: string }
> = {
  FIKOM: {
    frameBg: "from-[#EFF6FF] via-white to-[#DBEAFE]/70",
    accentBorder: "border-blue-200/90",
    tagBg: "bg-[#1E40AF]",
    tagText: "text-white",
    barColor: "bg-[#1E40AF]",
  },
  FEB: {
    frameBg: "from-[#FFFBEB] via-white to-[#FEF3C7]/70",
    accentBorder: "border-amber-200/90",
    tagBg: "bg-[#0A192F]",
    tagText: "text-[#FFB800]",
    barColor: "bg-[#E5A93B]",
  },
  FT: {
    frameBg: "from-[#ECFDF5] via-white to-[#D1FAE5]/70",
    accentBorder: "border-emerald-200/90",
    tagBg: "bg-emerald-700",
    tagText: "text-white",
    barColor: "bg-emerald-600",
  },
  FKD: {
    frameBg: "from-[#EEF2FF] via-white to-[#E0E7FF]/70",
    accentBorder: "border-indigo-200/90",
    tagBg: "bg-indigo-700",
    tagText: "text-white",
    barColor: "bg-indigo-600",
  },
  FH: {
    frameBg: "from-[#F8FAFC] via-white to-[#E2E8F0]/70",
    accentBorder: "border-slate-300/90",
    tagBg: "bg-[#0A192F]",
    tagText: "text-white",
    barColor: "bg-[#0A192F]",
  },
};

const DEFAULT_THEME = {
  frameBg: "from-[#F5F8FF] via-white to-[#E8F0FE]/70",
  accentBorder: "border-blue-200/80",
  tagBg: "bg-[#1E40AF]",
  tagText: "text-white",
  barColor: "bg-[#1E40AF]",
};

function toPercent(value: number | undefined): number {
  if (typeof value !== "number" || Number.isNaN(value)) return 0;
  return value <= 1 ? Math.round(value * 100) : Math.round(value);
}

function CompactMeter({
  label,
  percent,
  activeColor,
}: {
  label: string;
  percent: number;
  activeColor: string;
}) {
  const filledCount = Math.max(1, Math.min(5, Math.round((percent / 100) * 5)));
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="text-[9px] font-extrabold tracking-wider text-slate-500 w-10 shrink-0">
        {label}
      </span>
      <div className="flex items-center gap-0.5 flex-1">
        {[1, 2, 3, 4, 5].map((step) => (
          <span
            key={step}
            className={`h-1.5 flex-1 rounded-[2px] ${
              step <= filledCount ? activeColor : "bg-slate-200/75"
            }`}
          />
        ))}
      </div>
      <span className="text-[9px] font-extrabold text-[#0A192F] w-6 text-right tabular-nums shrink-0">
        {percent}%
      </span>
    </div>
  );
}

export function CollectibleStudentCard({
  item,
  profile,
  isTopMatch = false,
  alreadySent = false,
  respondingBusy = false,
  onOpenDetail,
  onOpenMatchModal,
  onAcceptIncoming,
  onOpenDirectChat,
}: CollectibleStudentCardProps) {
  const facCode = (profile.faculty_code || "UNPAM").toUpperCase();
  const theme = FACULTY_THEMES[facCode] || DEFAULT_THEME;

  const offeringTopic = (profile.topics || []).find((t) => t.relation_type === "offering");
  const seekingTopic = (profile.topics || []).find((t) => t.relation_type === "seeking");
  const offeringLabel =
    offeringTopic?.topic_name || (offeringTopic as { name?: string } | undefined)?.name || "";
  const seekingLabel =
    seekingTopic?.topic_name ||
    (seekingTopic as { name?: string } | undefined)?.name ||
    item.matched_topics?.[0] ||
    "";

  const topicPct = toPercent(item.breakdown?.topic);
  const schedPct = toPercent(item.breakdown?.schedule);
  const contextPct = toPercent(item.breakdown?.context);
  const trustPct = toPercent(item.breakdown?.trust);

  const avatarSrc = profile.avatar_url || profile.avatar_path;
  const ratingVal =
    typeof profile.avg_rating === "number" && profile.avg_rating > 0
      ? profile.avg_rating.toFixed(1)
      : "Baru";

  const isAccepted = item.request_status === "accepted" && Boolean(item.direct_room_id);
  const isIncoming = Boolean(item.incoming_request_id);

  return (
    <div
      className={`group relative rounded-2xl bg-gradient-to-br ${theme.frameBg} p-0.5 sm:p-1 border ${
        isTopMatch
          ? "border-[#FFB800] ring-2 ring-[#FFB800]/25 shadow-[0_10px_26px_rgba(30,64,175,0.12)]"
          : `${theme.accentBorder} shadow-xs hover:shadow-[0_10px_24px_rgba(10,25,47,0.08)]`
      } transition-all duration-200 hover:-translate-y-0.5`}
    >
      <div className="rounded-[14px] bg-white/95 border border-slate-200/80 p-2.5 sm:p-3.5 flex flex-col justify-between h-full gap-2 sm:gap-3">
        {/* Top Spec Window Chrome */}
        <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2 border-b border-slate-100">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0A192F]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#1E40AF]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFB800]" />
            </span>
            <span className="text-[10px] font-extrabold tracking-widest uppercase text-slate-500 truncate">
              {profile.semester ? `SEM ${profile.semester}` : "UNPAM"} &bull; {facCode}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isTopMatch && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#FFB800] text-[#0A192F] text-[9px] font-extrabold tracking-wide uppercase">
                <Award size={9} />
                Top Match
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#F5F8FF] border border-blue-100 text-[10px] font-bold text-[#0A192F]">
              <Star size={9} className="text-[#FFB800] fill-[#FFB800]" />
              {ratingVal}
            </span>
          </div>
        </div>

        {/* Compact Editorial Header: Blueprint Avatar + Identity + MatchScoreRing */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Compact Blueprint Micro-Grid Avatar Box */}
          <div className="relative w-14 h-14 sm:w-[68px] sm:h-[68px] shrink-0 rounded-xl border border-slate-200/90 bg-[#F5F8FF] flex items-center justify-center overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(30,64,175,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,64,175,0.08) 1px, transparent 1px)",
                backgroundSize: "10px 10px",
              }}
            />
            <span className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l border-[#0A192F]/35" />
            <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r border-[#0A192F]/35" />
            <span className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l border-[#0A192F]/35" />
            <span className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r border-[#0A192F]/35" />
            <StudentAvatar
              src={avatarSrc}
              name={profile.full_name}
              seed={profile.id}
              size="lg"
              verified={Boolean(profile.is_verified)}
              rounded="xl"
              className="relative z-10 scale-[0.78] sm:scale-90"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-extrabold tracking-tight text-[#0A192F] truncate">
                {profile.full_name}
              </h3>
              <VerifiedBadge verified={Boolean(profile.is_verified)} showLabel={false} size="sm" />
            </div>
            <p className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
              {profile.major_name || "Mahasiswa UNPAM"}
            </p>
            <p className="text-[11px] font-medium text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
              <span className="inline-flex items-center gap-1 text-slate-600 font-semibold">
                <MapPin size={10} className="text-[#1E40AF]" />
                {profile.campus || "Viktor"}
              </span>
              <span>&bull;</span>
              <span className="inline-flex items-center gap-1">
                <Clock size={10} className="text-slate-400" />
                {profile.class_type || "Reg A"}
              </span>
            </p>
          </div>

          <div className="shrink-0">
            <MatchScoreRing score={item.match_percent} size="sm" />
          </div>
        </div>

        {/* Compact 2x2 Segmented Meters (2 core meters on mobile for airy height, 4 on desktop) */}
        <div className="p-1.5 sm:p-2 rounded-xl bg-[#F5F8FF]/85 border border-blue-100/80 grid grid-cols-2 gap-x-2.5 sm:gap-x-3 gap-y-1 sm:gap-y-1.5">
          <CompactMeter label="TOPIK" percent={topicPct} activeColor={theme.barColor} />
          <CompactMeter label="JADWAL" percent={schedPct} activeColor="bg-[#1E40AF]" />
          <div className="hidden sm:block">
            <CompactMeter label="KAMPUS" percent={contextPct} activeColor="bg-sky-500" />
          </div>
          <div className="hidden sm:block">
            <CompactMeter label="TRUST" percent={trustPct} activeColor="bg-[#FFB800]" />
          </div>
        </div>

        {/* Single-Row Concise Skill Highlights */}
        <div className="flex items-center gap-1.5 flex-wrap min-h-[24px]">
          {offeringLabel && (
            <span
              title={`Bisa Bantu: ${offeringLabel}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-800 max-w-[155px] truncate"
            >
              <span className="text-emerald-600 font-extrabold shrink-0">Bantu:</span>
              <span className="truncate">{offeringLabel}</span>
            </span>
          )}
          {seekingLabel && (
            <span
              title={`Cari / Irisan: ${seekingLabel}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-[#0A192F] max-w-[155px] truncate"
            >
              <span className="text-[#1E40AF] font-extrabold shrink-0">Cari:</span>
              <span className="truncate">{seekingLabel}</span>
            </span>
          )}
          {!offeringLabel && !seekingLabel && (
            <span className="text-[10px] font-medium text-slate-400">
              {item.reasons?.[0] || "Terbuka untuk kolaborasi lintas jurusan"}
            </span>
          )}
        </div>

        {/* Hobby Sticker Strip */}
        {profile.hobbies && profile.hobbies.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {profile.hobbies.slice(0, 3).map((hobby) => (
              <HobbyBadge key={hobby} hobby={hobby} size="sm" />
            ))}
            {profile.hobbies.length > 3 && (
              <span className="text-[10px] font-bold text-slate-400">
                +{profile.hobbies.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Compact KTM Barcode Strip + Smart Actions */}
        <div className="pt-2 sm:pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <svg
              width="34"
              height="14"
              viewBox="0 0 34 14"
              fill="none"
              aria-hidden="true"
              className="shrink-0 opacity-75"
            >
              <rect x="0" y="1" width="2" height="12" fill="#0A192F" />
              <rect x="3.5" y="1" width="1" height="12" fill="#0A192F" />
              <rect x="6" y="1" width="2.5" height="12" fill="#1E40AF" />
              <rect x="10" y="1" width="1.2" height="12" fill="#0A192F" />
              <rect x="12.5" y="1" width="2" height="12" fill="#0A192F" />
              <rect x="16" y="1" width="1" height="12" fill="#0A192F" />
              <rect x="18.5" y="1" width="2.5" height="12" fill="#1E40AF" />
              <rect x="22.5" y="1" width="1.2" height="12" fill="#0A192F" />
              <rect x="25" y="1" width="2" height="12" fill="#0A192F" />
              <rect x="28.5" y="1" width="1" height="12" fill="#0A192F" />
              <rect x="31" y="1" width="2" height="12" fill="#FFB800" />
            </svg>
            <span className="text-[10px] font-medium text-slate-500 truncate">
              {item.matched_slots && item.matched_slots.length > 0
                ? item.matched_slots[0]
                : "Fleksibel"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenDetail(item, profile)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] hover:border-blue-200 text-[11px] font-bold text-[#0A192F] transition-colors cursor-pointer"
            >
              <Eye size={12} className="text-[#1E40AF]" />
              <span>Detail</span>
            </button>

            {isAccepted && onOpenDirectChat ? (
              <button
                type="button"
                onClick={() => onOpenDirectChat(String(item.direct_room_id))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
              >
                <MessageSquare size={12} />
                <span>Chat</span>
              </button>
            ) : isIncoming && onAcceptIncoming ? (
              <button
                type="button"
                disabled={respondingBusy}
                onClick={() => onAcceptIncoming(String(item.incoming_request_id))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFB800] hover:bg-[#E5A93B] text-[#0A192F] text-[11px] font-extrabold shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {respondingBusy ? <Loader2 size={12} className="animate-spin" /> : <ArrowRight size={12} />}
                <span>Terima</span>
              </button>
            ) : alreadySent || item.request_status === "pending" ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                <Check size={12} />
                <span>Menunggu</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onOpenMatchModal(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-[11px] font-bold shadow-xs transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <Send size={12} />
                <span>Ajak</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
