"use client";

import Link from "next/link";
import { usePreferences } from "@/context/PreferencesContext";
import { NCR_LOCATIONS, NEWS_CATEGORIES } from "@/types/news";

export function Footer() {
  const { t } = usePreferences();

  return (
    <footer className="mt-10 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t.brandName}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
              {t.brandSubtitle}. Institutional Delhi NCR real estate coverage,
              historical archive, AI insights, and instant alerts.
            </p>
            <div className="mt-3 inline-flex items-center px-2.5 py-1 rounded-md bg-[#003B3B] text-[#F4D58D] text-[11px] font-semibold">
              NCR Realty News • Official Portal
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              Navigation
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <li>
                <Link href="/" className="hover:text-[#E5AD45]">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/latest" className="hover:text-[#E5AD45]">
                  {t.nav.latest}
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-[#E5AD45]">
                  {t.nav.categories}
                </Link>
              </li>
              <li>
                <Link href="/archive" className="hover:text-[#E5AD45]">
                  {t.nav.archive}
                </Link>
              </li>
              <li>
                <Link href="/ai-reports" className="hover:text-[#E5AD45]">
                  {t.nav.aiReports}
                </Link>
              </li>
              <li>
                <Link href="/bookmarks" className="hover:text-[#E5AD45]">
                  {t.nav.bookmarks}
                </Link>
              </li>
              <li>
                <Link href="/settings" className="hover:text-[#E5AD45]">
                  Preferences
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              Editorial Desks
            </h4>
            <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              {NEWS_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <Link
                    href={`/categories?category=${encodeURIComponent(cat)}`}
                    className="hover:text-[#E5AD45]"
                  >
                    {t.categories[cat]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              NCR Micro-Markets
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {NCR_LOCATIONS.map((loc) => (
                <Link
                  key={loc}
                  href={`/categories?location=${encodeURIComponent(loc)}`}
                  className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#E5AD45] transition-colors"
                >
                  {t.locations[loc]}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>
            NCR Realty News — Delhi NCR Real Estate • Breaking News • Market
            Updates
          </span>
          <span>Languages: English • हिन्दी</span>
        </div>
      </div>
    </footer>
  );
}
