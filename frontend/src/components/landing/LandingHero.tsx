import React from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export function LandingHero() {
  return (
    <section className="relative overflow-hidden bg-white pt-10 sm:pt-14 lg:pt-16">
      {/* Centered Headline, Subtitle & Dual Pill CTAs */}
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[#0A192F] sm:text-5xl lg:text-[3.5rem]">
          Temukan Circle Belajar,
          <br />
          Bangun <span className="text-[#1E40AF]">Tim Impianmu.</span>
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:mt-5 sm:text-base lg:text-lg">
          Terhubung dengan mahasiswa lintas 10 fakultas &amp; 25+ prodi UNPAM untuk
          belajar bareng, proyek lomba, dan pertemanan positif tanpa sebar nomor WA.
        </p>

        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:mt-8 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0A192F] px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-[#0A192F]/18 transition-all duration-150 hover:bg-[#1E40AF] hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto"
          >
            <span>Gabung Gratis</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#cara-kerja"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3.5 text-sm font-bold text-[#0A192F] shadow-xs transition-all duration-150 hover:border-blue-200 hover:bg-[#F5F8FF] hover:text-[#1E40AF] sm:w-auto"
          >
            <Compass className="h-4 w-4 text-[#1E40AF]" />
            <span>Jelajahi Cara Kerja</span>
          </a>
        </div>
      </div>

      {/* Seamless Wide 3D Group Selfie Artwork (Pride + Diverse Indonesian Friends) */}
      <div className="relative mx-auto -mt-4 max-w-7xl px-0 sm:-mt-10 lg:-mt-20">
        <img
          src="/brand/hero-community.webp"
          alt="Pride sang maskot bersama mahasiswa beragam dalam pose selfie ceria"
          width={1408}
          height={768}
          className="mx-auto block w-full h-auto object-contain select-none"
          fetchPriority="high"
        />
      </div>

      {/* Soft seamless transition strip into next Ice Blue section */}
      <div className="w-full h-2 bg-gradient-to-b from-white to-[#F5F8FF]" />
    </section>
  );
}
