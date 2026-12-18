"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Search } from "lucide-react";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import type { UserProfile } from "@/lib/types";

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  "/discover": {
    title: "Discover",
    subtitle: "Rekomendasi partner belajar, tim proyek, dan koneksi lintas jurusan",
  },
  "/pods": {
    title: "Study Pods",
    subtitle: "Kelompok belajar terbuka lintas fakultas UNPAM (instant join)",
  },
  "/projects": {
    title: "Project Hub",
    subtitle: "Cari tim proyek, lomba, PKM, dan tugas besar multi-role",
  },
  "/connect": {
    title: "Campus Connect",
    subtitle: "Direktori mahasiswa UNPAM lintas 10 fakultas dan 4 kampus",
  },
  "/messages": {
    title: "Messages",
    subtitle: "Diskusi real-time, kirim gambar catatan, dan agenda kolaborasi",
  },
  "/schedule": {
    title: "Schedule",
    subtitle: "Kelola jadwal sesi belajar, Google Meet, dan peer-review",
  },
  "/profile": {
    title: "Profile & Verification",
    subtitle: "Atur profil akademik, slot waktu luang, dan verifikasi KTM",
  },
  "/admin": {
    title: "Admin / Mitra Dashboard",
    subtitle: "Statistik topik populer, verifikasi KTM, dan moderasi laporan",
  },
};

export interface TopHeaderProps {
  user: UserProfile | null;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export function TopHeader({ user, onOpenMobileMenu, onLogout }: TopHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");

  const matchedKey =
    Object.keys(ROUTE_META).find(
      (k) => pathname === k || pathname.startsWith(`${k}/`)
    ) || "/discover";
  const meta = ROUTE_META[matchedKey];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/connect?search=${encodeURIComponent(q)}`);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-7 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile Trigger + Breadcrumb / Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-2 rounded-xl text-[#0A192F] hover:bg-[#F5F8FF] border border-slate-200/80 transition-colors cursor-pointer"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs font-semibold text-slate-400">
              UNPAM PRIDE
            </span>
            <span className="hidden sm:inline text-slate-300">/</span>
            <h1 className="text-base sm:text-lg font-extrabold text-[#0A192F] tracking-tight truncate">
              {meta.title}
            </h1>
          </div>
          <p className="hidden md:block text-xs text-slate-500 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Right: Quick Search + User Status + Logout */}
      <div className="flex items-center gap-3">
        <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
          <Search
            size={15}
            className="absolute left-3 text-slate-400 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari mahasiswa, topik, atau prodi..."
            aria-label="Cari mahasiswa atau topik"
            className="w-56 lg:w-64 pl-9 pr-3.5 py-1.5 text-xs font-medium text-[#0A192F] bg-[#F5F8FF] border border-slate-200/90 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF] transition-all"
          />
        </form>

        {user && (
          <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200/80">
            {user.is_verified && (
              <div className="hidden sm:block">
                <VerifiedBadge verified size="sm" />
              </div>
            )}

            <Link
              href="/profile"
              className="flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-[#F5F8FF] transition-colors"
            >
              <StudentAvatar
                src={user.avatar_url || user.avatar_path}
                name={user.full_name}
                seed={user.id}
                size="sm"
                verified={Boolean(user.is_verified)}
              />
              <div className="hidden xl:block text-left leading-tight">
                <div className="text-xs font-bold text-[#0A192F] max-w-[130px] truncate">
                  {user.full_name}
                </div>
                <div className="text-[11px] text-slate-500 max-w-[130px] truncate">
                  {user.major_name || (user.role === "mitra_admin" ? "Mitra Admin" : "Lengkapi Profil")}
                </div>
              </div>
            </Link>

            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari akun"
              aria-label="Keluar dari akun"
              className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
