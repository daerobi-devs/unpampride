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
  lipClass: string;
  stageClass: string;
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
    badgeClass: "bg-emerald-100/90 text-emerald-800 border-emerald-200/80",
    lipClass: "border-b-emerald-200 hover:border-emerald-300",
    stageClass: "from-emerald-50/90 via-emerald-50/40 to-white",
  },
  {
    code: "FT",
    name: "Teknik",
    majors: "Industri, Mesin, Elektro, Teknik Kimia",
    campuses: ["Viktor", "Serang"],
    image: "/brand/faculties/ft.webp",
    badgeClass: "bg-amber-100/90 text-amber-800 border-amber-200/80",
    lipClass: "border-b-amber-200 hover:border-amber-300",
    stageClass: "from-amber-50/90 via-amber-50/40 to-white",
  },
  {
    code: "FIKOM",
    name: "Ilmu Komputer",
    majors: "Teknik Informatika, Sistem Informasi",
    campuses: ["Viktor", "Pusat", "Serang"],
    image: "/brand/faculties/fikom.webp",
    badgeClass: "bg-blue-100/90 text-[#1E40AF] border-blue-200/80",
    lipClass: "border-b-blue-300/90 hover:border-blue-300",
    stageClass: "from-blue-50/95 via-blue-50/45 to-white",
  },
  {
    code: "FKIP",
    name: "Keguruan & Pendidikan",
    majors: "PPKn, Pendidikan Ekonomi, PPG",
    campuses: ["Pusat", "Witana Harja", "Serang"],
    image: "/brand/faculties/fkip.webp",
    badgeClass: "bg-sky-100/90 text-sky-800 border-sky-200/80",
    lipClass: "border-b-sky-200 hover:border-sky-300",
    stageClass: "from-sky-50/90 via-sky-50/40 to-white",
  },
  {
    code: "FH",
    name: "Hukum",
    majors: "Ilmu Hukum (S1)",
    campuses: ["Pusat", "Viktor", "Serang"],
    image: "/brand/faculties/fh.webp",
    badgeClass: "bg-stone-200/75 text-stone-800 border-stone-300/70",
    lipClass: "border-b-stone-300/80 hover:border-stone-300",
    stageClass: "from-stone-100/85 via-stone-50/50 to-white",
  },
  {
    code: "FS",
    name: "Sastra",
    majors: "Sastra Inggris, Sastra Indonesia",
    campuses: ["Pusat", "Viktor"],
    image: "/brand/faculties/fs.webp",
    badgeClass: "bg-rose-100/90 text-rose-800 border-rose-200/80",
    lipClass: "border-b-rose-200 hover:border-rose-300",
    stageClass: "from-rose-50/90 via-rose-50/40 to-white",
  },
  {
    code: "FAI",
    name: "Agama Islam",
    majors: "Manajemen Pendidikan Islam, Ekonomi Syariah",
    campuses: ["Witana Harja", "Pusat"],
    image: "/brand/faculties/fai.webp",
    badgeClass: "bg-teal-100/90 text-teal-800 border-teal-200/80",
    lipClass: "border-b-teal-200 hover:border-teal-300",
    stageClass: "from-teal-50/90 via-teal-50/40 to-white",
  },
  {
    code: "FKD",
    name: "Komunikasi & Desain",
    majors: "Ilmu Komunikasi, Desain Komunikasi Visual",
    campuses: ["Viktor", "Pusat"],
    image: "/brand/faculties/fkd.webp",
    badgeClass: "bg-violet-100/90 text-violet-800 border-violet-200/80",
    lipClass: "border-b-violet-200 hover:border-violet-300",
    stageClass: "from-violet-50/90 via-violet-50/40 to-white",
  },
  {
    code: "FMIPA",
    name: "MIPA",
    majors: "Matematika, Biologi",
    campuses: ["Viktor", "Serang"],
    image: "/brand/faculties/fmipa.webp",
    badgeClass: "bg-cyan-100/90 text-cyan-800 border-cyan-200/80",
    lipClass: "border-b-cyan-200 hover:border-cyan-300",
    stageClass: "from-cyan-50/90 via-cyan-50/40 to-white",
  },
  {
    code: "S2",
    name: "Pascasarjana",
    majors: "Magister Manajemen, Hukum, TI",
    campuses: ["Pusat", "Viktor"],
    image: "/brand/faculties/pascasarjana.webp",
    badgeClass: "bg-[#FFB800]/20 text-[#7A5000] border-[#FFB800]/45",
    lipClass: "border-b-[#E5A93B]/65 hover:border-[#E5A93B]/80",
    stageClass: "from-amber-50/95 via-amber-50/40 to-white",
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

        {/* Distinct 3D Tactile Clay Showcase Grid */}
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
          {FACULTIES.map((faculty) => {
            const matchesCampus =
              selectedCampus === "all" || faculty.campuses.includes(selectedCampus);

            return (
              <article
                key={faculty.code}
                className={`group relative flex flex-col overflow-hidden rounded-[2rem] border border-white/90 border-b-[5px] bg-white p-3.5 transition-all duration-300 ease-out ${
                  matchesCampus
                    ? `${faculty.lipClass} opacity-100 shadow-[0_14px_28px_-10px_rgba(10,25,47,0.12),0_4px_10px_-2px_rgba(10,25,47,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] hover:-translate-y-2 odd:hover:-rotate-1 even:hover:rotate-1 hover:shadow-[0_24px_42px_-12px_rgba(30,64,175,0.18),0_8px_16px_-4px_rgba(10,25,47,0.08)]`
                    : "border-b-slate-200/60 opacity-35 saturate-50"
                }`}
              >
                {/* Soft 3D Recessed Pastel Stage for Big Crisp 3D Miniature */}
                <div
                  className={`relative flex items-center justify-center overflow-hidden rounded-[1.45rem] bg-gradient-to-b px-1.5 pt-5 pb-1 shadow-[inset_0_2px_10px_rgba(10,25,47,0.04)] ${faculty.stageClass}`}
                >
                  <span
                    className={`absolute top-2.5 left-2.5 z-10 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow-2xs ${faculty.badgeClass}`}
                  >
                    {faculty.code}
                  </span>

                  <div className="relative flex h-36 w-full items-center justify-center sm:h-40 lg:h-44">
                    <img
                      src={faculty.image}
                      alt={`Ikon 3D Fakultas ${faculty.name}`}
                      width={320}
                      height={320}
                      loading="lazy"
                      className="h-full w-full scale-[1.08] object-contain mix-blend-multiply transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.18] group-hover:drop-shadow-[0_14px_18px_rgba(10,25,47,0.16)]"
                    />
                  </div>
                </div>

                {/* Clean Typography & Prodi List */}
                <div className="flex flex-1 flex-col px-1.5 pt-3.5 pb-1 text-center">
                  <h3 className="font-display text-[15px] font-extrabold leading-snug tracking-[-0.015em] text-[#0A192F]">
                    {faculty.name}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-500">
                    {faculty.majors}
                  </p>

                  {/* Quiet Campus Tags */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1 border-t border-slate-100/90 pt-3">
                    {faculty.campuses.map((c) => (
                      <span
                        key={c}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                          selectedCampus === c
                            ? "bg-[#1E40AF] text-white shadow-2xs"
                            : "bg-[#F5F8FF] text-slate-600"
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

        {/* Calm 3D Elevated Cross-Major Collaboration Spotlight */}
        <div className="mt-12 rounded-[2.25rem] border border-white/90 border-b-[5px] border-b-blue-200/80 bg-white p-6 shadow-[0_18px_38px_-12px_rgba(10,25,47,0.09),inset_0_1px_0_rgba(255,255,255,0.95)] sm:p-8">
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
