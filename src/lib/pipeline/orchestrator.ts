import crypto from "crypto";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { runNewsCollection } from "@/lib/news/collector";
import { runAiBatchProcessing } from "@/lib/ai/processor";
import { assignEventClusters } from "@/lib/news/clustering";
import { backfillAllIntelligenceCollections } from "@/lib/intelligence/persister";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import {
  deliverPendingTelegramNotifications,
  enqueueEligibleTelegramNotifications,
  sendDailyTelegramSummary,
} from "@/lib/telegram/notifier";
import { withPipelineLock } from "@/lib/pipeline/lock";
import { PipelineRunDocument } from "@/types/collector";

export interface RunPipelineOptions {
  triggeredBy?: "manual" | "api";
  sourceIds?: string[];
  limitPerSource?: number;
  aiBatchSize?: number;
  includeFailedAi?: boolean;
  notifyLimit?: number;
}

export async function runOrchestratedPipeline(
  options: RunPipelineOptions = {}
): Promise<PipelineRunDocument> {
  const startedAt = new Date();
  const runId = `pipe-${startedAt.toISOString().replace(/[:.]/g, "-")}-${crypto
    .randomBytes(3)
    .toString("hex")}`;

  return withPipelineLock(runId, async () => {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const runsCol = db.collection<PipelineRunDocument>(
      COLLECTIONS.PIPELINE_RUNS
    );

    // Stage 1: News Collection
    const collectionRun = await runNewsCollection({
      triggeredBy: options.triggeredBy ?? "api",
      sourceIds: options.sourceIds,
      limitPerSource: options.limitPerSource,
    });

    // Stage 2: Gemini AI Processing (only pending/eligible articles)
    const aiRun = await runAiBatchProcessing({
      triggeredBy: options.triggeredBy ?? "api",
      batchSize: options.aiBatchSize ?? 5,
      includeFailed: options.includeFailedAi ?? false,
    });

    // Stage 3: Cross-Publisher Development / Event Linking + 7-Collection Intelligence Sync
    await assignEventClusters(db).catch(() => null);
    await backfillAllIntelligenceCollections(db).catch(() => null);

    // Stage 4 & 5: Queue ALL eligible newly collected NCR articles & deliver pending queue
    const enqueueRes = await enqueueEligibleTelegramNotifications();
    const deliveryRes = await deliverPendingTelegramNotifications({
      limit: options.notifyLimit,
    });

    // Stage 6: Refresh Daily Intelligence Report & send deduplicated daily digest if enabled
    await generateIntelligenceReport("daily", { forceRefresh: true }).catch(() => null);
    if (process.env.TELEGRAM_AUTO_DAILY_DIGEST === "true") {
      await sendDailyTelegramSummary().catch(() => null);
    }

    const telegramSummary: PipelineRunDocument["telegram"] = {
      configured: deliveryRes.configured,
      activeSubscribers: deliveryRes.activeSubscribers,
      eligible: enqueueRes.eligibleArticles,
      queued: enqueueRes.newlyQueued,
      sent: deliveryRes.sent,
      pending: deliveryRes.pendingRemaining,
      failed: deliveryRes.failed,
      duplicatesSkipped:
        enqueueRes.duplicatesSkipped + deliveryRes.duplicatesSkipped,
    };

    const completedAt = new Date();
    const hasPartial =
      collectionRun.status === "partial" ||
      aiRun.status === "partial" ||
      aiRun.status === "quota_stopped" ||
      telegramSummary.failed > 0;
    const hasFailed =
      collectionRun.status === "failed" && aiRun.succeeded === 0;

    const pipelineStatus: PipelineRunDocument["status"] = hasFailed
      ? "failed"
      : hasPartial
      ? "partial"
      : "completed";

    const pipelineDoc: PipelineRunDocument = {
      runId,
      triggeredBy: options.triggeredBy ?? "api",
      startedAt,
      completedAt,
      durationMs: completedAt.getTime() - startedAt.getTime(),
      status: pipelineStatus,
      collection: {
        status: collectionRun.status,
        sourcesSucceeded: collectionRun.sourcesSucceeded,
        sourcesFailed: collectionRun.sourcesFailed,
        itemsInserted: collectionRun.itemsInserted,
        duplicatesSkipped: collectionRun.duplicatesSkipped,
      },
      ai: {
        status: aiRun.status,
        model: aiRun.model,
        attempted: aiRun.attempted,
        succeeded: aiRun.succeeded,
        failed: aiRun.failed,
        skippedDueToQuota: aiRun.skippedDueToQuota,
      },
      telegram: telegramSummary,
    };

    await runsCol.insertOne(pipelineDoc);
    return pipelineDoc;
  });
}
