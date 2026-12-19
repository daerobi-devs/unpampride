import React from "react";
import {
  ArrowUpRight,
  Compass,
  FolderKanban,
  MessageSquare,
  Search,
  Sparkles,
  User,
  Users,
  Wifi,
  BatteryCharging,
  Bell,
} from "lucide-react";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";

const PROBLEMS = [
  "Susah nyari teman belajar satu frekuensi di luar kelas sendiri.",
  "Grup chat kelas gampang penuh dan diskusi penting cepat tenggelam.",
  "Canggung mulai obrolan duluan kalau belum tahu minat & kesamaannya.",
  "Mau ikut lomba atau PKM tapi bingung cari anggota lintas jurusan.",
  "Jadwal kuliah Reg A, B, dan C beda-beda jadi susah janjian.",
];

const SOLUTIONS = [
  "Rekomendasi teman belajar sesuai minat, topik, dan waktu luangmu.",
  "Ruang Study Pod yang rapi dan gampang diikuti kapan saja.",
  "Chat & kirim catatan langsung di dalam aplikasi dengan rapi.",
  "Project Hub khusus buat kumpulin tim lintas 10 fakultas UNPAM.",
  "Filter simpel per kampus & jadwal kelas biar nggak ribet.",
];

function MiniPhonePreview() {
  return (
    <div className="relative mx-auto aspect-[9/19.2] w-[250px] rounded-[2.9rem] bg-gradient-to-b from-slate-800 via-[#0A192F] to-slate-900 p-[7px] shadow-[0_34px_68px_-16px_rgba(10,25,47,0.46),0_0_0_1.5px_rgba(255,255,255,0.16)] sm:w-[268px]">
      {/* Metallic side button accents */}
      <span
        aria-hidden="true"
        className="absolute -left-[2.5px] top-24 h-7 w-[2.5px] rounded-l bg-slate-600"
      />
      <span
        aria-hidden="true"
        className="absolute -left-[2.5px] top-36 h-12 w-[2.5px] rounded-l bg-slate-600"
      />
      <span
        aria-hidden="true"
        className="absolute -right-[2.5px] top-28 h-16 w-[2.5px] rounded-r bg-slate-600"
      />

      {/* Screen */}
      <div className="flex h-full flex-col overflow-hidden rounded-[2.35rem] bg-white">
        {/* Status Bar + Dynamic Island */}
        <div className="relative flex shrink-0 items-center justify-between px-5 pt-3 pb-2 text-[10px] font-bold text-[#0A192F]">
          <span>09:41</span>
          <div className="h-[18px] w-[68px] rounded-full bg-[#0A192F]" />
          <div className="flex items-center gap-1">
            <Wifi className="h-2.5 w-2.5" />
            <BatteryCharging className="h-3 w-3" />
          </div>
        </div>

        {/* App Header */}
        <div className="flex shrink-0 items-center justify-between px-4 pt-2 pb-2.5">
          <div>
            <p className="text-[11px] font-extrabold leading-tight text-[#0A192F]">
              Halo, Mahasiswa
            </p>
            <p className="text-[9px] font-medium text-slate-400">
              Kampus Viktor · FIKOM
            </p>
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5F8FF] text-[#1E40AF]">
            <Bell className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* Promo Banner inside Phone */}
        <div className="mx-3.5 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E40AF] to-[#0A192F] p-3.5 text-white shadow-sm shadow-[#1E40AF]/20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="inline-block rounded-full bg-[#FFB800] px-2 py-0.5 text-[8px] font-extrabold text-[#0A192F]">
                Circle Aktif
              </span>
              <p className="mt-1.5 font-display text-sm font-extrabold leading-tight">
                Belajar Bareng
              </p>
              <p className="mt-0.5 text-[9px] text-blue-100">
                12 Pod lagi buka minggu ini
              </p>
            </div>
            <img
              src="/brand/unpam-pride-shield.png"
              alt="Shield"
              width={42}
              height={42}
              className="h-10 w-10 shrink-0 object-contain drop-shadow"
            />
          </div>
        </div>

        {/* Search Input Mock */}
        <div className="mx-3.5 mt-3 flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-[9px] text-slate-400">
          <Search className="h-3 w-3 text-slate-400" />
          <span>Cari topik atau teman...</span>
        </div>

        {/* Mini Category Icons */}
        <div className="mt-3.5 grid shrink-0 grid-cols-4 gap-1 px-3.5 text-center">
          {[
            { label: "Teman", icon: Compass },
            { label: "Pods", icon: Users },
            { label: "Proyek", icon: FolderKanban },
            { label: "Chat", icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="flex flex-col items-center gap-1">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F8FF] text-[#1E40AF]">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className="text-[8px] font-semibold text-slate-600">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Mini Student Match Cards */}
        <div className="mt-3.5 flex-1 px-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[9.5px] font-extrabold text-[#0A192F]">
              Rekomendasi Buatmu
            </span>
            <span className="text-[8px] font-bold text-[#1E40AF]">Lihat</span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            {[
              { name: "Dinda A.", dept: "DKV · Viktor", img: "/avatars/char-01.png" },
              { name: "Raka P.", dept: "TI · Pusat", img: "/avatars/char-02.png" },
            ].map((p) => (
              <div
                key={p.name}
                className="rounded-xl border border-slate-100 bg-[#F5F8FF]/85 p-2 text-center"
              >
                <div className="mx-auto h-11 w-11 overflow-hidden rounded-full bg-white p-0.5 shadow-2xs">
                  <img
                    src={p.img}
                    alt={p.name}
                    width={44}
                    height={44}
                    className="h-full w-full object-contain"
                  />
                </div>
                <p className="mt-1.5 text-[9px] font-extrabold text-[#0A192F]">
                  {p.name}
                </p>
                <p className="text-[8px] text-slate-500">{p.dept}</p>
                <span className="mt-1.5 block rounded-full bg-[#1E40AF] py-0.5 text-[8px] font-bold text-white">
                  Kenalan
                </span>
              </div>
            ))}
          </div>

          {/* Mini Study Pod Row filling realistic screen height */}
          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-blue-100 bg-white px-2.5 py-2 shadow-2xs">
            <div>
              <p className="text-[8.5px] font-extrabold text-[#0A192F]">
                Diskusi UTS Basis Data
              </p>
              <p className="text-[7.5px] text-slate-500">
                4 teman gabung · Online
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[7.5px] font-bold text-amber-800">
              Gabung
            </span>
          </div>
        </div>

        {/* Mini Bottom Nav + Home Indicator */}
        <div className="shrink-0 border-t border-slate-100 bg-white px-2 pt-2.5 pb-1.5">
          <div className="flex items-center justify-around text-slate-400">
            <Compass className="h-3.5 w-3.5 text-[#1E40AF]" />
            <Users className="h-3.5 w-3.5" />
            <FolderKanban className="h-3.5 w-3.5" />
            <MessageSquare className="h-3.5 w-3.5" />
            <User className="h-3.5 w-3.5" />
          </div>
          <div className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-[#0A192F]/80" />
        </div>
      </div>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="cara-kerja" className="relative overflow-hidden bg-white">
      {/* Organic Wave Transition from Ice Blue into Pure White */}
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

      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        {/* Top Row: Tilted Phone Preview + App Title */}
        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left: Tilted Floating Phone (kisses top rim of blue banner without covering text) */}
          <div className="relative z-20 flex justify-center lg:col-span-6 lg:-mb-14">
            <div className="transition-transform duration-500 ease-out lg:-rotate-12 lg:hover:-rotate-6 lg:hover:-translate-y-2">
              <MiniPhonePreview />
            </div>
          </div>

          {/* Right: Official Brand Wordmark (exact match with Navbar) */}
          <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:pl-4 lg:text-left">
            <p className="text-xs font-bold uppercase tracking-widest text-[#1E40AF]">
              Tampilan Aplikasi
            </p>
            <div className="mt-3">
              <UnpamPrideLogo variant="light" size="lg" />
            </div>
            <p className="mt-3 text-base font-medium text-slate-600 sm:text-lg">
              Teman belajar &amp; kolaborasi kampus
            </p>
          </div>
        </div>

        {/* Chunky Rounded Royal Blue Overview Banner */}
        <div className="relative z-10 mt-10 overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-[#1E40AF] via-[#1E3A8A] to-[#0A192F] px-7 py-10 text-white shadow-[0_24px_54px_-18px_rgba(30,64,175,0.45)] sm:px-10 sm:py-12 lg:mt-6 lg:min-h-[260px] lg:pt-20">
          {/* Subtle decorative rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/6"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-[#FFB800]/10 blur-2xl"
          />

          <div className="relative z-10 grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <span className="font-display text-5xl font-extrabold leading-none text-white/35 sm:text-6xl">
                01
              </span>
              <h3 className="mt-3 font-display text-2xl font-extrabold tracking-[-0.02em] sm:text-3xl">
                Ringkas &amp; <span className="text-[#FFB800]">Langsung Jalan</span>
              </h3>
              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-blue-100/90 sm:text-base">
                Daftar sebentar pakai Google atau email, pilih minat belajar &amp; waktu
                luangmu, lalu langsung gabung circle belajar tanpa ribet.
              </p>
            </div>

            {/* Right Peeking Secondary Phones */}
            <div className="hidden items-end justify-end gap-3 lg:col-span-5 lg:flex lg:-mb-12">
              <div className="w-[155px] overflow-hidden rounded-t-[1.75rem] border-[6px] border-b-0 border-[#0A192F] bg-white p-2.5 shadow-2xl">
                <div className="flex items-center gap-1.5 pb-2">
                  <Sparkles className="h-3 w-3 text-[#FFB800]" />
                  <span className="text-[9px] font-extrabold text-[#0A192F]">
                    Study Pod
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="rounded-xl bg-[#F5F8FF] p-2">
                    <p className="text-[8px] font-bold text-[#1E40AF]">
                      UI/UX &amp; Frontend
                    </p>
                    <p className="text-[7px] text-slate-500">4 gabung · Viktor</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2">
                    <p className="text-[8px] font-bold text-amber-800">
                      Persiapan UTS
                    </p>
                    <p className="text-[7px] text-slate-500">6 gabung · Online</p>
                  </div>
                </div>
              </div>

              <div className="mb-0 w-[135px] overflow-hidden rounded-t-[1.75rem] border-[6px] border-b-0 border-[#0A192F] bg-gradient-to-b from-[#1E40AF] to-[#0A192F] p-3 text-white shadow-2xl">
                <p className="text-[8px] font-bold text-[#FFB800]">Chat Aman</p>
                <div className="mt-2 rounded-xl rounded-bl-sm bg-white/15 p-2 text-[7px] leading-snug">
                  Gas bahas tugas jam 7?
                </div>
                <div className="mt-1.5 ml-auto w-fit rounded-xl rounded-br-sm bg-white p-2 text-[7px] font-bold text-[#0A192F]">
                  Siap!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Staggered Problem vs Solution Cards */}
        <div className="mt-14 grid grid-cols-1 gap-8 lg:mt-16 lg:grid-cols-12 lg:items-start">
          {/* Left: The Problem */}
          <div className="rounded-[2rem] bg-slate-100/95 p-7 sm:p-8 lg:col-span-6">
            <h3 className="font-display text-2xl font-extrabold tracking-[-0.02em] text-[#0A192F]">
              Yang Sering Bikin Ribet
            </h3>
            <ul className="mt-5 space-y-3">
              {PROBLEMS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-slate-700"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A192F] text-white">
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: The Solution (staggered slightly lower) */}
          <div className="rounded-[2rem] bg-gradient-to-br from-[#1E40AF] to-[#0A192F] p-7 text-white shadow-[0_20px_44px_-14px_rgba(30,64,175,0.42)] sm:p-8 lg:col-span-6 lg:mt-14">
            <h3 className="font-display text-2xl font-extrabold tracking-[-0.02em]">
              Yang Kamu Dapat di Sini
            </h3>
            <ul className="mt-5 space-y-3">
              {SOLUTIONS.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-blue-50"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[#1E40AF]">
                    <ArrowUpRight className="h-3 w-3 stroke-[2.5]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
