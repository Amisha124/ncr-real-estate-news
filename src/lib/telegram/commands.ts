import { getAiStatusSummary } from "@/lib/ai/processor";
import { getAiAnalyzedArticlesFromDb, queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { formatPublishedDateTime } from "@/lib/newsHelpers";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import { escapeTelegramHtml } from "@/lib/telegram/client";
import {
  subscribeTelegramChat,
  unsubscribeTelegramChat,
} from "@/lib/telegram/subscribers";
import { NcrLocation, NewsArticle } from "@/types/news";

export type SupportedTelegramCommand =
  | "/latest"
  | "/more"
  | "/gurugram"
  | "/noida"
  | "/delhi"
  | "/topnews"
  | "/report"
  | "/help"
  | "/start"
  | "/stop";

export interface TelegramCommandContext {
  chatId?: string | number;
  chatType?: string;
}

function formatArticleList(
  title: string,
  articles: NewsArticle[],
  footerHint?: string
): string {
  if (articles.length === 0) {
    return `${title}\n\nNo matching Delhi NCR real estate articles found right now.`;
  }

  const items = articles.slice(0, 5).map((article, idx) => {
    const en = article.translations.en;
    const isAiDone = article.aiStatus === "completed";
    const impactPart = isAiDone
      ? `📊 ${article.impactScore.toFixed(1)}/10${article.impactDirection ? ` (${escapeTelegramHtml(article.impactDirection)})` : ""}`
      : `📊 Pending AI review`;
    const dateLabel = formatPublishedDateTime(
      article.publishedAt,
      "en",
      article.publishedTimeAvailable ?? true
    );
    const summarySource = en.summary || "";
    const summarySnippet =
      summarySource.length > 150
        ? `${summarySource.slice(0, 147)}...`
        : summarySource;

    return [
      `${idx + 1}. <b>${escapeTelegramHtml(en.headline)}</b>`,
      `📍 ${escapeTelegramHtml(article.location)} | 🗂 ${escapeTelegramHtml(article.category)} | ${impactPart}`,
      `🕒 ${escapeTelegramHtml(dateLabel)} | 🗞 ${escapeTelegramHtml(article.publisher)}`,
      `${escapeTelegramHtml(summarySnippet)}`,
      `🔗 <a href="${escapeTelegramHtml(article.originalUrl)}">Read Original Article (${escapeTelegramHtml(article.publisher)})</a>`,
    ].join("\n");
  });

  const base = `${title}\n\n${items.join("\n\n")}`;
  return footerHint ? `${base}\n\n<i>${footerHint}</i>` : base;
}

function buildCommandsReferenceLines(): string[] {
  return [
    `• /start — Subscribe to automatic NCR real-estate news alerts`,
    `• /stop — Unsubscribe from automatic alerts`,
    `• /latest — Latest 5 NCR real estate articles`,
    `• /more — Next batch (6–10) of recent NCR news`,
    `• /gurugram — Gurugram, Sohna &amp; Manesar updates`,
    `• /noida — Noida, Greater Noida &amp; Jewar updates`,
    `• /delhi — Delhi DDA, metro &amp; policy updates`,
    `• /topnews — Highest AI-impact NCR property news`,
    `• /report — Live NCR market &amp; AI intelligence brief`,
    `• /help — Show this command reference`,
  ];
}

export async function handleTelegramCommand(
  rawText: string,
  context?: TelegramCommandContext
): Promise<{
  command: string;
  replyText: string;
}> {
  const token = rawText.trim().split(/\s+/)[0] ?? "";
  const command = token.split("@")[0].toLowerCase();

  switch (command) {
    case "/latest": {
      const { articles } = await queryNewsFromDbOrFallback({ limit: 5 });
      return {
        command: "/latest",
        replyText: formatArticleList(
          "📰 <b>NCR REALTY NEWS — LATEST UPDATES</b>",
          articles,
          "Send /more for older NCR updates or /topnews for high-impact stories."
        ),
      };
    }

    case "/more": {
      const { articles } = await queryNewsFromDbOrFallback({ limit: 10 });
      const nextBatch = articles.slice(5, 10);
      if (nextBatch.length === 0) {
        return {
          command: "/more",
          replyText: [
            `📰 <b>NCR REALTY NEWS — MORE UPDATES</b>`,
            ``,
            `You are caught up on the latest news! No older articles available beyond /latest right now.`,
            `Try /topnews, /delhi, /gurugram, or /noida.`,
          ].join("\n"),
        };
      }
      return {
        command: "/more",
        replyText: formatArticleList(
          "📰 <b>NCR REALTY NEWS — MORE UPDATES (6–10)</b>",
          nextBatch,
          "Send /latest to return to the newest headlines."
        ),
      };
    }

    case "/gurugram": {
      const { articles } = await queryNewsFromDbOrFallback({ limit: 40 });
      const gurugramSet = new Set<NcrLocation>(["Gurugram", "Sohna", "Manesar"]);
      const matched = articles.filter(
        (a) =>
          gurugramSet.has(a.location) ||
          a.matchedLocations?.some((loc) => gurugramSet.has(loc))
      );
      return {
        command: "/gurugram",
        replyText: formatArticleList(
          "🏙 <b>GURUGRAM, SOHNA &amp; MANESAR UPDATES</b>",
          matched
        ),
      };
    }

    case "/noida": {
      const { articles } = await queryNewsFromDbOrFallback({ limit: 40 });
      const noidaSet = new Set<NcrLocation>([
        "Noida",
        "Greater Noida",
        "Jewar",
        "Yamuna Expressway",
      ]);
      const matched = articles.filter(
        (a) =>
          noidaSet.has(a.location) ||
          a.matchedLocations?.some((loc) => noidaSet.has(loc))
      );
      return {
        command: "/noida",
        replyText: formatArticleList(
          "✈️ <b>NOIDA, GREATER NOIDA &amp; JEWAR UPDATES</b>",
          matched
        ),
      };
    }

    case "/delhi": {
      const { articles } = await queryNewsFromDbOrFallback({
        location: "Delhi",
        limit: 5,
      });
      return {
        command: "/delhi",
        replyText: formatArticleList(
          "🏛 <b>DELHI URBAN POLICY &amp; REALTY UPDATES</b>",
          articles
        ),
      };
    }

    case "/topnews": {
      const analyzed = await getAiAnalyzedArticlesFromDb(10);
      const pool =
        analyzed.length > 0
          ? analyzed
          : (await queryNewsFromDbOrFallback({ limit: 20 })).articles.sort(
              (a, b) => b.impactScore - a.impactScore
            );
      return {
        command: "/topnews",
        replyText: formatArticleList(
          "🔥 <b>TOP HIGH-IMPACT NCR REAL ESTATE NEWS</b>",
          pool.slice(0, 5)
        ),
      };
    }

    case "/report": {
      const [aiStatus, dailyReport] = await Promise.all([
        getAiStatusSummary().catch(() => null),
        generateIntelligenceReport("daily").catch(() => null),
      ]);

      if (dailyReport && dailyReport.totalArticlesAnalyzed > 0) {
        const lines = [
          `📊 <b>NCR REALTY NEWS — DAILY INTELLIGENCE BRIEFING</b>`,
          `📅 <i>${escapeTelegramHtml(dailyReport.windowStartDate)} to ${escapeTelegramHtml(dailyReport.windowEndDate)}</i>`,
          ``,
          `${escapeTelegramHtml(dailyReport.executiveSummaryEn)}`,
        ];

        const topLoc = dailyReport.locationBreakdown
          .slice(0, 5)
          .map((l) => `${escapeTelegramHtml(l.location)} (${l.count})`)
          .join(" • ");
        if (topLoc) {
          lines.push(``, `📍 <b>Location Coverage:</b> ${topLoc}`);
        }

        const topGov = dailyReport.sections.governmentAnnouncements[0];
        if (topGov) {
          lines.push(
            `🏛 <b>Gov/Policy:</b> <a href="${escapeTelegramHtml(topGov.originalUrl)}">${escapeTelegramHtml(topGov.headline.slice(0, 120))}</a>`
          );
        }

        const topInfra = dailyReport.sections.infrastructure[0];
        if (topInfra) {
          lines.push(
            `🚇 <b>Infrastructure:</b> <a href="${escapeTelegramHtml(topInfra.originalUrl)}">${escapeTelegramHtml(topInfra.headline.slice(0, 120))}</a>`
          );
        }

        if (dailyReport.risksAndOpportunitiesEn[0]) {
          lines.push(
            ``,
            `⚖️ ${escapeTelegramHtml(dailyReport.risksAndOpportunitiesEn[0].slice(0, 240))}`
          );
        }

        if (aiStatus) {
          lines.push(
            ``,
            `🧠 <i>Archive: ${aiStatus.counts.total} articles | AI Analyzed: ${aiStatus.counts.completed}</i>`
          );
        }

        return {
          command: "/report",
          replyText: lines.join("\n"),
        };
      }

      const [analyzed, latestRes] = await Promise.all([
        getAiAnalyzedArticlesFromDb(5),
        queryNewsFromDbOrFallback({ limit: 5 }),
      ]);
      const highlights =
        analyzed.length > 0 ? analyzed.slice(0, 3) : latestRes.articles.slice(0, 3);
      const fallbackLines = [
        `📊 <b>NCR REALTY NEWS BRIEF</b>`,
        ``,
        `<b>Key Market Signals:</b>`,
      ];
      highlights.forEach((item, idx) => {
        const en = item.translations.en;
        const takeaway =
          en.aiAnalysis.shortTermImpact || en.aiAnalysis.executiveTakeaway;
        fallbackLines.push(
          `${idx + 1}. <b>${escapeTelegramHtml(item.location)}</b> (${item.impactScore.toFixed(1)}/10): ${escapeTelegramHtml(en.headline)}`,
          `   ↳ ${escapeTelegramHtml(takeaway.slice(0, 150))}${takeaway.length > 150 ? "..." : ""}`
        );
      });

      return {
        command: "/report",
        replyText: fallbackLines.join("\n"),
      };
    }

    case "/start": {
      let statusLine =
        "You are now subscribed to automatic Delhi NCR real-estate news alerts.";

      if (context?.chatId !== undefined && context?.chatId !== null) {
        const subResult = await subscribeTelegramChat(
          context.chatId,
          context.chatType ?? "private"
        );
        if (subResult.alreadyActive) {
          statusLine =
            "Your automatic subscription to Delhi NCR real-estate news alerts is active.";
        } else if (subResult.wasPreviouslyInactive) {
          statusLine =
            "Welcome back! Your automatic Delhi NCR real-estate news alerts have been re-activated.";
        }
      }

      return {
        command: "/start",
        replyText: [
          `🏢 <b>NCR Realty News</b>`,
          ``,
          `✅ <b>Subscription Confirmed:</b> ${statusLine}`,
          ``,
          `You will automatically receive newly collected Delhi NCR property, infrastructure, RERA, and market updates across all 10 NCR zones.`,
          ``,
          `<b>Commands:</b>`,
          ...buildCommandsReferenceLines(),
        ].join("\n"),
      };
    }

    case "/stop": {
      let statusLine =
        "You have been unsubscribed from automatic NCR real-estate alerts.";

      if (context?.chatId !== undefined && context?.chatId !== null) {
        const res = await unsubscribeTelegramChat(context.chatId);
        if (!res.wasSubscribed) {
          statusLine =
            "Automatic alerts are currently paused for this chat.";
        }
      }

      return {
        command: "/stop",
        replyText: [
          `🔕 <b>NCR Realty News</b>`,
          ``,
          `${statusLine}`,
          ``,
          `You can still request updates anytime using /latest, /more, /topnews, or /report, or send /start whenever you want automatic alerts again.`,
        ].join("\n"),
      };
    }

    case "/help": {
      return {
        command: "/help",
        replyText: [
          `🏢 <b>NCR Realty News — Command Guide</b>`,
          ``,
          `Available commands for Delhi NCR real estate updates:`,
          ...buildCommandsReferenceLines(),
        ].join("\n"),
      };
    }

    default: {
      const cleaned = rawText.trim();
      const lower = cleaned.toLowerCase();
      const isSlashCommand = command.startsWith("/");

      let suggestedArea = "";
      if (lower.includes("noida") || lower.includes("jewar") || lower.includes("yamuna")) {
        suggestedArea = "\n💡 Looking for Noida / Greater Noida / Jewar news? Tap /noida.";
      } else if (lower.includes("gurugram") || lower.includes("gurgaon") || lower.includes("sohna") || lower.includes("manesar")) {
        suggestedArea = "\n💡 Looking for Gurugram / Sohna / Manesar news? Tap /gurugram.";
      } else if (lower.includes("delhi") || lower.includes("dda")) {
        suggestedArea = "\n💡 Looking for Delhi property & policy news? Tap /delhi.";
      }

      if (!isSlashCommand) {
        return {
          command: "text",
          replyText: [
            `🏢 <b>NCR Realty News</b>`,
            ``,
            `Thanks for reaching out! I deliver real-time Delhi NCR real-estate news directly here via bot commands and automatic alerts.${suggestedArea}`,
            ``,
            `<b>Try one of these commands:</b>`,
            ...buildCommandsReferenceLines(),
          ].join("\n"),
        };
      }

      return {
        command: "unknown",
        replyText: [
          `🏢 <b>NCR Realty News</b>`,
          ``,
          `Sorry, I didn't recognize <code>${escapeTelegramHtml(command)}</code>.${suggestedArea}`,
          ``,
          `<b>Supported commands:</b>`,
          ...buildCommandsReferenceLines(),
        ].join("\n"),
      };
    }
  }
}
