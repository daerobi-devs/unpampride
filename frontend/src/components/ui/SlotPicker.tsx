"use client";

import React, { useState } from "react";
import { Check, Globe, MapPin, Shuffle } from "lucide-react";
import type { AvailabilitySlot, ModePref, TimeBlock } from "@/lib/types";

export const DAY_OPTIONS = [
  { value: 1, key: "senin", label: "Senin", short: "Sen" },
  { value: 2, key: "selasa", label: "Selasa", short: "Sel" },
  { value: 3, key: "rabu", label: "Rabu", short: "Rab" },
  { value: 4, key: "kamis", label: "Kamis", short: "Kam" },
  { value: 5, key: "jumat", label: "Jumat", short: "Jum" },
  { value: 6, key: "sabtu", label: "Sabtu", short: "Sab" },
  { value: 7, key: "minggu", label: "Minggu", short: "Min" },
] as const;

export const TIME_BLOCK_OPTIONS: { value: TimeBlock; label: string; range: string }[] = [
  { value: "pagi", label: "Pagi", range: "07:00 - 11:00" },
  { value: "siang", label: "Siang", range: "11:00 - 15:00" },
  { value: "sore", label: "Sore", range: "15:00 - 18:30" },
  { value: "malam", label: "Malam", range: "18:30 - 22:00" },
];

export const MODE_PREF_OPTIONS: {
  value: ModePref;
  label: string;
  icon: typeof Globe;
}[] = [
  { value: "hybrid", label: "Hybrid", icon: Shuffle },
  { value: "online", label: "Online", icon: Globe },
  { value: "offline", label: "Kampus", icon: MapPin },
];

function normalizeDay(day: number | string): number {
  if (typeof day === "number") {
    return day === 0 ? 7 : day;
  }
  const lower = String(day).trim().toLowerCase();
  const num = Number(lower);
  if (!Number.isNaN(num) && num >= 0 && num <= 7) {
    return num === 0 ? 7 : num;
  }
  const match = DAY_OPTIONS.find(
    (d) => d.key === lower || d.label.toLowerCase() === lower || d.short.toLowerCase() === lower
  );
  return match ? match.value : 1;
}

export function formatSlotLabel(slot: AvailabilitySlot): string {
  const dayNum = normalizeDay(slot.day_of_week);
  const day = DAY_OPTIONS.find((d) => d.value === dayNum)?.label || String(slot.day_of_week);
  const block =
    TIME_BLOCK_OPTIONS.find((t) => t.value === slot.time_block)?.label || slot.time_block;
  return `${day} ${block}`;
}

export interface SlotPickerProps {
  value: AvailabilitySlot[];
  onChange: (slots: AvailabilitySlot[]) => void;
  defaultModePref?: ModePref;
  readOnly?: boolean;
  compact?: boolean;
}

export function SlotPicker({
  value,
  onChange,
  defaultModePref = "hybrid",
  readOnly = false,
  compact = false,
}: SlotPickerProps) {
  const [activeModePref, setActiveModePref] = useState<ModePref>(defaultModePref);

  const isSelected = (dayVal: number, block: TimeBlock) =>
    value.some((s) => normalizeDay(s.day_of_week) === dayVal && s.time_block === block);

  const toggleSlot = (dayVal: number, block: TimeBlock) => {
    if (readOnly) return;
    if (isSelected(dayVal, block)) {
      onChange(
        value.filter((s) => !(normalizeDay(s.day_of_week) === dayVal && s.time_block === block))
      );
    } else {
      const dayKey = DAY_OPTIONS.find((d) => d.value === dayVal)?.key || "senin";
      onChange([
        ...value,
        {
          day_of_week: dayKey,
          time_block: block,
          mode_pref: activeModePref,
        },
      ]);
    }
  };

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500">
            Klik slot waktu luangmu ({value.length} dipilih)
          </span>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80">
            {MODE_PREF_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = activeModePref === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setActiveModePref(opt.value)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#1E40AF] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0A192F]"
                  }`}
                >
                  <Icon size={12} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <div className="min-w-[460px] rounded-xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="grid grid-cols-8 bg-[#F5F8FF] border-b border-slate-200/80">
            <div className="px-2.5 py-2 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Waktu
            </div>
            {DAY_OPTIONS.map((day) => (
              <div
                key={day.value}
                className="px-1.5 py-2 text-center text-xs font-bold text-[#0A192F]"
              >
                {compact ? day.short : day.label}
              </div>
            ))}
          </div>

          <div className="divide-y divide-slate-100">
            {TIME_BLOCK_OPTIONS.map((block) => (
              <div key={block.value} className="grid grid-cols-8 items-center">
                <div className="px-2.5 py-2">
                  <div className="text-xs font-semibold text-[#0A192F]">{block.label}</div>
                  {!compact && (
                    <div className="text-[10px] text-slate-400 leading-tight">{block.range}</div>
                  )}
                </div>
                {DAY_OPTIONS.map((day) => {
                  const selected = isSelected(day.value, block.value);
                  return (
                    <div key={`${day.value}-${block.value}`} className="p-1.5 flex justify-center">
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => toggleSlot(day.value, block.value)}
                        aria-label={`${day.label} ${block.label}`}
                        aria-pressed={selected}
                        className={`w-full h-8 rounded-lg border text-xs font-semibold inline-flex items-center justify-center transition-all ${
                          readOnly ? "cursor-default" : "cursor-pointer"
                        } ${
                          selected
                            ? "bg-[#1E40AF] border-[#1E40AF] text-white shadow-xs"
                            : "bg-[#F5F8FF]/60 border-slate-200/80 text-slate-400 hover:border-[#1E40AF]/50 hover:bg-blue-50/70"
                        }`}
                      >
                        {selected ? <Check size={14} strokeWidth={2.8} /> : null}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
