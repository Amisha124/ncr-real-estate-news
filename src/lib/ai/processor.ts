import crypto from "crypto";
import { WithId } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import {
  analyzeArticleWithGemini,
  getGeminiModelName,
  isGeminiConfigured,
} from "@/lib/ai/geminiAnalyzer";
import { assignEventClusters } from "@/lib/news/clustering";
import { syncArticleIntelligenceToCollections } from "@/lib/intelligence/persister";
import {
  AiProcessingRunDocument,
  CollectedNewsDocument,
} from "@/types/collector";

const DEFAULT_BATCH_SIZE = 10;
const MAX_BATCH_SIZE = 25;
const DEFAULT_CONCURRENCY = 1;
const STALE_LOCK_MS = 5 * 60 * 1000; // 5 minutes

export function getAiDailyLimit(): number {
  const raw = Number(process.env.AI_DAILY_LIMIT ?? "200");
  return Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 500) : 200;
}

export function getIstDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "12";
  const day = parts.find((p) => p.type === "day")?.value ?? "13";
  return `${year}-${month}-${day}`;
}

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit")
  );
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  const status = (err as { status?: number })?.status;
  return (
    status === 500 ||
    status === 503 ||
    msg.includes("timeout") ||
    msg.includes("network") ||
    msg.includes("econnreset") ||
    msg.includes("503") ||
    msg.includes("500")
  );
}

function sanitizeAiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : "AI processing error";
  // Redact any accidental key-like query params or bearer fragments
  return raw
    .replace(/key=[A-Za-z0-9_\-]+/gi, "key=[REDACTED]")
    .replace(/AIza[A-Za-z0-9_\-]+/g, "[REDACTED]")
    .slice(0, 260);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function analyzeWithBackoff(doc: CollectedNewsDocument) {
  let attempt = 0;
  const maxRetries = 3;

  while (true) {
    try {
      const res = await analyzeArticleWithGemini(doc);
      // Pace sequentially (~12 RPM max with latency) to respect Gemini RPM limits
      await sleep(1200);
      return res;
    } catch (err) {
      if (isQuotaError(err)) {
        const cleanMsg = sanitizeAiErrorMessage(err);
        const lower = cleanMsg.toLowerCase();
        const isHardDailyQuota =
          lower.includes("perday") ||
          lower.includes("per_day") ||
          lower.includes("per day") ||
          lower.includes("daily");
        if (!isHardDailyQuota && attempt < 2) {
          attempt++;
          const retryHint = cleanMsg.match(/retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)s/i);
          const waitMs = retryHint
            ? Math.min(45000, Math.ceil(Number(retryHint[1]) * 1000) + 1500)
            : 18000 * attempt;
          await sleep(waitMs);
          continue;
        }
        const quotaErr = new Error(`Gemini API quota/rate limit: ${cleanMsg}`);
        (quotaErr as Error & { isQuota: boolean }).isQuota = true;
        throw quotaErr;
      }

      if (isTransientError(err) && attempt < maxRetries) {
        attempt++;
        await sleep(1000 * Math.pow(2, attempt));
        continue;
      }

      throw err;
    }
  }
}

export async function getAiStatusSummary() {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const runsCol = db.collection<AiProcessingRunDocument>(
    COLLECTIONS.AI_PROCESSING_RUNS
  );

  const todayKey = getIstDateKey();
  const dailyLimit = getAiDailyLimit();

  const [
    total,
    completed,
    processing,
    failed,
    pendingExplicit,
    pendingLegacy,
    todayRuns,
    recentRuns,
  ] = await Promise.all([
    articlesCol.countDocuments(),
    articlesCol.countDocuments({ aiStatus: "completed" }),
    articlesCol.countDocuments({ aiStatus: "processing" }),
    articlesCol.countDocuments({ aiStatus: "failed" }),
    articlesCol.countDocuments({ aiStatus: "pending" }),
    articlesCol.countDocuments({ aiStatus: { $exists: false } }),
    runsCol.find({ dateKey: todayKey }).toArray(),
    runsCol
      .find({}, { projection: { _id: 0 } })
      .sort({ startedAt: -1 })
      .limit(5)
      .toArray(),
  ]);

  const processedToday = todayRuns.reduce((sum, r) => sum + r.succeeded, 0);

  return {
    configured: isGeminiConfigured(),
    model: getGeminiModelName(),
    dailyLimit,
    processedToday,
    remainingToday: Math.max(0, dailyLimit - processedToday),
    counts: {
      total,
      pending: pendingExplicit + pendingLegacy,
      processing,
      completed,
      failed,
    },
    recentRuns,
  };
}

export interface ProcessAiBatchOptions {
  batchSize?: number;
  includeFailed?: boolean;
  slugs?: string[];
  triggeredBy?: "manual" | "api";
}

