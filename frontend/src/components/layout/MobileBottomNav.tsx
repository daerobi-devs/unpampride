"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  Compass,
  MessageSquare,
  Sparkles,
} from "lucide-react";

const BOTTOM_NAV_ITEMS = [
  { href: "/discover", label: "Discover", icon: Sparkles },
  { href: "/connect", label: "Connect", icon: Compass },
  { href: "/pods", label: "Pods", icon: BookOpen },
  { href: "/projects", label: "Projects", icon: Briefcase },
  { href: "/messages", label: "Chat", icon: MessageSquare },
];

export function MobileBottomNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Hide bottom bar while inside an open chat room so mobile keyboard gets full height
  const inOpenChatRoom =
    (pathname === "/messages" || pathname.startsWith("/messages/")) &&
    Boolean(searchParams.get("room"));

  if (inOpenChatRoom) return null;

  return (
    <nav
      aria-label="Navigasi utama mobile"
      className="md:hidden shrink-0 bg-white/95 backdrop-blur-sm border-t border-slate-200/90 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] z-30"
    >
      <div className="grid grid-cols-5 gap-0.5">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-extrabold transition-colors ${
                active
                  ? "text-[#1E40AF] bg-[#F5F8FF]"
                  : "text-slate-500 hover:text-[#0A192F]"
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.4 : 2} />
              <span className="leading-none truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
