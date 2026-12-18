"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { getHobbyLabel, getHobbyOption } from "@/lib/hobbies";

interface HobbyBadgeProps {
  hobby: string;
  size?: "sm" | "md";
  highlighted?: boolean;
  className?: string;
}

export function HobbyBadge({
  hobby,
  size = "sm",
  highlighted = false,
  className = "",
}: HobbyBadgeProps) {
  const option = getHobbyOption(hobby);
  const label = getHobbyLabel(hobby);

  return (
    <span
      title={label}
      className={`inline-flex items-center gap-1 rounded-lg border font-bold whitespace-nowrap transition-colors ${
        size === "sm" ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      } ${
        highlighted
          ? "bg-[#FFFBEB] border-[#FFB800]/70 text-[#784F00]"
          : "bg-white border-slate-200/90 text-[#0A192F]"
      } ${className}`}
    >
      {option ? (
        <img
          src={option.icon}
          alt={label}
          width={size === "sm" ? 16 : 20}
          height={size === "sm" ? 16 : 20}
          className={`${
            size === "sm" ? "w-4 h-4" : "w-5 h-5"
          } object-contain shrink-0 select-none`}
          loading="lazy"
        />
      ) : (
        <Sparkles size={size === "sm" ? 11 : 13} className="text-[#E5A93B] shrink-0" />
      )}
      <span>{label}</span>
    </span>
  );
}
