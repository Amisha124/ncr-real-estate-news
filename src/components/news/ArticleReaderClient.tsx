"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlignJustify,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  BrainCircuit,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  History,
  Languages,
  MapPin,
  Newspaper,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Type,
  X,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import {
  formatPublishedDateTime,
  getAdjacentArticles,
  getArticleText,
  getImpactBadgeClasses,
  getRelatedArticles,
} from "@/lib/newsHelpers";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import { FontSettings } from "@/components/settings/FontSettings";
import { ThemeSwitcher } from "@/components/settings/ThemeSwitcher";
import { NewsCard } from "@/components/news/NewsCard";
import { NewsThumbnail } from "@/components/news/NewsThumbnail";
import {
  FontSizeOption,
  LineSpacingOption,
  NewsArticle,
} from "@/types/news";

const READING_FONT_SIZES: { value: FontSizeOption; label: string }[] = [
  { value: "sm", label: "A-" },
  { value: "md", label: "A" },
  { value: "lg", label: "A+" },
  { value: "xl", label: "A++" },
];

const READING_LINE_SPACINGS: { value: LineSpacingOption; label: string }[] = [
  { value: "standard", label: "1.5x" },
  { value: "comfortable", label: "1.75x" },
  { value: "relaxed", label: "1.95x" },
];

