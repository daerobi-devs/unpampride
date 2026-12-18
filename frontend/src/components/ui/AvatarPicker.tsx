"use client";

import React, { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { AVATAR_CATALOG, type AvatarGender, type AvatarOption } from "@/lib/avatars";

export interface AvatarPickerProps {
  value?: string | null;
  onChange: (avatarPath: string) => void;
  compact?: boolean;
}

export function AvatarPicker({ value, onChange, compact = false }: AvatarPickerProps) {
  const [genderFilter, setGenderFilter] = useState<"all" | AvatarGender>("all");

  const femaleCount = useMemo(
    () => AVATAR_CATALOG.filter((a) => a.gender === "female").length,
    []
  );
  const maleCount = useMemo(
    () => AVATAR_CATALOG.filter((a) => a.gender === "male").length,
    []
  );

  const filtered = useMemo(() => {
    if (genderFilter === "all") return AVATAR_CATALOG;
    return AVATAR_CATALOG.filter((item) => item.gender === genderFilter);
  }, [genderFilter]);

  const selectedItem = useMemo(
    () => AVATAR_CATALOG.find((a) => a.path === value) || AVATAR_CATALOG[0],
    [value]
  );

  return (
    <div className="space-y-3">
      {/* Header + Gender Filter Pills (Perempuan & Laki-laki) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-11 h-11 rounded-2xl bg-[#F5F8FF] border border-blue-200/80 overflow-hidden flex items-center justify-center shrink-0">
            <img
              src={selectedItem.path}
              alt={selectedItem.label}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#0A192F]">{selectedItem.label}</p>
            <p className="text-[11px] text-slate-500">
              {selectedItem.gender === "female" ? "Perempuan" : "Laki-laki"} &bull; Tampil di profil &amp; chat
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-blue-100 self-start">
          {(
            [
              { id: "all", label: `Semua (${AVATAR_CATALOG.length})` },
              { id: "female", label: `Perempuan (${femaleCount})` },
              { id: "male", label: `Laki-laki (${maleCount})` },
            ] as const
          ).map((tab) => {
            const active = genderFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGenderFilter(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1E40AF] text-white shadow-2xs"
                    : "text-slate-600 hover:text-[#0A192F]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Avatar Grid */}
      <div
        className={`grid grid-cols-4 sm:grid-cols-6 ${
          compact ? "max-h-60 overflow-y-auto pr-1" : "md:grid-cols-8 max-h-80 overflow-y-auto pr-1"
        } gap-2 p-2.5 rounded-2xl bg-[#F5F8FF]/70 border border-slate-200/80`}
      >
        {filtered.map((item: AvatarOption) => {
          const selected = value === item.path;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.path)}
              title={item.label}
              className={`group relative aspect-square rounded-xl p-1 bg-white transition-all cursor-pointer flex items-center justify-center ${
                selected
                  ? "border-2 border-[#1E40AF] ring-2 ring-[#FFB800]/60 shadow-sm scale-[1.02]"
                  : "border border-slate-200/80 hover:border-[#1E40AF]/60 hover:-translate-y-0.5"
              }`}
            >
              <img
                src={item.path}
                alt={item.label}
                loading="lazy"
                className="w-full h-full object-contain select-none"
              />
              {selected && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#FFB800] text-[#0A192F] border-2 border-white flex items-center justify-center shadow-xs">
                  <Check size={11} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
