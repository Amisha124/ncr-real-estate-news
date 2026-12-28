import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { getRealDashboardMetrics } from "@/lib/news/dashboardStats";
import { getAiStatusSummary } from "@/lib/ai/processor";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DashboardSkeleton } from "@/components/ui/SectionSkeletons";

async function DashboardLoader() {
  await connection();

  const [newsResult, metrics, aiStatus] = await Promise.all([
    queryNewsFromDbOrFallback({ limit: 150, allowDemoFallback: false }),
    getRealDashboardMetrics(),
    getAiStatusSummary().catch(() => null),
  ]);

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
    />
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardLoader />
    </Suspense>
  );
}
