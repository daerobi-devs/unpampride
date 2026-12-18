"use client";

import React, { useState } from "react";
import {
  Atom,
  BookOpen,
  Code2,
  GraduationCap,
  Landmark,
  Languages,
  MapPin,
  Palette,
  Scale,
  TrendingUp,
  Users,
  Wrench,
  Sparkles,
} from "lucide-react";

type CampusKey = "all" | "Pusat" | "Viktor" | "Witana Harja" | "Serang";

interface FacultyItem {
  code: string;
  name: string;
  majors: string;
  campuses: Exclude<CampusKey, "all">[];
  icon: React.ComponentType<{ className?: string }>;
  iconClass: string;
}

const CAMPUSES: {
  key: CampusKey;
  label: string;
  spot: string;
  detail: string;
}[] = [
  {
    key: "all",
    label: "Semua Kampus (4 Lokasi)",
    spot: "Pusat, Viktor, Witana Harja, Serang & Online",
    detail:
      "Kolaborasi terbuka lintas kampus maupun hybrid via Google Meet untuk kelas Reguler A, B, dan C.",
  },
  {
    key: "Pusat",
    label: "Kampus Pusat",
    spot: "Jl. Surya Kencana No.1, Pamulang",
    detail:
      "Titik kumpul strategis mahasiswa FEB, FH, FS, FKIP, dan Pascasarjana.",
  },
  {
    key: "Viktor",
    label: "Kampus Viktor",
    spot: "Jl. Raya Puspitek, Buaran",
    detail:
      "Pusat kegiatan lintas jurusan FT, FIKOM, FKD, FMIPA, dan Perpustakaan Viktor Lt. 2.",
  },
  {
    key: "Witana Harja",
    label: "Kampus Witana Harja",
    spot: "Pamulang Barat, Tangerang Selatan",
    detail:
      "Area studi & ruang kolaborasi aktif untuk FAI, FKIP, dan kelompok belajar sore/malam.",
  },
  {
    key: "Serang",
    label: "Kampus Serang",
    spot: "PSDKU Serang, Banten",
    detail:
      "Menghubungkan mahasiswa UNPAM Serang dengan seluruh jejaring proyek dan Study Pod UNPAM.",
  },
];

const FACULTIES: FacultyItem[] = [
  {
    code: "FEB",
    name: "Fakultas Ekonomi & Bisnis",
    majors: "Manajemen, Akuntansi, Akuntansi Perpajakan",
    campuses: ["Pusat", "Viktor", "Serang"],
    icon: TrendingUp,
    iconClass: "bg-sky-50 text-sky-700 border-sky-100",
  },
  {
    code: "FT",
    name: "Fakultas Teknik",
    majors: "Teknik Industri, Mesin, Elektro, Teknik Kimia",
    campuses: ["Viktor", "Serang"],
    icon: Wrench,
    iconClass: "bg-indigo-50 text-indigo-700 border-indigo-100",
  },
  {
    code: "FIKOM",
    name: "Fakultas Ilmu Komputer",
    majors: "Teknik Informatika, Sistem Informasi",
    campuses: ["Viktor", "Pusat", "Serang"],
    icon: Code2,
    iconClass: "bg-blue-50 text-[#1E40AF] border-blue-100",
  },
  {
    code: "FKIP",
    name: "Fakultas Keguruan & Ilmu Pendidikan",
    majors: "PPKn, Pendidikan Ekonomi, PPG",
    campuses: ["Pusat", "Witana Harja", "Serang"],
    icon: BookOpen,
    iconClass: "bg-emerald-50 text-emerald-700 border-emerald-100",
  },
  {
    code: "FH",
    name: "Fakultas Hukum",
    majors: "Ilmu Hukum (S1)",
    campuses: ["Pusat", "Viktor", "Serang"],
    icon: Scale,
    iconClass: "bg-amber-50 text-amber-700 border-amber-100",
  },
  {
    code: "FS",
    name: "Fakultas Sastra",
    majors: "Sastra Inggris, Sastra Indonesia",
    campuses: ["Pusat", "Viktor"],
    icon: Languages,
    iconClass: "bg-rose-50 text-rose-700 border-rose-100",
  },
  {
    code: "FAI",
    name: "Fakultas Agama Islam",
    majors: "Manajemen Pendidikan Islam, Ekonomi Syariah",
    campuses: ["Witana Harja", "Pusat"],
    icon: Landmark,
    iconClass: "bg-teal-50 text-teal-700 border-teal-100",
  },
  {
    code: "FKD",
    name: "Fakultas Ilmu Komunikasi & Desain",
    majors: "Ilmu Komunikasi, Desain Komunikasi Visual",
    campuses: ["Viktor", "Pusat"],
    icon: Palette,
    iconClass: "bg-violet-50 text-violet-700 border-violet-100",
  },
  {
    code: "FMIPA",
    name: "Fakultas MIPA",
    majors: "Matematika, Biologi",
    campuses: ["Viktor", "Serang"],
    icon: Atom,
    iconClass: "bg-cyan-50 text-cyan-700 border-cyan-100",
  },
  {
    code: "Pascasarjana",
    name: "Program Pascasarjana (S2)",
    majors: "Magister Manajemen, Magister Hukum, Magister TI",
    campuses: ["Pusat", "Viktor"],
    icon: GraduationCap,
    iconClass: "bg-[#FFB800]/15 text-[#8A5A00] border-[#FFB800]/35",
  },
];

