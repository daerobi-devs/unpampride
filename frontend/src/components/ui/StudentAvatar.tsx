"use client";

import React from "react";
import { ShieldCheck } from "lucide-react";
import { getFallbackAvatar } from "@/lib/avatars";

export interface StudentAvatarProps {
  src?: string | null;
  name?: string | null;
  seed?: string | number | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  verified?: boolean;
  rounded?: "full" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: { box: "w-7 h-7", dot: "w-3.5 h-3.5 -bottom-0.5 -right-0.5", icon: 9 },
  sm: { box: "w-9 h-9", dot: "w-4 h-4 -bottom-0.5 -right-0.5", icon: 10 },
  md: { box: "w-11 h-11", dot: "w-4 h-4 -bottom-0.5 -right-0.5", icon: 10 },
  lg: { box: "w-16 h-16", dot: "w-5 h-5 -bottom-1 -right-1", icon: 12 },
  xl: { box: "w-24 h-24", dot: "w-6 h-6 -bottom-1 -right-1", icon: 14 },
};

export function StudentAvatar({
  src,
  name,
  seed,
  size = "md",
  verified = false,
  rounded = "full",
  className = "",
}: StudentAvatarProps) {
  const dims = SIZE_MAP[size];
  const resolvedSrc =
    src && (src.startsWith("/avatars/") || src.startsWith("http"))
      ? src
      : getFallbackAvatar(String(seed ?? name ?? "unpampride"));

  const radiusClass = rounded === "full" ? "rounded-full" : "rounded-2xl";
  const ringClass = verified
    ? "ring-2 ring-[#FFB800] ring-offset-2 ring-offset-white bg-[#FFFBEB]"
    : "border border-slate-200/90 bg-[#F5F8FF]";

  return (
    <div className={`relative inline-flex shrink-0 ${dims.box} ${className}`}>
      <div
        className={`w-full h-full overflow-hidden flex items-center justify-center p-0.5 ${radiusClass} ${ringClass}`}
      >
        <img
          src={resolvedSrc}
          alt={name ? `Avatar ${name}` : "Avatar Mahasiswa UNPAM"}
          className="w-full h-full object-contain select-none"
          loading="lazy"
        />
      </div>

      {verified && (size === "lg" || size === "xl") && (
        <span
          title="Mahasiswa UNPAM Terverifikasi"
          className={`absolute ${dims.dot} rounded-full bg-[#FFB800] text-[#0A192F] border-2 border-white flex items-center justify-center shadow-xs`}
        >
          <ShieldCheck size={dims.icon} strokeWidth={2.6} />
        </span>
      )}
    </div>
  );
}
