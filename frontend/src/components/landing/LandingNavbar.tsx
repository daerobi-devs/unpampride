"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";
import { useAuth } from "@/lib/auth-context";

const NAV_LINKS = [
  { label: "Fitur", href: "#fitur" },
  { label: "Cara Kerja", href: "#cara-kerja" },
  { label: "Fakultas", href: "#fakultas" },
];

export function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { isAuthenticated, needsOnboarding, loading } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const workspaceHref = needsOnboarding ? "/onboarding" : "/discover";

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${
        scrolled
          ? "bg-white/92 backdrop-blur-md border-b border-slate-200/80 shadow-sm shadow-slate-900/5"
          : "bg-white/80 backdrop-blur-md border-b border-slate-200/50"
      }`}
    >
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E40AF] rounded-lg"
          aria-label="UNPAM PRIDE Beranda"
        >
          <UnpamPrideLogo variant="light" size="sm" />
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-1"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-[#F5F8FF] hover:text-[#1E40AF]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          {!loading && isAuthenticated ? (
            <Link
              href={workspaceHref}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#1E40AF]/20 transition-all duration-150 hover:bg-[#2563EB] hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <span>Buka Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#0A192F] transition-colors hover:bg-[#F5F8FF] hover:text-[#1E40AF]"
              >
                Masuk
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full bg-[#0A192F] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#0A192F]/18 transition-all duration-150 hover:bg-[#1E40AF] hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span>Gabung Gratis</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          aria-expanded={mobileOpen}
          className="inline-flex md:hidden items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-[#0A192F] transition-colors hover:bg-[#F5F8FF]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200/80 bg-white px-4 pb-5 pt-3 shadow-lg shadow-slate-900/5">
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#0A192F] transition-colors hover:bg-[#F5F8FF] hover:text-[#1E40AF]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4">
            {!loading && isAuthenticated ? (
              <Link
                href={workspaceHref}
                onClick={() => setMobileOpen(false)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
              >
                <span>Buka Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0A192F] transition-colors hover:bg-[#F5F8FF]"
                >
                  Masuk
                </Link>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
                >
                  <span>Gabung Gratis</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
