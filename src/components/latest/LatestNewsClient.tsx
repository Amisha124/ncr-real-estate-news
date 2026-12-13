"use client";

import { useMemo, useState } from "react";
import { Database, Flame, Newspaper, RefreshCw, RotateCcw } from "lucide-react";
import { NEWS_ARTICLES } from "@/data/newsData";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles } from "@/lib/newsHelpers";
import { NewsCard } from "@/components/news/NewsCard";
import { LocationFilters } from "@/components/filters/LocationFilters";
import { SearchBar } from "@/components/filters/SearchBar";
import { Sidebar } from "@/components/layout/Sidebar";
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
  initialQuery?: string;
}

export function LatestNewsClient({
  initialArticles = NEWS_ARTICLES,
  initialDataSource = "demo-fallback",
  initialQuery = "",
}: LatestNewsClientProps) {
  const { t } = usePreferences();
  const [articles, setArticles] = useState<NewsArticle[]>(initialArticles);
  const [dataSource, setDataSource] = useState<"mongodb" | "demo-fallback">(
    initialDataSource
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [selectedLocation, setSelectedLocation] = useState<NcrLocation | "All">(
    "All"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    NewsCategory | "All"
  >("All");
  const [onlyHighImpact, setOnlyHighImpact] = useState(false);
  const [query, setQuery] = useState(initialQuery);

  const refreshFeed = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/news/latest?limit=150", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          articles?: NewsArticle[];
          dataSource?: "mongodb" | "demo-fallback";
        };
        if (Array.isArray(data.articles) && data.articles.length > 0) {
          setArticles(data.articles);
          setDataSource(data.dataSource ?? "mongodb");
        }
      }
    } catch {
      // Preserve current articles on transient network failure
    } finally {
      setIsRefreshing(false);
    }
  };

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
                    dataSource === "mongodb"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
                      : "bg-[var(--accent-soft)] text-[var(--accent-primary)] border-[var(--accent-primary)]/30"
                  }`}
                >
                  <Database className="w-3 h-3" />
                  <span>
                    {dataSource === "mongodb"
                      ? "Live News Feed"
                      : "Demo Preview"}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {filtered.length === 0 ? (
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
