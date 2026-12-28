"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { filterArticles } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { NewsCard } from "@/components/news/NewsCard";
import { SearchBar } from "@/components/filters/SearchBar";
import { ApiErrorBanner, BookmarksSkeleton } from "@/components/ui/SectionSkeletons";
import { NewsArticle } from "@/types/news";

export default function BookmarksPage() {
  const { bookmarks, clearBookmarks, isHydrated, t } = usePreferences();
  const [query, setQuery] = useState("");
  const [liveArticles, setLiveArticles] = useState<NewsArticle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadBookmarks = useCallback(async () => {
    if (!isHydrated) return;
    if (bookmarks.length === 0) {
      abortRef.current?.abort();
      setLiveArticles([]);
      setFetchError(null);
      setIsLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setFetchError(null);
    try {
      const idsParam = encodeURIComponent(bookmarks.join(","));
      const res = await fetchWithTimeout(`/api/news/latest?ids=${idsParam}&limit=150`, {
        cache: "no-store",
        timeoutMs: 12000,
        signal: controller.signal,
      });
      const data = (await res.json()) as { articles?: NewsArticle[]; dbConnected?: boolean };
      if (data.dbConnected === false) {
        setFetchError("Unable to reach the database to load saved bookmarks.");
        return;
      }
      setLiveArticles(Array.isArray(data?.articles) ? data.articles : []);
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setFetchError(
        err instanceof Error ? err.message : "Unable to load saved bookmarks right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, [isHydrated, bookmarks]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadBookmarks();
    });
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [loadBookmarks]);

  const savedArticles = useMemo(() => {
    if (!isHydrated) return [];
    const matched = liveArticles.filter((article) =>
      bookmarks.includes(article.id)
    );
    return filterArticles({ articles: matched, query });
  }, [liveArticles, bookmarks, isHydrated, query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                {t.nav.bookmarks}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Saved NCR real estate intelligence stories stored locally in your
                browser ({isHydrated ? bookmarks.length : 0} saved)
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <div className="sm:w-72">
              <SearchBar value={query} onChange={setQuery} showButton={false} />
            </div>
            {isHydrated && bookmarks.length > 0 && (
              <button
                type="button"
                onClick={clearBookmarks}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {fetchError && (
        <ApiErrorBanner
          title="Could not load bookmarks"
          message={fetchError}
          onRetry={() => void loadBookmarks()}
          retrying={isLoading}
        />
      )}

      {!isHydrated || isLoading ? (
        <BookmarksSkeleton cardsOnly />
      ) : savedArticles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center space-y-3">
          <Bookmark className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            {bookmarks.length === 0
              ? "No bookmarked articles yet"
              : "No bookmarked articles match your search"}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Click the Bookmark button on any news card or article page to save
            key Delhi NCR updates for offline-style reference.
          </p>
          <div className="pt-2">
            <Link
              href="/latest"
              className="inline-flex items-center px-4 py-2 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors"
            >
              Browse Latest NCR News
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedArticles.map((article) => (
            <NewsCard key={article.id} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
