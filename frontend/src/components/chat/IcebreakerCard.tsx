"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  MessageSquarePlus,
  Send,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface AgendaStep {
  minute: string;
  activity: string;
}

interface ParsedAgenda {
  title: string;
  summary: string;
  shared_topics: string[];
  prompts: string[];
  agenda_45m: AgendaStep[];
  isStructured: boolean;
}

const DEFAULT_PROMPTS = [
  "Target utama apa yang ingin kita capai pada sesi belajar minggu ini?",
  "Lebih nyaman diskusi lewat Google Meet atau ketemuan di area kampus UNPAM?",
  "Kapan slot waktu luang terdekat buat sesi kickoff 45 menit pertama kita?",
];

const DEFAULT_AGENDA_45M: AgendaStep[] = [
  { minute: "00-10", activity: "Perkenalan singkat, jurusan, dan target kolaborasi masing-masing" },
  { minute: "10-35", activity: "Bedah materi inti, latihan soal, atau pembagian tugas tim" },
  { minute: "35-45", activity: "Rangkuman hasil sesi dan tentukan jadwal pertemuan berikutnya" },
];

function parseAgendaContent(raw: string): ParsedAgenda {
  const trimmed = (raw || "").trim();
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed);
      if (data && typeof data === "object") {
        const prompts = Array.isArray(data.prompts)
          ? data.prompts.filter((p: unknown): p is string => typeof p === "string" && p.trim().length > 0)
          : [];
        const agenda = Array.isArray(data.agenda_45m)
          ? data.agenda_45m.filter(
              (a: unknown): a is AgendaStep =>
                Boolean(a && typeof a === "object" && "minute" in a && "activity" in a)
            )
          : [];
        const sharedTopics = Array.isArray(data.shared_topics)
          ? data.shared_topics.filter((t: unknown): t is string => typeof t === "string")
          : [];

        return {
          title: typeof data.title === "string" && data.title.trim() ? data.title : "Agenda Pembuka UNPAM PRIDE",
          summary: typeof data.summary === "string" ? data.summary : "",
          shared_topics: sharedTopics,
          prompts: prompts.length > 0 ? prompts : DEFAULT_PROMPTS,
          agenda_45m: agenda.length > 0 ? agenda : DEFAULT_AGENDA_45M,
          isStructured: true,
        };
      }
    } catch {
      // Fallback to plain text notice below
    }
  }

  return {
    title: "Info Ruang Kolaborasi",
    summary: trimmed,
    shared_topics: [],
    prompts: [],
    agenda_45m: [],
    isStructured: false,
  };
}

export interface IcebreakerCardProps {
  content: string;
  onSelectPrompt?: (promptText: string) => void;
  disabled?: boolean;
}

export function IcebreakerCard({
  content,
  onSelectPrompt,
  disabled = false,
}: IcebreakerCardProps) {
  const [showAgenda, setShowAgenda] = useState(true);
  const parsed = useMemo(() => parseAgendaContent(content), [content]);

  // Plain system notice (e.g. member joined, session cancelled notice)
  if (!parsed.isStructured) {
    return (
      <div className="my-2 flex justify-center">
        <div className="max-w-xl px-4 py-2 rounded-full bg-[#F5F8FF] border border-blue-200/70 text-xs font-medium text-slate-600 text-center">
          {parsed.summary}
        </div>
      </div>
    );
  }

  return (
    <div className="my-3 mx-auto w-full max-w-2xl rounded-2xl bg-white border border-blue-200/80 shadow-[0_4px_20px_rgba(30,64,175,0.06)] overflow-hidden">
      <div className="px-5 py-3.5 bg-gradient-to-r from-[#1E40AF] to-[#2563EB] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Compass size={16} className="text-[#FFB800]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
              Anti-Ghosting Icebreaker
            </p>
            <h4 className="text-sm font-bold text-white truncate">{parsed.title}</h4>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold text-white shrink-0">
          <Sparkles size={12} className="text-[#FFB800]" />
          <span>Siap Mulai</span>
        </span>
      </div>

      <div className="p-5 space-y-4">
        {parsed.summary && (
          <p className="text-sm text-slate-600 leading-relaxed">{parsed.summary}</p>
        )}

        {parsed.shared_topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1">Fokus Topik:</span>
            {parsed.shared_topics.map((topic) => (
              <Badge key={topic} variant="sky" size="sm">
                {topic}
              </Badge>
            ))}
          </div>
        )}

        {parsed.prompts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A192F]">
              <MessageSquarePlus size={14} className="text-[#1E40AF]" />
              <span>Klik salah satu pemantik obrolan untuk langsung memulai:</span>
            </div>
            <div className="grid gap-2">
              {parsed.prompts.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={disabled || !onSelectPrompt}
                  onClick={() => onSelectPrompt?.(prompt)}
                  className="group w-full text-left px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] hover:bg-[#1E40AF] border border-blue-200/70 hover:border-[#1E40AF] transition-all flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span className="text-xs font-medium text-[#0A192F] group-hover:text-white leading-snug">
                    {prompt}
                  </span>
                  <Send
                    size={14}
                    className="text-[#1E40AF] group-hover:text-[#FFB800] shrink-0 transition-transform group-hover:translate-x-0.5"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {parsed.agenda_45m.length > 0 && (
          <div className="rounded-xl bg-[#F5F8FF]/70 border border-slate-200/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAgenda((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#0A192F] hover:bg-blue-50/70 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-[#E5A93B]" />
                <span>Template Agenda Sesi 45 Menit</span>
              </span>
              {showAgenda ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showAgenda && (
              <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-slate-200/60">
                {parsed.agenda_45m.map((step, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs">
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-white border border-blue-200 font-bold text-[#1E40AF] shrink-0 min-w-[54px]">
                      {step.minute}m
                    </span>
                    <span className="text-slate-600 leading-relaxed pt-0.5">
                      {step.activity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
