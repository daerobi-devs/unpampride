"use client";

import React, { useState } from "react";
import { GraduationCap, MapPin, Sparkles, Users } from "lucide-react";

type CampusKey = "all" | "Pusat" | "Viktor" | "Witana Harja" | "Serang";

interface FacultyItem {
  code: string;
  name: string;
  majors: string;
  campuses: Exclude<CampusKey, "all">[];
  image: string;
  badgeClass: string;
  ringHoverClass: string;
}

const CAMPUSES: {
  key: CampusKey;
  label: string;
  spot: string;
  detail: string;
}[] = [
  {
    key: "all",
    label: "Semua Kampus",
    spot: "Pusat, Viktor, Witana Harja, Serang & Online",
    detail:
      "Bebas gabung lintas kampus atau hybrid via Google Meet buat kelas Reguler A, B, dan C.",
  },
  {
    key: "Pusat",
    label: "Pusat",
    spot: "Jl. Surya Kencana No. 1, Pamulang",
    detail:
      "Titik kumpul mahasiswa FEB, FH, FS, FKIP, dan Pascasarjana.",
  },
  {
    key: "Viktor",
    label: "Viktor",
    spot: "Jl. Raya Puspitek, Buaran",
    detail:
      "Pusat kolaborasi FT, FIKOM, FKD, FMIPA, dan area belajar bareng Perpustakaan Viktor.",
  },
  {
    key: "Witana Harja",
    label: "Witana Harja",
    spot: "Pamulang Barat, Tangerang Selatan",
    detail:
      "Area diskusi santai buat FAI, FKIP, dan circle belajar sore maupun malam.",
  },
  {
    key: "Serang",
    label: "Serang",
    spot: "PSDKU Serang, Banten",
    detail:
      "Nyambungin mahasiswa UNPAM Serang ke semua tim proyek dan circle belajar UNPAM.",
  },
];

const FACULTIES: FacultyItem[] = [
  {
    code: "FEB",
    name: "Ekonomi & Bisnis",
    majors: "Manajemen, Akuntansi, Akuntansi Perpajakan",
    campuses: ["Pusat", "Viktor", "Serang"],
    image: "/brand/faculties/feb.webp",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200/70",
    ringHoverClass: "hover:border-emerald-300/80",
  },
  {
    code: "FT",
    name: "Teknik",
    majors: "Industri, Mesin, Elektro, Teknik Kimia",
    campuses: ["Viktor", "Serang"],
    image: "/brand/faculties/ft.webp",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200/70",
    ringHoverClass: "hover:border-amber-300/80",
  },
  {
    code: "FIKOM",
    name: "Ilmu Komputer",
    majors: "Teknik Informatika, Sistem Informasi",
    campuses: ["Viktor", "Pusat", "Serang"],
    image: "/brand/faculties/fikom.webp",
    badgeClass: "bg-blue-50 text-[#1E40AF] border-blue-200/70",
    ringHoverClass: "hover:border-blue-300/80",
  },
  {
    code: "FKIP",
    name: "Keguruan & Pendidikan",
    majors: "PPKn, Pendidikan Ekonomi, PPG",
    campuses: ["Pusat", "Witana Harja", "Serang"],
    image: "/brand/faculties/fkip.webp",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200/70",
    ringHoverClass: "hover:border-sky-300/80",
  },
  {
    code: "FH",
    name: "Hukum",
    majors: "Ilmu Hukum (S1)",
    campuses: ["Pusat", "Viktor", "Serang"],
    image: "/brand/faculties/fh.webp",
    badgeClass: "bg-stone-100 text-stone-800 border-stone-200",
    ringHoverClass: "hover:border-stone-300",
  },
  {
    code: "FS",
    name: "Sastra",
    majors: "Sastra Inggris, Sastra Indonesia",
    campuses: ["Pusat", "Viktor"],
    image: "/brand/faculties/fs.webp",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200/70",
    ringHoverClass: "hover:border-rose-300/80",
  },
  {
    code: "FAI",
    name: "Agama Islam",
    majors: "Manajemen Pendidikan Islam, Ekonomi Syariah",
    campuses: ["Witana Harja", "Pusat"],
    image: "/brand/faculties/fai.webp",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200/70",
    ringHoverClass: "hover:border-teal-300/80",
  },
  {
    code: "FKD",
    name: "Komunikasi & Desain",
    majors: "Ilmu Komunikasi, Desain Komunikasi Visual",
    campuses: ["Viktor", "Pusat"],
    image: "/brand/faculties/fkd.webp",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200/70",
    ringHoverClass: "hover:border-violet-300/80",
  },
  {
    code: "FMIPA",
    name: "MIPA",
    majors: "Matematika, Biologi",
    campuses: ["Viktor", "Serang"],
    image: "/brand/faculties/fmipa.webp",
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200/70",
    ringHoverClass: "hover:border-cyan-300/80",
  },
  {
    code: "S2",
    name: "Pascasarjana",
    majors: "Magister Manajemen, Hukum, TI",
    campuses: ["Pusat", "Viktor"],
    image: "/brand/faculties/pascasarjana.webp",
    badgeClass: "bg-[#FFB800]/15 text-[#7A5000] border-[#FFB800]/35",
    ringHoverClass: "hover:border-[#E5A93B]/70",
  },
];

const CROSS_MAJOR_SCENARIOS = [
  {
    title: "Tim Lomba & Startup Kampus",
    faculties: ["FIKOM", "FEB", "FKD"],
    description:
      "Anak TI bikin produknya, FEB susun rencana bisnis, dan DKV ngerapihin tampilan & pitch deck.",
  },
  {
    title: "Klinik Skripsi & Olah Data",
    faculties: ["FMIPA", "FKIP", "FS"],
    description:
      "Bahas hitungan statistik bareng FMIPA sekaligus rapiin tata bahasa tulisan bareng Sastra & FKIP.",
  },
  {
    title: "Diskusi Regulasi & Bisnis",
    faculties: ["FH", "FAI", "Pascasarjana"],
    description:
      "Bedah studi kasus hukum digital, etika bisnis, dan ekonomi syariah dari berbagai sudut pandang.",
  },
];

