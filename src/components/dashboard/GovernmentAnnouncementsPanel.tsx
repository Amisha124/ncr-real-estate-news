"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  FileCheck2,
  Landmark,
  MapPin,
  Users,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { formatPublishedDateTime } from "@/lib/newsHelpers";
import { AnnouncementImplementationStatus, NewsArticle } from "@/types/news";

function getAnnouncementBadgeClasses(
  status: AnnouncementImplementationStatus
): string {
  switch (status) {
    case "Approved":
    case "Officially Announced":
    case "Completed":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60";
    case "Implementation Underway":
      return "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-200 dark:border-teal-800/60";
    case "Proposed":
    case "Under Consideration":
      return "bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/70";
    case "Reported":
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700";
  }
}

export function GovernmentAnnouncementsPanel({
  articles,
  limit = 6,
  compact = true,
}: {
  articles: NewsArticle[];
  limit?: number;
  compact?: boolean;
}) {
  const { preferences, t } = usePreferences();

  const govItems = articles
    .filter(
      (a) =>
        Boolean(a.governmentAnnouncement?.isGovernmentAnnouncement) ||
        a.intelligenceCategory === "Government & Policy" ||
        a.intelligenceCategory === "RERA & Legal" ||
        a.category === "Government Announcements"
    )
    .slice(0, limit);

  return (
    <section
      aria-label="Government & Regulatory Announcement Intelligence"
      className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#003B3B] text-[#E5AD45]">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Government &amp; Regulatory Announcements
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Issuing authority, effective dates &amp; strict Approved vs. Proposed
              distinction
            </p>
          </div>
        </div>

        {compact && (
          <Link
            href="/government-announcements"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
          >
            <span>Open Policy Desk</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {govItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
          No government or RERA announcements match the current selection.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {govItems.map((article) => {
            const gov = article.governmentAnnouncement;
            const text =
              article.translations[preferences.language] ??
              article.translations.en;
            const status = gov?.implementationStatus ?? "Reported";
            const authority =
              gov?.issuingAuthority ||
              article.entities?.authorities?.[0] ||
              article.publisher;
            const publishedStr = formatPublishedDateTime(
              article.publishedAt,
              preferences.language,
              article.publishedTimeAvailable ?? true,
              article.dateKey
            );

            return (
              <article
                key={article.id}
                className="min-w-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/50 p-3.5 sm:p-4 flex flex-col justify-between space-y-2.5"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-bold text-[#003B3B] dark:text-[#F4D58D]">
                      <Building2 className="w-3.5 h-3.5 text-[#E5AD45]" />
                      {authority}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${getAnnouncementBadgeClasses(
                        status
                      )}`}
                    >
                      <FileCheck2 className="w-3 h-3" />
                      {status}
                    </span>
                  </div>

                  <Link
                    href={`/article/${article.slug}`}
                    className="block text-sm font-bold text-[var(--text-primary)] hover:text-[#003B3B] dark:hover:text-[#F4D58D] leading-snug line-clamp-2"
                  >
                    {gov?.announcementTitle && preferences.language === "en"
                      ? gov.announcementTitle
                      : text.headline}
                  </Link>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                    {gov?.whatChanges || text.shortDescription}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] text-[var(--text-muted)] min-w-0">
                    <div className="flex items-center gap-1 min-w-0">
                      <MapPin className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                      <span className="truncate">
                        {(article.matchedLocations?.length
                          ? article.matchedLocations
                          : [article.location]
                        )
                          .slice(0, 3)
                          .map((loc) => t.locations[loc])
                          .join(", ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <Calendar className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                      <span className="truncate">
                        Effective:{" "}
                        {gov?.effectiveDate || "Not officially specified"}
                      </span>
                    </div>
                  </div>

                  {gov?.affectedWho && (
                    <div className="flex items-center gap-1 min-w-0 text-[11px] text-[var(--text-secondary)]">
                      <Users className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                      <span className="truncate min-w-0">{gov.affectedWho}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[var(--border-subtle)]/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    {article.publisher} • {publishedStr}
                  </span>
                  <a
                    href={article.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                  >
                    <span>Source Link</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
