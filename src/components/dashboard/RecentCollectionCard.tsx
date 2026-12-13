"use client";

import { CalendarClock, CheckCircle2, Database, FileText, XCircle } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { formatPublishedDateTime } from "@/lib/newsHelpers";
import { TelegramStatusSummary } from "@/types/collector";

interface RecentCollectionCardProps {
  recentCollection: {
    lastCollectionIso: string | null;
    articlesCollected: number | null;
    successfulSources: number | null;
    failedSources: number | null;
    totalSourcesAttempted: number | null;
    nextScheduledCollection: string | null;
  };
  telegramSummary?: TelegramStatusSummary | null;
}

export function RecentCollectionCard({
  recentCollection,
  telegramSummary,
}: RecentCollectionCardProps) {
  const { preferences } = usePreferences();

  const lastTimeDisplay = recentCollection.lastCollectionIso
    ? formatPublishedDateTime(
        recentCollection.lastCollectionIso,
        preferences.language
      )
    : "No collection run recorded";

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#003B3B] dark:text-[#E5AD45]" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Recent Collection
          </h2>
        </div>
        {telegramSummary && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              telegramSummary.botConfigured &&
              (telegramSummary.chatConfigured ||
                telegramSummary.stats.activeSubscribers > 0)
                ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
            }`}
          >
            TG:{" "}
            {telegramSummary.botConfigured &&
            (telegramSummary.chatConfigured ||
              telegramSummary.stats.activeSubscribers > 0)
              ? `${telegramSummary.stats.activeSubscribers} Sub • ${telegramSummary.stats.totalSent} Sent`
              : "Setup Needed"}
          </span>
        )}
      </div>

      <div className="space-y-2.5 text-xs">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <span className="text-[var(--text-secondary)]">Last Collection: </span>
            <strong className="text-[var(--text-primary)]">
              {lastTimeDisplay}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#003B3B] dark:text-[#E5AD45] shrink-0" />
          <div>
            <span className="text-[var(--text-secondary)]">
              Articles Collected (Latest Run):{" "}
            </span>
            <strong className="text-[var(--text-primary)]">
              {recentCollection.articlesCollected !== null
                ? recentCollection.articlesCollected
                : "Data Unavailable"}
            </strong>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Success: {recentCollection.successfulSources ?? 0}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300 font-semibold">
            <XCircle className="w-3.5 h-3.5" />
            Failed: {recentCollection.failedSources ?? 0}
          </span>
        </div>

        <div className="flex items-start gap-2 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
          <CalendarClock className="w-3.5 h-3.5 text-[#E5AD45] shrink-0 mt-0.5" />
          <span>
            Next Collection:{" "}
            <strong className="text-[var(--text-primary)]">
              {recentCollection.nextScheduledCollection ??
                "Manual Trigger Only"}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
