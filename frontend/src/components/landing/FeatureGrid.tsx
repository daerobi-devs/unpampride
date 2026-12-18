import React from "react";
import {
  Check,
  Layers,
  MessageSquare,
  SlidersHorizontal,
  Users,
} from "lucide-react";

const FEATURES = [
  {
    id: "matchmaking",
    title: "Smart Matchmaking",
    tag: "Weighted Scoring & Cosine Similarity",
    description:
      "Algoritma pencocokan 4 dimensi menghitung kecocokan topik & skill (40%), irisan jadwal Reg A/B/C (25%), lokasi kampus & mode (20%), serta skor kepercayaan peer-review (15%).",
    highlights: [
      "Mendukung Peer Parity & Complementary Skill",
      "Transparansi alasan cocok di setiap kartu",
      "Anti-Zero Match dengan fallback lintas jurusan",
    ],
    icon: SlidersHorizontal,
    iconBoxClass: "bg-sky-50 text-sky-700 border-sky-100",
    tagClass: "bg-sky-50/80 text-sky-800 border-sky-200/70",
  },
  {
    id: "study-pods",
    title: "Study Pods Instant Join",
    tag: "Kelompok Belajar 2-5 Orang",
    description:
      "Buat ruang belajar terbuka atau langsung klik gabung tanpa menunggu persetujuan berbelit. Ideal untuk bedah materi UTS/UAS, latihan soal, hingga diskusi jurnal bersama.",
    highlights: [
      "Gabung instan selama kuota 2-5 orang tersedia",
      "Filter mudah berdasarkan fakultas & kampus",
      "Otomatis masuk ruang diskusi terstruktur",
    ],
    icon: Users,
    iconBoxClass: "bg-emerald-50 text-emerald-700 border-emerald-100",
    tagClass: "bg-emerald-50/80 text-emerald-800 border-emerald-200/70",
  },
  {
    id: "project-hub",
    title: "Project & Lomba Hub Multi-Role",
    tag: "Kolaborasi Tim Lintas Fakultas",
    description:
      "Bentuk tim PKM, lomba nasional, KP, atau proyek aplikasi dengan daftar kebutuhan peran spesifik—seperti UI/UX (DKV), Backend (TI), dan Bisnis (Manajemen).",
    highlights: [
      "Banyak role & kuota spesifik dalam 1 proyek",
      "Alur Request to Join yang dikurasi ketua tim",
      "Menjembatani talenta dari 10 fakultas UNPAM",
    ],
    icon: Layers,
    iconBoxClass: "bg-amber-50 text-amber-700 border-amber-100",
    tagClass: "bg-amber-50/80 text-amber-800 border-amber-200/80",
  },
  {
    id: "realtime-chat",
    title: "Chat Real-Time + Kirim Gambar Aman",
    tag: "Privasi Terjaga Tanpa Nomor WA",
    description:
      "Diskusi langsung di ruang chat built-in dengan dukungan kirim foto catatan, soal, atau wireframe hingga 5 MB tanpa harus membagikan nomor HP/WhatsApp pribadi.",
    highlights: [
      "Agenda & icebreaker 45 menit otomatis anti-ghosting",
      "Penjadwalan Google Meet & titik temu kampus",
      "Dilengkapi fitur Report & Block sejak hari pertama",
    ],
    icon: MessageSquare,
    iconBoxClass: "bg-indigo-50 text-indigo-700 border-indigo-100",
    tagClass: "bg-indigo-50/80 text-indigo-800 border-indigo-200/70",
  },
];

export function FeatureGrid() {
  return (
    <section id="fitur" className="relative bg-[#F5F8FF] py-16 sm:py-22 lg:py-26">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-white px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
            Fitur Inti Platform
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0A192F] sm:text-4xl">
            Dirancang untuk Kolaborasi Akademik yang Benar-Benar Berjalan
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Bukan pencarian acak di grup chat yang cepat tenggelam. Setiap fitur dibangun
            untuk memastikan kecocokan yang terukur, diskusi terarah, dan privasi mahasiswa
            tetap terlindungi.
          </p>
        </div>

        {/* 4 Clean Feature Cards */}
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-7">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-7 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg hover:shadow-slate-900/5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${feature.iconBoxClass}`}
                    >
                      <Icon className="h-6 w-6" />
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${feature.tagClass}`}
                    >
                      {feature.tag}
                    </span>
                  </div>

                  <h3 className="mt-6 text-xl font-extrabold tracking-tight text-[#0A192F]">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>

                <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-5">
                  {feature.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm font-medium text-[#0A192F]"
                    >
                      <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#F5F8FF] text-[#1E40AF]">
                        <Check className="h-3 w-3 stroke-[2.75]" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
