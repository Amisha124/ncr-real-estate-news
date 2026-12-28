"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Database, Layers, RotateCcw } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { NewsCard } from "@/components/news/NewsCard";
import { LocationFilters } from "@/components/filters/LocationFilters";
import { SearchBar } from "@/components/filters/SearchBar";
import {
  ApiErrorBanner,
  VerticalNewsCardSkeleton,
} from "@/components/ui/SectionSkeletons";
import {
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsArticle,
  NewsCategory,
} from "@/types/news";

function CategoriesInner({
  initialCategory,
  initialIntelCategory,
  initialLocation,
  articles,
  dataSource,
  dbConnected,
  isRefreshing,
  fetchError,
  onRetry,
}: {
  initialCategory: NewsCategory | "All";
  initialIntelCategory: IntelligenceCategory | "All";
  initialLocation: NcrLocation | "All";
  articles: NewsArticle[];
  dataSource: "mongodb" | "demo-fallback";
  dbConnected: boolean;
  isRefreshing: boolean;
  fetchError: string | null;
  onRetry: () => void;
}) {
  const { preferences, t } = usePreferences();

  const [selectedCategory, setSelectedCategory] = useState<
    NewsCategory | "All"
  >(initialCategory);

  const [selectedIntelCategory, setSelectedIntelCategory] = useState<
    IntelligenceCategory | "All"
  >(initialIntelCategory);

  const [selectedLocation, setSelectedLocation] = useState<NcrLocation | "All">(
    initialLocation
  );

  const [query, setQuery] = useState("");

  const locationCounts = useMemo(() => {
    const map: Partial<Record<NcrLocation | "All", number>> = {
      All: articles.length,
    };
    for (const loc of NCR_LOCATIONS) {
      map[loc] = articles.filter(
        (a) => a.location === loc || a.matchedLocations?.includes(loc)
      ).length;
    }
    return map;
  }, [articles]);

  const intelCounts = useMemo(() => {
    const map: Partial<Record<IntelligenceCategory | "All", number>> = {
      All: articles.length,
    };
    for (const intel of INTELLIGENCE_CATEGORIES) {
      map[intel] = articles.filter((a) => a.intelligenceCategory === intel).length;
    }
    return map;
  }, [articles]);

  const filtered = useMemo(
    () =>
      filterArticles({
        articles,
        category: selectedCategory,
        intelligenceCategory: selectedIntelCategory,
        location: selectedLocation,
        query,
        onlyHighImpact: selectedCategory === "High-Impact News",
      }),
    [articles, selectedCategory, selectedIntelCategory, selectedLocation, query]
  );

  const isCompact = preferences.readingMode === "compact";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                  {t.nav.categories} &amp; NCR Micro-Markets
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    dataSource === "mongodb"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                      : "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/30"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>
                    {!dbConnected
                      ? "Database Offline"
                      : dataSource === "mongodb"
                      ? "Live Desk"
                      : "No Articles Stored"}
                  </span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Browse curated intelligence by editorial category and all 10 NCR
                locations
              </p>
            </div>
          </div>

          <div className="w-full md:max-w-sm">
            <SearchBar value={query} onChange={setQuery} />
          </div>
        </div>

        {/* 10 Intelligence Categories */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            10 NCR Intelligence Categories
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedIntelCategory("All")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                selectedIntelCategory === "All"
                  ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              All 10 Desks ({intelCounts.All ?? 0})
            </button>
            {INTELLIGENCE_CATEGORIES.map((intel) => (
              <button
                key={intel}
                type="button"
                onClick={() => setSelectedIntelCategory(intel)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedIntelCategory === intel
                    ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.intelligenceCategories[intel]} ({intelCounts[intel] ?? 0})
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Editorial Desks
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                selectedCategory === "All"
                  ? "bg-[var(--accent-primary)] text-white border-transparent"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.labels.allCategories}
            </button>
            {NEWS_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  selectedCategory === cat
                    ? "bg-[var(--accent-primary)] text-white border-transparent"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t.categories[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Location Filters */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Delhi NCR Locations
          </div>
          <LocationFilters
            selected={selectedLocation}
            onSelect={setSelectedLocation}
            counts={locationCounts}
          />
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Showing{" "}
          <span className="font-bold text-[var(--text-primary)]">
            {filtered.length}
          </span>{" "}
          intelligence reports
        </p>

        {(selectedCategory !== "All" ||
          selectedIntelCategory !== "All" ||
          selectedLocation !== "All" ||
          query) && (
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("All");
              setSelectedIntelCategory("All");
              setSelectedLocation("All");
              setQuery("");
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.actions.resetFilters}</span>
          </button>
        )}
      </div>

      {(!dbConnected || fetchError) && (
        <ApiErrorBanner
          title={dbConnected ? "Categories load failed" : "Database connection unavailable"}
          message={
            fetchError ??
            "Unable to load category reports from MongoDB right now. Check connectivity and retry."
          }
          retrying={isRefreshing}
          onRetry={onRetry}
        />
      )}

      {isRefreshing && filtered.length === 0 ? (
        <div
          aria-busy="true"
          aria-label="Loading category reports"
          className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ${
            isCompact ? "gap-4" : "gap-6"
          }`}
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <VerticalNewsCardSkeleton key={idx} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
          <p className="text-sm text-[var(--text-secondary)]">
            {articles.length === 0
              ? "No category articles loaded yet."
              : t.labels.noResults}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {(selectedCategory !== "All" ||
              selectedIntelCategory !== "All" ||
              selectedLocation !== "All" ||
              query) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("All");
                  setSelectedIntelCategory("All");
                  setSelectedLocation("All");
                  setQuery("");
                }}
                className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold"
              >
                {t.actions.resetFilters}
              </button>
            )}
            <button
              type="button"
              onClick={onRetry}
              disabled={isRefreshing}
              className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] disabled:opacity-50"
            >
              {isRefreshing ? "Retrying..." : "Retry"}
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 ${
            isCompact ? "gap-4" : "gap-6"
          }`}
        >
          {filtered.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}

export function CategoriesClient({
  initialArticles = [],
  initialDataSource = "demo-fallback",
  initialDbConnected = true,
}: {
  initialArticles?: NewsArticle[];
  initialDataSource?: "mongodb" | "demo-fallback";
  initialDbConnected?: boolean;
}) {
  const [articles, setArticles] = useState<NewsArticle[]>(initialArticles);
  const [dataSource, setDataSource] = useState<"mongodb" | "demo-fallback">(initialDataSource);
  const [dbConnected, setDbConnected] = useState<boolean>(initialDbConnected);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const refreshCategories = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRefreshing(true);
    setFetchError(null);
    try {
      const res = await fetchWithTimeout("/api/news/latest?limit=200", {
        cache: "no-store",
        timeoutMs: 12000,
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        dbConnected?: boolean;
        dataSource?: "mongodb" | "demo-fallback";
        articles?: NewsArticle[];
      };
      if (typeof json.dbConnected === "boolean") setDbConnected(json.dbConnected);
      if (json.dataSource) setDataSource(json.dataSource);
      if (Array.isArray(json.articles)) setArticles(json.articles);
      if (json.dbConnected === false) {
        setFetchError("Unable to connect to MongoDB to load category reports.");
      }
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setFetchError(
        err instanceof Error
          ? err.message
          : "Unable to load categorized articles right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const searchParams = useSearchParams();
  const rawCategory = searchParams.get("category");
  const rawIntel = searchParams.get("intel");
  const rawLocation = searchParams.get("location");

  const initialCategory: NewsCategory | "All" = NEWS_CATEGORIES.includes(
    rawCategory as NewsCategory
  )
    ? (rawCategory as NewsCategory)
    : "All";

  const initialIntelCategory: IntelligenceCategory | "All" =
    INTELLIGENCE_CATEGORIES.includes(rawIntel as IntelligenceCategory)
      ? (rawIntel as IntelligenceCategory)
      : "All";

  const initialLocation: NcrLocation | "All" = NCR_LOCATIONS.includes(
    rawLocation as NcrLocation
  )
    ? (rawLocation as NcrLocation)
    : "All";

  return (
    <CategoriesInner
      key={`${initialCategory}-${initialIntelCategory}-${initialLocation}-${dataSource}`}
      initialCategory={initialCategory}
      initialIntelCategory={initialIntelCategory}
      initialLocation={initialLocation}
      articles={articles}
      dataSource={dataSource}
      dbConnected={dbConnected}
      isRefreshing={isRefreshing}
      fetchError={fetchError}
      onRetry={() => void refreshCategories()}
    />
  );
}
