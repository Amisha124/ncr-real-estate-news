"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  BrainCircuit,
  Compass,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { NEWS_ARTICLES } from "@/data/newsData";
import { usePreferences } from "@/context/PreferencesContext";
import { getArticleText } from "@/lib/newsHelpers";
import { Calendar } from "@/components/archive/Calendar";
import { NCR_LOCATIONS, NcrLocation, NewsArticle } from "@/types/news";

interface SidebarProps {
  articles?: NewsArticle[];
  onSelectLocation?: (location: NcrLocation) => void;
  showCalendar?: boolean;
}

export function Sidebar({
  articles,
  onSelectLocation,
  showCalendar = true,
}: SidebarProps) {
  const router = useRouter();
  const { preferences, t, bookmarks, isHydrated } = usePreferences();
  const pool = articles && articles.length > 0 ? articles : NEWS_ARTICLES;

  const articleCountsByDate = pool.reduce<Record<string, number>>(
    (acc, item) => {
      acc[item.dateKey] = (acc[item.dateKey] ?? 0) + 1;
      return acc;
    },
    {}
  );

  const locationCounts = NCR_LOCATIONS.reduce<Record<string, number>>(
    (acc, loc) => {
      acc[loc] = pool.filter(
        (a) => a.location === loc || a.matchedLocations?.includes(loc)
      ).length;
      return acc;
    },
    {}
  );

  const savedArticles = isHydrated
    ? pool.filter((a) => bookmarks.includes(a.id)).slice(0, 3)
    : [];

  return (
    <aside className="space-y-5" aria-label="NCR Intelligence Sidebar">
      {/* Corridor Pulse Widget */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t.sections.corridorPulse}
            </h2>
          </div>
          <Link
            href="/categories"
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            {t.actions.viewAll}
          </Link>
        </div>

        <div className="space-y-1.5">
          {NCR_LOCATIONS.map((loc) => {
            const count = locationCounts[loc] ?? 0;
            return onSelectLocation ? (
              <button
                key={loc}
                type="button"
                onClick={() => onSelectLocation(loc)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{t.locations[loc]}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-alt)] text-[var(--text-primary)] font-semibold">
                  {count}
                </span>
              </button>
            ) : (
              <Link
                key={loc}
                href={`/categories?location=${encodeURIComponent(loc)}`}
                className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{t.locations[loc]}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-alt)] text-[var(--text-primary)] font-semibold">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Quick Archive Calendar */}
      {showCalendar && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t.sections.quickArchive}
            </h2>
            <Link
              href="/archive"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
            >
              <span>Full Archive</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <Calendar
            articleCountsByDate={articleCountsByDate}
            onSelectDate={(dateKey) =>
              router.push(`/archive?date=${encodeURIComponent(dateKey)}`)
            }
          />
        </div>
      )}

      {/* AI Reports Promo Card */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="p-2 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <BrainCircuit className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {t.nav.aiReports}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              NCR Realty News Intelligence Desk
            </p>
          </div>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-3">
          Explore micro-market impact scores across Jewar, Dwarka Expressway,
          Noida IT corridors, and RERA regulatory updates.
        </p>
        <Link
          href="/ai-reports"
          className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Open Corridor Briefings</span>
        </Link>
      </div>

      {/* Saved Bookmarks Preview */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {t.sections.savedStories}
            </h2>
          </div>
          <Link
            href="/bookmarks"
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            {t.actions.viewAll}
          </Link>
        </div>

        {savedArticles.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Bookmark any NCR story to keep it accessible here for quick review.
          </p>
        ) : (
          <div className="space-y-2.5">
            {savedArticles.map((item) => {
              const text = getArticleText(item, preferences.language);
              return (
                <Link
                  key={item.id}
                  href={`/article/${item.slug}`}
                  className="block p-2.5 rounded-lg bg-[var(--bg-surface-alt)]/70 hover:bg-[var(--accent-soft)]/50 transition-colors"
                >
                  <div className="text-[10px] font-semibold text-[var(--accent-primary)] uppercase">
                    {t.locations[item.location]}
                  </div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2 mt-0.5">
                    {text.headline}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
