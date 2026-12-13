import { NextRequest, NextResponse, connection } from "next/server";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import { sendDailyTelegramSummary } from "@/lib/telegram/notifier";
import { ReportPeriodType } from "@/types/collector";

function parsePeriod(raw: string | null): ReportPeriodType {
  if (raw === "weekly" || raw === "monthly") return raw;
  return "daily";
}

export async function GET(req: NextRequest) {
  await connection();
  const period = parsePeriod(req.nextUrl.searchParams.get("period"));
  const force = req.nextUrl.searchParams.get("refresh") === "true";

  try {
    const report = await generateIntelligenceReport(period, {
      forceRefresh: force,
    });
    return NextResponse.json(
      {
        status: "ok",
        period,
        report,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: "error", message: "Failed to generate intelligence report." },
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
      { status: "error", message: "Unauthorized report generation request." },
      { status: 401 }
    );
  }

  try {
    let sendDailyDigestToTelegram = false;
    let dryRun = false;
    try {
      const body = (await req.json()) as {
        sendDailyDigestToTelegram?: boolean;
        dryRun?: boolean;
      };
      if (typeof body?.sendDailyDigestToTelegram === "boolean") {
        sendDailyDigestToTelegram = body.sendDailyDigestToTelegram;
      }
      if (typeof body?.dryRun === "boolean") {
        dryRun = body.dryRun;
      }
    } catch {
      // Optional body
    }

    const [daily, weekly, monthly] = await Promise.all([
      generateIntelligenceReport("daily", { forceRefresh: true }),
      generateIntelligenceReport("weekly", { forceRefresh: true }),
      generateIntelligenceReport("monthly", { forceRefresh: true }),
    ]);

    let telegramDigest = null;
    if (sendDailyDigestToTelegram) {
      telegramDigest = await sendDailyTelegramSummary({ dryRun });
    }

    return NextResponse.json(
      {
        status: "ok",
        reports: { daily, weekly, monthly },
        telegramDigest,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: "error", message: "Failed to refresh intelligence reports." },
      { status: 500 }
    );
  }
}
