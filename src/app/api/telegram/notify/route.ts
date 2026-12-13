import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { getTelegramConfigStatus } from "@/lib/telegram/client";
import { notifyHighImpactArticles } from "@/lib/telegram/notifier";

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
      { status: "error", message: "Unauthorized Telegram notify request." },
      { status: 401 }
    );
  }

  const cfg = getTelegramConfigStatus();
  if (!cfg.botConfigured) {
    return NextResponse.json(
      {
        status: "not_configured",
        message: "TELEGRAM_BOT_TOKEN is not configured on the server.",
      },
      { status: 503 }
    );
  }

  try {
    let slugs: string[] | undefined;
    let limit: number | undefined;
    let includeHistorical = false;
    let dryRun = false;
    try {
      const body = (await req.json()) as {
        slugs?: string[];
        limit?: number;
        includeHistorical?: boolean;
        dryRun?: boolean;
      };
      if (Array.isArray(body?.slugs)) {
        slugs = body.slugs.filter((s) => typeof s === "string");
      }
      if (typeof body?.limit === "number" && Number.isFinite(body.limit)) {
        limit = body.limit;
      }
      if (typeof body?.includeHistorical === "boolean") {
        includeHistorical = body.includeHistorical;
      }
      if (typeof body?.dryRun === "boolean") {
        dryRun = body.dryRun;
      }
    } catch {
      // Optional JSON body
    }

    const result = await notifyHighImpactArticles({
      slugs,
      limit,
      includeHistorical,
      dryRun,
    });
    return NextResponse.json(
      {
        status: "ok",
        result,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: "error", message: "Failed to dispatch Telegram notifications." },
      { status: 500 }
    );
  }
}