export function FacultyShowcase() {
  const [selectedCampus, setSelectedCampus] = useState<CampusKey>("all");

  const activeCampusMeta =
    CAMPUSES.find((c) => c.key === selectedCampus) ?? CAMPUSES[0];

  return (
    <section id="fakultas" className="relative bg-[#F5F8FF]">
      {/* Organic Top Wave Transition from White into Ice Blue */}
      <div aria-hidden="true" className="w-full overflow-hidden bg-white leading-none">
        <svg
          viewBox="0 0 1440 68"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="block h-10 w-full sm:h-14 lg:h-16"
        >
          <path
            d="M0 18C320 62 640 66 960 32C1160 12 1320 12 1440 28V68H0V18Z"
            fill="#F5F8FF"
          />
        </svg>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-22 lg:px-8 lg:py-26">
        {/* Clean Editorial Header */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/70 bg-white px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1E40AF]">
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Seluruh UNPAM</span>
          </span>
          <h2 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#0A192F] sm:text-4xl lg:text-[2.65rem]">
            10 Fakultas, 25+ Prodi &amp; 4 Kampus
          </h2>
          <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Dari prodi besar sampai yang spesialis, semuanya bisa ketemu teman belajar dan
            tim proyek lintas jurusan di satu tempat.
          </p>
        </div>

        {/* Calm Interactive Campus Pills */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-2">
          {CAMPUSES.map((campus) => {
            const isActive = selectedCampus === campus.key;
            return (
              <button
                key={campus.key}
                type="button"
                onClick={() => setSelectedCampus(campus.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 sm:text-sm ${
                  isActive
                    ? "bg-[#0A192F] text-white shadow-sm shadow-[#0A192F]/20"
                    : "border border-slate-200/80 bg-white text-slate-700 hover:border-blue-300 hover:text-[#1E40AF]"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{campus.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Campus Note */}
        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-slate-500 sm:text-sm">
          <span className="font-bold text-[#1E40AF]">{activeCampusMeta.spot}</span>
          {" — "}
          {activeCampusMeta.detail}
        </p>

        {/* Distinct 3D Miniature Showcase Grid */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
          {FACULTIES.map((faculty) => {
            const matchesCampus =
              selectedCampus === "all" || faculty.campuses.includes(selectedCampus);

            return (
              <article
                key={faculty.code}
                className={`group relative flex flex-col overflow-hidden rounded-[1.75rem] border bg-white p-4 transition-all duration-300 ease-out ${
                  matchesCampus
                    ? `border-slate-200/75 opacity-100 shadow-[0_6px_22px_rgba(10,25,47,0.04)] hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(30,64,175,0.09)] ${faculty.ringHoverClass}`
                    : "border-slate-200/45 opacity-35 saturate-50"
                }`}
              >
                {/* Top Corner Faculty Code Badge */}
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide ${faculty.badgeClass}`}
                  >
                    {faculty.code}
                  </span>
                </div>

                {/* Big Centered 3D Miniature Artwork */}
                <div className="relative mx-auto my-2 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
                  <img
                    src={faculty.image}
                    alt={`Ikon 3D Fakultas ${faculty.name}`}
                    width={320}
                    height={320}
                    loading="lazy"
                    className="h-full w-full object-contain transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-105"
                  />
                </div>

                {/* Clean Typography & Prodi List */}
                <div className="flex flex-1 flex-col text-center">
                  <h3 className="font-display text-[15px] font-bold leading-snug tracking-[-0.015em] text-[#0A192F]">
                    {faculty.name}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                    {faculty.majors}
                  </p>

                  {/* Quiet Campus Tags */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-1 border-t border-slate-100 pt-3">
                    {faculty.campuses.map((c) => (
                      <span
                        key={c}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          selectedCampus === c
                            ? "bg-[#1E40AF] text-white"
                            : "bg-slate-100/90 text-slate-600"
                        }`}
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Calm Cross-Major Collaboration Spotlight */}
        <div className="mt-12 rounded-[2rem] border border-slate-200/75 bg-white p-6 shadow-[0_8px_28px_rgba(10,25,47,0.04)] sm:p-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#FFB800]/30 bg-[#FFB800]/12">
                <Sparkles className="h-5 w-5 text-[#C98A00]" />
              </div>
              <div>
                <h3 className="font-display text-lg font-extrabold tracking-[-0.02em] text-[#0A192F]">
                  Kolaborasi Lintas Jurusan
                </h3>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Contoh kombinasi tim nyata yang sering kebentuk di sini
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-blue-100 bg-[#F5F8FF] px-3 py-1 text-xs font-bold text-[#1E40AF]">
              <Users className="h-3.5 w-3.5" />
              <span>Reguler A, B &amp; C</span>
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {CROSS_MAJOR_SCENARIOS.map((scenario) => (
              <div
                key={scenario.title}
                className="rounded-2xl border border-slate-100 bg-[#F5F8FF]/65 p-5 transition-colors hover:border-blue-200/70"
              >
                <div className="flex flex-wrap gap-1.5">
                  {scenario.faculties.map((code) => (
                    <span
                      key={code}
                      className="rounded-full border border-blue-100 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1E40AF]"
                    >
                      {code}
                    </span>
                  ))}
                </div>
                <h4 className="mt-3.5 font-display text-sm font-bold text-[#0A192F]">
                  {scenario.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {scenario.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
