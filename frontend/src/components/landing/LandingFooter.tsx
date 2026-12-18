import React from "react";
import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";
import { PrideMascot } from "@/components/brand/PrideMascot";

const QUICK_LINKS = [
  { label: "Fitur Utama", href: "#fitur" },
  { label: "Cara Kerja", href: "#cara-kerja" },
  { label: "10 Fakultas UNPAM", href: "#fakultas" },
  { label: "Masuk / Daftar", href: "/login" },
];

const COLLAB_MODES = [
  { label: "Smart Matchmaking 1-on-1", href: "/login" },
  { label: "Study Pods Instant Join", href: "/login" },
  { label: "Project & Lomba Hub Multi-Role", href: "/login" },
  { label: "Campus Connect Lintas Jurusan", href: "/login" },
];

const CAMPUS_LIST = [
  "Kampus Pusat (Pamulang)",
  "Kampus Viktor (Buaran)",
  "Kampus Witana Harja",
  "Kampus Serang (PSDKU)",
  "Sesi Online & Hybrid (Google Meet)",
];

export function LandingFooter() {
  return (
    <div className="bg-white">
      {/* Subtle Organic Wave Transition from Ice Blue (#F5F8FF) into Pure White */}
      <div aria-hidden="true" className="w-full overflow-hidden bg-[#F5F8FF] leading-none">
        <svg
          viewBox="0 0 1440 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="block h-10 w-full sm:h-14 lg:h-16"
        >
          <path
            d="M0 28C320 4 640 8 960 36C1160 54 1320 50 1440 24V64H0V28Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Final CTA Banner */}
      <section className="relative bg-white py-16 sm:py-22">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-[#1E40AF] px-6 py-12 shadow-xl shadow-[#1E40AF]/20 sm:px-12 sm:py-14 lg:px-16">
            {/* Subtle geometric sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#2563EB]/70 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#FFB800]/15 blur-2xl"
            />

            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFB800]/45 bg-[#0A192F]/35 px-3.5 py-1 text-xs font-bold text-[#FFB800]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>100% Gratis &bull; Terbuka untuk Reg A, B &amp; C</span>
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Siap Temukan Partner Belajar &amp; Tim Proyek Pertamamu di UNPAM?
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-blue-100 sm:text-base">
                  Lengkapi profil 15 detik, pilih topik yang sedang kamu pelajari atau
                  kuasai, dan mulai berkolaborasi lintas 10 fakultas tanpa harus menunggu
                  kenal satu kelas.
                </p>

                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFB800] px-6 py-3.5 text-sm font-extrabold text-[#0A192F] shadow-md shadow-black/15 transition-all duration-150 hover:bg-[#F5B000] hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    <span>Gabung Gratis Sekarang</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
                  >
                    Sudah Punya Akun? Masuk
                  </Link>
                </div>
              </div>

              <div className="flex justify-center lg:col-span-4 lg:justify-end">
                <div className="rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
                  <PrideMascot size="md" mood="study" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Navy Full-Width Footer */}
      <footer className="bg-[#0A192F] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Brand Column */}
            <div className="lg:col-span-4">
              <UnpamPrideLogo variant="dark" size="md" />
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                Platform peer-learning matchmaking, project hub, dan campus connect
                gratis untuk mempertemukan mahasiswa Universitas Pamulang lintas 10
                fakultas dan 25+ program studi.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-blue-100">
                <ShieldCheck className="h-4 w-4 text-[#FFB800]" />
                <span>Privasi Aman &bull; Tanpa Wajib Nomor WA</span>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Navigasi
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {QUICK_LINKS.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("/") ? (
                      <Link
                        href={link.href}
                        className="text-slate-400 transition-colors hover:text-[#FFB800]"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-slate-400 transition-colors hover:text-[#FFB800]"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Modes */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Mode Kolaborasi
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {COLLAB_MODES.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="text-slate-400 transition-colors hover:text-white"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Campus Coverage */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Cakupan Kampus UNPAM
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
                {CAMPUS_LIST.map((campus) => (
                  <li key={campus} className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FFB800]" />
                    <span>{campus}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 text-xs text-slate-400 sm:flex-row sm:items-center">
            <p>
              &copy; {new Date().getFullYear()} UNPAM PRIDE. Platform komunitas kolaborasi
              akademik mahasiswa Universitas Pamulang.
            </p>
            <p className="text-slate-500">
              Inisiatif komunitas mahasiswa UNPAM &bull; Bukan portal akademik resmi my.unpam.ac.id
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
