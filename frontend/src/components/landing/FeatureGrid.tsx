import React from "react";
import { Compass, Layers, MessageSquare, Users } from "lucide-react";

type PinTone = "navy" | "blue" | "gold";

function PushPin({ tone }: { tone: PinTone }) {
  const palette = {
    navy: { top: "#1E293B", body: "#0A192F", rim: "#334155" },
    blue: { top: "#3B82F6", body: "#1E40AF", rim: "#60A5FA" },
    gold: { top: "#FCD34D", body: "#E5A93B", rim: "#FEF08A" },
  }[tone];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-5 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
    >
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        {/* Soft cast shadow onto note */}
        <ellipse cx="22" cy="31" rx="8" ry="3.2" fill="#0A192F" fillOpacity="0.18" />
        {/* Pin body */}
        <circle cx="20" cy="19" r="11.5" fill={palette.body} />
        {/* Pin specular highlight */}
        <ellipse cx="17" cy="15.5" rx="6.5" ry="4.5" fill={palette.top} fillOpacity="0.65" />
        {/* Top cap knob */}
        <circle cx="19" cy="13.5" r="7.5" fill={palette.top} />
        <ellipse cx="16.8" cy="11.3" rx="3.2" ry="1.8" fill={palette.rim} fillOpacity="0.7" />
      </svg>
    </div>
  );
}

const NOTE_CARDS = [
  {
    step: "01",
    title: "Cari teman yang nyambung.",
    description:
      "Ceritain minat belajar & waktu luangmu. Langsung ketemu mahasiswa yang satu frekuensi.",
    icon: Compass,
    frameClass: "bg-[#1E40AF]",
    iconClass: "bg-blue-50 text-[#1E40AF]",
    tiltClass: "md:-rotate-2 md:translate-y-0",
    pinTone: "navy" as PinTone,
  },
  {
    step: "02",
    title: "Gabung circle belajar.",
    description:
      "Masuk kelompok belajar yang lagi aktif atau bikin sendiri buat barengan bahas tugas & ujian.",
    icon: Users,
    frameClass: "bg-[#0A192F]",
    iconClass: "bg-slate-100 text-[#0A192F]",
    tiltClass: "md:rotate-2 md:translate-y-6",
    pinTone: "blue" as PinTone,
  },
  {
    step: "03",
    title: "Bentuk tim proyek.",
    description:
      "Lagi butuh partner lomba, PKM, atau KP? Buka peran yang dicari dan kumpulin tim lintas jurusan.",
    icon: Layers,
    frameClass: "bg-[#0A192F]",
    iconClass: "bg-amber-50 text-[#B45309]",
    tiltClass: "md:-rotate-1 md:translate-y-2",
    pinTone: "gold" as PinTone,
  },
  {
    step: "04",
    title: "Ngobrol aman tanpa nomor WA.",
    description:
      "Chat, kirim foto catatan, dan bagiin file langsung di dalam aplikasi tanpa sebar kontak pribadi.",
    icon: MessageSquare,
    frameClass: "bg-[#1E40AF]",
    iconClass: "bg-blue-50 text-[#1E40AF]",
    tiltClass: "md:rotate-2 md:translate-y-8",
    pinTone: "navy" as PinTone,
  },
];

export function FeatureGrid() {
  return (
    <section
      id="fitur"
      className="relative overflow-hidden bg-[#F5F8FF] pt-8 pb-16 sm:pt-12 sm:pb-22 lg:pt-14 lg:pb-28"
    >
      {/* Subtle horizontal notebook lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 51px, rgba(148, 163, 184, 0.18) 52px)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* Clean Editorial Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[#0A192F] sm:text-4xl lg:text-[2.85rem]">
            Bisa ngapain aja di sini?
          </h2>
          <p className="mt-2 font-display text-2xl font-bold italic tracking-[-0.02em] text-[#1E40AF] sm:text-3xl">
            Simpel, santai, langsung kepake.
          </p>
        </div>

        {/* Pinned Sticky-Note 2x2 Board with Dashed Connector Line */}
        <div className="relative mt-14 sm:mt-16">
          {/* Hand-drawn dashed connector path (desktop only) */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full md:block"
            viewBox="0 0 1000 680"
            fill="none"
            preserveAspectRatio="none"
          >
            {/* 01 -> 02 */}
            <path
              d="M 410 155 Q 495 145 585 170"
              stroke="#0A192F"
              strokeWidth="3"
              strokeDasharray="10 10"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
            {/* 02 -> 03 */}
            <path
              d="M 620 290 C 510 355 430 355 340 420"
              stroke="#0A192F"
              strokeWidth="3"
              strokeDasharray="10 10"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
            {/* 03 -> 04 */}
            <path
              d="M 415 540 Q 505 555 590 545"
              stroke="#0A192F"
              strokeWidth="3"
              strokeDasharray="10 10"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
          </svg>

          <div className="relative z-10 grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-x-16 md:gap-y-14 lg:gap-x-24">
            {NOTE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.step}
                  className={`group relative mx-auto w-full max-w-[360px] rounded-[2rem] p-3.5 shadow-xl shadow-[#0A192F]/12 transition-all duration-300 ease-out hover:z-20 hover:-translate-y-1.5 hover:rotate-0 hover:shadow-2xl hover:shadow-[#0A192F]/16 sm:p-4 ${card.frameClass} ${card.tiltClass}`}
                >
                  <PushPin tone={card.pinTone} />

                  {/* Inner White Paper Card */}
                  <div className="flex min-h-[210px] flex-col justify-between rounded-[1.35rem] bg-white p-6 pt-8 sm:min-h-[224px] sm:p-7 sm:pt-9">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-serif text-3xl italic leading-none text-[#0A192F]/80">
                        {card.step}
                      </span>
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-2xl ${card.iconClass}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="mt-5">
                      <h3 className="font-display text-xl font-extrabold tracking-[-0.02em] text-[#0A192F]">
                        {card.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600">
                        {card.description}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Subtle Bottom Seal Note */}
          <div className="mt-14 flex flex-col items-center justify-center gap-2 text-center md:mt-16">
            <img
              src="/brand/unpam-pride-shield.png"
              alt="Logo UNPAM PRIDE"
              width={40}
              height={40}
              className="h-10 w-10 object-contain drop-shadow-sm"
            />
            <p className="text-sm font-semibold text-[#0A192F]">
              Satu tempat buat <span className="text-[#1E40AF]">kenalan &amp; kolaborasi</span> tanpa ribet.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
