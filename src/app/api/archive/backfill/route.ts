import { NextRequest, NextResponse, connection } from "next/server";
import { verifyCollectionSecret } from "@/lib/news/auth";
import {
  isValidDateKey,
  runHistoricalBackfill,
} from "@/lib/news/historicalCollector";
import { PipelineLockError, withPipelineLock } from "@/lib/pipeline/lock";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  await connection();

  const auth = verifyCollectionSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      { status: "error", message: "Server COLLECTION_SECRET is not configured." },
      { status: 503 }
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { status: "error", message: "Unauthorized historical backfill request." },
      { status: 401 }
    );
  }

  let body: {
    startDate?: string;
    endDate?: string;
    keywords?: string;
    maxArticles?: number;
  };
  try {
    body = (await req.json()) as {
      startDate?: string;
      endDate?: string;
      keywords?: string;
      maxArticles?: number;
    };
  } catch {
    return NextResponse.json(
      { status: "error", message: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const startDate = body?.startDate?.trim() ?? "";
  const endDate = body?.endDate?.trim() ?? "";

  if (!isValidDateKey(startDate) || !isValidDateKey(endDate)) {
    return NextResponse.json(
      {
        status: "error",
        message: "Both startDate and endDate are required in YYYY-MM-DD format.",
      },
      { status: 400 }
    );
  }

  if (startDate > endDate) {
    return NextResponse.json(
      {
        status: "error",
        message: "startDate cannot be after endDate.",
      },
      { status: 400 }
    );
  }

  try {
    const maxArticles =
      typeof body.maxArticles === "number" && Number.isFinite(body.maxArticles)
        ? Math.min(Math.max(Math.floor(body.maxArticles), 1), 50)
        : 25;

    const run = await withPipelineLock(`backfill-${Date.now()}`, () =>
      runHistoricalBackfill({
        triggeredBy: "api",
        startDate,
        endDate,
        keywords: typeof body.keywords === "string" ? body.keywords : undefined,
        maxArticles,
      })
    );

    return NextResponse.json(
      {
        status: "ok",
        run,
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

    const message =
      err instanceof Error ? err.message : "Historical backfill failed.";
    return NextResponse.json(
      { status: "error", message },
      { status: 400 }
    );
  }
}
