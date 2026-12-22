import { NextRequest, NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { isPipelineLocked } from "@/lib/pipeline/lock";
import { PipelineRunDocument } from "@/types/collector";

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
      { status: "error", message: "Unauthorized pipeline status check." },
      { status: 401 }
    );
  }

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const runsCol = db.collection<PipelineRunDocument>(
      COLLECTIONS.PIPELINE_RUNS
    );

    const runId = req.nextUrl.searchParams.get("runId")?.trim() || null;
    const activeLock = await isPipelineLocked();

    const run = runId
      ? await runsCol.findOne({ runId }, { projection: { _id: 0 } })
      : await runsCol.findOne(
          {},
          { sort: { startedAt: -1 }, projection: { _id: 0 } }
        );

    if (!run) {
      return NextResponse.json(
        {
          status: runId ? "not_found" : "ok",
          locked: Boolean(activeLock),
          run: null,
          timestamp: new Date().toISOString(),
        },
        { status: runId ? 404 : 200 }
      );
    }

    // Reconcile orphaned "running" record if the worker process restarted or lock expired
    if (run.status === "running" && (!activeLock || activeLock.ownerRunId !== run.runId)) {
      const elapsedSinceStartMs =
        Date.now() - new Date(run.startedAt).getTime();
      if (!activeLock && elapsedSinceStartMs > 15000) {
        const failedAt = new Date();
        const reason =
          "Pipeline worker stopped or lock expired before completion.";
        await runsCol.updateOne(
          { runId: run.runId, status: "running" },
          {
            $set: {
              status: "failed",
              currentStage: "failed",
              completedAt: failedAt,
              durationMs: Math.max(0, elapsedSinceStartMs),
              errorMessage: reason,
            },
          }
        );
        run.status = "failed";
        run.currentStage = "failed";
        run.completedAt = failedAt;
        run.durationMs = Math.max(0, elapsedSinceStartMs);
        run.errorMessage = reason;
      }
    }

    return NextResponse.json(
      {
        status: "ok",
        locked: Boolean(activeLock),
        run,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error(
      "[Pipeline Status GET] Failed:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { status: "error", message: "Unable to load pipeline run status." },
      { status: 500 }
    );
  }
}
