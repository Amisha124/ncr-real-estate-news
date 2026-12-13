"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Layers,
  MapPin,
  Newspaper,
  Radio,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { NEWS_ARTICLES } from "@/data/newsData";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles } from "@/lib/newsHelpers";
import { NewsCard } from "@/components/news/NewsCard";
import { GovernmentAnnouncementsPanel } from "@/components/dashboard/GovernmentAnnouncementsPanel";
import { MarketSnapshotCard } from "@/components/dashboard/MarketSnapshotCard";
import { PriceTrendCard } from "@/components/dashboard/PriceTrendCard";
import { AiInsightsCard } from "@/components/dashboard/AiInsightsCard";
import { RecentCollectionCard } from "@/components/dashboard/RecentCollectionCard";
import { QuickActionsCard } from "@/components/dashboard/QuickActionsCard";
import { TelegramWidget } from "@/components/dashboard/TelegramWidget";
import { DashboardMetrics } from "@/lib/news/dashboardStats";
import { TelegramStatusSummary } from "@/types/collector";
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

interface SourceSummaryItem {
  sourceId: string;
  name: string;
  type: string;
  enabled: boolean;
  collectionMethod: string;
  lastHttpStatus: number | null;
  lastError: string | null;
  totalCollectedCount: number;
}

interface DashboardClientProps {
  initialArticles?: NewsArticle[];
  dataSource?: "mongodb" | "demo-fallback";
  metrics: DashboardMetrics;
  aiSummary?: AiCountsSummary | null;
  telegramSummary?: TelegramStatusSummary | null;
  sourcesSummary?: SourceSummaryItem[];
}

export function DashboardClient({
  initialArticles = [],
  dataSource = "demo-fallback",
  metrics,
  aiSummary = null,
  telegramSummary = null,
  sourcesSummary = [],
}: DashboardClientProps) {
  const { t } = usePreferences();
  const [articles, setArticles] = useState<NewsArticle[]>(
    dataSource === "mongodb" && initialArticles.length > 0
      ? initialArticles
      : NEWS_ARTICLES
  );
  const [activeTopic, setActiveTopic] = useState<TopicFilter>("All");

  const handleRefresh = async () => {
    try {
      const res = await fetch("/api/news/latest?limit=100", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { articles?: NewsArticle[] };
        if (Array.isArray(data.articles) && data.articles.length > 0) {
          setArticles(data.articles);
        }
      }
    } catch {
      // Keep current list on transient failure
    }
  };

  const sortedArticles = useMemo(
    () => filterArticles({ articles }),
    [articles]
  );

  const filteredNews = useMemo(
    () =>
      sortedArticles
        .filter((a) => matchesTopicFilter(a, activeTopic))
        .slice(0, 6),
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

      {/* 10 Intelligence Categories Strip */}
      <section
        aria-label="10 NCR Real Estate Intelligence Categories"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#003B3B] dark:text-[#F4D58D]">
            <Compass className="w-4 h-4 text-[#E5AD45]" />
            <span>10 Intelligence Categories</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/intelligence"
              className="text-xs font-bold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
            >
              Open Intelligence Hub (7 Trackers) →
            </Link>
            <Link
              href="/categories"
              className="text-xs font-semibold text-[var(--text-secondary)] hover:underline"
            >
              Explore Full Matrix →
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {INTELLIGENCE_CATEGORIES.map((intel) => {
            const count = sortedArticles.filter(
              (a) => a.intelligenceCategory === intel
            ).length;
            return (
              <Link
                key={intel}
                href={`/categories?intel=${encodeURIComponent(intel)}`}
                className="flex items-center justify-between gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/60 hover:border-[#E5AD45] transition-colors text-xs"
              >
                <span className="font-semibold text-[var(--text-primary)] truncate">
                  {t.intelligenceCategories[intel]}
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#003B3B]/10 dark:bg-[#E5AD45]/20 text-[10px] font-bold text-[#003B3B] dark:text-[#F4D58D] shrink-0">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Main 3-Column Bento Intelligence Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Main Feed: Latest Real Estate News */}
        <div className="xl:col-span-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#003B3B] dark:text-[#E5AD45]" />
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Latest Real Estate News
                </h2>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {dataSource === "mongodb" ? "Live Wire" : "Demo Preview"}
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

          {filteredNews.length === 0 ? (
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

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-xs text-[var(--text-muted)]">
              Showing {filteredNews.length} of {sortedArticles.length} stories
            </span>
            <Link
              href="/latest"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
            >
              <span>View Full News Wire</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Center Column: NCR Market Snapshot + Price Trend */}
        <div className="xl:col-span-3 space-y-5">
          <MarketSnapshotCard snapshot={metrics.marketSnapshot} />
          <PriceTrendCard data={metrics.priceTrend} />
        </div>

        {/* Right Column: AI Insights + Recent Collection + Quick Actions + Telegram */}
        <div className="xl:col-span-3 space-y-5">
          <AiInsightsCard aiArticles={sortedArticles} aiCounts={aiSummary} />
          <RecentCollectionCard
            recentCollection={metrics.recentCollection}
            telegramSummary={telegramSummary}
          />
          <QuickActionsCard onRefreshDashboard={handleRefresh} />
          <TelegramWidget telegramSummary={telegramSummary} />
        </div>
      </div>
      {/* Dedicated Government & Regulatory Announcements + Location Coverage & Source Health */}
      <GovernmentAnnouncementsPanel articles={sortedArticles} limit={4} compact />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Location-wise Breakdown */}
        <section className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#E5AD45]" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Important News by NCR Location
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Multi-location tracking
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {NCR_LOCATIONS.map((loc) => {
              const count = sortedArticles.filter(
                (a) => a.location === loc || a.matchedLocations?.includes(loc)
              ).length;
              return (
                <Link
                  key={loc}
                  href={`/categories?location=${encodeURIComponent(loc)}`}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/50 p-3 hover:border-[#E5AD45] transition-colors"
                >
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {t.locations[loc]}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {count} {count === 1 ? "report" : "reports"}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Source Registry Health Overview */}
        <section className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Source Registry &amp; Access Status
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {sourcesSummary.filter((s) => s.enabled).length} Active •{" "}
              {sourcesSummary.filter((s) => !s.enabled).length} Restricted
            </span>
          </div>
          {sourcesSummary.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Trigger collection to synchronize active RSS feeds and official
              authority portals.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {sourcesSummary.slice(0, 12).map((src) => (
                <div
                  key={src.sourceId}
                  className="flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg bg-[var(--bg-page)]/50 border border-[var(--border-subtle)]/70"
                >
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {src.name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      src.enabled
                        ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                    }`}
                  >
                    {src.enabled
                      ? src.lastHttpStatus
                        ? `HTTP ${src.lastHttpStatus}`
                        : src.collectionMethod
                      : "Unavailable"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
