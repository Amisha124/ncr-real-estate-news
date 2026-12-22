import crypto from "crypto";
import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { getAiStatusSummary, runAiBatchProcessing } from "@/lib/ai/processor";
import { isGeminiConfigured } from "@/lib/ai/geminiAnalyzer";
import { isGroqConfigured } from "@/lib/ai/groqAnalyzer";
import { PipelineLockError, withPipelineLock } from "@/lib/pipeline/lock";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  await connection();

  const auth = verifyAiProcessingSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      {
        status: "error",
        message: "Server AI processing secret is not configured.",
      },
      { status: 503 }
    );
  }

  if (!auth.authorized) {
    return NextResponse.json(
      {
        status: "error",
        message: "Unauthorized AI processing request.",
      },
      { status: 401 }
    );
  }

  if (!isGeminiConfigured() && !isGroqConfigured()) {
    return NextResponse.json(
      {
        status: "error",
        message: "Neither GEMINI_API_KEY nor GROQ_API_KEY is configured on the server.",
      },
      { status: 503 }
    );
  }

  try {
    let batchSize: number | undefined;
    let includeFailed = false;
    let slugs: string[] | undefined;

    try {
      const body = (await req.json()) as {
        batchSize?: number;
        includeFailed?: boolean;
        slugs?: string[];
      };
      if (typeof body?.batchSize === "number" && Number.isFinite(body.batchSize)) {
        batchSize = body.batchSize;
      }
      if (typeof body?.includeFailed === "boolean") {
        includeFailed = body.includeFailed;
      }
      if (Array.isArray(body?.slugs)) {
        slugs = body.slugs.filter((s) => typeof s === "string");
      }
    } catch {
      // Optional JSON body
    }

    const lockOwner = `ai-${crypto.randomBytes(4).toString("hex")}`;
    const run = await withPipelineLock(lockOwner, () =>
      runAiBatchProcessing({
        batchSize,
        includeFailed,
        slugs,
        triggeredBy: "api",
      })
    );

    const summary = await getAiStatusSummary();

    return NextResponse.json(
      {
        status: "ok",
        run: {
          runId: run.runId,
          model: run.model,
          status: run.status,
          attempted: run.attempted,
          succeeded: run.succeeded,
          failed: run.failed,
          skippedDueToQuota: run.skippedDueToQuota,
          durationMs: run.durationMs,
          processedSlugs: run.processedSlugs,
          errors: run.errors,
        },
        aiStatus: {
          model: summary.model,
          dailyLimit: summary.dailyLimit,
          processedToday: summary.processedToday,
          remainingToday: summary.remainingToday,
          counts: summary.counts,
        },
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
      {
        status: "error",
        message: "AI batch processing failed.",
      },
      { status: 500 }
    );
  }
}
