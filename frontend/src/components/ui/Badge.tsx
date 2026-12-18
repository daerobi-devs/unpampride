import React from "react";

export type BadgeVariant =
  | "blue"
  | "navy"
  | "gold"
  | "sky"
  | "mint"
  | "amber"
  | "rose"
  | "indigo"
  | "neutral";

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  blue: "bg-[#1E40AF] text-white border border-[#1E40AF]",
  navy: "bg-[#0A192F] text-white border border-[#0A192F]",
  gold: "bg-[#FFB800]/15 text-[#92610A] border border-[#FFB800]/40",
  sky: "bg-sky-50 text-sky-700 border border-sky-200/80",
  mint: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
  amber: "bg-amber-50 text-amber-800 border border-amber-200/80",
  rose: "bg-rose-50 text-rose-700 border border-rose-200/80",
  indigo: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
  neutral: "bg-slate-100 text-slate-700 border border-slate-200/80",
};

const SIZE_CLASSES = {
  sm: "text-[11px] px-2 py-0.5 gap-1",
  md: "text-xs px-2.5 py-1 gap-1.5",
};

export function Badge({
  children,
  variant = "neutral",
  size = "sm",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full whitespace-nowrap leading-tight ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {children}
    </span>
  );
}
