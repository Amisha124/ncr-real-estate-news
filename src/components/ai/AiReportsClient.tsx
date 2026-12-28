"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BrainCircuit,
  CalendarRange,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { getArticleText, getImpactBadgeClasses, formatPublishedDateTime } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { LanguageSelector } from "@/components/settings/LanguageSelector";
import {
  ApiErrorBanner,
  VerticalNewsCardSkeleton,
} from "@/components/ui/SectionSkeletons";
import { IntelligenceReportDocument, ReportPeriodType } from "@/types/collector";
import { NewsArticle } from "@/types/news";

interface AiReportsClientProps {
  aiArticles: NewsArticle[];
  hasGeminiCompleted?: boolean;
  initialReports?: Partial<Record<ReportPeriodType, IntelligenceReportDocument | null>>;
  aiSummary: {
    configured: boolean;
    model: string;
    dailyLimit: number;
    processedToday: number;
    remainingToday: number;
    counts: {
      total: number;
      pending: number;
      processing: number;
      completed: number;
      failed: number;
    };
  } | null;
}

export function AiReportsClient({
  aiArticles: initialAiArticles,
  hasGeminiCompleted,
  initialReports = {},
  aiSummary,
}: AiReportsClientProps) {
  const { preferences, t } = usePreferences();
  const [selectedPeriod, setSelectedPeriod] = useState<ReportPeriodType>("daily");
  const [reports, setReports] = useState(initialReports);
  const [aiArticles, setAiArticles] = useState(initialAiArticles);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const refreshPeriodReport = useCallback(async (period: ReportPeriodType) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoadingReport(true);
    setFetchError(null);
    try {
      const [repRes, artRes] = await Promise.all([
        fetchWithTimeout(`/api/reports?period=${period}`, {
          cache: "no-store",
          timeoutMs: 12000,
          signal: controller.signal,
        }),
        fetchWithTimeout("/api/news/latest?limit=16", {
          cache: "no-store",
          timeoutMs: 12000,
          signal: controller.signal,
        }),
      ]);
      const repJson = (await repRes.json()) as {
        report?: IntelligenceReportDocument | null;
      };
      const artJson = (await artRes.json()) as {
        articles?: NewsArticle[];
        dbConnected?: boolean;
      };
      if (repJson?.report) {
        setReports((prev) => ({ ...prev, [period]: repJson.report }));
      }
      if (artJson?.dbConnected && Array.isArray(artJson.articles)) {
        setAiArticles(artJson.articles);
      }
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setFetchError(
        err instanceof Error
          ? err.message
          : "Unable to load AI intelligence briefing right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsLoadingReport(false);
      }
    }
  }, []);

  const isHindi = preferences.language === "hi";
  const activeReport = reports[selectedPeriod] ?? null;

  const hasDbArticles = aiArticles.length > 0;
  const isGeminiMode = hasGeminiCompleted ?? hasDbArticles;
  const displayArticles = aiArticles;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Unified Market Insights Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/intelligence"
          className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#E5AD45] transition-colors"
        >
          Market Trackers (Projects, Builders, Land &amp; Infra)
        </Link>
        <span className="px-4 py-2 rounded-xl bg-[#003B3B] text-[#F4D58D] text-xs font-bold">
          AI Briefings &amp; Corridor Reports
        </span>
      </div>

      {/* Banner */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] text-xs font-bold">
              <BrainCircuit className="w-3.5 h-3.5" />
              <span>
                {isGeminiMode
                  ? `Live AI Intelligence (${aiSummary?.model ?? "Gemini + Groq Fallback"})`
                  : hasDbArticles
                  ? "Live NCR Intelligence Desk (AI Processing Ready)"
                  : "NCR AI Intelligence Engine (Awaiting Database Articles)"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Market Insights — AI Briefings &amp; Reports
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Structured English and Hindi summaries, NCR micro-market impact
              scoring, short-term vs. long-term outlooks, and verified source
              facts generated from MongoDB articles.
            </p>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
            <LanguageSelector variant="pills" />
            {aiSummary && (
              <div className="text-xs text-[var(--text-secondary)]">
                Daily Quota:{" "}
                <strong className="text-[var(--text-primary)]">
                  {aiSummary.processedToday} / {aiSummary.dailyLimit}
                </strong>{" "}
                used today
              </div>
            )}
          </div>
        </div>

        {/* Live AI Processing Counters */}
        {aiSummary && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[var(--border-subtle)]">
            <div className="rounded-xl bg-[var(--bg-surface-alt)] p-3">
              <div className="text-[11px] text-[var(--text-muted)] font-semibold uppercase">
                Collected Total
              </div>
              <div className="text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {aiSummary.counts.total}
              </div>
            </div>
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 p-3">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold uppercase">
                AI Processed
              </div>
              <div className="text-lg font-bold text-emerald-900 dark:text-emerald-100 mt-0.5">
                {aiSummary.counts.completed}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 p-3">
              <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold uppercase">
                Pending
              </div>
              <div className="text-lg font-bold text-amber-900 dark:text-amber-100 mt-0.5">
                {aiSummary.counts.pending}
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 p-3">
              <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold uppercase">
                Failed
              </div>
              <div className="text-lg font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                {aiSummary.counts.failed}
              </div>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface-alt)] p-3 col-span-2 sm:col-span-1">
              <div className="text-[11px] text-[var(--text-muted)] font-semibold uppercase">
                Active Model
              </div>
              <div className="text-xs font-bold text-[var(--accent-primary)] mt-1.5 truncate">
                {aiSummary.model}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Daily / Weekly / Monthly Intelligence Briefings */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-2.5">
            <CalendarRange className="w-5 h-5 text-[#E5AD45]" />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {activeReport
                  ? isHindi
                    ? activeReport.titleHi
                    : activeReport.titleEn
                  : "NCR Intelligence Briefings"}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {activeReport
                  ? `${activeReport.windowStartDate} → ${activeReport.windowEndDate} • ${activeReport.totalArticlesAnalyzed} articles reviewed`
                  : "Generated directly from verified database coverage"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(["daily", "weekly", "monthly"] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => {
                  setSelectedPeriod(period);
                  if (!reports[period]) {
                    void refreshPeriodReport(period);
                  }
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize border transition-colors ${
                  selectedPeriod === period
                    ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                    : "bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {period}
              </button>
            ))}
          </div>
        </div>

        {fetchError && (
          <ApiErrorBanner
            title="Briefing load failed"
            message={fetchError}
            retrying={isLoadingReport}
            onRetry={() => void refreshPeriodReport(selectedPeriod)}
          />
        )}

        {isLoadingReport ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true" aria-label="Loading briefing">
            <VerticalNewsCardSkeleton />
            <VerticalNewsCardSkeleton />
            <VerticalNewsCardSkeleton />
          </div>
        ) : !activeReport ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center space-y-3">
            <p className="text-xs text-[var(--text-secondary)]">
              No report available yet. Collect articles or retry generating this{" "}
              {selectedPeriod} briefing.
            </p>
            <button
              type="button"
              onClick={() => void refreshPeriodReport(selectedPeriod)}
              className="px-3.5 py-2 rounded-lg bg-[#003B3B] text-[#F4D58D] text-xs font-semibold"
            >
              Retry Briefing
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-[var(--text-primary)] leading-relaxed bg-[var(--bg-page)]/60 rounded-xl p-4 border border-[var(--border-subtle)]">
              {isHindi
                ? activeReport.executiveSummaryHi
                : activeReport.executiveSummaryEn}
            </p>

            {/* Location Breakdown */}
            {activeReport.locationBreakdown.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {activeReport.locationBreakdown.map((loc) => (
                  <span
                    key={loc.location}
                    className="px-2.5 py-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {t.locations[loc.location]}: {loc.count}
                  </span>
                ))}
              </div>
            )}

            {/* Five Core Report Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  title: isHindi ? "सरकारी घोषणाएँ" : "Government Announcements",
                  items: activeReport.sections.governmentAnnouncements,
                },
                {
                  title: isHindi ? "बुनियादी ढांचा विकास" : "Infrastructure Updates",
                  items: activeReport.sections.infrastructure,
                },
                {
                  title: isHindi ? "नई परियोजनाएँ व बिल्डर्स" : "New Projects & Builders",
                  items: activeReport.sections.newProjects,
                },
                {
                  title: isHindi ? "रेरा व नीति परिवर्तन" : "Policy & RERA Changes",
                  items: activeReport.sections.policyAndRera,
                },
                {
                  title: isHindi ? "बाजार गतिविधियाँ" : "Market & Finance Movements",
                  items: activeReport.sections.marketDevelopments,
                },
              ].map((block) => (
                <div
                  key={block.title}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/40 p-3.5 space-y-2"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-[#003B3B] dark:text-[#F4D58D]">
                    {block.title} ({block.items.length})
                  </div>
                  {block.items.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      No updates in this window.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {block.items.slice(0, 3).map((item) => (
                        <li key={item.slug} className="text-xs space-y-0.5">
                          <Link
                            href={`/article/${item.slug}`}
                            className="font-semibold text-[var(--text-primary)] hover:underline line-clamp-2"
                          >
                            {isHindi ? item.hindiHeadline : item.headline}
                          </Link>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {item.location} • {item.publisher}
                            {item.statusBadge ? ` • ${item.statusBadge}` : ""}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {/* Evidenced Risks & Opportunities */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/60 p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                {isHindi
                  ? "प्रमुख जोखिम व अवसर (साक्ष्य आधारित)"
                  : "Risks & Opportunities (Evidence-Backed)"}
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                {(isHindi
                  ? activeReport.risksAndOpportunitiesHi
                  : activeReport.risksAndOpportunitiesEn
                ).map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#E5AD45] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                {isHindi ? activeReport.caveatHi : activeReport.caveatEn}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Live AI-Analyzed Stories */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {isGeminiMode
                ? "AI-Analyzed NCR Intelligence Reports"
                : hasDbArticles
                ? "Latest Verified NCR Dispatches (Awaiting AI Analysis)"
                : "No AI Intelligence Reports Available Yet"}
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)]">
            Showing {displayArticles.length} analyzed stories
          </span>
        </div>

        {isLoadingReport && displayArticles.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5" aria-busy="true">
            {Array.from({ length: 4 }).map((_, idx) => (
              <VerticalNewsCardSkeleton key={idx} />
            ))}
          </div>
        ) : displayArticles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              No analyzed MongoDB articles are available yet. Run news collection and AI processing to view structured English and Hindi briefings here.
            </p>
            <button
              type="button"
              disabled={isLoadingReport}
              onClick={() => void refreshPeriodReport(selectedPeriod)}
              className="px-4 py-2 rounded-lg bg-[#003B3B] text-[#F4D58D] text-xs font-semibold disabled:opacity-50"
            >
              {isLoadingReport ? "Retrying..." : "Retry"}
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {displayArticles.map((article) => {
            const text = getArticleText(article, preferences.language);
            return (
              <article
                key={article.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)]/40 p-4 sm:p-5 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-primary)] font-bold">
                        <MapPin className="w-3 h-3" />
                        {t.locations[article.location]}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getImpactBadgeClasses(
                          article.impactLabel
                        )}`}
                      >
                        {article.impactLabel} • {article.impactScore.toFixed(1)}/10
                      </span>
                      {article.impactDirection && (
                        <span className="px-2 py-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)]">
                          {article.impactDirection}
                        </span>
                      )}
                    </div>

                    {article.aiStatus && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        AI: {article.aiStatus}
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/article/${article.slug}`}
                    className="block font-bold text-base text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors leading-snug"
                  >
                    {text.headline}
                  </Link>

                  <p className="reading-card-text text-[var(--text-secondary)] leading-relaxed">
                    {text.summary}
                  </p>

                  {text.aiAnalysis.shortTermImpact && (
                    <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 text-xs space-y-1.5">
                      <div className="flex items-start gap-1.5 text-[var(--text-primary)]">
                        <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                        <span>
                          <strong>Short-Term:</strong>{" "}
                          {text.aiAnalysis.shortTermImpact}
                        </span>
                      </div>
                      {text.aiAnalysis.longTermImpact && (
                        <div className="text-[var(--text-secondary)]">
                          <strong>Long-Term:</strong>{" "}
                          {text.aiAnalysis.longTermImpact}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-[var(--text-muted)] space-x-1.5">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {article.publisher}
                    </span>
                    <span>•</span>
                    <span>
                      {formatPublishedDateTime(
                        article.publishedAt,
                        preferences.language,
                        article.publishedTimeAvailable ?? true,
                        article.dateKey
                      )}
                    </span>
                    {article.aiModel ? <span>• {article.aiModel}</span> : null}
                  </div>
                  <Link
                    href={`/article/${article.slug}`}
                    className="font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Full AI Brief</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        )}

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            Intelligence note: Source facts are strictly separated from AI
            market interpretation and do not constitute investment advice.
          </span>
        </div>
      </section>
    </div>
  );
}
