import React from "react";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";

export function LandingHero() {
  return (
    <section className="relative flex flex-col justify-between overflow-hidden bg-white pt-6 sm:pt-8 lg:min-h-[calc(100dvh-72px)] lg:pt-9">
      {/* Centered Headline, Subtitle & Dual Pill CTAs */}
      <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h1 className="text-[2rem] font-extrabold leading-[1.08] tracking-tight text-[#0A192F] sm:text-5xl lg:text-[3.5rem]">
          Temukan Circle Belajar,
          <br />
          Bangun <span className="text-[#1E40AF]">Tim Impianmu.</span>
        </h1>

        <p className="mx-auto mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:mt-4 sm:text-base lg:text-[1.05rem]">
          Terhubung dengan mahasiswa lintas 10 fakultas &amp; 25+ prodi UNPAM untuk
          belajar bareng, proyek lomba, dan pertemanan positif tanpa sebar nomor WA.
        </p>

        <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:mt-6 sm:flex-row sm:gap-3">
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0A192F] px-7 py-3 text-sm font-bold text-white shadow-md shadow-[#0A192F]/18 transition-all duration-150 hover:bg-[#1E40AF] hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto sm:py-3.5"
          >
            <span>Gabung Gratis</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#cara-kerja"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3 text-sm font-bold text-[#0A192F] shadow-xs transition-all duration-150 hover:border-blue-200 hover:bg-[#F5F8FF] hover:text-[#1E40AF] sm:w-auto sm:py-3.5"
          >
            <Compass className="h-4 w-4 text-[#1E40AF]" />
            <span>Jelajahi Cara Kerja</span>
          </a>
        </div>
      </div>

      {/* Seamless Close-Up 3D Group Selfie Artwork (Pride Holding Camera + Diverse Friends) */}
      <div className="relative z-0 mx-auto -mt-2 w-full max-w-[1380px] sm:-mt-4 lg:-mt-8">
        <div className="relative w-full">
          <img
            src="/brand/hero-community-v2.webp"
            alt="Pride sang maskot memegang kamera bersama mahasiswa beragam dalam pose selfie ceria"
            width={2048}
            height={1071}
            className="mx-auto block h-auto w-full object-contain object-bottom select-none"
            fetchPriority="high"
          />

          {/* Soft Left & Right Side Feathers so edges never look sharply boxed on wide screens */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-16 bg-gradient-to-r from-white to-transparent sm:block md:w-24 lg:w-32"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-16 bg-gradient-to-l from-white to-transparent sm:block md:w-24 lg:w-32"
          />
        </div>
      </div>

      {/* Full-Width Seamless Bottom Mist + Soft Wave melting Hero into Ice Blue Notebook Section */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-b from-transparent via-[#F5F8FF]/65 to-[#F5F8FF] sm:h-28 lg:h-32"
      />
    </section>
  );
}
