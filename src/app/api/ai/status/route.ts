import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { getAiStatusSummary } from "@/lib/ai/processor";

export async function GET(req: NextRequest) {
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
        message: "Unauthorized AI status request.",
      },
      { status: 401 }
    );
  }

  try {
    const summary = await getAiStatusSummary();

    return NextResponse.json(
      {
        status: "ok",
        configured: summary.configured,
        model: summary.model,
        dailyLimit: summary.dailyLimit,
        processedToday: summary.processedToday,
        remainingToday: summary.remainingToday,
        counts: summary.counts,
        recentRuns: summary.recentRuns,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        message: "Unable to retrieve AI processing status.",
      },
      { status: 503 }
    );
  }
}
