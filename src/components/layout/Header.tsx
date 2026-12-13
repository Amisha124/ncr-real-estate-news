"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Menu, Search, Settings, X } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import { ThemeSwitcher } from "@/components/settings/ThemeSwitcher";
import { FontSizeOption } from "@/types/news";

const HEADER_FONT_SIZES: { value: FontSizeOption; label: string }[] = [
  { value: "sm", label: "A-" },
  { value: "md", label: "A" },
  { value: "lg", label: "A+" },
  { value: "xl", label: "A++" },
];

function GoldenSkyscraperLogo() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 38 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="w-8 h-8 sm:w-[38px] sm:h-[38px] shrink-0"
    >
      <rect
        width="38"
        height="38"
        rx="9"
        fill="#002B2B"
      />
      <rect
        x="0.75"
        y="0.75"
        width="36.5"
        height="36.5"
        rx="8.25"
        stroke="#E5AD45"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      {/* Left tower */}
      <rect x="7" y="18" width="5" height="13" rx="0.8" fill="#E5AD45" fillOpacity="0.85" />
      {/* Center tall spire skyscraper */}
      <path d="M18.5 5.5V9" stroke="#F4D58D" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="14" y="9" width="9" height="22" rx="1" fill="url(#goldGrad)" />
      <line x1="16" y1="13" x2="21" y2="13" stroke="#002B2B" strokeWidth="1.1" />
      <line x1="16" y1="17" x2="21" y2="17" stroke="#002B2B" strokeWidth="1.1" />
      <line x1="16" y1="21" x2="21" y2="21" stroke="#002B2B" strokeWidth="1.1" />
      <line x1="16" y1="25" x2="21" y2="25" stroke="#002B2B" strokeWidth="1.1" />
      {/* Right tower */}
      <rect x="25" y="14" width="6" height="17" rx="0.8" fill="#F4D58D" fillOpacity="0.9" />
      <line x1="5" y1="31" x2="33" y2="31" stroke="#E5AD45" strokeWidth="1.3" />
      <defs>
        <linearGradient id="goldGrad" x1="14" y1="9" x2="23" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F4D58D" />
          <stop offset="1" stopColor="#E5AD45" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface HeaderProps {
  mobileSidebarOpen?: boolean;
  onToggleMobileSidebar?: () => void;
}

