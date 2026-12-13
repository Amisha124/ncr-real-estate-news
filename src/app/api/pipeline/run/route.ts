import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { PipelineLockError } from "@/lib/pipeline/lock";
import { runOrchestratedPipeline } from "@/lib/pipeline/orchestrator";

export const maxDuration = 300;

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

    try {
      const body = (await req.json()) as {
        sourceIds?: string[];
        limitPerSource?: number;
        aiBatchSize?: number;
        includeFailedAi?: boolean;
        notifyLimit?: number;
      };
      if (Array.isArray(body?.sourceIds)) {
        sourceIds = body.sourceIds.filter((s) => typeof s === "string");
      }
      if (typeof body?.limitPerSource === "number" && Number.isFinite(body.limitPerSource)) {
        limitPerSource = Math.min(Math.max(Math.floor(body.limitPerSource), 1), 50);
      }
      if (typeof body?.aiBatchSize === "number" && Number.isFinite(body.aiBatchSize)) {
        aiBatchSize = Math.min(Math.max(Math.floor(body.aiBatchSize), 1), 10);
      }
      if (typeof body?.includeFailedAi === "boolean") {
        includeFailedAi = body.includeFailedAi;
      }
      if (typeof body?.notifyLimit === "number" && Number.isFinite(body.notifyLimit)) {
        notifyLimit = Math.min(Math.max(Math.floor(body.notifyLimit), 1), 25);
      }
    } catch {
      // Optional JSON body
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
    const pipelineRun = await runOrchestratedPipeline({
      triggeredBy: "api",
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
