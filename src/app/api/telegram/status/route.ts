import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import {
  getDailyDigestHistory,
  getTelegramStatusSummary,
} from "@/lib/telegram/notifier";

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
      { status: "error", message: "Unauthorized Telegram status request." },
      { status: 401 }
    );
  }

  const checkLive = req.nextUrl.searchParams.get("live") === "true";
  const [summary, recentDigests] = await Promise.all([
    getTelegramStatusSummary(checkLive),
    getDailyDigestHistory(5),
  ]);

  return NextResponse.json(
    {
      status: "ok",
      autoDailyDigestEnabled: process.env.TELEGRAM_AUTO_DAILY_DIGEST === "true",
      scheduledDigestIstTime: "21:00 Asia/Kolkata",
      telegram: summary,
      recentDigests,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