export function Header({
  mobileSidebarOpen = false,
  onToggleMobileSidebar,
}: HeaderProps) {
  const router = useRouter();
  const { preferences, setFontSize, bookmarks, isHydrated } = usePreferences();
  const [headerQuery, setHeaderQuery] = useState("");

  const handleHeaderSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = headerQuery.trim();
    if (trimmed) {
      router.push(`/latest?query=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/latest");
    }
  };

  const quickLabels = [
    { href: "/latest", label: "Real Estate News" },
    { href: "/ai-reports", label: "AI Analysis" },
    { href: "/categories", label: "Market Insights" },
    { href: "/archive", label: "Delhi NCR" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5AD45]/30 bg-gradient-to-r from-[#002B2B] via-[#003B3B] to-[#002B2B] text-[#F8F5EC] shadow-sm">
      <div className="max-w-[1600px] mx-auto px-2.5 sm:px-5 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left: Mobile Sidebar Toggle + Logo */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              aria-label={mobileSidebarOpen ? "Close sidebar menu" : "Open sidebar menu"}
              aria-expanded={mobileSidebarOpen}
              className="lg:hidden inline-flex items-center justify-center p-1.5 sm:p-2 rounded-lg border border-[#E5AD45]/40 bg-[#002B2B] text-[#F4D58D] hover:bg-[#064949] transition-colors shrink-0"
            >
              {mobileSidebarOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          )}

          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2.5 focus:outline-none focus:ring-2 focus:ring-[#E5AD45]/50 rounded-lg min-w-0"
          >
            <GoldenSkyscraperLogo />
            <div className="leading-tight min-w-0">
              <div className="font-bold text-[13px] sm:text-base tracking-tight text-[#FFFDF7] whitespace-nowrap">
                NCR Realty <span className="text-[#E5AD45]">News</span>
              </div>
              <div className="hidden sm:block text-[10px] tracking-tight text-[#F4D58D]/90 truncate max-w-[230px]">
                Delhi NCR Real Estate • Market Updates
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation Labels (matching reference bar) */}
        <nav
          aria-label="Top Editorial Links"
          className="hidden xl:flex items-center gap-2 text-xs font-medium text-[#DDE8E6]"
        >
          {quickLabels.map((item, idx) => (
            <span key={item.href} className="inline-flex items-center gap-2">
              {idx > 0 && (
                <span className="text-[#E5AD45]/70" aria-hidden="true">
                  •
                </span>
              )}
              <Link
                href={item.href}
                className="hover:text-[#F4D58D] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            </span>
          ))}
        </nav>

        {/* Center Search Bar */}
        <form
          onSubmit={handleHeaderSearch}
          role="search"
          className="hidden md:flex flex-1 max-w-sm lg:max-w-md relative"
        >
          <Search className="w-4 h-4 text-[#435757] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => setHeaderQuery(e.target.value)}
            placeholder="Search news, projects, developers, policies..."
            aria-label="Search news, projects, developers and policies"
            className="w-full pl-9 pr-4 py-2 rounded-full bg-[#FFFDF7] text-[#102020] placeholder:text-[#667878] text-xs font-medium border border-[#E5AD45]/40 focus:outline-none focus:ring-2 focus:ring-[#E5AD45]"
          />
        </form>

        {/* Right Controls: Language, Theme, Font Size, Bookmarks, Settings */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <LanguageSelector variant="header" />
          <ThemeSwitcher variant="header" />

          {/* Font-size controls */}
          <div
            className="hidden sm:inline-flex items-center rounded-full border border-[#E5AD45]/40 bg-[#002B2B] p-0.5"
            role="group"
            aria-label="Font size controls"
          >
            {HEADER_FONT_SIZES.map((opt) => {
              const active = preferences.fontSize === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFontSize(opt.value)}
                  title={`Font size ${opt.value.toUpperCase()}`}
                  className={`px-2 py-1 rounded-full text-[11px] font-bold transition-colors ${
                    active
                      ? "bg-[#E5AD45] text-[#002B2B]"
                      : "text-[#F8F5EC]/80 hover:text-[#F4D58D]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/bookmarks"
            aria-label="Bookmarks"
            title="Bookmarks"
            className="relative p-1.5 sm:p-2 rounded-lg text-[#F8F5EC]/90 hover:text-[#F4D58D] hover:bg-[#064949] transition-colors"
          >
            <Bookmark className="w-4 h-4" />
            <span
              suppressHydrationWarning
              className={`absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E5AD45] text-[#002B2B] text-[10px] font-bold items-center justify-center ${
                isHydrated && bookmarks.length > 0 ? "flex" : "hidden"
              }`}
            >
              {isHydrated ? bookmarks.length : ""}
            </span>
          </Link>

          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings & Preferences"
            className="p-1.5 sm:p-2 rounded-lg text-[#F8F5EC]/90 hover:text-[#F4D58D] hover:bg-[#064949] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Mobile Search Strip */}
      <div className="md:hidden px-3 pb-2.5">
        <form onSubmit={handleHeaderSearch} role="search" className="relative">
          <Search className="w-3.5 h-3.5 text-[#435757] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => setHeaderQuery(e.target.value)}
            placeholder="Search news, projects, policies..."
            aria-label="Search news, projects, policies"
            className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#FFFDF7] text-[#102020] placeholder:text-[#667878] text-xs border border-[#E5AD45]/40 focus:outline-none focus:ring-2 focus:ring-[#E5AD45]"
          />
        </form>
      </div>
    </header>
  );
}
