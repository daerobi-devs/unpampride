"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Building2,
  ExternalLink,
  Globe,
  GraduationCap,
  Instagram,
  MapPin,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/lib/auth-context";
import {
  CAMPUS_LOCATIONS,
  COMMUNITY_ORGS,
  PORTAL_LINKS,
  type CommunityOrg,
  type PortalLink,
} from "@/lib/kampus-data";

type KampusTab = "portal" | "komunitas" | "lokasi";
type OrgFilter = "all" | "ukm" | "hima";
type PortalFilter = "all" | "harian" | "riset" | "fakultas" | "prodi";

function CommunityLogo({ org }: { org: CommunityOrg }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-1 shadow-2xs flex items-center justify-center">
        <img
          src={org.logoPath}
          alt={`Logo resmi ${org.name}`}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/80 font-display text-sm font-extrabold tracking-tight shadow-2xs ${org.accentBg} ${org.accentText}`}
      title="Menunggu logo original di frontend/public/brand/communities/"
    >
      {org.shortCode}
    </div>
  );
}

function PortalCard({ item }: { item: PortalLink }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_24px_rgba(30,64,175,0.08)]"
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full border border-blue-100 bg-[#F5F8FF] px-2.5 py-0.5 text-[10px] font-bold text-[#1E40AF]">
            {item.tag}
          </span>
          <ArrowUpRight
            size={15}
            className="shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1E40AF]"
          />
        </div>
        <h3 className="text-sm font-extrabold text-[#0A192F] group-hover:text-[#1E40AF] transition-colors">
          {item.name}
        </h3>
        <p className="text-xs leading-relaxed text-slate-500 line-clamp-2">
          {item.description}
        </p>
      </div>
      <p className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] font-semibold text-slate-400 truncate">
        {item.url.replace(/^https?:\/\//, "")}
      </p>
    </a>
  );
}

export default function KampusHubPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<KampusTab>("portal");
  const [search, setSearch] = useState("");
  const [portalFilter, setPortalFilter] = useState<PortalFilter>("all");
  const [orgFilter, setOrgFilter] = useState<OrgFilter>("all");

  const userFaculty = (user?.faculty_code || "").toUpperCase();
  const userMajor = (user?.major_name || "").toLowerCase();

  // Personalized shortcuts for logged-in student
  const personalShortcuts = useMemo(() => {
    const items: {
      id: string;
      label: string;
      title: string;
      url: string;
      kind: "portal" | "hima";
    }[] = [];

    if (userFaculty) {
      const fac = PORTAL_LINKS.find(
        (p) => p.category === "fakultas" && p.facultyCode === userFaculty
      );
      if (fac) {
        items.push({
          id: fac.id,
          label: "Web Fakultas",
          title: fac.name,
          url: fac.url,
          kind: "portal",
        });
      }
    }

    if (userMajor) {
      const prodi = PORTAL_LINKS.find(
        (p) =>
          p.category === "prodi" &&
          p.majorKeyword &&
          userMajor.includes(p.majorKeyword)
      );
      if (prodi) {
        items.push({
          id: prodi.id,
          label: "Web Prodi",
          title: prodi.name,
          url: prodi.url,
          kind: "portal",
        });
      }

      const hima = COMMUNITY_ORGS.find(
        (c) =>
          c.type === "hima" &&
          c.majorKeyword &&
          userMajor.includes(c.majorKeyword) &&
          (c.instagramUrl || c.websiteUrl)
      );
      if (hima) {
        items.push({
          id: hima.id,
          label: "Himpunanmu",
          title: hima.name,
          url: hima.websiteUrl || hima.instagramUrl || "#",
          kind: "hima",
        });
      }
    }

    // Always include quick daily access
    items.push({
      id: "quick-mentari",
      label: "LMS Kuliah",
      title: "MENTARI",
      url: "https://mentari.unpam.ac.id",
      kind: "portal",
    });
    items.push({
      id: "quick-myunpam",
      label: "Akademik",
      title: "My UNPAM",
      url: "https://my.unpam.ac.id",
      kind: "portal",
    });

    return items.slice(0, 4);
  }, [userFaculty, userMajor]);

  const filteredPortals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PORTAL_LINKS.filter((p) => {
      if (portalFilter !== "all" && p.category !== portalFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tag.toLowerCase().includes(q) ||
        p.url.toLowerCase().includes(q)
      );
    });
  }, [search, portalFilter]);

  const filteredOrgs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COMMUNITY_ORGS.filter((o) => {
      if (orgFilter !== "all" && o.type !== orgFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        (o.instagramHandle || "").toLowerCase().includes(q)
      );
    });
  }, [search, orgFilter]);

  const ukmCount = COMMUNITY_ORGS.filter((o) => o.type === "ukm").length;
  const himaCount = COMMUNITY_ORGS.filter((o) => o.type === "hima").length;

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0A192F] tracking-tight">
            Kampus Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Satu pintu akses resmi seluruh portal `unpam.ac.id`, UKM, HIMA, dan lokasi 4 kampus UNPAM.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-xs w-full sm:w-auto">
          {(
            [
              { id: "portal", label: "Portal UNPAM", icon: Globe },
              { id: "komunitas", label: "UKM & HIMA", icon: Users },
              { id: "lokasi", label: "4 Kampus", icon: MapPin },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSearch("");
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-[11px] sm:text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-[#1E40AF] text-white shadow-xs"
                    : "text-slate-600 hover:text-[#0A192F] hover:bg-[#F5F8FF]"
                }`}
              >
                <Icon size={14} className="shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Personalized Shortcuts Strip */}
      <section className="rounded-3xl bg-gradient-to-br from-[#1E40AF] via-[#1E3A8A] to-[#0A192F] p-5 text-white shadow-[0_14px_34px_-12px_rgba(30,64,175,0.42)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-[#FFB800]" />
            <h2 className="text-sm font-extrabold tracking-tight">
              Akses Cepat {userFaculty ? `untuk ${userFaculty}` : "Mahasiswa UNPAM"}
            </h2>
          </div>
          {user?.major_name && (
            <span className="rounded-full bg-white/12 px-3 py-0.5 text-[11px] font-semibold text-blue-100">
              {user.major_name}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {personalShortcuts.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-2 rounded-2xl bg-white/10 hover:bg-white/18 border border-white/15 px-3.5 py-3 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FFB800]">
                  {s.label}
                </p>
                <p className="mt-0.5 truncate text-xs sm:text-sm font-extrabold text-white">
                  {s.title}
                </p>
              </div>
              <ArrowUpRight
                size={16}
                className="shrink-0 text-blue-200 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
              />
            </a>
          ))}
        </div>
      </section>

      {/* Search + Filters (for Portal & Komunitas) */}
      {tab !== "lokasi" && (
        <div className="p-2.5 sm:p-3 rounded-2xl bg-white border border-slate-200/85 shadow-xs flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === "portal"
                  ? "Cari MENTARI, My UNPAM, SISPEMA, prodi..."
                  : "Cari UKM, HIMTIF, HMM, basket, teater..."
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs font-medium text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
            />
          </div>

          {tab === "portal" ? (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "harian", label: "Harian" },
                  { id: "riset", label: "Riset & LSP" },
                  { id: "fakultas", label: "Fakultas" },
                  { id: "prodi", label: "Prodi" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPortalFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                    portalFilter === f.id
                      ? "bg-[#0A192F] border-[#0A192F] text-white"
                      : "bg-white border-slate-200 text-slate-600 hover:border-blue-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  { id: "all", label: `Semua (${COMMUNITY_ORGS.length})` },
                  { id: "ukm", label: `UKM (${ukmCount})` },
                  { id: "hima", label: `HIMA (${himaCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrgFilter(f.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border cursor-pointer ${
                    orgFilter === f.id
                      ? "bg-[#0A192F] border-[#0A192F] text-white"
                      : "bg-white border-slate-200 text-slate-600 hover:border-blue-300"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PORTAL UNPAM */}
      {tab === "portal" && (
        <div className="space-y-6">
          {(
            [
              { key: "harian", title: "Layanan Harian Mahasiswa", icon: Globe },
              { key: "riset", title: "Perpustakaan, Riset & Sertifikasi", icon: BookOpen },
              { key: "fakultas", title: "Website Resmi Fakultas & Pascasarjana", icon: Building2 },
              { key: "prodi", title: "Website Resmi Program Studi", icon: GraduationCap },
            ] as const
          ).map((group) => {
            const items = filteredPortals.filter((p) => p.category === group.key);
            if (items.length === 0) return null;
            const GroupIcon = group.icon;
            return (
              <section key={group.key} className="space-y-3">
                <div className="flex items-center gap-2">
                  <GroupIcon size={16} className="text-[#1E40AF]" />
                  <h2 className="text-sm sm:text-base font-extrabold text-[#0A192F]">
                    {group.title}
                  </h2>
                  <span className="text-xs font-bold text-slate-400">({items.length})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {items.map((item) => (
                    <PortalCard key={item.id} item={item} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* TAB: UKM & HIMA */}
      {tab === "komunitas" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-blue-100 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Semua logo resmi UKM &amp; HIMA akan tampil otomatis begitu file original diletakkan di{" "}
              <code className="rounded bg-[#F5F8FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                public/brand/communities/
              </code>
              .
            </span>
            <a
              href="https://lka.unpam.ac.id/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#1E40AF] hover:underline"
            >
              <span>Portal LKA UNPAM</span>
              <ExternalLink size={12} />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredOrgs.map((org) => (
              <article
                key={org.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_24px_rgba(10,25,47,0.07)]"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <CommunityLogo org={org} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-sm font-extrabold text-[#0A192F] truncate">
                          {org.name}
                        </h3>
                        {org.verified && (
                          <BadgeCheck
                            size={15}
                            className="shrink-0 text-[#1E40AF]"
                            aria-label="Akun terverifikasi"
                          />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <Badge variant={org.type === "ukm" ? "sky" : "indigo"} size="sm">
                          {org.type === "ukm" ? "UKM" : "HIMA"}
                        </Badge>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {org.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                    {org.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  {org.instagramUrl || org.websiteUrl ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      {org.instagramUrl && (
                        <a
                          href={org.instagramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5F8FF] hover:bg-blue-100/70 border border-blue-100 px-3 py-1.5 text-[11px] font-bold text-[#1E40AF] transition-colors"
                        >
                          <Instagram size={13} />
                          <span>{org.instagramHandle || "Instagram"}</span>
                        </a>
                      )}
                      {org.websiteUrl && (
                        <a
                          href={org.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-[#0A192F] transition-colors"
                        >
                          <Globe size={12} />
                          <span>Web</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-400">
                      Link resmi menunggu konfirmasi
                    </span>
                  )}

                  {org.verified ? (
                    <Badge variant="mint" size="sm">Resmi</Badge>
                  ) : (
                    <Badge variant="neutral" size="sm">Cek LKA</Badge>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB: LOKASI 4 KAMPUS */}
      {tab === "lokasi" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {CAMPUS_LOCATIONS.map((loc) => (
            <article
              key={loc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition-all hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F8FF] border border-blue-100 px-3 py-1 text-[11px] font-extrabold text-[#1E40AF]">
                    <MapPin size={12} />
                    <span>{loc.number}</span>
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#0A192F]">{loc.name}</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                  {loc.address}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100">
                <a
                  href={loc.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition-colors"
                >
                  <MapPin size={13} />
                  <span>Buka di Google Maps</span>
                  <ArrowUpRight size={13} />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
