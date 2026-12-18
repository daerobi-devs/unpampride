import React from "react";
import {
  CalendarCheck,
  Cpu,
  UserCheck,
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const STEPS = [
  {
    stepNumber: "01",
    title: "Onboarding 15 Detik",
    summary:
      "Daftar dengan Google atau email, lalu pilih Fakultas, Prodi, Kampus (Pusat, Viktor, Witana Harja, atau Serang), pola kelas Reg A/B/C, serta topik yang dikuasai maupun dicari.",
    badge: "Opsional: Upload KTM untuk Verified Badge",
    badgeIcon: ShieldCheck,
    icon: UserCheck,
    iconStyle: "bg-[#1E40AF] text-white shadow-md shadow-[#1E40AF]/20",
    stepAccent: "text-[#1E40AF] bg-[#F5F8FF] border-blue-200/80",
  },
  {
    stepNumber: "02",
    title: "Algoritma Cocokkan Topik & Jadwal",
    summary:
      "Mesin Weighted Scoring & Cosine Similarity meranking partner 1-on-1, Study Pod terbuka, dan peran proyek lintas fakultas yang paling selaras dengan slot waktu luangmu.",
    badge: "Skor Transparan & Anti-Cold-Start",
    badgeIcon: Sparkles,
    icon: Cpu,
    iconStyle: "bg-[#FFB800] text-[#0A192F] shadow-md shadow-[#FFB800]/25",
    stepAccent: "text-[#8A5A00] bg-[#FFB800]/12 border-[#FFB800]/40",
  },
  {
    stepNumber: "03",
    title: "Mulai Diskusi dengan Agenda Otomatis",
    summary:
      "Ruang chat langsung terbuka lengkap dengan 3 prompt pembuka dan template agenda 45 menit. Jadwalkan Google Meet atau titik ketemu kampus, lalu beri peer-review pasca-sesi.",
    badge: "Anti-Ghosting & Graceful Reschedule",
    badgeIcon: Clock,
    icon: CalendarCheck,
    iconStyle: "bg-[#0A192F] text-white shadow-md shadow-[#0A192F]/20",
    stepAccent: "text-[#0A192F] bg-slate-100 border-slate-200",
  },
];

export function HowItWorks() {
  return (
    <section id="cara-kerja" className="relative bg-white">
      {/* Subtle Organic Wave Transition from Ice Blue (#F5F8FF) into Pure White */}
      <div aria-hidden="true" className="w-full overflow-hidden bg-[#F5F8FF] leading-none">
        <svg
          viewBox="0 0 1440 68"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="block h-10 w-full sm:h-14 lg:h-16"
        >
          <path
            d="M0 32C280 4 560 4 840 34C1080 58 1280 56 1440 28V68H0V32Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8 lg:py-26">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-[#F5F8FF] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
            Cara Kerja
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0A192F] sm:text-4xl">
            Tiga Langkah Menuju Sesi Belajar yang Produktif
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Tanpa proses pendaftaran berbelit dan tanpa obrolan canggung. Dari memilih topik
            hingga masuk ruang diskusi hanya butuh hitungan menit.
          </p>
        </div>

        {/* 3-Step Visual Flow */}
        <div className="relative mt-16 grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-7">
          {/* Desktop Flow Connector Line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-12 hidden h-0.5 bg-gradient-to-r from-[#1E40AF]/25 via-[#FFB800]/55 to-[#0A192F]/25 lg:block"
          />

          {STEPS.map((item, idx) => {
            const StepIcon = item.icon;
            const BadgeIcon = item.badgeIcon;

            return (
              <div
                key={item.stepNumber}
                className="relative flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-7 shadow-xs transition-all duration-200 hover:border-blue-200 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div
                      className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl ${item.iconStyle}`}
                    >
                      <StepIcon className="h-5 w-5" />
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-extrabold tracking-wider ${item.stepAccent}`}
                    >
                      LANGKAH {item.stepNumber}
                    </span>
                  </div>

                  <h3 className="mt-6 text-xl font-extrabold tracking-tight text-[#0A192F]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {item.summary}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-[#F5F8FF]/80 px-3.5 py-2.5 text-xs font-semibold text-[#0A192F]">
                  <span className="inline-flex items-center gap-2">
                    <BadgeIcon className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                    <span>{item.badge}</span>
                  </span>
                  {idx < STEPS.length - 1 && (
                    <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-400 lg:block" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