export function ArticleReaderClient({
  article,
  relatedArticlesProp,
  previousArticleProp,
  nextArticleProp,
}: {
  article: NewsArticle;
  relatedArticlesProp?: NewsArticle[];
  previousArticleProp?: NewsArticle | null;
  nextArticleProp?: NewsArticle | null;
}) {
  const {
    preferences,
    t,
    isBookmarked,
    toggleBookmark,
    isDistractionFree,
    setIsDistractionFree,
    setFontSize,
    setLineSpacing,
  } = usePreferences();
  const [showOriginalPanel, setShowOriginalPanel] = useState(false);
  const [showQuickDisplay, setShowQuickDisplay] = useState(false);

  const text = getArticleText(article, preferences.language);
  const originalText = getArticleText(article, article.originalLanguage);
  const relatedArticles =
    relatedArticlesProp ?? getRelatedArticles(article, 3);
  const fallbackAdj = getAdjacentArticles(article);
  const previous =
    previousArticleProp !== undefined
      ? previousArticleProp
      : fallbackAdj.previous;
  const next =
    nextArticleProp !== undefined ? nextArticleProp : fallbackAdj.next;
  const saved = isBookmarked(article.id);
  const isTranslated = preferences.language !== article.originalLanguage;
  const isCompact = preferences.readingMode === "compact";

  const translationBadgeLabel =
    article.originalLanguage === "en"
      ? t.labels.translatedFromEnToHi
      : t.labels.translatedFromHiToEn;

  useEffect(() => {
    if (!isDistractionFree) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDistractionFree(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDistractionFree, setIsDistractionFree]);

  if (isDistractionFree) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] pb-16">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setIsDistractionFree(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.actions.exitReadingMode}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                role="group"
                aria-label={t.labels.fontSizeLabel}
              >
                <span className="px-1.5 text-[var(--text-muted)] hidden sm:inline-flex">
                  <Type className="w-3.5 h-3.5" />
                </span>
                {READING_FONT_SIZES.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFontSize(opt.value)}
                    title={`Font size ${opt.value.toUpperCase()}`}
                    className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors ${preferences.fontSize === opt.value
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                role="group"
                aria-label={t.labels.lineSpacingLabel}
              >
                <span className="px-1.5 text-[var(--text-muted)] hidden sm:inline-flex">
                  <AlignJustify className="w-3.5 h-3.5" />
                </span>
                {READING_LINE_SPACINGS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setLineSpacing(opt.value)}
                    title={`Line spacing ${opt.label}`}
                    className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors ${preferences.lineSpacing === opt.value
                      ? "bg-[var(--accent-primary)] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <LanguageSelector variant="compact" />
              <ThemeSwitcher variant="compact" />

              <button
                type="button"
                onClick={() => toggleBookmark(article.id)}
                aria-label={saved ? t.actions.bookmarked : t.actions.bookmark}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${saved
                  ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/40"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
                <span className="hidden sm:inline">
                  {saved ? t.actions.bookmarked : t.actions.bookmark}
                </span>
              </button>
            </div>
          </div>
        </header>

        <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-7">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent-soft)] text-[var(--accent-primary)] font-bold">
              <MapPin className="w-3.5 h-3.5" />
              {t.locations[article.location]}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] font-semibold">
              {t.categories[article.category]}
            </span>
            {isTranslated && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--accent-primary)] font-semibold">
                <Languages className="w-3.5 h-3.5" />
                {translationBadgeLabel}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold text-[var(--text-primary)] leading-tight tracking-tight">
            {text.headline}
          </h1>

          {isTranslated && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                {t.labels.originalHeadline} (
                {article.originalLanguage === "en" ? "English" : "हिन्दी"})
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {originalText.headline}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 py-3.5 border-y border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                <Newspaper className="w-4 h-4 text-[var(--accent-primary)]" />
                {t.labels.source}: {article.publisher}
              </span>
              {article.verificationStatus && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E5AD45]" />
                  {article.verificationStatus}
                </span>
              )}
              {article.isLiveCollected && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                    article.collectionOrigin === "historical_backfill"
                      ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                  }`}
                >
                  {article.collectionOrigin === "historical_backfill" && (
                    <History className="w-3 h-3" />
                  )}
                  {article.collectionOrigin === "historical_backfill"
                    ? "Historical Import"
                    : "Live Collected"}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
                {t.labels.published}:{" "}
                {formatPublishedDateTime(
                  article.publishedAt,
                  preferences.language,
                  article.publishedTimeAvailable ?? true,
                  article.dateKey
                )}
              </span>
              {article.collectedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--text-muted)]" />
                  Collected:{" "}
                  {formatPublishedDateTime(
                    article.collectedAt,
                    preferences.language,
                    true
                  )}
                </span>
              )}
              <span>
                {article.readTimeMinutes} {t.labels.minRead}
              </span>
            </div>

            <a
              href={article.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-primary)] hover:underline"
            >
              <span>{t.actions.openOriginal}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="space-y-1.5">
            <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-slate-900 border border-[var(--border-subtle)]">
              <NewsThumbnail
                src={article.imageUrl}
                fallbackSrc={article.fallbackImageUrl}
                imageSource={article.imageSource}
                alt={article.imageAlt}
              />
            </div>
            {article.imageAttribution && (
              <div className="text-[11px] text-[var(--text-muted)] text-right">
                Image attribution: {article.imageAttribution}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[var(--accent-soft)]/45 border border-[var(--accent-primary)]/25 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)] mb-1.5">
              {t.labels.summary}
            </div>
            <p className="reading-prose font-medium text-[var(--text-primary)]">
              {text.summary}
            </p>
          </div>

          <div className="space-y-5 reading-prose text-[var(--text-primary)]">
            {text.body.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <FileText className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{t.actions.openOriginal}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowOriginalPanel((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
                >
                  <span>
                    {showOriginalPanel
                      ? t.actions.hideOriginal
                      : t.actions.showOriginal}
                  </span>
                  {showOriginalPanel ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={article.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold"
                >
                  <span>
                    {article.isLiveCollected
                      ? `Read on ${article.publisher}`
                      : "Source Link (Demo)"}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {showOriginalPanel && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-sm">
                <div className="text-xs text-[var(--text-muted)]">
                  Original Source Domain: {article.originalSourceDomain} (
                  {article.originalLanguage === "en" ? "English" : "हिन्दी"})
                </div>
                <h3 className="font-bold text-[var(--text-primary)]">
                  {originalText.headline}
                </h3>
                <p className="text-[var(--text-secondary)] italic">
                  {originalText.summary}
                </p>
                <div className="space-y-2 text-[var(--text-secondary)]">
                  {originalText.body.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            )}
          </div>

          <nav
            aria-label="Article sequence navigation"
            className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {previous ? (
              <Link
                href={`/article/${previous.slug}`}
                className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)] transition-colors"
              >
                <div className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-primary)] mb-1">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.actions.previousArticle}</span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] line-clamp-2">
                  {getArticleText(previous, preferences.language).headline}
                </div>
              </Link>
            ) : (
              <div />
            )}

            {next && (
              <Link
                href={`/article/${next.slug}`}
                className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[var(--accent-primary)] transition-colors text-left sm:text-right"
              >
                <div className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-primary)] mb-1">
                  <span>{t.actions.nextArticle}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] line-clamp-2">
                  {getArticleText(next, preferences.language).headline}
                </div>
              </Link>
            )}
          </nav>
        </article>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to NCR Dashboard</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDistractionFree(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t.actions.enterReadingMode}</span>
          </button>

          <LanguageSelector variant="pills" />

          <button
            type="button"
            onClick={() => setShowQuickDisplay((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Reading Display</span>
          </button>
        </div>
      </div>

      {showQuickDisplay && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Quick Reading Customization
            </h2>
            <Link
              href="/settings"
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              All Settings
            </Link>
          </div>
          <FontSettings compact />
        </div>
      )}

      <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div
            className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${isCompact ? "p-5" : "p-6 sm:p-8"
              } space-y-5`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/categories?location=${encodeURIComponent(article.location)}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent-soft)] text-[var(--accent-primary)] text-xs font-bold"
              >
                <MapPin className="w-3.5 h-3.5" />
                {t.locations[article.location]}
              </Link>

              <Link
                href={`/categories?category=${encodeURIComponent(article.category)}`}
                className="px-2.5 py-1 rounded-md bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] text-xs font-semibold hover:text-[var(--text-primary)]"
              >
                {t.categories[article.category]}
              </Link>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-semibold ${getImpactBadgeClasses(
                  article.impactLabel
                )}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {article.impactLabel} ({article.impactScore.toFixed(1)}/10)
              </span>

              {isTranslated && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-[var(--accent-primary)] text-xs font-semibold">
                  <Languages className="w-3.5 h-3.5" />
                  {translationBadgeLabel}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--text-primary)] leading-tight tracking-tight">
              {text.headline}
            </h1>

            {isTranslated && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/70 p-3.5 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  {t.labels.originalHeadline} (
                  {article.originalLanguage === "en"
                    ? "English Source"
                    : "हिन्दी स्रोत"}
                  )
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {originalText.headline}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  <Newspaper className="w-4 h-4 text-[var(--accent-primary)]" />
                  {t.labels.source}: {article.publisher}
                </span>
                {article.verificationStatus && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#E5AD45]" />
                    {article.verificationStatus}
                  </span>
                )}
                {article.isLiveCollected && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                      article.collectionOrigin === "historical_backfill"
                        ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                    }`}
                  >
                    {article.collectionOrigin === "historical_backfill" && (
                      <History className="w-3 h-3" />
                    )}
                    {article.collectionOrigin === "historical_backfill"
                      ? "Historical Import"
                      : "Live Collected"}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[var(--text-muted)]" />
                  {t.labels.published}:{" "}
                  {formatPublishedDateTime(
                    article.publishedAt,
                    preferences.language,
                    article.publishedTimeAvailable ?? true,
                    article.dateKey
                  )}
                </span>
                {article.collectedAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[var(--text-muted)]" />
                    Collected:{" "}
                    {formatPublishedDateTime(
                      article.collectedAt,
                      preferences.language,
                      true
                    )}
                  </span>
                )}
                <span>
                  {article.readTimeMinutes} {t.labels.minRead}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleBookmark(article.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${saved
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/40"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
                  <span>{saved ? t.actions.bookmarked : t.actions.bookmark}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="relative w-full aspect-[16/9] rounded-xl overflow-hidden bg-slate-900 border border-[var(--border-subtle)]">
                <NewsThumbnail
                  src={article.imageUrl}
                  fallbackSrc={article.fallbackImageUrl}
                  imageSource={article.imageSource}
                  alt={article.imageAlt}
                />
              </div>
              {article.imageAttribution && (
                <div className="text-[11px] text-[var(--text-muted)] text-right">
                  Image attribution: {article.imageAttribution}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[var(--accent-soft)]/45 border border-[var(--accent-primary)]/25 p-4 sm:p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)] mb-1.5">
                {t.labels.summary}
              </div>
              <p className="reading-prose font-medium text-[var(--text-primary)]">
                {text.summary}
              </p>
            </div>

            <div className="space-y-4 reading-prose text-[var(--text-primary)]">
              {text.body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
              {article.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-md bg-[var(--bg-surface-alt)] text-xs font-medium text-[var(--text-secondary)]"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/60 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <FileText className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{t.actions.openOriginal}</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t.labels.originalArticleNote}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowOriginalPanel((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors"
                  >
                    <span>
                      {showOriginalPanel
                        ? t.actions.hideOriginal
                        : t.actions.showOriginal}
                    </span>
                    {showOriginalPanel ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <a
                    href={article.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
                  >
                    <span>
                      {article.isLiveCollected
                        ? `Read on ${article.publisher}`
                        : "Source Link (Demo)"}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {showOriginalPanel && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5 text-sm">
                  <div className="text-xs font-semibold text-[var(--text-muted)]">
                    Original Source Domain: {article.originalSourceDomain} (
                    {article.originalLanguage === "en" ? "English" : "हिन्दी"})
                  </div>
                  <h3 className="font-bold text-[var(--text-primary)]">
                    {originalText.headline}
                  </h3>
                  <p className="text-[var(--text-secondary)] italic">
                    {originalText.summary}
                  </p>
                  <div className="space-y-2 text-[var(--text-secondary)]">
                    {originalText.body.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <nav
              aria-label="Article sequence navigation"
              className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {previous ? (
                <Link
                  href={`/article/${previous.slug}`}
                  className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/50 p-4 hover:border-[var(--accent-primary)] transition-colors"
                >
                  <div className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-primary)] mb-1">
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t.actions.previousArticle}</span>
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] line-clamp-2">
                    {getArticleText(previous, preferences.language).headline}
                  </div>
                </Link>
              ) : (
                <div />
              )}

              {next && (
                <Link
                  href={`/article/${next.slug}`}
                  className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/50 p-4 hover:border-[var(--accent-primary)] transition-colors text-left sm:text-right"
                >
                  <div className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-primary)] mb-1">
                    <span>{t.actions.nextArticle}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] line-clamp-2">
                    {getArticleText(next, preferences.language).headline}
                  </div>
                </Link>
              )}
            </nav>
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-28">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                  <BrainCircuit className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {t.labels.aiAnalysisTitle}
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {t.labels.aiPhaseNotice}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--bg-surface-alt)] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {article.isAiPending
                    ? "NCR Relevance Score"
                    : t.labels.impactScore}
                </span>
                <span className="text-base font-bold text-[var(--accent-primary)]">
                  {article.isAiPending
                    ? `${article.impactScore.toFixed(1)} / 10 (Pending AI)`
                    : `${article.impactScore.toFixed(1)} / 10`}
                </span>
              </div>

              {(article.aiStatus || article.impactDirection || article.confidenceLevel) && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)] text-[11px]">
                  {article.aiStatus && (
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold border border-[var(--border-subtle)]">
                      Status: {article.aiStatus}
                    </span>
                  )}
                  {article.impactDirection && (
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--accent-primary)] font-semibold border border-[var(--border-subtle)]">
                      Direction: {article.impactDirection}
                    </span>
                  )}
                  {article.confidenceLevel && (
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-secondary)] font-semibold border border-[var(--border-subtle)]">
                      Confidence: {article.confidenceLevel}
                    </span>
                  )}
                  {article.realEstateRelevance && (
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-secondary)] font-semibold border border-[var(--border-subtle)]">
                      Relevance: {article.realEstateRelevance}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              {article.matchedLocations && article.matchedLocations.length > 0 && (
                <div>
                  <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                    Affected NCR Locations
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {article.matchedLocations.map((loc) => (
                      <span
                        key={loc}
                        className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold"
                      >
                        {t.locations[loc]}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Detailed NCR Impact Analysis
                </div>
                <p className="text-[var(--text-primary)]">
                  {text.aiAnalysis.executiveTakeaway}
                </p>
              </div>

              <div>
                <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Short-Term Outlook (3–6 Months)
                </div>
                <div className="flex items-start gap-1.5 text-[var(--text-primary)]">
                  <TrendingUp className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                  <span>
                    {text.aiAnalysis.shortTermImpact ??
                      text.aiAnalysis.priceImpactOutlook}
                  </span>
                </div>
              </div>

              {text.aiAnalysis.longTermImpact && (
                <div>
                  <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Long-Term Outlook (1–5 Years)
                  </div>
                  <p className="text-[var(--text-primary)]">
                    {text.aiAnalysis.longTermImpact}
                  </p>
                </div>
              )}

              {text.aiAnalysis.keyFactsAndFigures &&
                text.aiAnalysis.keyFactsAndFigures.length > 0 && (
                  <div>
                    <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                      Verified Source Facts &amp; Figures
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
                      {text.aiAnalysis.keyFactsAndFigures.map((fact, idx) => (
                        <li key={idx}>{fact}</li>
                      ))}
                    </ul>
                  </div>
                )}

              <div>
                <div className="font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                  Related Builders, Authorities &amp; Segments
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {text.aiAnalysis.affectedSegments.map((seg) => (
                    <span
                      key={seg}
                      className="px-2.5 py-1 rounded-md bg-[var(--bg-surface-alt)] text-[var(--text-primary)] font-medium border border-[var(--border-subtle)]"
                    >
                      {seg}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                <span>
                  {article.aiModel
                    ? `Model: ${article.aiModel}`
                    : "AI Analysis distinguishes facts from interpretation."}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </article>

      <section aria-label={t.labels.relatedNews} className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {t.labels.relatedNews}
          </h2>
          <Link
            href={`/categories?location=${encodeURIComponent(article.location)}`}
            className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            More from {t.locations[article.location]}
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {relatedArticles.map((rel) => (
            <NewsCard key={rel.id} article={rel} />
          ))}
        </div>
      </section>
    </div>
  );
}
