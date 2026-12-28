"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DatabaseZap,
  Layers,
  MapPin,
  Newspaper,
  Radio,
  RefreshCw,
  Zap,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles, formatPublishedDateTime } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { NewsCard } from "@/components/news/NewsCard";
import { GovernmentAnnouncementsPanel } from "@/components/dashboard/GovernmentAnnouncementsPanel";
import { MarketSnapshotCard } from "@/components/dashboard/MarketSnapshotCard";
import { PriceTrendCard } from "@/components/dashboard/PriceTrendCard";
import { AiInsightsCard } from "@/components/dashboard/AiInsightsCard";
import { RecentCollectionCard } from "@/components/dashboard/RecentCollectionCard";
import {
  ApiErrorBanner,
  EditorialRowSkeleton,
} from "@/components/ui/SectionSkeletons";
import { DashboardMetrics } from "@/lib/news/dashboardStats";
import {
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NCR_LOCATIONS,
  NewsArticle,
} from "@/types/news";

const TOPIC_FILTERS: readonly ("All" | "High-Impact" | IntelligenceCategory)[] = [
  "All",
  "High-Impact",
  ...INTELLIGENCE_CATEGORIES,
];

type TopicFilter = (typeof TOPIC_FILTERS)[number];

function matchesTopicFilter(article: NewsArticle, filter: TopicFilter): boolean {
  if (filter === "All") return true;
  if (filter === "High-Impact") {
    return Boolean(article.isHighImpact || article.impactScore >= 8.0);
  }
  return article.intelligenceCategory === filter;
}

interface AiCountsSummary {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  model: string;
}

interface DashboardClientProps {
  initialArticles?: NewsArticle[];
  dataSource?: "mongodb" | "demo-fallback";
  metrics: DashboardMetrics;
  aiSummary?: AiCountsSummary | null;
}

