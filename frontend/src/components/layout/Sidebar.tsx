"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  LogOut,
  MessageSquare,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";
import type { UserProfile } from "@/lib/types";

export interface NavItem {
  label: string;
  href: string;
  icon: typeof Compass;
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  { label: "Discover", href: "/discover", icon: Compass },
  { label: "Study Pods", href: "/pods", icon: BookOpen },
  { label: "Project Hub", href: "/projects", icon: Briefcase },
  { label: "Campus Connect", href: "/connect", icon: Users },
  { label: "Messages", href: "/messages", icon: MessageSquare },
  { label: "Schedule", href: "/schedule", icon: Calendar },
];

export interface SidebarProps {
  user: UserProfile | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}

function getInitials(name?: string | null): string {
  if (!name) return "UP";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onLogout,
}: SidebarProps) {
  const pathname = usePathname();
  const isAdmin = user?.role === "mitra_admin";

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onCloseMobile}
        title={collapsed ? item.label : undefined}
        className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-150 ${
          collapsed ? "justify-center px-2.5" : ""
        } ${
          active
            ? "bg-white text-[#1E40AF] font-bold shadow-[0_4px_14px_rgba(10,25,47,0.16)]"
            : "text-blue-100/90 font-medium hover:bg-white/12 hover:text-white"
        }`}
      >
        <Icon
          size={19}
          strokeWidth={active ? 2.4 : 2}
          className={`shrink-0 transition-transform duration-150 ${
            active ? "text-[#1E40AF]" : "text-blue-200 group-hover:text-white"
          }`}
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#1E40AF] text-white select-none">
      {/* Brand Header */}
      <div
        className={`flex items-center justify-between px-4 h-16 border-b border-white/12 ${
          collapsed ? "justify-center px-2" : ""
        }`}
      >
        <Link
          href="/discover"
          onClick={onCloseMobile}
          className="focus:outline-none"
          aria-label="UNPAM PRIDE Home"
        >
          <UnpamPrideLogo variant="sidebar" compact={collapsed} size="sm" />
        </Link>

        {/* Desktop Collapse Button */}
        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perkecil sidebar"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>
        )}

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup navigasi"
          className="lg:hidden inline-flex p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>
      </div>

      {/* Expand button when collapsed on desktop */}
      {collapsed && (
        <div className="hidden lg:flex justify-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perluas sidebar"
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          {!collapsed && (
            <div className="px-3.5 mb-2 text-[10px] font-bold uppercase tracking-widest text-blue-200/75">
              Kolaborasi
            </div>
          )}
          <nav className="space-y-1" aria-label="Navigasi Utama">
            {MAIN_NAV_ITEMS.map(renderNavLink)}
          </nav>
        </div>

        <div>
          {!collapsed && (
            <div className="px-3.5 mb-2 text-[10px] font-bold uppercase tracking-widest text-blue-200/75">
              Akun & Pengelolaan
            </div>
          )}
          <nav className="space-y-1" aria-label="Navigasi Akun">
            {renderNavLink({
              label: "Profile & Verification",
              href: "/profile",
              icon: UserCheck,
            })}
            {isAdmin &&
              renderNavLink({
                label: "Admin / Mitra",
                href: "/admin",
                icon: Shield,
              })}
          </nav>
        </div>
      </div>

      {/* Bottom User Card & Logout */}
      <div className="p-3 border-t border-white/12 bg-[#173594]/60">
        {user && (
          <div
            className={`flex items-center gap-2.5 p-2 rounded-xl bg-white/8 ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <div className="relative w-9 h-9 rounded-full bg-white text-[#1E40AF] font-extrabold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {getInitials(user.full_name)}
              {user.is_verified && (
                <span
                  title="Verified UNPAM"
                  className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#FFB800] text-[#0A192F] flex items-center justify-center ring-2 ring-[#1E40AF]"
                >
                  <ShieldCheck size={10} strokeWidth={2.8} />
                </span>
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">
                  {user.full_name}
                </div>
                <div className="text-[11px] text-blue-200/90 truncate">
                  {user.faculty_code
                    ? `${user.faculty_code} · ${user.campus || "UNPAM"}`
                    : user.role === "mitra_admin"
                      ? "Mitra Admin UNPAM"
                      : "Mahasiswa UNPAM"}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          title="Keluar"
          className={`mt-2 w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-blue-100 hover:bg-white/12 hover:text-white transition-colors cursor-pointer ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 transition-all duration-200 border-r border-[#173594] ${
          collapsed ? "w-[76px]" : "w-[256px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi"
        >
          <div
            className="fixed inset-0 bg-[#0A192F]/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
