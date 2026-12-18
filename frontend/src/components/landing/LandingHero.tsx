import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Compass,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { MatchScoreRing } from "@/components/ui/MatchScoreRing";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";

const HERO_STATS = [
  { value: "10", label: "Fakultas UNPAM" },
  { value: "25+", label: "Program Studi" },
  { value: "4", label: "Lokasi Kampus" },
  { value: "100%", label: "Gratis Mahasiswa" },
];

export function LandingHero() {
  return (
    <section className="relative overflow-hidden bg-white">
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_at_top_right,rgba(30,64,175,0.07),transparent_60%),radial-gradient(ellipse_at_top_left,rgba(255,184,0,0.08),transparent_45%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 sm:pb-24 sm:pt-14 lg:px-8 lg:pb-28 lg:pt-18">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Headline, Copy, CTAs & Balanced Stats */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FFB800]/45 bg-[#FFB800]/12 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#8A5A00]">
              <Sparkles className="h-3.5 w-3.5 text-[#E5A93B]" />
              <span>Gratis untuk Seluruh Mahasiswa UNPAM</span>
            </div>

            <h1 className="mt-6 text-4xl font-extrabold leading-[1.12] tracking-tight text-[#0A192F] sm:text-5xl lg:text-[3.25rem]">
              Temukan Partner Belajar, Tim Lomba, dan Teman{" "}
              <span className="relative inline-block text-[#1E40AF] pb-1">
                Lintas Jurusan
                <svg
                  aria-hidden="true"
                  viewBox="0 0 260 12"
                  fill="none"
                  className="pointer-events-none absolute -bottom-1.5 left-0 w-full"
                >
                  <path
                    d="M4 8.5C72 3 188 2.5 256 8.5"
                    stroke="#FFB800"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
              Cocokkan topik belajar, peran proyek, dan jadwal luang Reguler A, B,
              maupun C di seluruh 10 fakultas UNPAM — lengkap dengan chat aman tanpa
              nomor WA.
            </p>

            {/* Dual CTA */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-[#1E40AF]/20 transition-all duration-150 hover:bg-[#2563EB] hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span>Mulai Sekarang</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#cara-kerja"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-[#0A192F] shadow-xs transition-all duration-150 hover:border-blue-200 hover:bg-[#F5F8FF] hover:text-[#1E40AF]"
              >
                <Compass className="h-4 w-4 text-[#1E40AF]" />
                <span>Lihat Cara Kerja</span>
              </a>
            </div>

            {/* Trust Micro-Notes */}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#1E40AF]" />
                Onboarding 15 detik
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-[#1E40AF]" />
                Chat built-in aman tanpa nomor WA
              </span>
            </div>

            {/* Balanced 4-Stat Bar */}
            <div className="mt-10 grid grid-cols-2 gap-6 border-t border-slate-200/80 pt-7 sm:grid-cols-4 sm:gap-0">
              {HERO_STATS.map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`flex flex-col ${
                    idx > 0 ? "sm:border-l sm:border-slate-200/80 sm:pl-5" : ""
                  }`}
                >
                  <span className="text-2xl font-extrabold tracking-tight text-[#0A192F] sm:text-3xl">
                    {stat.value}
                  </span>
                  <span className="mt-1 text-xs font-semibold text-slate-500">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Airy Mascot Composition + Floating Preview Cards */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto flex min-h-[430px] max-w-xl flex-col items-center justify-center sm:min-h-[480px] lg:min-h-[500px]">
              {/* Soft Ambient Ice Blue + Warm Gold Backdrop Halo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-[330px] w-[330px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(30,64,175,0.12)_0%,rgba(245,248,255,0.9)_55%,transparent_75%)] sm:h-[400px] sm:w-[400px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-10 right-10 h-32 w-32 rounded-full bg-[#FFB800]/14 blur-2xl"
              />

              {/* Top-Right Floating Trust Pill */}
              <div className="relative z-20 mb-3 self-end sm:absolute sm:top-4 sm:right-2 sm:mb-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#0A192F] shadow-lg shadow-[#0A192F]/8 backdrop-blur-sm">
                  <ShieldCheck className="h-4 w-4 text-[#1E40AF]" />
                  <span>Smart Matchmaking</span>
                  <span className="h-3 w-px bg-slate-200" />
                  <span className="text-[#B47800]">Verified UNPAM</span>
                </div>
              </div>

              {/* Centerpiece Studio Mascot */}
              <div className="relative z-10 flex items-center justify-center py-2 lg:-translate-y-6">
                <PrideMascot size="xl" mood="wave" />
              </div>

              {/* Floating Preview Cards (Responsive Stack on Mobile, Floating Overlap on Desktop) */}
              <div className="relative z-20 mt-4 grid w-full grid-cols-1 gap-4 sm:mt-0 sm:grid-cols-2 lg:block">
                {/* Floating Card 1: Match Score 94% */}
                <div className="rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-xl shadow-[#0A192F]/8 backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5 lg:absolute lg:bottom-2 lg:left-0 lg:w-[272px]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#0A192F]">
                          Nadia Putri
                        </p>
                        <VerifiedBadge verified showLabel={false} size="sm" />
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                        Teknik Informatika &bull; Viktor
                      </p>
                    </div>
                    <MatchScoreRing score={94} size="sm" />
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-md border border-sky-100 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                      Statistika
                    </span>
                    <span className="rounded-md border border-amber-200/70 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      Reg B Malam
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-500">Kecocokan Topik</span>
                        <span className="font-bold text-[#0A192F]">96%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full w-[96%] rounded-full bg-[#1E40AF]" />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="font-medium text-slate-500">Irisan Jadwal</span>
                        <span className="font-bold text-[#0A192F]">90%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full w-[90%] rounded-full bg-[#FFB800]" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Card 2: Study Pod Card */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-xl shadow-[#0A192F]/8 backdrop-blur-sm transition-transform duration-200 hover:-translate-y-0.5 lg:absolute lg:right-0 lg:bottom-8 lg:w-[262px]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                        <Users className="h-4 w-4" />
                      </div>
                      <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Instant Join
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm font-bold text-[#0A192F]">
                      Pod Riset &amp; Metode Penelitian
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E40AF]" />
                      <span>Perpus Viktor Lt. 2 &bull; Hybrid</span>
                    </p>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1 font-semibold text-slate-600">
                        <CalendarClock className="h-3.5 w-3.5 text-[#E5A93B]" />
                        <span>Sabtu, 13:00</span>
                      </div>
                      <span className="font-bold text-[#1E40AF]">3 / 5 Anggota</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <span className="rounded bg-[#F5F8FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1E40AF]">
                        FIKOM
                      </span>
                      <span className="rounded bg-[#F5F8FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1E40AF]">
                        FEB
                      </span>
                      <span className="rounded bg-[#F5F8FF] px-1.5 py-0.5 text-[10px] font-bold text-[#1E40AF]">
                        FKD
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Organic Wave Transition into Ice Blue (#F5F8FF) */}
      <div aria-hidden="true" className="w-full overflow-hidden leading-none">
        <svg
          viewBox="0 0 1440 72"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="block h-10 w-full sm:h-14 lg:h-16"
        >
          <path
            d="M0 24C240 68 480 72 720 44C960 16 1200 8 1440 36V72H0V24Z"
            fill="#F5F8FF"
          />
        </svg>
      </div>
    </section>
  );
}
