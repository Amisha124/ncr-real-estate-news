"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  History,
  KeyRound,
  RefreshCw,
  X,
  Zap,
} from "lucide-react";

interface BackfillRunPayload {
  runId: string;
  startDate: string;
  endDate: string;
  status: string;
  itemsInserted: number;
  duplicatesSkipped: number;
  candidatesInspected: number;
  durationMs: number;
  sourceResults?: {
    sourceId: string;
    sourceName: string;
    status: string;
    inserted: number;
    duplicates: number;
    note: string | null;
  }[];
}

interface CollectionStatusPayload {
  totalArticles?: number;
  sources?: { enabled: number; total: number };
  latestRun?: {
    runId: string;
    status: string;
    sourcesSucceeded: number;
    sourcesFailed: number;
    itemsInserted: number;
    duplicatesSkipped: number;
    durationMs: number;
  } | null;
}

interface QuickActionsCardProps {
  onRefreshDashboard?: () => void;
}

export function QuickActionsCard({
  onRefreshDashboard,
}: QuickActionsCardProps) {
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [backfillModalOpen, setBackfillModalOpen] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [statusData, setStatusData] = useState<CollectionStatusPayload | null>(
    null
  );
  const [statusError, setStatusError] = useState<string | null>(null);

  const [secretInput, setSecretInput] = useState("");
  const [collectLoading, setCollectLoading] = useState(false);
  const [collectResult, setCollectResult] = useState<string | null>(null);

  const [backfillStartDate, setBackfillStartDate] = useState(() => {
    const dt = new Date(Date.now() - 30 * 86400000);
    return dt.toISOString().slice(0, 10);
  });
  const [backfillEndDate, setBackfillEndDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [backfillKeywords, setBackfillKeywords] = useState("");
  const [backfillMaxArticles, setBackfillMaxArticles] = useState(20);
  const [backfillLoading, setBackfillLoading] = useState(false);
  const [backfillError, setBackfillError] = useState<string | null>(null);
  const [backfillRun, setBackfillRun] = useState<BackfillRunPayload | null>(
    null
  );

  const handleOpenStatus = async () => {
    setStatusModalOpen(true);
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch("/api/collection/status", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as CollectionStatusPayload;
      setStatusData(data);
    } catch {
      setStatusError("Unable to load collection status from server.");
    } finally {
      setLoadingStatus(false);
    }
  };

  const handleTriggerCollect = async () => {
    if (!secretInput.trim()) {
      setCollectResult("Please enter your server COLLECTION_SECRET.");
      return;
    }

    setCollectLoading(true);
    setCollectResult(null);
    try {
      const res = await fetch("/api/collect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-collection-secret": secretInput.trim(),
        },
        body: JSON.stringify({ limitPerSource: 15 }),
      });
      const json = (await res.json()) as {
        status?: string;
        message?: string;
        run?: {
          itemsInserted: number;
          duplicatesSkipped: number;
          sourcesSucceeded: number;
          sourcesFailed: number;
        };
      };

      if (!res.ok) {
        setCollectResult(json.message ?? `Error HTTP ${res.status}`);
      } else if (json.run) {
        setCollectResult(
          `Completed: ${json.run.itemsInserted} new articles inserted, ${json.run.duplicatesSkipped} duplicates skipped (${json.run.sourcesSucceeded} sources OK, ${json.run.sourcesFailed} failed).`
        );
        onRefreshDashboard?.();
      }
    } catch {
      setCollectResult("Network error while calling /api/collect.");
    } finally {
      setCollectLoading(false);
    }
  };

  const handleTriggerBackfill = async () => {
    if (!secretInput.trim()) {
      setBackfillError("Please enter your server COLLECTION_SECRET.");
      return;
    }
    if (!backfillStartDate || !backfillEndDate) {
      setBackfillError("Please select both Start Date and End Date.");
      return;
    }
    if (backfillStartDate > backfillEndDate) {
      setBackfillError("Start Date cannot be after End Date.");
      return;
    }

    setBackfillLoading(true);
    setBackfillError(null);
    setBackfillRun(null);

    try {
      const res = await fetch("/api/archive/backfill", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-collection-secret": secretInput.trim(),
        },
        body: JSON.stringify({
          startDate: backfillStartDate,
          endDate: backfillEndDate,
          keywords: backfillKeywords.trim() || undefined,
          maxArticles: backfillMaxArticles,
        }),
      });
      const json = (await res.json()) as {
        status?: string;
        message?: string;
        run?: BackfillRunPayload;
      };

      if (!res.ok) {
        setBackfillError(json.message ?? `Error HTTP ${res.status}`);
      } else if (json.run) {
        setBackfillRun(json.run);
        if (json.run.itemsInserted > 0) {
          onRefreshDashboard?.();
        }
      }
    } catch {
      setBackfillError("Network error while calling /api/archive/backfill.");
    } finally {
      setBackfillLoading(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-[#E5AD45]/35 bg-gradient-to-b from-[#003B3B] to-[#002828] text-[#F8F5EC] p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#E5AD45]" />
          <h2 className="text-base font-bold text-[#FFFDF7]">Quick Actions</h2>
        </div>

        <button
          type="button"
          onClick={() => {
            setCollectResult(null);
            setCollectModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-full bg-gradient-to-r from-[#F4D58D] to-[#E5AD45] hover:brightness-105 text-[#002B2B] text-xs font-bold transition-all shadow-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Collect Latest News</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setBackfillError(null);
            setBackfillModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-full border border-[#E5AD45]/50 bg-[#064949] hover:bg-[#085A5A] text-[#F4D58D] text-xs font-semibold transition-colors"
        >
          <History className="w-3.5 h-3.5 text-[#E5AD45]" />
          <span>Import Historical News</span>
        </button>

        <button
          type="button"
          onClick={handleOpenStatus}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-full border border-[#E5AD45]/40 bg-[#064949] hover:bg-[#085A5A] text-[#F8F5EC] text-xs font-semibold transition-colors"
        >
          <Activity className="w-3.5 h-3.5 text-[#E5AD45]" />
          <span>View Collection Status</span>
        </button>

        <Link
          href="/ai-reports"
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-full border border-[#E5AD45]/40 bg-[#002B2B] hover:bg-[#064949] text-[#F4D58D] text-xs font-semibold transition-colors"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#E5AD45]" />
          <span>View AI Reports</span>
        </Link>
      </section>

      {/* Collection Status Modal */}
      {statusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5AD45]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#E5AD45]" />
                <h3 className="font-bold text-base">
                  Live Collection Status (/api/collection/status)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                aria-label="Close status modal"
                className="p-1 rounded-lg hover:bg-[var(--bg-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingStatus ? (
              <p className="text-sm text-[var(--text-secondary)]">
                Fetching MongoDB collection status...
              </p>
            ) : statusError ? (
              <p className="text-sm text-rose-600">{statusError}</p>
            ) : statusData ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[var(--bg-surface-alt)] p-3">
                    <div className="text-[var(--text-muted)]">Stored Articles</div>
                    <div className="text-lg font-bold">
                      {statusData.totalArticles ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface-alt)] p-3">
                    <div className="text-[var(--text-muted)]">Active Sources</div>
                    <div className="text-lg font-bold">
                      {statusData.sources?.enabled ?? 0} /{" "}
                      {statusData.sources?.total ?? 0}
                    </div>
                  </div>
                </div>

                {statusData.latestRun && (
                  <div className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-1">
                    <div className="font-bold text-[var(--text-primary)]">
                      Latest Run: {statusData.latestRun.status.toUpperCase()}
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      Inserted: {statusData.latestRun.itemsInserted} • Duplicates
                      Skipped: {statusData.latestRun.duplicatesSkipped}
                    </div>
                    <div className="text-[var(--text-secondary)]">
                      Sources Succeeded: {statusData.latestRun.sourcesSucceeded} •
                      Failed: {statusData.latestRun.sourcesFailed} • Duration:{" "}
                      {statusData.latestRun.durationMs}ms
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Protected Manual Collection Trigger Modal */}
      {collectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E5AD45]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#E5AD45]" />
                <h3 className="font-bold text-base">
                  Trigger Protected Collection (/api/collect)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCollectModalOpen(false)}
                aria-label="Close collect modal"
                className="p-1 rounded-lg hover:bg-[var(--bg-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <code>POST /api/collect</code> is protected server-side. Enter your
              server <code>COLLECTION_SECRET</code> to run an immediate collection
              cycle, or refresh the latest feed directly.
            </p>

            <input
              type="password"
              value={secretInput}
              onChange={(e) => setSecretInput(e.target.value)}
              placeholder="Enter COLLECTION_SECRET"
              aria-label="Collection Secret"
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#E5AD45]"
            />

            {collectResult && (
              <div className="rounded-lg bg-[var(--bg-surface-alt)] p-3 text-xs text-[var(--text-primary)] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{collectResult}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCollectModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={collectLoading}
                onClick={handleTriggerCollect}
                className="px-4 py-2 rounded-lg bg-[#003B3B] hover:bg-[#002B2B] text-[#F4D58D] text-xs font-bold disabled:opacity-50"
              >
                {collectLoading ? "Collecting..." : "Run Collection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Protected Historical Backfill Trigger Modal */}
      {backfillModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5AD45]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#E5AD45]" />
                <h3 className="font-bold text-base">
                  Import Historical News (/api/archive/backfill)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBackfillModalOpen(false)}
                aria-label="Close historical backfill modal"
                className="p-1 rounded-lg hover:bg-[var(--bg-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Request a past date range to backfill NCR real-estate coverage
              from accessible publisher sitemaps, Wayback RSS snapshots, and
              configured archive APIs (respecting <code>robots.txt</code>,
              paywalls, and deduplication).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="backfill-start-date"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Start Date
                </label>
                <input
                  id="backfill-start-date"
                  type="date"
                  value={backfillStartDate}
                  onChange={(e) => setBackfillStartDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="backfill-end-date"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  End Date
                </label>
                <input
                  id="backfill-end-date"
                  type="date"
                  value={backfillEndDate}
                  onChange={(e) => setBackfillEndDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="backfill-keywords"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Optional Keywords
                </label>
                <input
                  id="backfill-keywords"
                  type="text"
                  value={backfillKeywords}
                  onChange={(e) => setBackfillKeywords(e.target.value)}
                  placeholder="e.g. Noida, Jewar, RERA, Gurugram"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="backfill-max"
                  className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Max Import
                </label>
                <select
                  id="backfill-max"
                  value={backfillMaxArticles}
                  onChange={(e) =>
                    setBackfillMaxArticles(Number(e.target.value))
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)]"
                >
                  <option value={10}>10 articles</option>
                  <option value={20}>20 articles</option>
                  <option value={35}>35 articles</option>
                  <option value={50}>50 articles</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="backfill-secret"
                className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Admin Secret (COLLECTION_SECRET)
              </label>
              <input
                id="backfill-secret"
                type="password"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="Enter COLLECTION_SECRET"
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#E5AD45]"
              />
            </div>

            {backfillError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
                {backfillError}
              </div>
            )}

            {backfillRun && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--text-primary)]">
                    Status: {backfillRun.status.toUpperCase()}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {(backfillRun.durationMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <div className="text-[var(--text-secondary)]">
                  Imported:{" "}
                  <strong className="text-emerald-700 dark:text-emerald-300">
                    {backfillRun.itemsInserted}
                  </strong>{" "}
                  • Duplicates Skipped:{" "}
                  <strong>{backfillRun.duplicatesSkipped}</strong> • Inspected:{" "}
                  <strong>{backfillRun.candidatesInspected}</strong>
                </div>

                {backfillRun.status === "no_data" && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    No matching NCR real-estate articles were available from
                    accessible public archives for {backfillRun.startDate} →{" "}
                    {backfillRun.endDate}.
                  </p>
                )}

                {backfillRun.sourceResults && (
                  <div className="space-y-1 pt-1 border-t border-[var(--border-subtle)]">
                    {backfillRun.sourceResults.map((src) => (
                      <div
                        key={src.sourceId}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="truncate text-[var(--text-secondary)]">
                          {src.sourceName}
                        </span>
                        <span className="shrink-0 font-semibold text-[var(--text-primary)]">
                          +{src.inserted} ({src.duplicates} dup)
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-1">
                  <Link
                    href={`/archive?startDate=${encodeURIComponent(backfillRun.startDate)}&endDate=${encodeURIComponent(backfillRun.endDate)}`}
                    className="inline-flex items-center gap-1 font-bold text-[#003B3B] dark:text-[#F4D58D] underline"
                  >
                    Open {backfillRun.startDate} → {backfillRun.endDate} in
                    Historical Archive →
                  </Link>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBackfillModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={backfillLoading}
                onClick={handleTriggerBackfill}
                className="px-4 py-2 rounded-lg bg-[#003B3B] hover:bg-[#002B2B] text-[#F4D58D] text-xs font-bold disabled:opacity-50"
              >
                {backfillLoading ? "Importing History..." : "Start Backfill"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
