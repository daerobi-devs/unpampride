import React from "react";
import { ShieldCheck } from "lucide-react";

export interface VerifiedBadgeProps {
  verified?: boolean;
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function VerifiedBadge({
  verified = true,
  showLabel = true,
  size = "sm",
  className = "",
}: VerifiedBadgeProps) {
  if (!verified) return null;

  const iconSize = size === "sm" ? 13 : 15;
  const padding = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";

  return (
    <span
      title="Terverifikasi Mahasiswa Universitas Pamulang"
      className={`inline-flex items-center gap-1 rounded-full font-semibold bg-[#FFB800]/15 text-[#8A5A00] border border-[#FFB800]/45 whitespace-nowrap ${padding} ${className}`}
    >
      <ShieldCheck
        size={iconSize}
        className="text-[#E5A93B] fill-[#FFB800]/25 shrink-0"
      />
      {showLabel && <span>Verified UNPAM</span>}
    </span>
  );
}
