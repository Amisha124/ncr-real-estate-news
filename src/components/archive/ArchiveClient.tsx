"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Database,
  History,
  Loader2,
  RotateCcw,
  Search,
} from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { formatDateHeading } from "@/lib/newsHelpers";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import { ArchiveCoverageResult } from "@/lib/news/queries";
import { Calendar } from "@/components/archive/Calendar";
import { NewsCard } from "@/components/news/NewsCard";
import { SearchBar } from "@/components/filters/SearchBar";
import {
  ApiErrorBanner,
  HorizontalNewsCardSkeleton,
} from "@/components/ui/SectionSkeletons";
import { CollectionOrigin, VerificationStatus } from "@/types/collector";
import {
  AnnouncementImplementationStatus,
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsArticle,
  NewsCategory,
} from "@/types/news";

interface ArchivePaginationState {
  page: number;
  pageSize: number;
  totalMatching: number;
  totalPages: number;
}

interface ArchiveInnerProps {
  initialDate: string;
  initialStartDate: string;
  initialEndDate: string;
  initialArticles: NewsArticle[];
  initialDataSource: "mongodb" | "demo-fallback";
  initialPagination: ArchivePaginationState;
  initialCoverage: ArchiveCoverageResult;
}

function shiftDaysIso(daysDelta: number): string {
  const dt = new Date(Date.now() + daysDelta * 86400000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

function getTodayIso(): string {
  return shiftDaysIso(0);
}

function ArchiveInner({
  initialDate,
  initialStartDate,
  initialEndDate,
  initialArticles,
  initialDataSource,
  initialPagination,
  initialCoverage,
}: ArchiveInnerProps) {
  const { preferences, t } = usePreferences();

  const resolvedInitStart = initialDate || initialStartDate || "";
  const resolvedInitEnd = initialDate || initialEndDate || "";

  // Draft inputs
  const [draftStartDate, setDraftStartDate] = useState(resolvedInitStart);
  const [draftEndDate, setDraftEndDate] = useState(resolvedInitEnd);
  const [draftLocation, setDraftLocation] = useState<NcrLocation | "All">("All");
  const [draftCategory, setDraftCategory] = useState<NewsCategory | "All">(
    "All"
  );
  const [draftIntelCategory, setDraftIntelCategory] = useState<
    IntelligenceCategory | "All"
  >("All");
  const [draftPublisher, setDraftPublisher] = useState("");
  const [draftAuthority, setDraftAuthority] = useState("");
  const [draftDeveloper, setDraftDeveloper] = useState("");
  const [draftProject, setDraftProject] = useState("");
  const [draftAnnouncementStatus, setDraftAnnouncementStatus] = useState<
    AnnouncementImplementationStatus | "All"
  >("All");
  const [draftVerificationStatus, setDraftVerificationStatus] = useState<
    VerificationStatus | "All"
  >("All");
  const [draftOrigin, setDraftOrigin] = useState<CollectionOrigin | "All">(
    "All"
  );
  const [draftQuery, setDraftQuery] = useState("");
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(initialDate);

  // Active state fetched from MongoDB /api/archive/search
  const [articles, setArticles] = useState<NewsArticle[]>(initialArticles);
  const [dataSource, setDataSource] = useState<"mongodb" | "demo-fallback">(
    initialDataSource
  );
  const [pagination, setPagination] =
    useState<ArchivePaginationState>(initialPagination);
  const [coverage, setCoverage] =
    useState<ArchiveCoverageResult>(initialCoverage);
  const [viewedMonth, setViewedMonth] = useState<string>(() => {
    const ref =
      initialDate ||
      initialStartDate ||
      initialCoverage.latestDateKey ||
      getTodayIso();
    return ref.slice(0, 7);
  });

  const [appliedFilters, setAppliedFilters] = useState({
    startDate: resolvedInitStart,
    endDate: resolvedInitEnd,
    location: "All" as NcrLocation | "All",
    category: "All" as NewsCategory | "All",
    intelligenceCategory: "All" as IntelligenceCategory | "All",
    publisher: "",
    authority: "",
    developer: "",
    project: "",
    announcementStatus: "All" as AnnouncementImplementationStatus | "All",
    verificationStatus: "All" as VerificationStatus | "All",
    origin: "All" as CollectionOrigin | "All",
    query: "",
  });

  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const initialCalParts = useMemo(() => {
    const ref =
      initialDate ||
      initialStartDate ||
      initialCoverage.latestDateKey ||
      getTodayIso();
    const [y, m] = ref.split("-").map(Number);
    return {
      year: Number.isFinite(y) ? y : 2026,
      month: Number.isFinite(m) ? m - 1 : 11,
    };
  }, [initialDate, initialStartDate, initialCoverage.latestDateKey]);

  const fetchArchivePage = useCallback(
    async (params: {
      startDate: string;
      endDate: string;
      location: NcrLocation | "All";
      category: NewsCategory | "All";
      intelligenceCategory: IntelligenceCategory | "All";
      publisher: string;
      authority: string;
      developer: string;
      project: string;
      announcementStatus: AnnouncementImplementationStatus | "All";
      verificationStatus: VerificationStatus | "All";
      origin: CollectionOrigin | "All";
      query: string;
      page: number;
      pageSize: number;
      month?: string;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setFetchError(null);

      try {
        const sp = new URLSearchParams();
        if (params.startDate) sp.set("startDate", params.startDate);
        if (params.endDate) sp.set("endDate", params.endDate);
        if (params.location !== "All") sp.set("location", params.location);
        if (params.category !== "All") sp.set("category", params.category);
        if (params.intelligenceCategory !== "All") {
          sp.set("intelligenceCategory", params.intelligenceCategory);
        }
        if (params.publisher.trim()) sp.set("publisher", params.publisher.trim());
        if (params.authority.trim()) sp.set("authority", params.authority.trim());
        if (params.developer.trim()) sp.set("developer", params.developer.trim());
        if (params.project.trim()) sp.set("project", params.project.trim());
        if (params.announcementStatus !== "All") {
          sp.set("announcementStatus", params.announcementStatus);
        }
        if (params.verificationStatus !== "All") {
          sp.set("verificationStatus", params.verificationStatus);
        }
        if (params.origin !== "All") sp.set("origin", params.origin);
        if (params.query.trim()) sp.set("query", params.query.trim());
        if (params.month) sp.set("month", params.month);
        sp.set("page", String(params.page));
        sp.set("pageSize", String(params.pageSize));

        const res = await fetchWithTimeout(`/api/archive/search?${sp.toString()}`, {
          cache: "no-store",
          timeoutMs: 12000,
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          dataSource: "mongodb" | "demo-fallback";
          pagination: ArchivePaginationState;
          articles: NewsArticle[];
          coverage: ArchiveCoverageResult;
        };

        setArticles(json.articles);
        setDataSource(json.dataSource);
        setPagination(json.pagination);
        if (json.coverage) {
          setCoverage(json.coverage);
        }
      } catch (err) {
        if (isAbortLikeError(err)) return;
        setFetchError(
          err instanceof Error
            ? err.message
            : "Unable to load archived news right now. Please try again."
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  const handleApplySearch = () => {
    const nextFilters = {
      startDate: draftStartDate,
      endDate: draftEndDate,
      location: draftLocation,
      category: draftCategory,
      intelligenceCategory: draftIntelCategory,
      publisher: draftPublisher,
      authority: draftAuthority,
      developer: draftDeveloper,
      project: draftProject,
      announcementStatus: draftAnnouncementStatus,
      verificationStatus: draftVerificationStatus,
      origin: draftOrigin,
      query: draftQuery,
    };
    const nextMonth = (draftStartDate || draftEndDate)?.slice(0, 7) || viewedMonth;
    setViewedMonth(nextMonth);
    setAppliedFilters(nextFilters);
    void fetchArchivePage({
      ...nextFilters,
      page: 1,
      pageSize: pagination.pageSize,
      month: nextMonth,
    });
  };

  const handleCalendarDateSelect = (dateKey: string) => {
    setSelectedCalendarDate(dateKey);
    setDraftStartDate(dateKey);
    setDraftEndDate(dateKey);
    const nextMonth = dateKey.slice(0, 7);
    setViewedMonth(nextMonth);
    const nextFilters = {
      startDate: dateKey,
      endDate: dateKey,
      location: draftLocation,
      category: draftCategory,
      intelligenceCategory: draftIntelCategory,
      publisher: draftPublisher,
      authority: draftAuthority,
      developer: draftDeveloper,
      project: draftProject,
      announcementStatus: draftAnnouncementStatus,
      verificationStatus: draftVerificationStatus,
      origin: draftOrigin,
      query: draftQuery,
    };
    setAppliedFilters(nextFilters);
    void fetchArchivePage({
      ...nextFilters,
      page: 1,
      pageSize: pagination.pageSize,
      month: nextMonth,
    });
  };

  const handleCalendarMonthChange = (year: number, monthIndex: number) => {
    const monthStr = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    setViewedMonth(monthStr);
    void fetchArchivePage({
      ...appliedFilters,
      page: pagination.page,
      pageSize: pagination.pageSize,
      month: monthStr,
    });
  };

  const handleQuickPreset = (days: number | null) => {
    const anchorEnd = coverage.latestDateKey || getTodayIso();
    let start = "";
    let end = "";
    if (days !== null) {
      end = anchorEnd;
      const anchorMs = Date.parse(`${anchorEnd}T12:00:00Z`);
      start = Number.isFinite(anchorMs)
        ? new Date(anchorMs - days * 86400000).toISOString().slice(0, 10)
        : shiftDaysIso(-days);
    }
    setSelectedCalendarDate("");
    setDraftStartDate(start);
    setDraftEndDate(end);
    const nextMonth = (end || coverage.latestDateKey || viewedMonth).slice(0, 7);
    setViewedMonth(nextMonth);
    const nextFilters = {
      ...appliedFilters,
      startDate: start,
      endDate: end,
      location: draftLocation,
      category: draftCategory,
      intelligenceCategory: draftIntelCategory,
      publisher: draftPublisher,
      authority: draftAuthority,
      developer: draftDeveloper,
      project: draftProject,
      announcementStatus: draftAnnouncementStatus,
      verificationStatus: draftVerificationStatus,
      origin: draftOrigin,
      query: draftQuery,
    };
    setAppliedFilters(nextFilters);
    void fetchArchivePage({
      ...nextFilters,
      page: 1,
      pageSize: pagination.pageSize,
      month: nextMonth,
    });
  };

  const handleReset = () => {
    setSelectedCalendarDate("");
    setDraftStartDate("");
    setDraftEndDate("");
    setDraftLocation("All");
    setDraftCategory("All");
    setDraftIntelCategory("All");
    setDraftPublisher("");
    setDraftAuthority("");
    setDraftDeveloper("");
    setDraftProject("");
    setDraftAnnouncementStatus("All");
    setDraftVerificationStatus("All");
    setDraftOrigin("All");
    setDraftQuery("");
    const resetFilters = {
      startDate: "",
      endDate: "",
      location: "All" as NcrLocation | "All",
      category: "All" as NewsCategory | "All",
      intelligenceCategory: "All" as IntelligenceCategory | "All",
      publisher: "",
      authority: "",
      developer: "",
      project: "",
      announcementStatus: "All" as AnnouncementImplementationStatus | "All",
      verificationStatus: "All" as VerificationStatus | "All",
      origin: "All" as CollectionOrigin | "All",
      query: "",
    };
    setAppliedFilters(resetFilters);
    void fetchArchivePage({
      ...resetFilters,
      page: 1,
      pageSize: pagination.pageSize,
      month: viewedMonth,
    });
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > pagination.totalPages || loading) return;
    void fetchArchivePage({
      ...appliedFilters,
      page: nextPage,
      pageSize: pagination.pageSize,
      month: viewedMonth,
    });
  };

  const handlePageSizeChange = (nextSize: number) => {
    void fetchArchivePage({
      ...appliedFilters,
      page: 1,
      pageSize: nextSize,
      month: viewedMonth,
    });
  };

  // Group current page articles date-wise (descending)
  const groupedByDate = useMemo(() => {
    const groups: { dateKey: string; items: NewsArticle[] }[] = [];
    const map = new Map<string, NewsArticle[]>();

    for (const article of articles) {
      const list = map.get(article.dateKey) ?? [];
      list.push(article);
      map.set(article.dateKey, list);
    }

    for (const [dateKey, items] of map.entries()) {
      groups.push({ dateKey, items });
    }

    return groups.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [articles]);

  const maxYearNum = useMemo(() => {
    return Number(getTodayIso().slice(0, 4)) || 2026;
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                  {t.nav.archive}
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
                      ? "Verified Historical Archive"
                      : "Historical Archive"}
                  </span>
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Search Delhi NCR real-estate coverage across any past month or
                year — combining live-collected news and verified historical
                imports
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] transition-colors self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.actions.resetFilters}</span>
          </button>
        </div>

        {/* Coverage Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[var(--border-subtle)] text-xs">
          <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Total Archived
            </div>
            <div className="font-bold text-sm text-[var(--text-primary)]">
              {coverage.totalInDb}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Live Collected
            </div>
            <div className="font-bold text-sm text-emerald-700 dark:text-emerald-300">
              {coverage.liveCount}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Historical Imports
            </div>
            <div className="font-bold text-sm text-amber-700 dark:text-amber-300">
              {coverage.historicalCount}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-alt)] px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
              Stored Date Span
            </div>
            <div className="font-bold text-xs text-[var(--text-primary)] truncate">
              {coverage.earliestDateKey && coverage.latestDateKey
                ? `${coverage.earliestDateKey} → ${coverage.latestDateKey}`
                : "No records yet"}
            </div>
          </div>
        </div>
      </div>

      {/* Main Archive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Controls: Calendar + Filters */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-28">
          <Calendar
            key={`${initialCalParts.year}-${initialCalParts.month}`}
            selectedDate={selectedCalendarDate}
            startDate={draftStartDate}
            endDate={draftEndDate}
            articleCountsByDate={coverage.countsByDate}
            initialYear={initialCalParts.year}
            initialMonth={initialCalParts.month}
            minYear={2015}
            maxYear={maxYearNum}
            onSelectDate={handleCalendarDateSelect}
            onMonthChange={handleCalendarMonthChange}
          />

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Archive Search &amp; Filters
              </h2>
              <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                Unrestricted Dates
              </span>
            </div>

            {/* Quick Past Range Presets */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "All Dates", days: null },
                { label: "30D", days: 30 },
                { label: "6M", days: 180 },
                { label: "1Y", days: 365 },
                { label: "3Y", days: 1095 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleQuickPreset(preset.days)}
                  className="px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Keyword Search */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Keyword Search
              </label>
              <SearchBar
                value={draftQuery}
                onChange={setDraftQuery}
                onSubmit={handleApplySearch}
                showButton={false}
                compact
              />
            </div>

            {/* Unrestricted Start & End Date */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="archive-start-date"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Start Date
                </label>
                <input
                  id="archive-start-date"
                  type="date"
                  max={getTodayIso()}
                  value={draftStartDate}
                  onChange={(e) => {
                    setSelectedCalendarDate("");
                    setDraftStartDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div>
                <label
                  htmlFor="archive-end-date"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  End Date
                </label>
                <input
                  id="archive-end-date"
                  type="date"
                  max={getTodayIso()}
                  value={draftEndDate}
                  onChange={(e) => {
                    setSelectedCalendarDate("");
                    setDraftEndDate(e.target.value);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            {/* Location Filter */}
            <div>
              <label
                htmlFor="archive-location"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Location Filter
              </label>
              <select
                id="archive-location"
                value={draftLocation}
                onChange={(e) =>
                  setDraftLocation(e.target.value as NcrLocation | "All")
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="All">{t.labels.allLocations}</option>
                {NCR_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {t.locations[loc]}
                  </option>
                ))}
              </select>
            </div>

            {/* Intelligence Category (10 Desks) */}
            <div>
              <label
                htmlFor="archive-intel-category"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Intelligence Category (10 Desks)
              </label>
              <select
                id="archive-intel-category"
                value={draftIntelCategory}
                onChange={(e) =>
                  setDraftIntelCategory(
                    e.target.value as IntelligenceCategory | "All"
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="All">All 10 Intelligence Desks</option>
                {INTELLIGENCE_CATEGORIES.map((ic) => (
                  <option key={ic} value={ic}>
                    {t.intelligenceCategories[ic]}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div>
              <label
                htmlFor="archive-category"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Editorial Desk
              </label>
              <select
                id="archive-category"
                value={draftCategory}
                onChange={(e) =>
                  setDraftCategory(e.target.value as NewsCategory | "All")
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="All">{t.labels.allCategories}</option>
                {NEWS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            {/* Publisher, Authority, Developer, Project */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="archive-publisher"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Publisher
                </label>
                <input
                  id="archive-publisher"
                  type="text"
                  placeholder="e.g., ET Realty, Mint"
                  value={draftPublisher}
                  onChange={(e) => setDraftPublisher(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label
                  htmlFor="archive-authority"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Authority / Regulator
                </label>
                <input
                  id="archive-authority"
                  type="text"
                  placeholder="e.g., YEIDA, DDA, RBI"
                  value={draftAuthority}
                  onChange={(e) => setDraftAuthority(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label
                  htmlFor="archive-developer"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Developer / Builder
                </label>
                <input
                  id="archive-developer"
                  type="text"
                  placeholder="e.g., DLF, Signature Global"
                  value={draftDeveloper}
                  onChange={(e) => setDraftDeveloper(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div>
                <label
                  htmlFor="archive-project"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Project / Corridor
                </label>
                <input
                  id="archive-project"
                  type="text"
                  placeholder="e.g., Jewar Airport"
                  value={draftProject}
                  onChange={(e) => setDraftProject(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            </div>

            {/* Announcement Status & Verification Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="archive-announcement-status"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Policy / Order Status
                </label>
                <select
                  id="archive-announcement-status"
                  value={draftAnnouncementStatus}
                  onChange={(e) =>
                    setDraftAnnouncementStatus(
                      e.target.value as AnnouncementImplementationStatus | "All"
                    )
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                >
                  <option value="All">All Statuses</option>
                  <option value="Approved">Approved</option>
                  <option value="Officially Announced">Officially Announced</option>
                  <option value="Proposed">Proposed</option>
                  <option value="Under Consideration">Under Consideration</option>
                  <option value="Implementation Underway">Implementation Underway</option>
                  <option value="Completed">Completed</option>
                  <option value="Reported">Reported</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="archive-verification"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Verification Status
                </label>
                <select
                  id="archive-verification"
                  value={draftVerificationStatus}
                  onChange={(e) =>
                    setDraftVerificationStatus(
                      e.target.value as VerificationStatus | "All"
                    )
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                >
                  <option value="All">All Verification</option>
                  <option value="Verified">Verified</option>
                  <option value="Publisher Reported">Publisher Reported</option>
                  <option value="Unverified">Unverified</option>
                  <option value="Source Unavailable">Source Unavailable</option>
                </select>
              </div>
            </div>

            {/* Source Provenance Filter */}
            <div>
              <label
                htmlFor="archive-origin"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Collection Provenance
              </label>
              <select
                id="archive-origin"
                value={draftOrigin}
                onChange={(e) =>
                  setDraftOrigin(e.target.value as CollectionOrigin | "All")
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                <option value="All">All Provenance (Live + Historical)</option>
                <option value="live">Live Collected Only</option>
                <option value="historical_backfill">
                  Historical Imported Only
                </option>
              </select>
            </div>

            {/* Search Button */}
            <button
              type="button"
              disabled={loading}
              onClick={handleApplySearch}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>
                {loading ? "Searching Archive..." : `${t.searchButton} Archive`}
              </span>
            </button>
          </div>
        </div>

        {/* Right Content: Date-Wise News Listing + Pagination */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="text-sm text-[var(--text-secondary)]">
              Showing{" "}
              <span className="font-bold text-[var(--text-primary)]">
                {articles.length}
              </span>{" "}
              of{" "}
              <span className="font-bold text-[var(--text-primary)]">
                {pagination.totalMatching}
              </span>{" "}
              matching archived articles
            </div>
            <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span>
                {appliedFilters.startDate || appliedFilters.endDate
                  ? `Range: ${appliedFilters.startDate || "Earliest"} → ${appliedFilters.endDate || "Latest"}`
                  : `All Dates (Latest: ${coverage.latestDateKey ?? "Available"})`}
              </span>
              <select
                aria-label="Articles per page"
                value={pagination.pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="px-2 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
              >
                <option value={15}>15 / page</option>
                <option value={30}>30 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>

          {fetchError && (
            <ApiErrorBanner
              title="Archive request failed"
              message={fetchError}
              retrying={loading}
              onRetry={() =>
                void fetchArchivePage({
                  ...appliedFilters,
                  page: pagination.page,
                  pageSize: pagination.pageSize,
                  month: viewedMonth,
                })
              }
            />
          )}

          {loading ? (
            <div className="space-y-4" aria-busy="true" aria-label="Searching archive">
              {Array.from({ length: 4 }).map((_, idx) => (
                <HorizontalNewsCardSkeleton key={idx} />
              ))}
            </div>
          ) : groupedByDate.length === 0 ? (
            (() => {
              const isSingleDay =
                Boolean(selectedCalendarDate) ||
                (Boolean(appliedFilters.startDate) &&
                  appliedFilters.startDate === appliedFilters.endDate);

              return (
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center space-y-4">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] mx-auto">
                    <History className="w-5 h-5" />
                  </div>
                  <div className="space-y-1.5 max-w-lg mx-auto">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {isSingleDay
                        ? "No news available for this date."
                        : "No matching news found. Try changing your filters."}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {isSingleDay
                        ? "No Delhi NCR real-estate dispatches are available for the selected date. Choose another highlighted calendar date or reset to view All Dates."
                        : "No archived articles match your current date range, location, category, or keyword filters."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold"
                  >
                    Show All Dates
                  </button>
                </div>
              );
            })()
          ) : (
            groupedByDate.map((group) => (
              <section key={group.dateKey} className="space-y-3">
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-[var(--accent-primary)]" />
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">
                      {formatDateHeading(group.dateKey, preferences.language)}
                    </h2>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                    {group.items.length}{" "}
                    {group.items.length === 1 ? "report" : "reports"}
                  </span>
                </div>

                <div className="space-y-4">
                  {group.items.map((article) => (
                    <NewsCard
                      key={article.id}
                      article={article}
                      variant="horizontal"
                    />
                  ))}
                </div>
              </section>
            ))
          )}

          {/* Pagination Bar */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
              <div className="text-[var(--text-secondary)]">
                Page{" "}
                <strong className="text-[var(--text-primary)]">
                  {pagination.page}
                </strong>{" "}
                of{" "}
                <strong className="text-[var(--text-primary)]">
                  {pagination.totalPages}
                </strong>{" "}
                ({pagination.totalMatching} total articles)
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => handlePageChange(pagination.page - 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] disabled:opacity-45"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)] disabled:opacity-45"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ArchiveClient({
  initialArticles = [],
  initialDataSource = "demo-fallback",
  initialPagination,
  initialCoverage,
}: {
  initialArticles?: NewsArticle[];
  initialDataSource?: "mongodb" | "demo-fallback";
  initialPagination?: ArchivePaginationState;
  initialCoverage?: ArchiveCoverageResult;
}) {
  const searchParams = useSearchParams();
  const initialDate = searchParams.get("date") ?? "";
  const initialStartDate = searchParams.get("startDate") ?? "";
  const initialEndDate = searchParams.get("endDate") ?? "";

  const fallbackCounts = useMemo(() => {
    return initialArticles.reduce<Record<string, number>>((acc, a) => {
      acc[a.dateKey] = (acc[a.dateKey] ?? 0) + 1;
      return acc;
    }, {});
  }, [initialArticles]);

  const resolvedCoverage: ArchiveCoverageResult = initialCoverage ?? {
    dataSource: initialDataSource,
    totalInDb: initialArticles.length,
    liveCount: initialArticles.length,
    historicalCount: 0,
    earliestDateKey: initialArticles[initialArticles.length - 1]?.dateKey ?? null,
    latestDateKey: initialArticles[0]?.dateKey ?? null,
    countsByDate: fallbackCounts,
    recentBackfills: [],
  };

  const resolvedPagination: ArchivePaginationState = initialPagination ?? {
    page: 1,
    pageSize: 15,
    totalMatching: initialArticles.length,
    totalPages: Math.max(1, Math.ceil(initialArticles.length / 15)),
  };

  return (
    <ArchiveInner
      key={`${initialDate}-${initialStartDate}-${initialEndDate}-${initialDataSource}`}
      initialDate={initialDate}
      initialStartDate={initialStartDate}
      initialEndDate={initialEndDate}
      initialArticles={initialArticles}
      initialDataSource={initialDataSource}
      initialPagination={resolvedPagination}
      initialCoverage={resolvedCoverage}
    />
  );
}

export { ArchiveClient };
