"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  BarChart3,
  Bookmark,
  BrainCircuit,
  CheckCircle2,
  Compass,
  Home,
  Landmark,
  LayoutGrid,
  MapPin,
  Newspaper,
  SlidersHorizontal,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { INTELLIGENCE_CATEGORIES, NCR_LOCATIONS } from "@/types/news";

interface LeftSidebarProps {
  onNavigate?: () => void;
}

function SidebarSkylineArt() {
  return (
    <svg
      viewBox="0 0 240 68"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="w-full h-auto opacity-80"
    >
      {/* Left Skyscrapers */}
      <rect x="8" y="34" width="12" height="32" stroke="#E5AD45" strokeOpacity="0.45" strokeWidth="1" />
      <rect x="24" y="22" width="14" height="44" stroke="#E5AD45" strokeOpacity="0.55" strokeWidth="1" />
      <rect x="42" y="30" width="10" height="36" stroke="#E5AD45" strokeOpacity="0.4" strokeWidth="1" />
      {/* Center India Gate Arch Motif */}
      <path
        d="M84 66 V22 H156 V66 M102 66 V40 C102 30 138 30 138 40 V66 M78 22 H162 M88 15 H152"
        stroke="#F4D58D"
        strokeOpacity="0.7"
        strokeWidth="1.4"
      />
      {/* Right Modern Towers */}
      <rect x="170" y="28" width="12" height="38" stroke="#E5AD45" strokeOpacity="0.45" strokeWidth="1" />
      <rect x="186" y="16" width="16" height="50" stroke="#E5AD45" strokeOpacity="0.6" strokeWidth="1" />
      <rect x="206" y="26" width="14" height="40" stroke="#E5AD45" strokeOpacity="0.45" strokeWidth="1" />
      <line x1="2" y1="66" x2="238" y2="66" stroke="#E5AD45" strokeOpacity="0.45" strokeWidth="1.2" />
    </svg>
  );
}

export function LeftSidebar({ onNavigate }: LeftSidebarProps) {
  const pathname = usePathname();
  const { preferences, t, bookmarks, isHydrated } = usePreferences();

  const navItems = [
    { href: "/", label: preferences.language === "hi" ? t.nav.home : "Dashboard", icon: Home },
    { href: "/latest", label: t.nav.latest, icon: Newspaper },
    { href: "/intelligence", label: t.nav.intelligenceHub, icon: BrainCircuit },
    { href: "/government-announcements", label: t.nav.govAnnouncements, icon: Landmark },
    { href: "/archive", label: t.nav.archive, icon: Archive },
    { href: "/categories", label: t.nav.categories, icon: LayoutGrid },
    { href: "/ai-reports", label: t.nav.aiReports, icon: BarChart3 },
    {
      href: "/bookmarks",
      label: t.nav.bookmarks,
      icon: Bookmark,
      badge: isHydrated ? bookmarks.length : 0,
    },
    { href: "/settings", label: "Preferences", icon: SlidersHorizontal },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="h-full flex flex-col justify-between bg-gradient-to-b from-[#003B3B] via-[#003131] to-[#002323] text-[#F8F5EC] border-r border-[#E5AD45]/20">
      <div className="p-3.5 space-y-6 overflow-y-auto">
        {/* Primary Navigation */}
        <nav aria-label="Sidebar Navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 ${
                  active
                    ? "gold-active-pill"
                    : "text-[#E6ECEB] hover:bg-[#064949]/70 hover:text-[#F4D58D]"
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-[#002B2B]" : "text-[#E5AD45]"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                <span
                  suppressHydrationWarning
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    isHydrated && typeof item.badge === "number" && item.badge > 0
                      ? active
                        ? "bg-[#002B2B] text-[#F4D58D]"
                        : "bg-[#E5AD45]/20 text-[#F4D58D]"
                      : "hidden"
                  }`}
                >
                  {isHydrated && typeof item.badge === "number" ? item.badge : ""}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* 10 Intelligence Categories */}
        <div className="pt-4 border-t border-[#E5AD45]/20 space-y-2">
          <div className="flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-[#F4D58D]">
            <Compass className="w-3.5 h-3.5 text-[#E5AD45]" />
            <span>Intelligence Desks (10)</span>
          </div>

          <ul className="space-y-0.5">
            {INTELLIGENCE_CATEGORIES.map((intel) => (
              <li key={intel}>
                <Link
                  href={`/categories?intel=${encodeURIComponent(intel)}`}
                  onClick={onNavigate}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#D6E3E1] hover:bg-[#064949]/65 hover:text-[#F4D58D] transition-colors"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5AD45] shrink-0" />
                  <span className="truncate">{t.intelligenceCategories[intel]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* NCR Coverage Locations */}
        <div className="pt-4 border-t border-[#E5AD45]/20 space-y-2.5">
          <div className="flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-[#F4D58D]">
            <MapPin className="w-3.5 h-3.5 text-[#E5AD45]" />
            <span>NCR Coverage</span>
          </div>

          <ul className="space-y-1">
            {NCR_LOCATIONS.map((loc) => (
              <li key={loc}>
                <Link
                  href={`/categories?location=${encodeURIComponent(loc)}`}
                  onClick={onNavigate}
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#D6E3E1] hover:bg-[#064949]/65 hover:text-[#F4D58D] transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{t.locations[loc]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom Decorative Golden Skyline */}
      <div className="px-3 pt-2 pb-1 border-t border-[#E5AD45]/15">
        <SidebarSkylineArt />
      </div>
    </div>
  );
}
