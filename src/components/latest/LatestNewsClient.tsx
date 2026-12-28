"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Clock, Database, DatabaseZap, Flame, Newspaper, RefreshCw, RotateCcw } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles, formatPublishedDateTime } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { NewsCard } from "@/components/news/NewsCard";
import { LocationFilters } from "@/components/filters/LocationFilters";
import { SearchBar } from "@/components/filters/SearchBar";
import { Sidebar } from "@/components/layout/Sidebar";
import {
  ApiErrorBanner,
  HorizontalNewsCardSkeleton,
} from "@/components/ui/SectionSkeletons";
import {
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsArticle,
  NewsCategory,
} from "@/types/news";

interface LatestNewsClientProps {
  initialArticles?: NewsArticle[];
  initialDataSource?: "mongodb" | "demo-fallback";
  initialDbConnected?: boolean;
  initialIsStale24h?: boolean;
  initialLatestPublishedAtIso?: string | null;
  initialQuery?: string;
}

export function LatestNewsClient({
  initialArticles = [],
  initialDataSource = "demo-fallback",
  initialDbConnected = true,
  initialIsStale24h = false,
  initialLatestPublishedAtIso = null,
  initialQuery = "",
}: LatestNewsClientProps) {
  const { preferences, t } = usePreferences();
  const [articles, setArticles] = useState<NewsArticle[]>(
    initialDataSource === "mongodb" ? initialArticles : []
  );
  const [dbConnected, setDbConnected] = useState<boolean>(initialDbConnected);
  const [isStale24h, setIsStale24h] = useState<boolean>(initialIsStale24h);
  const [latestPublishedAtIso, setLatestPublishedAtIso] = useState<
    string | null
  >(initialLatestPublishedAtIso);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [selectedLocation, setSelectedLocation] = useState<NcrLocation | "All">(
    "All"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    NewsCategory | "All"
  >("All");
  const [onlyHighImpact, setOnlyHighImpact] = useState(false);
  const [query, setQuery] = useState(initialQuery);

  const applyLatestPayload = useCallback(
    (data: {
      dbConnected?: boolean;
      isDataStale24h?: boolean;
      latestPublishedAtIso?: string | null;
      articles?: NewsArticle[];
    }) => {
      if (typeof data.dbConnected === "boolean") {
        setDbConnected(data.dbConnected);
      }
      if (typeof data.isDataStale24h === "boolean") {
        setIsStale24h(data.isDataStale24h);
      }
      if ("latestPublishedAtIso" in data) {
        setLatestPublishedAtIso(data.latestPublishedAtIso ?? null);
      }
      if (data.dbConnected && Array.isArray(data.articles)) {
        setArticles(data.articles);
      } else if (data.dbConnected === false) {
        setArticles([]);
      }
    },
    []
  );

  const refreshFeed = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRefreshing(true);
    setFetchError(null);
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
      applyLatestPayload(data);
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setFetchError(
        err instanceof Error
          ? err.message
          : "Unable to refresh live NCR news feed right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsRefreshing(false);
      }
    }
  }, [applyLatestPayload]);

  useEffect(() => {
    if (initialDataSource !== "mongodb" || initialArticles.length === 0) {
      let cancelled = false;
      Promise.resolve().then(() => {
        if (!cancelled) void refreshFeed();
      });
      return () => {
        cancelled = true;
        abortRef.current?.abort();
      };
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [initialArticles.length, initialDataSource, refreshFeed]);

  const locationCounts = useMemo(() => {
    const map: Partial<Record<NcrLocation | "All", number>> = {
      All: articles.length,
    };
    for (const loc of NCR_LOCATIONS) {
      map[loc] = articles.filter((a) => a.location === loc).length;
    }
    return map;
  }, [articles]);

  const filtered = useMemo(
    () =>
      filterArticles({
        articles,
        location: selectedLocation,
        category: selectedCategory,
        query,
        onlyHighImpact,
      }),
    [articles, selectedLocation, selectedCategory, query, onlyHighImpact]
  );

  const resetAll = () => {
    setSelectedLocation("All");
    setSelectedCategory("All");
    setOnlyHighImpact(false);
    setQuery("");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Newspaper className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                  {t.nav.latest}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    !dbConnected
                      ? "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-800/60"
                      : isStale24h
                      ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>
                    {!dbConnected
                      ? "Database Offline"
                      : isStale24h
                      ? "Stale Archive (>24h)"
                      : "Live News Feed"}
                  </span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Chronological Delhi NCR property, infrastructure, and regulatory
                wire ({filtered.length} stories)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:max-w-md">
            <SearchBar value={query} onChange={setQuery} />
            <button
              type="button"
              onClick={refreshFeed}
              disabled={isRefreshing}
              title="Refresh latest news"
              aria-label="Refresh latest articles"
              className="p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        <LocationFilters
          selected={selectedLocation}
          onSelect={setSelectedLocation}
          counts={locationCounts}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by category"
              value={selectedCategory}
              onChange={(e) =>
                setSelectedCategory(e.target.value as NewsCategory | "All")
              }
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="All">{t.labels.allCategories}</option>
              {NEWS_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t.categories[cat]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyHighImpact((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                onlyHighImpact
                  ? "bg-rose-600 text-white border-transparent"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>High Impact Only</span>
            </button>
          </div>

          {(selectedLocation !== "All" ||
            selectedCategory !== "All" ||
            onlyHighImpact ||
            query) && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.actions.resetFilters}</span>
            </button>
          )}
        </div>
      </div>

      {fetchError && (
        <ApiErrorBanner
          title="Feed refresh failed"
          message={fetchError}
          retrying={isRefreshing}
          onRetry={() => void refreshFeed()}
        />
      )}

      {!dbConnected ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-900 dark:text-rose-100"
        >
          <div className="flex items-start gap-2.5">
            <DatabaseZap className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Database Connection Unavailable:</span>{" "}
              Unable to load live NCR articles from MongoDB. Check database network access and try again.
            </div>
          </div>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void refreshFeed()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold shrink-0 disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "Retrying..." : "Retry"}</span>
          </button>
        </div>
      ) : articles.length === 0 ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">No Stored Articles Found:</span>{" "}
              No collected NCR real estate news records exist yet. Scheduled collection will populate this feed.
            </div>
          </div>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void refreshFeed()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003B3B] text-[#F4D58D] text-xs font-semibold shrink-0 disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "Checking..." : "Retry"}</span>
          </button>
        </div>
      ) : isStale24h ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-100"
        >
          <Clock className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Stale Feed Notice:</span>{" "}
            Showing the latest stored articles from MongoDB (latest published:{" "}
            <strong>
              {latestPublishedAtIso
                ? formatPublishedDateTime(latestPublishedAtIso, preferences.language)
                : "Unknown time"}
            </strong>
            ). No new articles have been collected within the last 24 hours (IST).
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {isRefreshing && filtered.length === 0 ? (
            <div className="space-y-4" aria-busy="true" aria-label="Refreshing news">
              {Array.from({ length: 4 }).map((_, idx) => (
                <HorizontalNewsCardSkeleton key={idx} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                {t.labels.noResults}
              </p>
              <button
                type="button"
                onClick={resetAll}
                className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold"
              >
                {t.actions.resetFilters}
              </button>
            </div>
          ) : (
            filtered.map((article) => (
              <NewsCard
                key={article.id}
                article={article}
                variant="horizontal"
              />
            ))
          )}
        </div>

        <div className="lg:col-span-4 lg:sticky lg:top-28">
          <Sidebar
            articles={articles}
            onSelectLocation={(loc) => setSelectedLocation(loc)}
            showCalendar
          />
        </div>
      </div>
    </div>
  );
}
