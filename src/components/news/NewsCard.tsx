"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  History,
  MapPin,
  ShieldCheck,
  Sparkles,
  Newspaper,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import {
  formatPublishedDateTime,
  getArticleText,
  getImpactBadgeClasses,
} from "@/lib/newsHelpers";
import { NewsThumbnail } from "@/components/news/NewsThumbnail";
import { NewsArticle } from "@/types/news";

interface NewsCardProps {
  article: NewsArticle;
  variant?: "featured" | "standard" | "horizontal" | "compact" | "editorial-row";
}

function getDirectionBadgeClasses(
  direction?: "Positive" | "Negative" | "Neutral" | "Mixed"
): string {
  switch (direction) {
    case "Positive":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60";
    case "Negative":
      return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800/60";
    case "Mixed":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60";
    case "Neutral":
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700";
  }
}

function getVerificationBadgeClasses(
  status?: "Verified" | "Publisher Reported" | "Unverified" | "Source Unavailable"
): string {
  switch (status) {
    case "Verified":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60";
    case "Publisher Reported":
      return "bg-[#E6F0EE] text-[#003B3B] border-[#003B3B]/20 dark:bg-[#064949]/60 dark:text-[#F4D58D] dark:border-[#E5AD45]/30";
    case "Source Unavailable":
      return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800/60";
    case "Unverified":
    default:
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60";
  }
}

