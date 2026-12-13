import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { getRealDashboardMetrics } from "@/lib/news/dashboardStats";
import { getAiStatusSummary } from "@/lib/ai/processor";
import { getSourceHealthSummary } from "@/lib/news/queries";
import { getTelegramStatusSummary } from "@/lib/telegram/notifier";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

async function DashboardLoader() {
  await connection();

  const [newsResult, metrics, aiStatus, telegramSummary, sourceHealth] =
    await Promise.all([
      queryNewsFromDbOrFallback({ limit: 150 }),
      getRealDashboardMetrics(),
      getAiStatusSummary().catch(() => null),
      getTelegramStatusSummary(false).catch(() => null),
      getSourceHealthSummary().catch(() => []),
    ]);

  const sourcesSummary = sourceHealth.map((s) => ({
    sourceId: s.sourceId,
    name: s.name,
    type: s.type,
    enabled: s.enabled,
    collectionMethod: s.collectionMethod ?? "rss",
    lastHttpStatus: s.lastHttpStatus ?? null,
    lastError: s.lastError ?? null,
    totalCollectedCount: s.totalCollectedCount ?? 0,
  }));

  return (
    <DashboardClient
      initialArticles={
        newsResult.dataSource === "mongodb" ? newsResult.articles : []
      }
      dataSource={newsResult.dataSource}
      metrics={metrics}
      aiSummary={
        aiStatus
          ? {
              total: aiStatus.counts.total,
              pending: aiStatus.counts.pending,
              processing: aiStatus.counts.processing,
              completed: aiStatus.counts.completed,
              failed: aiStatus.counts.failed,
              model: aiStatus.model,
            }
          : null
      }
      telegramSummary={telegramSummary}
      sourcesSummary={sourcesSummary}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading NCR Realty News dashboard...
        </div>
      }
    >
      <DashboardLoader />
    </Suspense>
  );
}
