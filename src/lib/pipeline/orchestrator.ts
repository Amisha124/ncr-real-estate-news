import crypto from "crypto";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { runNewsCollection } from "@/lib/news/collector";
import { runAiBatchProcessing } from "@/lib/ai/processor";
import { assignEventClusters } from "@/lib/news/clustering";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import {
  deliverPendingTelegramNotifications,
  enqueueEligibleTelegramNotifications,
  sendDailyTelegramSummary,
} from "@/lib/telegram/notifier";
import { releasePipelineLock, withPipelineLock } from "@/lib/pipeline/lock";
import { PipelineRunDocument } from "@/types/collector";

export interface RunPipelineOptions {
  triggeredBy?: "manual" | "api";
  sourceIds?: string[];
  limitPerSource?: number;
  aiBatchSize?: number;
  includeFailedAi?: boolean;
  notifyLimit?: number;
  preAcquiredRunId?: string;
  dryRunTelegram?: boolean;
  maxCollectionDurationMs?: number;
}

export function createPipelineRunId(startedAt = new Date()): string {
  return `pipe-${startedAt.toISOString().replace(/[:.]/g, "-")}-${crypto
    .randomBytes(3)
    .toString("hex")}`;
}

export function createInitialPipelineRunDoc(
  runId: string,
  triggeredBy: "manual" | "api" = "api",
  startedAt = new Date()
): PipelineRunDocument {
  return {
    runId,
    triggeredBy,
    startedAt,
    completedAt: null,
    durationMs: 0,
    status: "running",
    currentStage: "initializing",
    errorMessage: null,
    collection: {
      status: "pending",
      sourcesSucceeded: 0,
      sourcesFailed: 0,
      itemsInserted: 0,
      duplicatesSkipped: 0,
    },
    ai: {
      status: "pending",
      model: "pending",
      attempted: 0,
      succeeded: 0,
      failed: 0,
      skippedDueToQuota: false,
    },
    telegram: {
      configured: false,
      activeSubscribers: 0,
      eligible: 0,
      queued: 0,
      sent: 0,
      pending: 0,
      failed: 0,
      duplicatesSkipped: 0,
    },
  };
}

export async function runOrchestratedPipeline(
  options: RunPipelineOptions = {}
): Promise<PipelineRunDocument> {
  const startedAt = new Date();
  const runId = options.preAcquiredRunId || createPipelineRunId(startedAt);
  const triggeredBy = options.triggeredBy ?? "api";

  const execute = async (): Promise<PipelineRunDocument> => {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const runsCol = db.collection<PipelineRunDocument>(
      COLLECTIONS.PIPELINE_RUNS
    );

    await runsCol.updateOne(
      { runId },
      {
        $setOnInsert: createInitialPipelineRunDoc(runId, triggeredBy, startedAt),
      },
      { upsert: true }
    );

    try {
      await runsCol.updateOne(
        { runId },
        { $set: { currentStage: "collecting" } }
      );

      // Stage 1: News Collection (bounded soft deadline so AI + Clustering + Telegram finish reliably)
      const collectionRun = await runNewsCollection({
        triggeredBy,
        sourceIds: options.sourceIds,
        limitPerSource: options.limitPerSource,
        maxDurationMs: options.maxCollectionDurationMs ?? 140000,
      });

      const collectionSummary: PipelineRunDocument["collection"] = {
        status: collectionRun.status,
        sourcesSucceeded: collectionRun.sourcesSucceeded,
        sourcesFailed: collectionRun.sourcesFailed,
        itemsInserted: collectionRun.itemsInserted,
        duplicatesSkipped: collectionRun.duplicatesSkipped,
      };

      await runsCol.updateOne(
        { runId },
        {
          $set: {
            currentStage: "ai_processing",
            collection: collectionSummary,
            durationMs: Date.now() - startedAt.getTime(),
          },
        }
      );

      // Stage 2: Gemini AI Processing with automatic Groq fallback
      const aiRun = await runAiBatchProcessing({
        triggeredBy,
        batchSize: options.aiBatchSize ?? 5,
        includeFailed: options.includeFailedAi ?? false,
      });

      const aiSummary: PipelineRunDocument["ai"] = {
        status: aiRun.status,
        model: aiRun.model,
        attempted: aiRun.attempted,
        succeeded: aiRun.succeeded,
        failed: aiRun.failed,
        skippedDueToQuota: aiRun.skippedDueToQuota,
      };

      await runsCol.updateOne(
        { runId },
        {
          $set: {
            currentStage: "clustering",
            ai: aiSummary,
            durationMs: Date.now() - startedAt.getTime(),
          },
        }
      );

      // Stage 3: Cross-Publisher Development / Event Linking
      // (Individual new/updated articles are synced incrementally in Stage 1 & Stage 2)
      await assignEventClusters(db).catch(() => null);

      await runsCol.updateOne(
        { runId },
        {
          $set: {
            currentStage: "telegram",
            durationMs: Date.now() - startedAt.getTime(),
          },
        }
      );

      // Stage 4 & 5: Queue ALL eligible newly collected NCR articles & deliver pending queue
      const tgDryRun = Boolean(options.dryRunTelegram);
      const enqueueRes = await enqueueEligibleTelegramNotifications({
        dryRun: tgDryRun,
      });
      const deliveryRes = await deliverPendingTelegramNotifications({
        limit: options.notifyLimit,
        dryRun: tgDryRun,
      });

      await runsCol.updateOne(
        { runId },
        {
          $set: {
            currentStage: "reporting",
            durationMs: Date.now() - startedAt.getTime(),
          },
        }
      );

      // Stage 6: Refresh Daily Intelligence Report & send deduplicated daily digest if enabled
      await generateIntelligenceReport("daily", { forceRefresh: true }).catch(
        () => null
      );
      if (!tgDryRun && process.env.TELEGRAM_AUTO_DAILY_DIGEST === "true") {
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
        triggeredBy,
        startedAt,
        completedAt,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        status: pipelineStatus,
        currentStage: "completed",
        errorMessage: null,
        collection: collectionSummary,
        ai: aiSummary,
        telegram: telegramSummary,
      };

      await runsCol.updateOne(
        { runId },
        { $set: pipelineDoc },
        { upsert: true }
      );
      return pipelineDoc;
    } catch (err) {
      const failedAt = new Date();
      const safeErrMsg =
        err instanceof Error ? err.message.slice(0, 300) : "Pipeline execution failed.";
      await runsCol
        .updateOne(
          { runId },
          {
            $set: {
              status: "failed",
              currentStage: "failed",
              completedAt: failedAt,
              durationMs: failedAt.getTime() - startedAt.getTime(),
              errorMessage: safeErrMsg,
            },
          }
        )
        .catch(() => null);
      throw err;
    }
  };

  if (options.preAcquiredRunId) {
    try {
      return await execute();
    } finally {
      await releasePipelineLock(runId);
    }
  }

  return withPipelineLock(runId, execute);
}
