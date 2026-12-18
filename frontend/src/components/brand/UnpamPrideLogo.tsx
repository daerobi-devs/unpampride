"use client";

import React from "react";

export interface UnpamPrideLogoProps {
  variant?: "light" | "dark" | "sidebar";
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { shieldHeight: 36, wordmarkHeight: 32 },
  md: { shieldHeight: 46, wordmarkHeight: 40 },
  lg: { shieldHeight: 60, wordmarkHeight: 52 },
};

export function UnpamPrideLogo({
  variant = "light",
  compact = false,
  size = "md",
  className = "",
}: UnpamPrideLogoProps) {
  const dims = SIZE_MAP[size];

  const isLight = variant === "light";
  const isSidebar = variant === "sidebar";

  const unpamFill = isLight ? "#0A192F" : "#FFFFFF";
  const unpamStroke = isLight ? "#E5A93B" : "#FFB800";

  const prideOuter = isLight ? "#1E40AF" : "#FFB800";
  const prideInner = isLight ? "#FFFFFF" : isSidebar ? "#1E40AF" : "#0A192F";

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/brand/unpam-pride-shield.png"
        alt="UNPAM PRIDE Shield Crest"
        style={{ height: `${dims.shieldHeight}px`, width: "auto" }}
        className="shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(10,25,47,0.14)]"
      />

      {!compact && (
        <svg
          height={dims.wordmarkHeight}
          viewBox="0 0 170 62"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="UNPAM PRIDE"
          className="w-auto shrink-0"
        >
          {/* TOP ROW: UNPAM (45-degree chamfered collegiate block letters) */}
          <g fill="none" strokeLinejoin="bevel" strokeLinecap="butt">
            <g stroke={unpamStroke} strokeWidth="7.0">
              <path d="M10 6V23.5H27V6" />
              <path d="M39 26V7L57 24V5" />
              <path d="M69 26V6H86V16H69" />
              <path d="M97 26L105 6H112L120 26M100 19H117" />
              <path d="M131 26V6L143 18L155 6V26" />
            </g>
            <g stroke={unpamFill} strokeWidth="5.4">
              <path d="M10 6V23.5H27V6" />
              <path d="M39 26V7L57 24V5" />
              <path d="M69 26V6H86V16H69" />
              <path d="M97 26L105 6H112L120 26M100 19H117" />
              <path d="M131 26V6L143 18L155 6V26" />
            </g>
          </g>

          {/* BOTTOM ROW: PRIDE (Double-line / Inline Collegiate Varsity Style) */}
          <g fill="none" strokeLinejoin="bevel" strokeLinecap="butt">
            <g stroke={prideOuter} strokeWidth="6.6">
              <path d="M10 58V35.5H29V46.8H10" />
              <path d="M42 58V35.5H61V46.8H42M53 46.8L62 58" />
              <path d="M73 35.5H89M81 35.5V56.5M73 56.5H89" />
              <path d="M102 35.5V56.5H118L123 51V41L118 35.5H102Z" />
              <path d="M154 35.5H135V56.5H154M135 46H149" />
            </g>
            <g stroke={prideInner} strokeWidth="2.0">
              <path d="M10 58V35.5H29V46.8H10" />
              <path d="M42 58V35.5H61V46.8H42M53 46.8L62 58" />
              <path d="M73 35.5H89M81 35.5V56.5M73 56.5H89" />
              <path d="M102 35.5V56.5H118L123 51V41L118 35.5H102Z" />
              <path d="M154 35.5H135V56.5H154M135 46H149" />
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}
