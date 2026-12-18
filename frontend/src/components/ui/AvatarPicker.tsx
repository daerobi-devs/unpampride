"use client";

import React, { useMemo, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { AVATAR_CATALOG, type AvatarOption } from "@/lib/avatars";

export interface AvatarPickerProps {
  value?: string | null;
  onChange: (avatarPath: string) => void;
  compact?: boolean;
}

export function AvatarPicker({ value, onChange, compact = false }: AvatarPickerProps) {
  const [groupFilter, setGroupFilter] = useState<"all" | "unpam" | "crayon">("all");

  const filtered = useMemo(() => {
    if (groupFilter === "all") return AVATAR_CATALOG;
    return AVATAR_CATALOG.filter((item) => item.group === groupFilter);
  }, [groupFilter]);

  const selectedItem = useMemo(
    () => AVATAR_CATALOG.find((a) => a.path === value) || AVATAR_CATALOG[0],
    [value]
  );

  return (
    <div className="space-y-3">
      {/* Header + Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-11 h-11 rounded-2xl bg-[#F5F8FF] border border-blue-200/80 overflow-hidden flex items-end justify-center shrink-0">
            <img
              src={selectedItem.path}
              alt={selectedItem.label}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#0A192F]">
              {selectedItem.label}
            </p>
            <p className="text-[11px] text-slate-500">
              Tampil di kartu Discover, Study Pod, dan Chat
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-blue-100 self-start">
          {(
            [
              { id: "all", label: "Semua (44)" },
              { id: "unpam", label: "UNPAM (8)" },
              { id: "crayon", label: "Crayon (36)" },
            ] as const
          ).map((tab) => {
            const active = groupFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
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
          compact ? "max-h-56 overflow-y-auto pr-1" : "md:grid-cols-8 max-h-72 overflow-y-auto pr-1"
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
              {item.group === "unpam" && !selected && (
                <span
                  title="Koleksi UNPAM"
                  className="absolute top-1 left-1 w-3.5 h-3.5 rounded-full bg-[#FFB800]/20 text-[#92610A] flex items-center justify-center"
                >
                  <Sparkles size={8} />
                </span>
              )}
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