export function NewsCard({ article, variant = "standard" }: NewsCardProps) {
  const { preferences, t, isBookmarked, toggleBookmark } = usePreferences();
  const text = getArticleText(article, preferences.language);
  const originalText = getArticleText(article, article.originalLanguage);
  const saved = isBookmarked(article.id);
  const isCompactMode = preferences.readingMode === "compact";
  const showOriginalHint = preferences.language !== article.originalLanguage;

  const formattedDate = formatPublishedDateTime(
    article.publishedAt,
    preferences.language,
    article.publishedTimeAvailable ?? true,
    article.dateKey
  );

  if (variant === "editorial-row") {
    return (
      <article className="group flex flex-col sm:flex-row gap-3.5 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/45 hover:border-[#E5AD45] transition-colors">
        <Link
          href={`/article/${article.slug}`}
          className="relative w-full sm:w-44 md:w-48 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-[#002B2B]"
        >
          <NewsThumbnail
            src={article.imageUrl}
            fallbackSrc={article.fallbackImageUrl}
            imageSource={article.imageSource}
            alt={article.imageAlt}
          />
          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-100 text-[10px] font-semibold">
            {t.locations[article.location]}
          </span>
        </Link>

        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-[#E6F0EE] text-[#003B3B] dark:bg-[#E5AD45]/20 dark:text-[#F4D58D] font-bold">
                  {article.intelligenceCategory
                    ? t.intelligenceCategories[article.intelligenceCategory]
                    : t.categories[article.category]}
                </span>
                {article.eventCluster &&
                  article.eventCluster.relatedPublishersCount > 1 && (
                    <span className="px-1.5 py-0.5 rounded-full border border-indigo-200 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200 dark:border-indigo-800/60 text-[10px] font-semibold">
                      {article.eventCluster.relatedPublishersCount} Publishers Linked
                    </span>
                  )}
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${getImpactBadgeClasses(
                    article.impactLabel
                  )}`}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  {article.impactScore.toFixed(1)}/10
                </span>
                {article.isLiveCollected && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${
                      article.collectionOrigin === "historical_backfill"
                        ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                    }`}
                  >
                    {article.collectionOrigin === "historical_backfill" && (
                      <History className="w-2.5 h-2.5" />
                    )}
                    {article.collectionOrigin === "historical_backfill"
                      ? "Historical Import"
                      : "Live Collected"}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => toggleBookmark(article.id)}
                aria-label={saved ? t.actions.bookmarked : t.actions.bookmark}
                className={`p-1 rounded-md transition-colors shrink-0 ${
                  saved
                    ? "text-[#E5AD45] bg-[#003B3B]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
                }`}
              >
                <Bookmark className={`w-4 h-4 ${saved ? "fill-current" : ""}`} />
              </button>
            </div>

            <Link href={`/article/${article.slug}`} className="block">
              <h3 className="text-sm sm:text-[15px] font-bold text-[var(--text-primary)] group-hover:text-[#003B3B] dark:group-hover:text-[#F4D58D] transition-colors leading-snug line-clamp-2">
                {text.headline}
              </h3>
            </Link>

            <p className="mt-1 reading-card-text text-[var(--text-secondary)] line-clamp-2">
              {text.shortDescription}
            </p>
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--border-subtle)]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                <Newspaper className="w-3 h-3 text-[var(--accent-primary)]" />
                {article.publisher}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formattedDate}
              </span>
              {article.verificationStatus && (
                <span
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border text-[10px] font-semibold ${getVerificationBadgeClasses(
                    article.verificationStatus
                  )}`}
                >
                  <ShieldCheck className="w-2.5 h-2.5" />
                  {article.verificationStatus}
                </span>
              )}
            </div>
            <Link
              href={`/article/${article.slug}`}
              className="font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline inline-flex items-center gap-0.5"
            >
              <span>{t.actions.readMore}</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <article className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 hover:border-[var(--accent-primary)]/60 transition-colors">
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
              <MapPin className="w-3 h-3" />
              {t.locations[article.location]}
            </span>
            <span className="text-[var(--text-muted)]">•</span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getImpactBadgeClasses(
                article.impactLabel
              )}`}
            >
              {article.impactLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => toggleBookmark(article.id)}
            aria-label={saved ? t.actions.bookmarked : t.actions.bookmark}
            className={`p-1 rounded-md transition-colors ${
              saved
                ? "text-[var(--accent-primary)] bg-[var(--accent-soft)]"
                : "text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
          </button>
        </div>

        <Link href={`/article/${article.slug}`} className="block">
          <h3 className="font-semibold text-sm text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors line-clamp-2 leading-snug">
            {text.headline}
          </h3>
        </Link>

        <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
          <span className="truncate">{article.publisher}</span>
          <span className="shrink-0">{formattedDate}</span>
        </div>
      </article>
    );
  }

  if (variant === "horizontal") {
    return (
      <article
        className={`group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--accent-primary)]/60 transition-colors flex flex-col sm:flex-row ${
          isCompactMode ? "gap-3 p-3" : "gap-4 p-4"
        }`}
      >
        <Link
          href={`/article/${article.slug}`}
          className="relative w-full sm:w-52 md:w-60 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-slate-900"
        >
          <NewsThumbnail
            src={article.imageUrl}
            fallbackSrc={article.fallbackImageUrl}
            imageSource={article.imageSource}
            alt={article.imageAlt}
          />
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-slate-100 text-[10px] font-semibold backdrop-blur-xs">
            {t.locations[article.location]}
          </span>
        </Link>

        <div className="flex-1 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-primary)]">
                {t.categories[article.category]}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getImpactBadgeClasses(
                  article.impactLabel
                )}`}
              >
                <Sparkles className="w-3 h-3" />
                {article.impactLabel} • {article.impactScore.toFixed(1)}/10
              </span>
                {article.impactDirection && (
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getDirectionBadgeClasses(
                    article.impactDirection
                  )}`}
                >
                  {article.impactDirection}
                </span>
              )}
              {article.isLiveCollected && (
                <>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                      article.collectionOrigin === "historical_backfill"
                        ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                    }`}
                  >
                    {article.collectionOrigin === "historical_backfill" && (
                      <History className="w-2.5 h-2.5" />
                    )}
                    {article.collectionOrigin === "historical_backfill"
                      ? "Historical Import"
                      : "Live Collected"}
                  </span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[10px] font-semibold text-[var(--text-secondary)]">
                    {article.aiStatus === "completed"
                      ? "AI Analyzed"
                      : article.aiStatus === "failed"
                      ? "AI Failed"
                      : "AI Pending"}
                  </span>
                </>
              )}
            </div>

            <Link href={`/article/${article.slug}`} className="block">
              <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug">
                {text.headline}
              </h3>
            </Link>

            {showOriginalHint && (
              <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-1">
                <span className="font-semibold">{t.labels.originalHeadline}:</span>{" "}
                {originalText.headline}
              </p>
            )}

            <p className="mt-2 reading-card-text text-[var(--text-secondary)] line-clamp-2">
              {text.shortDescription}
            </p>
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                <Newspaper className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                {article.publisher}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formattedDate}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleBookmark(article.id)}
                aria-label={saved ? t.actions.bookmarked : t.actions.bookmark}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  saved
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/40"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
                <span>{saved ? t.actions.bookmarked : t.actions.bookmark}</span>
              </button>

              <Link
                href={`/article/${article.slug}`}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
              >
                <span>{t.actions.readMore}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  const isFeatured = variant === "featured";

  return (
    <article className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden hover:border-[var(--accent-primary)]/60 transition-colors flex flex-col h-full">
      <Link
        href={`/article/${article.slug}`}
        className="relative w-full overflow-hidden bg-slate-900 block aspect-[16/10]"
      >
        <NewsThumbnail
          src={article.imageUrl}
          fallbackSrc={article.fallbackImageUrl}
          imageSource={article.imageSource}
          alt={article.imageAlt}
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/75 to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-950/80 text-slate-100 text-xs font-semibold">
            <MapPin className="w-3 h-3 text-blue-400" />
            {t.locations[article.location]}
          </span>
        </div>
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-slate-200 font-medium">
          <span>
            {article.intelligenceCategory
              ? t.intelligenceCategories[article.intelligenceCategory]
              : t.categories[article.category]}
          </span>
          <span>
            {article.readTimeMinutes} {t.labels.minRead}
          </span>
        </div>
      </Link>

      <div
        className={`flex-1 flex flex-col justify-between ${
          isCompactMode ? "p-3.5" : isFeatured ? "p-5 sm:p-6" : "p-4 sm:p-5"
        }`}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${getImpactBadgeClasses(
                  article.impactLabel
                )}`}
              >
                <Sparkles className="w-3 h-3" />
                {article.impactLabel} • {article.impactScore.toFixed(1)}/10
              </span>
                {article.impactDirection && (
                <span
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getDirectionBadgeClasses(
                    article.impactDirection
                  )}`}
                >
                  {article.impactDirection}
                </span>
              )}
              {article.collectionOrigin === "historical_backfill" ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60">
                  <History className="w-2.5 h-2.5" />
                  Historical Import
                </span>
              ) : article.isLiveCollected ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60">
                  Live Collected
                </span>
              ) : null}
            </div>
          </div>

          <Link href={`/article/${article.slug}`} className="block">
            <h3
              className={`font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors leading-snug ${
                isFeatured ? "text-xl sm:text-2xl" : "text-base sm:text-[17px]"
              }`}
            >
              {text.headline}
            </h3>
          </Link>

          {showOriginalHint && (
            <p className="mt-1.5 text-xs text-[var(--text-muted)] line-clamp-1">
              <span className="font-semibold">{t.labels.originalHeadline}:</span>{" "}
              {originalText.headline}
            </p>
          )}

          <p className="mt-2.5 reading-card-text text-[var(--text-secondary)] line-clamp-3">
            {text.shortDescription}
          </p>
        </div>

        <div className="mt-4 pt-3.5 border-t border-[var(--border-subtle)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] truncate">
              <Newspaper className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <span className="truncate">{article.publisher}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--text-muted)] shrink-0">
              <Clock className="w-3 h-3" />
              {formattedDate}
            </span>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => toggleBookmark(article.id)}
              aria-label={saved ? t.actions.bookmarked : t.actions.bookmark}
              title={saved ? t.actions.bookmarked : t.actions.bookmark}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                saved
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/40"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]"
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
              <span className="hidden sm:inline">
                {saved ? t.actions.bookmarked : t.actions.bookmark}
              </span>
            </button>

            <Link
              href={`/article/${article.slug}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <span>{t.actions.readMore}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