const CROSS_MAJOR_SCENARIOS = [
  {
    title: "Tim PKM & Lomba Startup Kampus",
    faculties: ["FIKOM", "FEB", "FKD"],
    description:
      "Mahasiswa TI membangun produk web, FEB menyusun model bisnis, dan DKV merancang pitch deck & antarmuka.",
  },
  {
    title: "Klinik Skripsi, Statistika & Penulisan",
    faculties: ["FMIPA", "FKIP", "FS"],
    description:
      "Diskusi olah data kuantitatif bersama FMIPA serta review tata bahasa akademik bersama rekan Sastra & FKIP.",
  },
  {
    title: "Kajian Regulasi Digital & Bisnis",
    faculties: ["FH", "FAI", "Pascasarjana"],
    description:
      "Bedah studi kasus hukum bisnis, etika digital, dan ekonomi syariah dengan sudut pandang multidisiplin.",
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
        {/* Header */}
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Cakupan Seluruh UNPAM</span>
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0A192F] sm:text-4xl">
            10 Fakultas, 25+ Prodi, dan 4 Kampus dalam Satu Ekosistem
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Taksonomi topik berlapis memastikan mahasiswa dari prodi besar maupun prodi
            spesialis tetap mudah menemukan rekan belajar dan tim proyek lintas jurusan.
          </p>
        </div>

        {/* Interactive 4-Campus Selector */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
          {CAMPUSES.map((campus) => {
            const isActive = selectedCampus === campus.key;
            return (
              <button
                key={campus.key}
                type="button"
                onClick={() => setSelectedCampus(campus.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 sm:text-sm ${
                  isActive
                    ? "bg-[#1E40AF] text-white shadow-sm shadow-[#1E40AF]/25"
                    : "border border-slate-200/90 bg-white text-[#0A192F] hover:border-blue-300 hover:text-[#1E40AF]"
                }`}
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{campus.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Campus Info Bar */}
        <div className="mx-auto mt-5 max-w-3xl rounded-2xl border border-blue-100 bg-white px-5 py-3.5 text-center shadow-2xs">
          <p className="text-xs font-bold text-[#1E40AF]">{activeCampusMeta.spot}</p>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            {activeCampusMeta.detail}
          </p>
        </div>

        {/* 10-Faculty Grid */}
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {FACULTIES.map((faculty) => {
            const Icon = faculty.icon;
            const matchesCampus =
              selectedCampus === "all" || faculty.campuses.includes(selectedCampus);

            return (
              <div
                key={faculty.code}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 transition-all duration-200 ${
                  matchesCampus
                    ? "border-slate-200/85 opacity-100 shadow-xs hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                    : "border-slate-200/50 opacity-45"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${faculty.iconClass}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-lg bg-[#F5F8FF] px-2.5 py-1 text-xs font-extrabold tracking-wide text-[#0A192F] border border-blue-100">
                      {faculty.code}
                    </span>
                  </div>

                  <h3 className="mt-4 text-sm font-extrabold leading-snug text-[#0A192F]">
                    {faculty.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {faculty.majors}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-1 border-t border-slate-100 pt-3">
                  {faculty.campuses.map((c) => (
                    <span
                      key={c}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        selectedCampus === c
                          ? "bg-[#1E40AF] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Cross-Major Collaboration Spotlight */}
        <div className="mt-12 rounded-3xl border border-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFB800]/15 text-[#8A5A00] border border-[#FFB800]/35">
                <Sparkles className="h-5 w-5 text-[#E5A93B]" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0A192F] sm:text-lg">
                  Kekuatan Kolaborasi Lintas Jurusan
                </h3>
                <p className="text-xs text-slate-500 sm:text-sm">
                  Contoh sinergi nyata antar mahasiswa lintas fakultas di UNPAM PRIDE
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#F5F8FF] px-3 py-1 text-xs font-bold text-[#1E40AF] border border-blue-100">
              <Users className="h-3.5 w-3.5" />
              <span>Mendukung Reg A, B &amp; C</span>
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {CROSS_MAJOR_SCENARIOS.map((scenario) => (
              <div
                key={scenario.title}
                className="rounded-2xl border border-slate-100 bg-[#F5F8FF]/70 p-5"
              >
                <div className="flex flex-wrap gap-1.5">
                  {scenario.faculties.map((code) => (
                    <span
                      key={code}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#1E40AF] border border-blue-100 shadow-2xs"
                    >
                      {code}
                    </span>
                  ))}
                </div>
                <h4 className="mt-3 text-sm font-extrabold text-[#0A192F]">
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