export function DashboardClient({
  initialArticles = [],
  dataSource = "demo-fallback",
  metrics,
  aiSummary = null,
}: DashboardClientProps) {
  const { preferences, t } = usePreferences();
  const [articles, setArticles] = useState<NewsArticle[]>(
    dataSource === "mongodb" ? initialArticles : []
  );
  const [liveDbConnected, setLiveDbConnected] = useState<boolean>(
    metrics.dbConnected
  );
  const [liveIsStale24h, setLiveIsStale24h] = useState<boolean>(
    metrics.isDataStale24h
  );
  const [liveLatestPublishedIso, setLiveLatestPublishedIso] = useState<
    string | null
  >(metrics.latestPublishedAtIso);
  const [activeTopic, setActiveTopic] = useState<TopicFilter>("All");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleRefresh = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetchWithTimeout("/api/news/latest?limit=150", {
        cache: "no-store",
        timeoutMs: 12000,
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        dbConnected?: boolean;
        isDataStale24h?: boolean;
        latestPublishedAtIso?: string | null;
        articles?: NewsArticle[];
      };
      if (typeof data.dbConnected === "boolean") {
        setLiveDbConnected(data.dbConnected);
      }
      if (typeof data.isDataStale24h === "boolean") {
        setLiveIsStale24h(data.isDataStale24h);
      }
      if ("latestPublishedAtIso" in data) {
        setLiveLatestPublishedIso(data.latestPublishedAtIso ?? null);
      }
      if (data.dbConnected && Array.isArray(data.articles)) {
        setArticles(data.articles);
      } else if (data.dbConnected === false) {
        setArticles([]);
      }
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setRefreshError(
        err instanceof Error
          ? err.message
          : "Unable to refresh dashboard feed right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (dataSource !== "mongodb" || initialArticles.length === 0) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) void handleRefresh();
      });
      return () => {
        cancelled = true;
        abortRef.current?.abort();
      };
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [dataSource, handleRefresh, initialArticles.length]);

  const sortedArticles = useMemo(
    () => filterArticles({ articles }),
    [articles]
  );

  const filteredNews = useMemo(
    () =>
      sortedArticles
        .filter((a) => matchesTopicFilter(a, activeTopic))
        .slice(0, 8),
    [sortedArticles, activeTopic]
  );

  const statCards = [
    {
      label: "Total News (Archive)",
      value: metrics.stats.totalNewsArchive.toLocaleString("en-IN"),
      icon: Newspaper,
      gradient: "from-[#005B5B] to-[#003636]",
      border: "border-[#0E8383]/50",
      iconBg: "bg-white/15 text-[#F4D58D]",
    },
    {
      label: "News Sources (Active)",
      value: metrics.stats.activeNewsSources.toLocaleString("en-IN"),
      icon: Radio,
      gradient: "from-[#0F5E48] to-[#073A2C]",
      border: "border-emerald-400/40",
      iconBg: "bg-white/15 text-emerald-200",
    },
    {
      label: "New in Last 24 Hours",
      value: metrics.stats.newLast24Hours.toLocaleString("en-IN"),
      icon: Zap,
      gradient: "from-[#8A611C] to-[#52390D]",
      border: "border-[#E5AD45]/50",
      iconBg: "bg-white/15 text-[#F4D58D]",
    },
    {
      label: "NCR Cities Covered",
      value: String(metrics.stats.ncrLocationsCovered),
      icon: Layers,
      gradient: "from-[#543E8A] to-[#342659]",
      border: "border-violet-400/40",
      iconBg: "bg-white/15 text-violet-200",
    },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Panoramic Delhi NCR Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E5AD45]/35 bg-[#002B2B] shadow-md min-h-[195px] sm:min-h-[220px] flex items-center">
        <Image
          src="/images/ncr-hero-skyline.jpg"
          alt="Delhi NCR modern skyline with metro infrastructure and green parks"
          fill
          priority
          sizes="(max-width: 1400px) 100vw, 1340px"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#002B2B]/95 via-[#003B3B]/75 to-[#002B2B]/40" />

        <div className="relative z-10 w-full p-5 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#FFFDF7]">
              NCR Realty <span className="text-[#E5AD45]">News</span>
            </h1>
            <p className="text-sm sm:text-base text-[#E4ECEA] leading-relaxed max-w-xl">
              Delhi NCR Real Estate • Breaking News • Market Updates
            </p>
          </div>

          {/* Glassmorphic NCR Coverage Card */}
          <div className="rounded-xl border border-[#E5AD45]/35 bg-[#002B2B]/80 backdrop-blur-md p-4 max-w-md text-[#F8F5EC] shadow-lg">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FFFDF7]">
                <MapPin className="w-4 h-4 text-[#E5AD45]" />
                <span>NCR Coverage</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F4D58D] to-[#E5AD45] text-[#002B2B] text-[11px] font-bold">
                {NCR_LOCATIONS.length} Cities
              </span>
            </div>
            <div className="text-xs text-[#DDE8E6] leading-relaxed">
              {NCR_LOCATIONS.map((loc, idx) => (
                <span key={loc}>
                  {idx > 0 && (
                    <span className="text-[#E5AD45] mx-1.5">•</span>
                  )}
                  <Link
                    href={`/categories?location=${encodeURIComponent(loc)}`}
                    className="hover:text-[#F4D58D] transition-colors"
                  >
                    {t.locations[loc]}
                  </Link>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {refreshError && (
        <ApiErrorBanner
          title="Refresh failed"
          message={refreshError}
          retrying={isRefreshing}
          onRetry={() => void handleRefresh()}
        />
      )}

      {/* Database Error / Empty / Stale News Status Warning (No Demo News Shown) */}
      {!liveDbConnected ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-900 dark:text-rose-100"
        >
          <div className="flex items-start gap-2.5">
            <DatabaseZap className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Database Connection Unavailable:</span>{" "}
              Unable to reach MongoDB Atlas to load live NCR real estate news. Demo articles are intentionally disabled. Check database network access and refresh.
            </div>
          </div>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shrink-0 disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "Retrying..." : "Retry Connection"}</span>
          </button>
        </div>
      ) : articles.length === 0 ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">No Live Articles Available Yet:</span>{" "}
            MongoDB is connected, but no NCR real estate articles are currently stored in the archive. Wait for the hourly scheduler or trigger collection.
          </div>
        </div>
      ) : liveIsStale24h ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Stale News Warning:</span>{" "}
              Showing the latest stored articles from MongoDB (latest published:{" "}
              <strong>
                {liveLatestPublishedIso
                  ? formatPublishedDateTime(liveLatestPublishedIso, preferences.language)
                  : "Unknown time"}
              </strong>
              ). No new NCR real estate articles have been collected within the last 24 hours (IST).
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1.5 rounded-lg border border-amber-400/60 bg-amber-100 dark:bg-amber-900/40 text-amber-950 dark:text-amber-100 text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            Refresh Feed
          </button>
        </div>
      ) : null}

      {/* Four Real-Data Statistics Cards */}
      <section
        aria-label="Real-time NCR Database Statistics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`relative overflow-hidden rounded-2xl border ${card.border} bg-gradient-to-br ${card.gradient} text-[#FFFDF7] p-4 sm:p-5 shadow-sm flex items-center gap-4`}
            >
              <div className={`p-3 rounded-xl shrink-0 ${card.iconBg}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-2xl sm:text-3xl font-bold tracking-tight">
                  {card.value}
                </div>
                <div className="text-xs font-medium text-[#E4ECEA] mt-0.5 truncate">
                  {card.label}
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Main 2-Column Editorial Dashboard Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Main Feed: Latest Real Estate News */}
        <div className="xl:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#003B3B] dark:text-[#E5AD45]" />
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Latest Real Estate News
                </h2>
              </div>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  !liveDbConnected
                    ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800/60"
                    : liveIsStale24h
                    ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                    : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                }`}
              >
                {!liveDbConnected
                  ? "DB Offline"
                  : liveIsStale24h
                  ? "Latest Archive (>24h)"
                  : "Live Wire (24h Fresh)"}
              </span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {TOPIC_FILTERS.map((topic) => {
                const active = activeTopic === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setActiveTopic(topic)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B] dark:bg-[#E5AD45] dark:text-[#002B2B] dark:border-[#E5AD45]"
                        : "bg-[var(--bg-page)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          {isRefreshing && filteredNews.length === 0 ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading dashboard stories">
              {Array.from({ length: 4 }).map((_, idx) => (
                <EditorialRowSkeleton key={idx} />
              ))}
            </div>
          ) : filteredNews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-secondary)]">
              No collected stories match the &ldquo;{activeTopic}&rdquo; filter
              yet.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNews.map((article) => (
                <NewsCard
                  key={article.id}
                  article={article}
                  variant="editorial-row"
                />
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">
              Showing {filteredNews.length} of {sortedArticles.length} stories
            </span>
            <div className="flex items-center gap-4">
              <Link
                href="/categories"
                className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[#E5AD45]"
              >
                Browse Categories →
              </Link>
              <Link
                href="/latest"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
              >
                <span>View Full News Wire</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Sidebar Column: Market Insights, AI Briefings & Data Status */}
        <div className="xl:col-span-4 space-y-5">
          <AiInsightsCard aiArticles={sortedArticles} aiCounts={aiSummary} />
          <MarketSnapshotCard snapshot={metrics.marketSnapshot} />
          {metrics.priceTrend.length >= 2 && (
            <PriceTrendCard data={metrics.priceTrend} />
          )}
          <RecentCollectionCard recentCollection={metrics.recentCollection} />
        </div>
      </div>

      {/* Government & Regulatory Announcements */}
      <GovernmentAnnouncementsPanel articles={sortedArticles} limit={4} compact />
    </div>
  );
}
