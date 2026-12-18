import React from "react";

export interface PrideMascotProps {
  size?: "sm" | "md" | "lg" | "xl";
  mood?: "happy" | "study" | "wave";
  className?: string;
}

const SIZE_PX: Record<NonNullable<PrideMascotProps["size"]>, number> = {
  sm: 96,
  md: 156,
  lg: 230,
  xl: 320,
};

export function PrideMascot({
  size = "md",
  mood = "happy",
  className = "",
}: PrideMascotProps) {
  const heightPx = SIZE_PX[size];

  return (
    <img
      src="/brand/pride-mascot.png"
      alt="Pride The Lion Cub — UNPAM PRIDE Mascot"
      data-mood={mood}
      style={{ height: `${heightPx}px`, width: "auto" }}
      className={`object-contain select-none drop-shadow-[0_14px_26px_rgba(10,25,47,0.14)] ${className}`}
    />
  );
}
