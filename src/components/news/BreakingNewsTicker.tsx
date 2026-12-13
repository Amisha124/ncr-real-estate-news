"use client";

import { useState } from "react";
import Link from "next/link";
import { Pause, Play, Radio } from "lucide-react";
import { NEWS_ARTICLES } from "@/data/newsData";
import { usePreferences } from "@/context/PreferencesContext";
import { getArticleText } from "@/lib/newsHelpers";

export function BreakingNewsTicker() {
  const { preferences, t } = usePreferences();
  const [isPaused, setIsPaused] = useState(false);

  const breakingItems = NEWS_ARTICLES.filter(
    (item) => item.isBreaking || item.isHighImpact
  ).slice(0, 6);

  return (
    <div
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/85"
      aria-label="Breaking NCR Realty News"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-3 h-10 overflow-hidden">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-slate-100 dark:bg-blue-950 dark:text-blue-200 border border-slate-700/70 text-[11px] font-bold tracking-wider uppercase shrink-0">
          <Radio className="w-3.5 h-3.5 text-blue-400" />
          <span>{t.breakingBadge}</span>
        </div>

        <div className="ticker-wrapper flex-1 overflow-hidden relative">
          <div className={`ticker-track items-center gap-8 ${isPaused ? "paused" : ""}`}>
            {[...breakingItems, ...breakingItems].map((item, idx) => {
              const localized = getArticleText(item, preferences.language);
              return (
                <Link
                  key={`${item.id}-${idx}`}
                  href={`/article/${item.slug}`}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap"
                >
                  <span className="px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-primary)] text-[10px] font-bold">
                    {t.locations[item.location]}
                  </span>
                  <span>{localized.headline}</span>
                  <span className="text-[var(--text-muted)] px-2">|</span>
                </Link>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsPaused((prev) => !prev)}
          aria-label={isPaused ? t.breakingPlay : t.breakingPause}
          title={isPaused ? t.breakingPlay : t.breakingPause}
          className="p-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        >
          {isPaused ? (
            <Play className="w-3.5 h-3.5" />
          ) : (
            <Pause className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
