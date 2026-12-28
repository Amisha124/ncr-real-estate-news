"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";

function SkeletonBar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md bg-[var(--border-subtle)]/75 animate-pulse ${className}`}
    />
  );
}

export function ApiErrorBanner({
  title = "Unable to load data",
  message,
  onRetry,
  retrying = false,
  retryLabel = "Retry",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-rose-900 dark:text-rose-100"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <span className="font-bold">{title}: </span>
          <span>{message}</span>
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#003B3B] hover:bg-[#002B2B] text-[#F4D58D] border border-[#E5AD45]/40 text-xs font-semibold shrink-0 disabled:opacity-60 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
          <span>{retrying ? "Retrying..." : retryLabel}</span>
        </button>
      )}
    </div>
  );
}

export function HorizontalNewsCardSkeleton() {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row gap-4">
      <SkeletonBar className="w-full sm:w-52 md:w-60 aspect-[16/10] shrink-0 rounded-lg" />
      <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3 py-0.5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <SkeletonBar className="h-5 w-24 rounded-md" />
            <SkeletonBar className="h-5 w-20 rounded-full" />
            <SkeletonBar className="h-5 w-28 rounded-full" />
          </div>
          <SkeletonBar className="h-5 w-11/12" />
          <SkeletonBar className="h-5 w-3/4" />
          <SkeletonBar className="h-3.5 w-full" />
          <SkeletonBar className="h-3.5 w-5/6" />
        </div>
        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <SkeletonBar className="h-3.5 w-44" />
          <SkeletonBar className="h-7 w-24 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function VerticalNewsCardSkeleton() {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
      <SkeletonBar className="w-full aspect-[16/10] rounded-none" />
      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-2.5">
          <div className="flex gap-2">
            <SkeletonBar className="h-5 w-24 rounded-md" />
            <SkeletonBar className="h-5 w-16 rounded-full" />
          </div>
          <SkeletonBar className="h-5 w-full" />
          <SkeletonBar className="h-5 w-4/5" />
          <SkeletonBar className="h-3.5 w-full" />
          <SkeletonBar className="h-3.5 w-3/4" />
        </div>
        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
          <SkeletonBar className="h-3.5 w-32" />
          <SkeletonBar className="h-6 w-20 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function EditorialRowSkeleton() {
  return (
    <div className="flex flex-col sm:flex-row gap-3.5 p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/45">
      <SkeletonBar className="w-full sm:w-44 md:w-48 aspect-[16/10] rounded-lg shrink-0" />
      <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2.5">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <SkeletonBar className="h-4 w-24" />
            <SkeletonBar className="h-4 w-16 rounded-full" />
          </div>
          <SkeletonBar className="h-4 w-11/12" />
          <SkeletonBar className="h-4 w-2/3" />
          <SkeletonBar className="h-3 w-full" />
        </div>
        <div className="flex items-center justify-between pt-1">
          <SkeletonBar className="h-3 w-40" />
          <SkeletonBar className="h-7 w-24 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
      <SkeletonBar className="w-full h-36 rounded-lg" />
      <div className="flex items-center justify-between gap-2">
        <SkeletonBar className="h-5 w-32 rounded" />
        <SkeletonBar className="h-5 w-20 rounded-full" />
      </div>
      <SkeletonBar className="h-5 w-4/5" />
      <SkeletonBar className="h-3.5 w-3/5" />
      <div className="grid grid-cols-2 gap-2 pt-1">
        <SkeletonBar className="h-8 rounded-lg" />
        <SkeletonBar className="h-8 rounded-lg" />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5"
    >
      {/* Hero Skeleton */}
      <div className="rounded-2xl border border-[#E5AD45]/30 bg-[#002B2B] p-6 sm:p-8 min-h-[195px] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-3 max-w-xl w-full">
          <div className="h-8 w-56 rounded-md bg-white/15 animate-pulse" />
          <div className="h-4 w-80 max-w-full rounded-md bg-white/10 animate-pulse" />
        </div>
        <div className="h-28 w-full max-w-md rounded-xl bg-white/10 animate-pulse" />
      </div>

      {/* Stat Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex items-center gap-4"
          >
            <SkeletonBar className="w-12 h-12 rounded-xl shrink-0" />
            <div className="space-y-2 flex-1">
              <SkeletonBar className="h-7 w-20" />
              <SkeletonBar className="h-3.5 w-32" />
            </div>
          </div>
        ))}
      </div>

      {/* Main 2-Column Skeleton */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4">
          <div className="space-y-3 border-b border-[var(--border-subtle)] pb-3.5">
            <div className="flex justify-between items-center">
              <SkeletonBar className="h-6 w-48" />
              <SkeletonBar className="h-5 w-28 rounded-full" />
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonBar key={i} className="h-7 w-24 rounded-full" />
              ))}
            </div>
          </div>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <EditorialRowSkeleton key={idx} />
            ))}
          </div>
        </div>

        <div className="xl:col-span-4 space-y-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <SkeletonBar className="h-5 w-40" />
              <SkeletonBar className="h-16 w-full rounded-xl" />
              <SkeletonBar className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LatestNewsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading latest news"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBar className="h-7 w-48" />
            <SkeletonBar className="h-4 w-72 max-w-full" />
          </div>
          <SkeletonBar className="h-10 w-full md:w-80 rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonBar key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <HorizontalNewsCardSkeleton key={idx} />
          ))}
        </div>
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <SkeletonBar className="h-5 w-44" />
            <SkeletonBar className="h-56 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function IntelligenceHubSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Intelligence Hub"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6"
    >
      <div className="rounded-2xl border border-[#E5AD45]/35 bg-[#002B2B] p-6 space-y-4">
        <div className="flex flex-col lg:flex-row justify-between gap-4">
          <div className="space-y-2.5 max-w-2xl w-full">
            <div className="h-7 w-72 max-w-full rounded bg-white/15 animate-pulse" />
            <div className="h-4 w-96 max-w-full rounded bg-white/10 animate-pulse" />
          </div>
          <div className="h-10 w-full lg:w-72 rounded-xl bg-white/10 animate-pulse" />
        </div>
        <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E5AD45]/20">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-9 w-36 rounded-xl bg-white/10 animate-pulse"
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 6 }).map((_, idx) => (
          <ProjectCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export function GovAnnouncementsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading government announcements"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBar className="h-7 w-80 max-w-full" />
          <SkeletonBar className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonBar className="h-8 w-36 rounded-lg" />
          <SkeletonBar className="h-8 w-36 rounded-lg" />
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <SkeletonBar className="h-6 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)]/50 p-4 space-y-3"
            >
              <div className="flex justify-between gap-2">
                <SkeletonBar className="h-4 w-28" />
                <SkeletonBar className="h-5 w-24 rounded-full" />
              </div>
              <SkeletonBar className="h-5 w-11/12" />
              <SkeletonBar className="h-4 w-full" />
              <SkeletonBar className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ArchiveSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading historical archive"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBar className="h-7 w-64" />
          <SkeletonBar className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonBar className="h-12 w-24 rounded-xl" />
          <SkeletonBar className="h-12 w-24 rounded-xl" />
          <SkeletonBar className="h-12 w-24 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Calendar & Filter Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <SkeletonBar className="h-5 w-40" />
            <SkeletonBar className="h-60 w-full rounded-xl" />
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <SkeletonBar className="h-5 w-36" />
            <SkeletonBar className="h-9 w-full rounded-lg" />
            <SkeletonBar className="h-9 w-full rounded-lg" />
            <SkeletonBar className="h-9 w-full rounded-lg" />
            <SkeletonBar className="h-10 w-full rounded-lg" />
          </div>
        </div>

        {/* Right Article Cards Column */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex justify-between items-center px-1">
            <SkeletonBar className="h-5 w-52" />
            <SkeletonBar className="h-7 w-36 rounded-md" />
          </div>
          {Array.from({ length: 5 }).map((_, idx) => (
            <HorizontalNewsCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function CategoriesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading categories"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBar className="h-7 w-72 max-w-full" />
            <SkeletonBar className="h-4 w-80 max-w-full" />
          </div>
          <SkeletonBar className="h-10 w-full md:w-80 rounded-lg" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <SkeletonBar key={i} className="h-8 w-36 rounded-lg" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <VerticalNewsCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export function AiReportsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading AI reports"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
        <div className="space-y-2.5 max-w-2xl">
          <SkeletonBar className="h-6 w-56 rounded-full" />
          <SkeletonBar className="h-8 w-80 max-w-full" />
          <SkeletonBar className="h-4 w-full" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-4 border-t border-[var(--border-subtle)]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonBar key={idx} className="h-16 rounded-xl" />
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex justify-between items-center">
          <SkeletonBar className="h-6 w-64" />
          <div className="flex gap-2">
            <SkeletonBar className="h-8 w-16 rounded-lg" />
            <SkeletonBar className="h-8 w-16 rounded-lg" />
            <SkeletonBar className="h-8 w-16 rounded-lg" />
          </div>
        </div>
        <SkeletonBar className="h-24 w-full rounded-xl" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex gap-2">
              <SkeletonBar className="h-5 w-24" />
              <SkeletonBar className="h-5 w-28 rounded-full" />
            </div>
            <SkeletonBar className="h-5 w-11/12" />
            <SkeletonBar className="h-4 w-full" />
            <SkeletonBar className="h-4 w-4/5" />
            <SkeletonBar className="h-16 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function BookmarksSkeleton({ cardsOnly = false }: { cardsOnly?: boolean }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading saved bookmarks"
      className={cardsOnly ? "" : "max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6"}
    >
      {!cardsOnly && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col md:flex-row justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBar className="h-7 w-44" />
            <SkeletonBar className="h-4 w-72 max-w-full" />
          </div>
          <SkeletonBar className="h-10 w-full md:w-72 rounded-lg" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 3 }).map((_, idx) => (
          <VerticalNewsCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading preferences"
      className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-2">
        <SkeletonBar className="h-7 w-72 max-w-full" />
        <SkeletonBar className="h-4 w-96 max-w-full" />
      </div>
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
        >
          <SkeletonBar className="h-5 w-48" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <SkeletonBar className="h-12 rounded-xl" />
            <SkeletonBar className="h-12 rounded-xl" />
            <SkeletonBar className="h-12 rounded-xl" />
            <SkeletonBar className="h-12 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ArticleSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading article"
      className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6"
    >
      <div className="flex justify-between items-center">
        <SkeletonBar className="h-8 w-36 rounded-lg" />
        <SkeletonBar className="h-8 w-44 rounded-lg" />
      </div>
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
        <div className="flex gap-2">
          <SkeletonBar className="h-5 w-24 rounded-md" />
          <SkeletonBar className="h-5 w-28 rounded-full" />
        </div>
        <SkeletonBar className="h-8 w-11/12" />
        <SkeletonBar className="h-8 w-3/4" />
        <SkeletonBar className="w-full aspect-[16/9] rounded-xl" />
        <div className="space-y-3 pt-2">
          <SkeletonBar className="h-4 w-full" />
          <SkeletonBar className="h-4 w-full" />
          <SkeletonBar className="h-4 w-5/6" />
          <SkeletonBar className="h-4 w-full" />
          <SkeletonBar className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}