export async function runAiBatchProcessing(
  options: ProcessAiBatchOptions = {}
): Promise<AiProcessingRunDocument> {
  if (!isGeminiConfigured()) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const startedAt = new Date();
  const dateKey = getIstDateKey(startedAt);
  const model = getGeminiModelName();
  const runId = `ai-run-${startedAt.toISOString().replace(/[:.]/g, "-")}-${crypto
    .randomBytes(3)
    .toString("hex")}`;

  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const runsCol = db.collection<AiProcessingRunDocument>(
    COLLECTIONS.AI_PROCESSING_RUNS
  );

  const dailyLimit = getAiDailyLimit();
  const todayRuns = await runsCol.find({ dateKey }).toArray();
  const alreadyProcessedToday = todayRuns.reduce(
    (sum, r) => sum + r.succeeded,
    0
  );
  const remainingDailyBudget = Math.max(0, dailyLimit - alreadyProcessedToday);

  const requestedBatch =
    typeof options.batchSize === "number" && Number.isFinite(options.batchSize)
      ? Math.min(Math.max(Math.floor(options.batchSize), 1), MAX_BATCH_SIZE)
      : DEFAULT_BATCH_SIZE;

  const effectiveLimit = Math.min(requestedBatch, remainingDailyBudget);

  if (effectiveLimit === 0) {
    const completedAt = new Date();
    const emptyRun: AiProcessingRunDocument = {
      runId,
      model,
      triggeredBy: options.triggeredBy ?? "api",
      startedAt,
      completedAt,
      durationMs: completedAt.getTime() - startedAt.getTime(),
      dateKey,
      status: "quota_stopped",
      attempted: 0,
      succeeded: 0,
      failed: 0,
      skippedDueToQuota: true,
      processedSlugs: [],
      errors: [
        {
          slug: "daily-limit",
          message: `Daily AI processing limit (${dailyLimit}) reached for ${dateKey}.`,
        },
      ],
    };
    await runsCol.insertOne(emptyRun);
    return emptyRun;
  }

  const staleLockCutoff = new Date(Date.now() - STALE_LOCK_MS);
  const eligibleStatuses: Record<string, unknown>[] = [
    { aiStatus: "pending" },
    { aiStatus: { $exists: false } },
    { aiStatus: "processing", aiProcessingLockAt: { $lt: staleLockCutoff } },
  ];
  if (options.includeFailed) {
    eligibleStatuses.push({ aiStatus: "failed" });
  }

  const baseFilter: Record<string, unknown> = {
    isNcrRelevant: { $ne: false },
    $or: eligibleStatuses,
  };
  if (options.slugs && options.slugs.length > 0) {
    baseFilter.slug = { $in: options.slugs };
  }

  // Priority order:
  // 1. Pending live articles first (newest publishedAt/collectedAt)
  // 2. Recent historical articles
  // 3. Older historical articles only after live pending backlog completes
  let candidates: { _id: WithId<CollectedNewsDocument>["_id"] }[] = [];
  if (options.slugs && options.slugs.length > 0) {
    candidates = await articlesCol
      .find(baseFilter, { projection: { _id: 1 } })
      .sort({ publishedAt: -1, collectedAt: -1 })
      .limit(effectiveLimit)
      .toArray();
  } else {
    const liveCandidates = await articlesCol
      .find(
        {
          $and: [
            baseFilter,
            {
              $or: [
                { collectionOrigin: "live" },
                { collectionOrigin: { $exists: false } },
              ],
            },
          ],
        },
        { projection: { _id: 1 } }
      )
      .sort({ publishedAt: -1, collectedAt: -1 })
      .limit(effectiveLimit)
      .toArray();

    candidates = [...liveCandidates];
    if (candidates.length < effectiveLimit) {
      const remaining = effectiveLimit - candidates.length;
      const histCandidates = await articlesCol
        .find(
          {
            $and: [baseFilter, { collectionOrigin: "historical_backfill" }],
          },
          { projection: { _id: 1 } }
        )
        .sort({ publishedAt: -1, dateKey: -1 })
        .limit(remaining)
        .toArray();
      candidates.push(...histCandidates);
    }
  }

  let attempted = 0;
  let succeeded = 0;
  let failed = 0;
  let quotaStopped = false;
  const processedSlugs: string[] = [];
  const errors: { slug: string; message: string }[] = [];

  const queue = [...candidates];

  async function worker() {
    while (queue.length > 0 && !quotaStopped) {
      const next = queue.shift();
      if (!next) break;

      const lockTime = new Date();
      // Atomically claim the article so concurrent workers never double-process it
      const claimed: WithId<CollectedNewsDocument> | null =
        await articlesCol.findOneAndUpdate(
          {
            _id: next._id,
            $or: eligibleStatuses,
          },
          {
            $set: {
              aiStatus: "processing",
              aiProcessingLockAt: lockTime,
            },
            $inc: { aiAttempts: 1 },
          },
          { returnDocument: "after" }
        );

      if (!claimed) continue;

      attempted++;
      try {
        const result = await analyzeWithBackoff(claimed);
        const finishedAt = new Date();
        const a = result.analysis;

        await articlesCol.updateOne(
          { _id: claimed._id },
          {
            $set: {
              aiStatus: "completed",
              aiModel: result.model,
              aiProcessedAt: finishedAt,
              aiProcessedAtIso: finishedAt.toISOString(),
              aiLastError: null,
              aiProcessingLockAt: null,
              aiAnalysis: a,
              ...(a.intelligenceCategory
                ? { intelligenceCategory: a.intelligenceCategory }
                : {}),
              ...(a.ncrClassification
                ? { ncrClassification: a.ncrClassification }
                : {}),
              ...(a.verifiedFacts ? { verifiedFacts: a.verifiedFacts } : {}),
              ...(a.reportedClaims ? { reportedClaims: a.reportedClaims } : {}),
              ...(typeof a.contradictionDetected === "boolean"
                ? {
                    contradictionDetected: a.contradictionDetected,
                    contradictionNotes: a.contradictionNotes ?? null,
                  }
                : {}),
              entities: {
                authorities:
                  a.authorities && a.authorities.length > 0
                    ? a.authorities
                    : claimed.entities?.authorities ?? [],
                developers:
                  a.developers && a.developers.length > 0
                    ? a.developers
                    : claimed.entities?.developers ?? [],
                projects:
                  a.projects && a.projects.length > 0
                    ? a.projects
                    : claimed.entities?.projects ?? [],
                importantDates:
                  a.importantDates && a.importantDates.length > 0
                    ? a.importantDates
                    : claimed.entities?.importantDates ?? [],
                importantAmounts:
                  a.importantAmounts && a.importantAmounts.length > 0
                    ? a.importantAmounts
                    : claimed.entities?.importantAmounts ?? [],
              },
              ...(a.isGovernmentAnnouncement
                ? {
                    governmentAnnouncement: {
                      isGovernmentAnnouncement: true,
                      issuingAuthority:
                        a.issuingAuthority ??
                        claimed.governmentAnnouncement?.issuingAuthority ??
                        null,
                      announcementTitle: a.englishHeadline || claimed.originalHeadline,
                      actualAnnouncementDate:
                        claimed.governmentAnnouncement?.actualAnnouncementDate ??
                        claimed.dateKey,
                      affectedWho:
                        a.affectedWho ??
                        claimed.governmentAnnouncement?.affectedWho ??
                        null,
                      whatChanges:
                        a.whatChanges ??
                        claimed.governmentAnnouncement?.whatChanges ??
                        null,
                      effectiveDate:
                        a.effectiveDate ??
                        claimed.governmentAnnouncement?.effectiveDate ??
                        null,
                      implementationStatus:
                        a.announcementStatus ??
                        claimed.governmentAnnouncement?.implementationStatus ??
                        "Reported",
                    },
                  }
                : {}),
            },
          }
        );

        const updatedDoc = await articlesCol.findOne({ _id: claimed._id });
        if (updatedDoc) {
          await syncArticleIntelligenceToCollections(db, updatedDoc).catch(() => null);
        }

        succeeded++;
        processedSlugs.push(claimed.slug);
      } catch (err) {
        failed++;
        const cleanMsg = sanitizeAiErrorMessage(err);
        if ((err as { isQuota?: boolean })?.isQuota) {
          quotaStopped = true;
        }

        await articlesCol.updateOne(
          { _id: claimed._id },
          {
            $set: {
              aiStatus: "failed",
              aiLastError: cleanMsg,
              aiProcessingLockAt: null,
            },
          }
        );

        errors.push({ slug: claimed.slug, message: cleanMsg });
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(DEFAULT_CONCURRENCY, Math.max(1, candidates.length)) },
    () => worker()
  );
  await Promise.all(workers);

  if (succeeded > 0) {
    await assignEventClusters(db).catch(() => null);
  }

  const completedAt = new Date();
  const status: AiProcessingRunDocument["status"] = quotaStopped
    ? "quota_stopped"
    : failed === 0
    ? "completed"
    : succeeded > 0
    ? "partial"
    : "failed";

  const runDoc: AiProcessingRunDocument = {
    runId,
    model,
    triggeredBy: options.triggeredBy ?? "api",
    startedAt,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
    dateKey,
    status,
    attempted,
    succeeded,
    failed,
    skippedDueToQuota: quotaStopped,
    processedSlugs,
    errors,
  };

  await runsCol.insertOne(runDoc);
  return runDoc;
}
