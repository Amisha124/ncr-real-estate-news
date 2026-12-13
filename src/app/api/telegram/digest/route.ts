import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { getTelegramConfigStatus } from "@/lib/telegram/client";
import {
  getDailyDigestHistory,
  sendDailyTelegramSummary,
} from "@/lib/telegram/notifier";

export const maxDuration = 300;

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
      { status: "error", message: "Unauthorized Telegram digest request." },
      { status: 401 }
    );
  }

  const historyOnly = req.nextUrl.searchParams.get("history") === "true";
  if (historyOnly) {
    const history = await getDailyDigestHistory(15);
    return NextResponse.json({
      status: "ok",
      autoEnabled: process.env.TELEGRAM_AUTO_DAILY_DIGEST === "true",
      scheduledIstTime: "21:00 Asia/Kolkata",
      history,
      timestamp: new Date().toISOString(),
    });
  }

  const dryRun = req.nextUrl.searchParams.get("dryRun") === "true";
  const force = req.nextUrl.searchParams.get("force") === "true";
  const cfg = getTelegramConfigStatus();

  if (!cfg.botConfigured && !dryRun) {
    return NextResponse.json(
      {
        status: "not_configured",
        message: "TELEGRAM_BOT_TOKEN is not configured on the server.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await sendDailyTelegramSummary({ dryRun, force });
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
      { status: "error", message: "Failed to execute daily Telegram digest." },
      { status: 500 }
    );
  }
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
      { status: "error", message: "Unauthorized Telegram digest trigger." },
      { status: 401 }
    );
  }

  const cfg = getTelegramConfigStatus();

  try {
    let dryRun = false;
    let force = false;
    let nowOverride: Date | undefined;

    try {
      const body = (await req.json()) as {
        dryRun?: boolean;
        force?: boolean;
        nowOverrideIso?: string;
      };
      if (typeof body?.dryRun === "boolean") dryRun = body.dryRun;
      if (typeof body?.force === "boolean") force = body.force;
      if (dryRun && typeof body?.nowOverrideIso === "string") {
        const parsed = new Date(body.nowOverrideIso);
        if (!Number.isNaN(parsed.getTime())) nowOverride = parsed;
      }
    } catch {
      // Optional JSON body
    }

    if (!cfg.botConfigured && !dryRun) {
      return NextResponse.json(
        {
          status: "not_configured",
          message: "TELEGRAM_BOT_TOKEN is not configured on the server.",
        },
        { status: 503 }
      );
    }

    const result = await sendDailyTelegramSummary({
      dryRun,
      force,
      nowOverride,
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
      { status: "error", message: "Failed to trigger daily Telegram digest." },
      { status: 500 }
    );
  }
}
