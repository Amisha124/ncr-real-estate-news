import { Suspense } from "react";
import { connection } from "next/server";
import {
  getAiAnalyzedArticlesFromDb,
  queryNewsFromDbOrFallback,
} from "@/lib/news/queries";
import { getAiStatusSummary } from "@/lib/ai/processor";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import { AiReportsClient } from "@/components/ai/AiReportsClient";

async function AiReportsLoader() {
  await connection();

  const [aiArticles, latestRes, aiStatus, dailyReport, weeklyReport, monthlyReport] =
    await Promise.all([
      getAiAnalyzedArticlesFromDb(16),
      queryNewsFromDbOrFallback({ limit: 8 }),
      getAiStatusSummary().catch(() => null),
      generateIntelligenceReport("daily").catch(() => null),
      generateIntelligenceReport("weekly").catch(() => null),
      generateIntelligenceReport("monthly").catch(() => null),
    ]);

  const effectiveArticles =
    aiArticles.length > 0
      ? aiArticles
      : latestRes.dataSource === "mongodb"
      ? latestRes.articles
      : [];

  return (
    <AiReportsClient
      aiArticles={effectiveArticles}
      hasGeminiCompleted={aiArticles.length > 0}
      aiSummary={
        aiStatus
          ? {
              configured: aiStatus.configured,
              model: aiStatus.model,
              dailyLimit: aiStatus.dailyLimit,
              processedToday: aiStatus.processedToday,
              remainingToday: aiStatus.remainingToday,
              counts: aiStatus.counts,
            }
          : null
      }
      initialReports={{
        daily: dailyReport,
        weekly: weeklyReport,
        monthly: monthlyReport,
      }}
    />
  );
}

export default function AiReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading NCR AI intelligence reports...
        </div>
      }
    >
      <AiReportsLoader />
    </Suspense>
  );
}
