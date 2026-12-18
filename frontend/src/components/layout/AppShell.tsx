"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { MobileBottomNav } from "./MobileBottomNav";
import { Sidebar } from "./Sidebar";
import { TopHeader } from "./TopHeader";
import { InstallPwaPrompt } from "@/components/pwa/InstallPwaPrompt";
import { useAuth } from "@/lib/auth-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, isAuthenticated, needsOnboarding, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isMessagesRoute = pathname === "/messages" || pathname.startsWith("/messages/");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, router]);

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  if (loading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F5F8FF] flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-11 h-11 rounded-2xl bg-[#1E40AF]/10 text-[#1E40AF] flex items-center justify-center">
          <Loader2 size={22} className="animate-spin" />
        </div>
        <p className="text-sm font-semibold text-[#0A192F]">
          Memuat ruang kerja UNPAM PRIDE...
        </p>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] flex bg-[#F5F8FF] overflow-hidden">
      <Sidebar
        user={user}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopHeader
          user={user}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onLogout={handleLogout}
        />

        <InstallPwaPrompt />

        {needsOnboarding && (
          <div className="bg-[#FFB800]/15 border-b border-[#FFB800]/35 px-4 lg:px-7 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0A192F]">
              <Sparkles size={15} className="text-[#E5A93B] shrink-0" />
              <span>
                Lengkapi prodi, kampus, topik, dan slot waktu luang agar skor matchmaking jauh lebih akurat.
              </span>
            </div>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#1E40AF] hover:text-[#2563EB]"
            >
              <span>Lengkapi Sekarang</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        )}

        <main
          className={
            isMessagesRoute
              ? "flex-1 min-h-0 overflow-hidden p-0"
              : "flex-1 overflow-y-auto px-3 py-3.5 sm:px-5 sm:py-5 lg:px-7 lg:py-6"
          }
        >
          <div className={isMessagesRoute ? "h-full w-full" : "max-w-7xl mx-auto"}>
            {children}
          </div>
        </main>

        <Suspense fallback={null}>
          <MobileBottomNav />
        </Suspense>
      </div>
    </div>
  );
}
