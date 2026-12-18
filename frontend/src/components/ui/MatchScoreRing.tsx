import React from "react";

export interface MatchScoreRingProps {
  score: number;
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

const RING_DIMS = {
  sm: { box: 52, r: 21, stroke: 4.5, text: "text-xs", sub: "text-[9px]" },
  md: { box: 68, r: 28, stroke: 5.5, text: "text-sm", sub: "text-[10px]" },
  lg: { box: 86, r: 36, stroke: 6.5, text: "text-lg", sub: "text-[11px]" },
};

export function MatchScoreRing({
  score,
  size = "md",
  label = "Cocok",
  className = "",
}: MatchScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const dims = RING_DIMS[size];
  const circumference = 2 * Math.PI * dims.r;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? "#FFB800" : clamped >= 50 ? "#1E40AF" : "#64748B";
  const trackColor = clamped >= 75 ? "#FEF3C7" : "#E2E8F0";

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: dims.box, height: dims.box }}
      title={`Skor Kecocokan ${clamped}%`}
    >
      <svg
        width={dims.box}
        height={dims.box}
        viewBox={`0 0 ${dims.box} ${dims.box}`}
        className="-rotate-90"
      >
        <circle
          cx={dims.box / 2}
          cy={dims.box / 2}
          r={dims.r}
          fill="none"
          stroke={trackColor}
          strokeWidth={dims.stroke}
        />
        <circle
          cx={dims.box / 2}
          cy={dims.box / 2}
          r={dims.r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={dims.stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-extrabold text-[#0A192F] ${dims.text}`}>{clamped}%</span>
        {size !== "sm" && (
          <span className={`font-semibold text-slate-500 mt-0.5 ${dims.sub}`}>{label}</span>
        )}
      </div>
    </div>
  );
}
