import { NextRequest, NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { COLLECTIONS } from "@/lib/news/dbIndexes";
import { PipelineLockError } from "@/lib/pipeline/lock";
import { runOrchestratedPipeline } from "@/lib/pipeline/orchestrator";
import { PipelineRunDocument } from "@/types/collector";

export const maxDuration = 300;

const DEFAULT_CRON_LIMIT_PER_SOURCE = 20;
const DEFAULT_CRON_AI_BATCH_SIZE = 8;
const DEFAULT_CRON_NOTIFY_LIMIT = 10;
const DEFAULT_SCHEDULER_DEDUPE_MINUTES = 45;

function parseClampedInt(
  value: unknown,
  min: number,
  max: number
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(Math.max(Math.floor(value), min), max);
}

async function findRecentPipelineRun(minutes: number): Promise<{
  runId: string;
  startedAtIso: string;
} | null> {
  const cutoff = new Date(Date.now() - minutes * 60 * 1000);
  const db = await getDatabase();
  const recent = await db
    .collection<PipelineRunDocument>(COLLECTIONS.PIPELINE_RUNS)
    .findOne(
      {
        status: { $in: ["completed", "partial"] },
        startedAt: { $gte: cutoff },
      },
      { sort: { startedAt: -1 }, projection: { runId: 1, startedAt: 1 } }
    );
  if (!recent) return null;
  return {
    runId: recent.runId,
    startedAtIso:
      recent.startedAt instanceof Date
        ? recent.startedAt.toISOString()
        : String(recent.startedAt),
  };
}

export async function POST(req: NextRequest) {
  await connection();

  const auth = verifyAiProcessingSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      { status: "error", message: "Server secret is not configured." },
      { status: 503 }
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { status: "error", message: "Unauthorized pipeline trigger." },
      { status: 401 }
    );
  }

  try {
    let sourceIds: string[] | undefined;
    let limitPerSource: number | undefined;
    let aiBatchSize: number | undefined;
    let includeFailedAi = false;
    let notifyLimit: number | undefined;
    let skipIfRecentMinutes: number | undefined;

    try {
      const body = (await req.json()) as {
        sourceIds?: string[];
        limitPerSource?: number;
        aiBatchSize?: number;
        includeFailedAi?: boolean;
        notifyLimit?: number;
        skipIfRecentMinutes?: number;
      };
      if (Array.isArray(body?.sourceIds)) {
        sourceIds = body.sourceIds.filter((s) => typeof s === "string");
      }
      limitPerSource = parseClampedInt(body?.limitPerSource, 1, 50);
      aiBatchSize = parseClampedInt(body?.aiBatchSize, 1, 10);
      if (typeof body?.includeFailedAi === "boolean") {
        includeFailedAi = body.includeFailedAi;
      }
      notifyLimit = parseClampedInt(body?.notifyLimit, 1, 25);
      skipIfRecentMinutes = parseClampedInt(body?.skipIfRecentMinutes, 1, 180);
    } catch {
      // Optional JSON body
    }

    if (skipIfRecentMinutes) {
      const recent = await findRecentPipelineRun(skipIfRecentMinutes);
      if (recent) {
        return NextResponse.json(
          {
            status: "skipped_recent_run",
            message: `Skipped scheduled run because pipeline run ${recent.runId} started within the last ${skipIfRecentMinutes} minutes.`,
            recentRunId: recent.runId,
            recentStartedAt: recent.startedAtIso,
            timestamp: new Date().toISOString(),
          },
          { status: 200 }
        );
      }
    }

    const pipelineRun = await runOrchestratedPipeline({
      triggeredBy: "api",
      sourceIds,
      limitPerSource,
      aiBatchSize,
      includeFailedAi,
      notifyLimit,
    });

    return NextResponse.json(
      {
        status: "ok",
        run: pipelineRun,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof PipelineLockError) {
      return NextResponse.json(
        { status: "conflict", message: err.message },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { status: "error", message: "Pipeline orchestration run failed." },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  await connection();

  const auth = verifyAiProcessingSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      { status: "error", message: "Server secret is not configured." },
      { status: 503 }
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { status: "error", message: "Unauthorized scheduled pipeline trigger." },
      { status: 401 }
    );
  }

  try {
    const isVercelCron = (req.headers.get("user-agent") ?? "")
      .toLowerCase()
      .includes("vercel-cron");
    const force = req.nextUrl.searchParams.get("force") === "true";
    const skipParam = req.nextUrl.searchParams.get("skipIfRecentMinutes");
    const skipIfRecentMinutes =
      skipParam !== null
        ? parseClampedInt(Number(skipParam), 0, 180)
        : isVercelCron
        ? DEFAULT_SCHEDULER_DEDUPE_MINUTES
        : undefined;

    if (!force && skipIfRecentMinutes && skipIfRecentMinutes > 0) {
      const recent = await findRecentPipelineRun(skipIfRecentMinutes);
      if (recent) {
        return NextResponse.json(
          {
            status: "skipped_recent_run",
            message: `Skipped scheduled run because pipeline run ${recent.runId} started within the last ${skipIfRecentMinutes} minutes.`,
            recentRunId: recent.runId,
            recentStartedAt: recent.startedAtIso,
            timestamp: new Date().toISOString(),
          },
          { status: 200 }
        );
      }
    }

    const limitParam = req.nextUrl.searchParams.get("limitPerSource");
    const aiBatchParam = req.nextUrl.searchParams.get("aiBatchSize");
    const notifyParam = req.nextUrl.searchParams.get("notifyLimit");

    const limitPerSource =
      limitParam !== null
        ? parseClampedInt(Number(limitParam), 1, 50)
        : DEFAULT_CRON_LIMIT_PER_SOURCE;
    const aiBatchSize =
      aiBatchParam !== null
        ? parseClampedInt(Number(aiBatchParam), 1, 10)
        : DEFAULT_CRON_AI_BATCH_SIZE;
    const notifyLimit =
      notifyParam !== null
        ? parseClampedInt(Number(notifyParam), 1, 25)
        : DEFAULT_CRON_NOTIFY_LIMIT;

    const pipelineRun = await runOrchestratedPipeline({
      triggeredBy: "api",
      limitPerSource,
      aiBatchSize,
      notifyLimit,
    });

    return NextResponse.json(
      {
        status: "ok",
        run: pipelineRun,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof PipelineLockError) {
      return NextResponse.json(
        { status: "conflict", message: err.message },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { status: "error", message: "Scheduled pipeline run failed." },
      { status: 500 }
    );
  }
}
