import crypto from "crypto";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { formatPublishedDateTime } from "@/lib/newsHelpers";
import { stripHtmlAndEntities } from "@/lib/news/normalizer";
import {
  checkTelegramBotHealth,
  escapeTelegramHtml,
  getTelegramConfigStatus,
  sendTelegramMessage,
} from "@/lib/telegram/client";
import {
  getActiveBroadcastChatIds,
  getSubscriberCounts,
  recordSubscriberDeliveryResult,
} from "@/lib/telegram/subscribers";
import { generateIntelligenceReport } from "@/lib/reports/generator";
import { PipelineLockError, withDigestLock } from "@/lib/pipeline/lock";
import {
  CollectedNewsDocument,
  IntelligenceReportDocument,
  TelegramDigestRunDocument,
  TelegramNotificationDocument,
  TelegramStatusSummary,
} from "@/types/collector";

const PER_RECIPIENT_PAUSE_MS = 120;
const BETWEEN_ARTICLES_PAUSE_MS = 300;
const MAX_RETRY_ATTEMPTS = 4;
const TELEGRAM_SAFE_TEXT_MAX = 3850; // Stay safely under Telegram's 4096-char cap

export function getTelegramMaxAlertsPerRun(): number {
  const raw = Number(process.env.TELEGRAM_MAX_ALERTS_PER_RUN ?? "10");
  return Number.isFinite(raw) && raw > 0 ? Math.min(Math.floor(raw), 25) : 10;
}

export function getTelegramMaxAgeHours(): number {
  const raw = Number(process.env.TELEGRAM_ALERT_MAX_AGE_HOURS ?? "168");
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 168;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clipText(text: string, maxLen: number): string {
  const cleaned = stripHtmlAndEntities(text);
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 3)).trim()}...`;
}

export function formatHighImpactTelegramAlert(
  doc: CollectedNewsDocument
): string {
  const ai = doc.aiStatus === "completed" ? doc.aiAnalysis : null;
  const headline = clipText(ai?.englishHeadline || doc.originalHeadline, 260);
  const hindiHeadline = ai?.hindiHeadline ? clipText(ai.hindiHeadline, 220) : null;

  const locations =
    ai?.affectedLocations && ai.affectedLocations.length > 0
      ? ai.affectedLocations.join(", ")
      : doc.matchedLocations && doc.matchedLocations.length > 0
      ? doc.matchedLocations.join(", ")
      : doc.location;

  const category =
    ai?.intelligenceCategory ||
    doc.intelligenceCategory ||
    ai?.category ||
    doc.category;
  const ncrClass =
    ai?.ncrClassification || doc.ncrClassification || "Direct NCR News";
  const topProject = ai?.extractedProjects?.[0];
  const topAuth = ai?.authorities?.[0] || doc.entities?.authorities?.[0];
  const topDev = ai?.developers?.[0] || doc.entities?.developers?.[0];
  const publishedDisplay = formatPublishedDateTime(
    doc.publishedAtIso,
    "en",
    doc.publishedTimeAvailable ?? true,
    doc.dateKey
  );

  const rawSummary = ai?.englishSummary || doc.originalDescription;
  const summary = clipText(
    rawSummary ||
      `${headline} — Reported by ${doc.publisher}. Open the original article for full details.`,
    900
  );

  const lines = [
    `⚡ <b>BREAKING NEWS — NCR REALTY NEWS</b> • <i>${escapeTelegramHtml(ncrClass)}</i>`,
    ``,
    `<b>${escapeTelegramHtml(headline)}</b>`,
  ];

  if (hindiHeadline && hindiHeadline !== headline) {
    lines.push(`<i>${escapeTelegramHtml(hindiHeadline)}</i>`);
  }

  lines.push(
    ``,
    `📍 <b>Location:</b> ${escapeTelegramHtml(locations)}`,
    `🗂 <b>Category:</b> ${escapeTelegramHtml(category)}`
  );

  if (topProject) {
    lines.push(
      `🏗 <b>Project:</b> ${escapeTelegramHtml(topProject.projectName)} (${escapeTelegramHtml(topProject.status)})`
    );
  }
  if (topDev || topAuth) {
    const actorParts = [
      topDev ? `Builder: ${escapeTelegramHtml(topDev)}` : null,
      topAuth ? `Authority: ${escapeTelegramHtml(topAuth)}` : null,
    ].filter(Boolean);
    if (actorParts.length > 0) {
      lines.push(`🏛 <b>Key Actors:</b> ${actorParts.join(" | ")}`);
    }
  }

  if (ai) {
    lines.push(
      `📊 <b>Impact:</b> ${escapeTelegramHtml(ai.marketImpact)} (${ai.impactScore.toFixed(1)}/10 • ${escapeTelegramHtml(ai.impactDirection)})`
    );
  } else {
    lines.push(
      `📊 <b>Relevance Score:</b> ${doc.relevanceScore.toFixed(1)}/10 (AI summary pending)`
    );
  }

  lines.push(
    `📰 <b>Publisher:</b> ${escapeTelegramHtml(doc.publisher)}`,
    `🕒 <b>Published:</b> ${escapeTelegramHtml(publishedDisplay)}`,
    ``,
    ai ? `🧠 <b>AI Summary:</b>` : `📝 <b>Summary:</b>`,
    `${escapeTelegramHtml(summary)}`,
    ``,
    `🔗 <a href="${escapeTelegramHtml(doc.originalUrl)}">Read Original Article — ${escapeTelegramHtml(doc.publisher)}</a>`
  );

  const joined = lines.join("\n");
  if (joined.length <= TELEGRAM_SAFE_TEXT_MAX) {
    return joined;
  }

  // Fallback compact version if HTML escaping enlarged text beyond safe cap
  return [
    `🏢 <b>NCR REALTY NEWS</b>`,
    ``,
    `<b>${escapeTelegramHtml(clipText(headline, 180))}</b>`,
    `📍 <b>Location:</b> ${escapeTelegramHtml(locations)}`,
    `🗂 <b>Category:</b> ${escapeTelegramHtml(category)}`,
    `📰 <b>Publisher:</b> ${escapeTelegramHtml(doc.publisher)} | 🕒 ${escapeTelegramHtml(publishedDisplay)}`,
    ``,
    `${escapeTelegramHtml(clipText(summary, 420))}`,
    ``,
    `🔗 <a href="${escapeTelegramHtml(doc.originalUrl)}">Read Original Article — ${escapeTelegramHtml(doc.publisher)}</a>`,
  ]
    .join("\n")
    .slice(0, TELEGRAM_SAFE_TEXT_MAX);
}

export async function enqueueEligibleTelegramNotifications(options?: {
  slugs?: string[];
  includeHistorical?: boolean;
  dryRun?: boolean;
}): Promise<{
  activeSubscribers: number;
  eligibleArticles: number;
  newlyQueued: number;
  duplicatesSkipped: number;
  pendingTotal: number;
}> {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const recipients = await getActiveBroadcastChatIds();
  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const notifCol = db.collection<TelegramNotificationDocument>(
    COLLECTIONS.TELEGRAM_NOTIFICATIONS
  );

  const filterConditions: Record<string, unknown>[] = [
    { isNcrRelevant: { $ne: false } },
    { relevanceScore: { $gt: 0 } },
  ];

  if (options?.slugs && options.slugs.length > 0) {
    filterConditions.push({ slug: { $in: options.slugs } });
  } else if (!options?.includeHistorical) {
    // Only auto-enqueue live-collected recent NCR news (never unexpectedly bulk-send old backfills)
    const maxAgeMs = getTelegramMaxAgeHours() * 60 * 60 * 1000;
    const cutoff = new Date(Date.now() - maxAgeMs);
    filterConditions.push({ collectionOrigin: { $ne: "historical_backfill" } });
    filterConditions.push({
      $or: [{ publishedAt: { $gte: cutoff } }, { collectedAt: { $gte: cutoff } }],
    });
  }

  const candidates = await articlesCol
    .find({ $and: filterConditions })
    .sort({ publishedAt: -1, collectedAt: -1 })
    .limit(100)
    .toArray();

  let newlyQueued = 0;
  let duplicatesSkipped = 0;

  if (recipients.length === 0) {
    const pendingExisting = await notifCol.countDocuments({ status: "pending" });
    return {
      activeSubscribers: 0,
      eligibleArticles: candidates.length,
      newlyQueued: 0,
      duplicatesSkipped: 0,
      pendingTotal: pendingExisting,
    };
  }

  const now = new Date();
  const nowIso = now.toISOString();

  for (const doc of candidates) {
    const existingRecords = await notifCol
      .find(
        {
          contentHash: doc.contentHash,
          chatId: { $in: recipients },
          notificationType: { $in: ["ncr_news_alert", "high_impact_alert"] },
        },
        { projection: { chatId: 1, status: 1 } }
      )
      .toArray();

    const byChat = new Map(existingRecords.map((r) => [r.chatId, r.status]));
    const ai = doc.aiStatus === "completed" ? doc.aiAnalysis : null;

    for (const chatId of recipients) {
      const existingStatus = byChat.get(chatId);
      if (existingStatus === "sent") {
        duplicatesSkipped++;
        continue;
      }
      if (existingStatus === "pending" || existingStatus === "failed") {
        // Already queued or tracked for retry recovery
        continue;
      }

      newlyQueued++;
      if (options?.dryRun) continue;

      const notificationId = `tg-${crypto.randomBytes(6).toString("hex")}`;
      const queuedDoc: TelegramNotificationDocument = {
        notificationId,
        chatId,
        articleSlug: doc.slug,
        contentHash: doc.contentHash,
        canonicalUrl: doc.canonicalUrl,
        headline: ai?.englishHeadline || doc.originalHeadline,
        location: ai?.affectedLocations[0] ?? doc.location,
        category: ai?.category ?? doc.category,
        impactScore: ai?.impactScore ?? doc.relevanceScore,
        marketImpact: ai?.marketImpact ?? "Medium",
        impactDirection: ai?.impactDirection ?? "Neutral",
        originalUrl: doc.originalUrl,
        notificationType: "ncr_news_alert",
        status: "pending",
        attempts: 0,
        maxAttempts: MAX_RETRY_ATTEMPTS,
        nextRetryAt: now,
        aiEnriched: Boolean(ai),
        telegramMessageId: null,
        error: null,
        createdAt: now,
        createdAtIso: nowIso,
        updatedAt: now,
      };

      try {
        await notifCol.updateOne(
          {
            contentHash: doc.contentHash,
            chatId,
            notificationType: "ncr_news_alert",
          },
          { $setOnInsert: queuedDoc },
          { upsert: true }
        );
      } catch (err: unknown) {
        const mongoErr = err as { code?: number };
        if (mongoErr?.code !== 11000) throw err;
      }
    }
  }

  const pendingTotal = await notifCol.countDocuments({ status: "pending" });
  return {
    activeSubscribers: recipients.length,
    eligibleArticles: candidates.length,
    newlyQueued,
    duplicatesSkipped,
    pendingTotal,
  };
}

export async function deliverPendingTelegramNotifications(options?: {
  limit?: number;
  dryRun?: boolean;
}): Promise<{
  configured: boolean;
  activeSubscribers: number;
  sent: number;
  failed: number;
  pendingRemaining: number;
  duplicatesSkipped: number;
  notificationIds: string[];
}> {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const cfg = getTelegramConfigStatus();
  const recipients = await getActiveBroadcastChatIds();
  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const notifCol = db.collection<TelegramNotificationDocument>(
    COLLECTIONS.TELEGRAM_NOTIFICATIONS
  );

  const configuredMax = getTelegramMaxAlertsPerRun();
  const maxDeliveries =
    options?.limit && options.limit > 0
      ? Math.min(Math.floor(options.limit), 25)
      : configuredMax;

  if (!cfg.botConfigured || recipients.length === 0) {
    const pendingRemaining = await notifCol.countDocuments({ status: "pending" });
    return {
      configured: cfg.botConfigured && recipients.length > 0,
      activeSubscribers: recipients.length,
      sent: 0,
      failed: 0,
      pendingRemaining,
      duplicatesSkipped: 0,
      notificationIds: [],
    };
  }

  const now = new Date();
  const staleLockCutoff = new Date(now.getTime() - 2 * 60 * 1000);
  const deliverableItems = await notifCol
    .find({
      chatId: { $in: recipients },
      $and: [
        {
          $or: [
            { status: "pending" },
            {
              status: "failed",
              attempts: { $lt: MAX_RETRY_ATTEMPTS },
              $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }],
            },
          ],
        },
        {
          $or: [
            { lockedAt: { $exists: false } },
            { lockedAt: null },
            { lockedAt: { $lte: staleLockCutoff } },
          ],
        },
      ],
    })
    .sort({ createdAt: 1 })
    .limit(maxDeliveries)
    .toArray();

  let sent = 0;
  let failed = 0;
  let duplicatesSkipped = 0;
  const notificationIds: string[] = [];

  if (options?.dryRun) {
    const pendingRemaining = await notifCol.countDocuments({ status: "pending" });
    return {
      configured: true,
      activeSubscribers: recipients.length,
      sent: 0,
      failed: 0,
      pendingRemaining,
      duplicatesSkipped: 0,
      notificationIds: [],
    };
  }

  let lastArticleHash: string | null = null;
  for (let i = 0; i < deliverableItems.length; i++) {
    const item = deliverableItems[i];

    // Atomic per-record claim lock prevents concurrent pipeline/manual calls from double-sending
    const claimTime = new Date();
    const claimedItem = await notifCol.findOneAndUpdate(
      {
        notificationId: item.notificationId,
        status: { $in: ["pending", "failed"] },
        $or: [
          { lockedAt: { $exists: false } },
          { lockedAt: null },
          { lockedAt: { $lte: new Date(claimTime.getTime() - 2 * 60 * 1000) } },
        ],
      },
      { $set: { lockedAt: claimTime } },
      { returnDocument: "after" }
    );
    if (!claimedItem) {
      continue;
    }

    // Atomic duplicate guard across both legacy and current alert types
    const alreadySent = await notifCol.findOne(
      {
        contentHash: item.contentHash,
        chatId: item.chatId,
        status: "sent",
        notificationType: { $in: ["ncr_news_alert", "high_impact_alert"] },
      },
      { projection: { _id: 1 } }
    );
    if (alreadySent) {
      duplicatesSkipped++;
      await notifCol.deleteOne({ notificationId: item.notificationId, status: "pending" });
      continue;
    }

    // Load fresh article document so Stage-2 AI enrichment is reflected if completed
    const articleDoc = await articlesCol.findOne({
      contentHash: item.contentHash,
    });
    if (!articleDoc) {
      await notifCol.updateOne(
        { notificationId: item.notificationId },
        {
          $set: {
            status: "failed",
            attempts: MAX_RETRY_ATTEMPTS,
            lockedAt: null,
            error: "Source article record missing.",
            updatedAt: new Date(),
          },
        }
      );
      failed++;
      continue;
    }

    const messageText = formatHighImpactTelegramAlert(articleDoc);
    let sendRes = await sendTelegramMessage({
      chatId: item.chatId,
      text: messageText,
      disableWebPagePreview: false,
    });

    // Safe single backoff retry on Telegram 429 rate-limit OR transient 5xx/network error
    if (!sendRes.ok && !sendRes.blockedByUser) {
      const waitMs =
        sendRes.errorCode === 429 &&
        sendRes.retryAfterSec !== null &&
        sendRes.retryAfterSec > 0 &&
        sendRes.retryAfterSec <= 10
          ? (sendRes.retryAfterSec + 0.5) * 1000
          : sendRes.errorCode === null || sendRes.errorCode >= 500
          ? 1200
          : 0;
      if (waitMs > 0) {
        await sleep(waitMs);
        sendRes = await sendTelegramMessage({
          chatId: item.chatId,
          text: messageText,
          disableWebPagePreview: false,
        });
      }
    }

    const nextAttempts = (item.attempts ?? 0) + 1;
    const isPermanentFailure = sendRes.blockedByUser || nextAttempts >= MAX_RETRY_ATTEMPTS;
    const retryDelayMs = nextAttempts * 5 * 60 * 1000;
    const updatedAt = new Date();
    const ai = articleDoc.aiStatus === "completed" ? articleDoc.aiAnalysis : null;

    await notifCol.updateOne(
      { notificationId: item.notificationId },
      {
        $set: {
          headline: ai?.englishHeadline || articleDoc.originalHeadline,
          impactScore: ai?.impactScore ?? articleDoc.relevanceScore,
          marketImpact: ai?.marketImpact ?? "Medium",
          impactDirection: ai?.impactDirection ?? "Neutral",
          aiEnriched: Boolean(ai),
          status: sendRes.ok ? "sent" : "failed",
          attempts: isPermanentFailure ? MAX_RETRY_ATTEMPTS : nextAttempts,
          nextRetryAt:
            sendRes.ok || isPermanentFailure
              ? null
              : new Date(updatedAt.getTime() + retryDelayMs),
          lockedAt: null,
          telegramMessageId: sendRes.messageId,
          error: sendRes.error,
          createdAt: item.createdAt ?? updatedAt,
          createdAtIso: item.createdAtIso ?? updatedAt.toISOString(),
          updatedAt,
        },
      }
    );

    await recordSubscriberDeliveryResult({
      chatId: item.chatId,
      ok: sendRes.ok,
      error: sendRes.error,
      blockedByUser: sendRes.blockedByUser,
    });

    notificationIds.push(item.notificationId);
    if (sendRes.ok) {
      sent++;
    } else {
      failed++;
    }

    if (i + 1 < deliverableItems.length) {
      const pause =
        lastArticleHash === item.contentHash
          ? PER_RECIPIENT_PAUSE_MS
          : BETWEEN_ARTICLES_PAUSE_MS;
      await sleep(pause);
    }
    lastArticleHash = item.contentHash;
  }

  const pendingRemaining = await notifCol.countDocuments({
    chatId: { $in: recipients },
    $or: [
      { status: "pending" },
      {
        status: "failed",
        attempts: { $lt: MAX_RETRY_ATTEMPTS },
      },
    ],
  });

  return {
    configured: true,
    activeSubscribers: recipients.length,
    sent,
    failed,
    pendingRemaining,
    duplicatesSkipped,
    notificationIds,
  };
}

export async function notifyHighImpactArticles(options?: {
  slugs?: string[];
  limit?: number;
  includeHistorical?: boolean;
  dryRun?: boolean;
}): Promise<{
  configured: boolean;
  activeSubscribers: number;
  eligible: number;
  queued: number;
  sent: number;
  pending: number;
  failed: number;
  duplicatesSkipped: number;
  notificationIds: string[];
}> {
  const queueRes = await enqueueEligibleTelegramNotifications({
    slugs: options?.slugs,
    includeHistorical: options?.includeHistorical,
    dryRun: options?.dryRun,
  });

  const deliveryRes = await deliverPendingTelegramNotifications({
    limit: options?.limit,
    dryRun: options?.dryRun,
  });

  return {
    configured: deliveryRes.configured,
    activeSubscribers: queueRes.activeSubscribers,
    eligible: queueRes.eligibleArticles,
    queued: queueRes.newlyQueued,
    sent: deliveryRes.sent,
    pending: options?.dryRun
      ? queueRes.pendingTotal + queueRes.newlyQueued
      : deliveryRes.pendingRemaining,
    failed: deliveryRes.failed,
    duplicatesSkipped:
      queueRes.duplicatesSkipped + deliveryRes.duplicatesSkipped,
    notificationIds: deliveryRes.notificationIds,
  };
}

export async function getTelegramStatusSummary(
  checkLiveBot = false
): Promise<TelegramStatusSummary> {
  const cfg = getTelegramConfigStatus();

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);

    const notifCol = db.collection<TelegramNotificationDocument>(
      COLLECTIONS.TELEGRAM_NOTIFICATIONS
    );
    const articlesCol = db.collection<CollectedNewsDocument>(
      COLLECTIONS.NEWS_ARTICLES
    );

    const [
      botHealth,
      subscriberCounts,
      activeBroadcastIds,
      totalSent,
      totalPendingQueued,
      totalFailed,
      totalSkipped,
      eligibleDocs,
      sentDocs,
      recent,
    ] = await Promise.all([
      checkLiveBot
        ? checkTelegramBotHealth()
        : Promise.resolve({
            botConfigured: cfg.botConfigured,
            chatConfigured: cfg.chatConfigured,
            channelConfigured: cfg.channelConfigured,
            connected: cfg.botConfigured,
            botUsername: null,
          }),
      getSubscriberCounts(),
      getActiveBroadcastChatIds(),
      notifCol.countDocuments({ status: "sent" }),
      notifCol.countDocuments({ status: "pending" }),
      notifCol.countDocuments({ status: "failed" }),
      notifCol.countDocuments({ status: "skipped_unconfigured" }),
      articlesCol
        .find(
          {
            isNcrRelevant: { $ne: false },
            relevanceScore: { $gt: 0 },
            collectionOrigin: { $ne: "historical_backfill" },
          },
          { projection: { contentHash: 1 } }
        )
        .toArray(),
      notifCol
        .find(
          {
            status: "sent",
            notificationType: { $in: ["ncr_news_alert", "high_impact_alert"] },
          },
          { projection: { contentHash: 1, chatId: 1 } }
        )
        .toArray(),
      notifCol
        .find({}, { projection: { _id: 0, chatId: 0 } })
        .sort({ createdAt: -1 })
        .limit(8)
        .toArray(),
    ]);

    const sentByHash = new Map<string, Set<string>>();
    for (const d of sentDocs) {
      if (!sentByHash.has(d.contentHash)) {
        sentByHash.set(d.contentHash, new Set());
      }
      if (d.chatId) {
        sentByHash.get(d.contentHash)!.add(d.chatId);
      }
    }

    const pendingArticlesCount = eligibleDocs.filter((d) => {
      const sentSet = sentByHash.get(d.contentHash);
      if (activeBroadcastIds.length === 0) {
        return !sentSet || sentSet.size === 0;
      }
      if (!sentSet) return true;
      return activeBroadcastIds.some((cid) => !sentSet.has(cid));
    }).length;

    const totalPending = Math.max(totalPendingQueued, pendingArticlesCount);
    const connected = checkLiveBot
      ? botHealth.connected
      : cfg.botConfigured &&
        (cfg.chatConfigured ||
          cfg.channelConfigured ||
          subscriberCounts.activeSubscribers > 0);

    return {
      botConfigured: cfg.botConfigured,
      chatConfigured: cfg.chatConfigured,
      channelConfigured: cfg.channelConfigured,
      webhookSecretConfigured: cfg.webhookSecretConfigured,
      connected,
      botUsername: botHealth.botUsername,
      stats: {
        totalSubscribers: subscriberCounts.totalSubscribers,
        activeSubscribers: subscriberCounts.activeSubscribers,
        totalSent,
        totalPending,
        totalFailed,
        totalSkipped,
        totalDuplicateSkipped: 0,
        eligibleHighImpact: eligibleDocs.length,
        pendingHighImpact: pendingArticlesCount,
      },
      recentNotifications: recent.map((n) => ({
        notificationId: n.notificationId,
        articleSlug: n.articleSlug,
        headline: n.headline,
        location: n.location,
        category: n.category,
        impactScore: n.impactScore,
        impactDirection: n.impactDirection,
        status: n.status,
        createdAtIso: n.createdAtIso,
      })),
    };
  } catch {
    return {
      botConfigured: cfg.botConfigured,
      chatConfigured: cfg.chatConfigured,
      channelConfigured: cfg.channelConfigured,
      webhookSecretConfigured: cfg.webhookSecretConfigured,
      connected: false,
      botUsername: null,
      stats: {
        totalSubscribers: 0,
        activeSubscribers: 0,
        totalSent: 0,
        totalPending: 0,
        totalFailed: 0,
        totalSkipped: 0,
        totalDuplicateSkipped: 0,
        eligibleHighImpact: 0,
        pendingHighImpact: 0,
      },
      recentNotifications: [],
    };
  }
}

export function getIstClockParts(date = new Date()): {
  dateKey: string;
  hour: number;
  minute: number;
  istFormatted: string;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const getPart = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const rawHour = Number(getPart("hour"));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(getPart("minute"));
  const dateKey = `${year}-${month}-${day}`;
  const istFormatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return { dateKey, hour, minute, istFormatted: `${istFormatted} IST` };
}

export function isWithinDailyDigestIstWindow(
  ist: { hour: number; minute: number }
): boolean {
  // Target 9:00 PM IST (21:00-21:59 IST, allowing minor 5-min pre-hour cron jitter 20:55-20:59)
  return ist.hour === 21 || (ist.hour === 20 && ist.minute >= 55);
}

const DIGEST_CATEGORY_GROUPS: {
  label: string;
  match: (doc: CollectedNewsDocument) => boolean;
}[] = [
  {
    label: "🏗 Project Launches",
    match: (d) =>
      (d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory) ===
      "New Projects & Launches",
  },
  {
    label: "🏢 Builder Activity",
    match: (d) =>
      (d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory) ===
      "Builders & Developers",
  },
  {
    label: "⚖️ RERA & Legal Updates",
    match: (d) =>
      (d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory) ===
      "RERA & Legal",
  },
  {
    label: "🏛 Government Policy & Authorities",
    match: (d) => {
      const cat = d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory;
      return cat === "Government & Policy" || cat === "Authority & Civic Updates";
    },
  },
  {
    label: "🚇 Infrastructure & Transport",
    match: (d) =>
      (d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory) ===
      "Infrastructure & Transport",
  },
  {
    label: "🗺 Land & Urban Development",
    match: (d) =>
      (d.aiAnalysis?.intelligenceCategory ?? d.intelligenceCategory) ===
      "Land & Urban Development",
  },
  {
    label: "📈 Property Market & Finance",
    match: () => true,
  },
];

export function formatWindowDailyDigestTelegramMessage(params: {
  digestDateKey: string;
  windowStartIso: string;
  windowEndIso: string;
  articles: CollectedNewsDocument[];
}): {
  text: string;
  noNewNewsFallback: boolean;
  categoriesIncluded: string[];
  locationsIncluded: string[];
} {
  const startLabel = getIstClockParts(new Date(params.windowStartIso)).istFormatted;
  const endLabel = getIstClockParts(new Date(params.windowEndIso)).istFormatted;

  if (params.articles.length === 0) {
    const emptyMsg = [
      `📊 <b>NCR REALTY NEWS — 9:00 PM IST DAILY DIGEST</b>`,
      `📅 <i>Date: ${escapeTelegramHtml(params.digestDateKey)} • Window: ${escapeTelegramHtml(startLabel)} to ${escapeTelegramHtml(endLabel)}</i>`,
      ``,
      `ℹ️ <b>No new eligible Delhi NCR real-estate articles were recorded during this digest window.</b>`,
      `All live project, RERA, authority, infrastructure, and market monitors remain active.`,
    ].join("\n");

    return {
      text: emptyMsg,
      noNewNewsFallback: true,
      categoriesIncluded: [],
      locationsIncluded: [],
    };
  }

  const assignedSlugs = new Set<string>();
  const categoriesIncluded: string[] = [];
  const locationsSet = new Set<string>();

  const lines: string[] = [
    `📊 <b>NCR REALTY NEWS — 9:00 PM IST DAILY DIGEST</b>`,
    `📅 <i>Date: ${escapeTelegramHtml(params.digestDateKey)} • Window: ${escapeTelegramHtml(startLabel)} to ${escapeTelegramHtml(endLabel)}</i>`,
    `🗞 <b>Updates Covered:</b> ${params.articles.length} verified NCR report(s)`,
  ];

  const footerLines = [
    ``,
    `🔗 <i>Previously digested items are omitted unless updated. Verify official project/RERA notices via linked primary sources.</i>`,
  ];
  const footerLen = footerLines.join("\n").length + 60;
  let currentLen = lines.join("\n").length;
  let omittedCount = 0;

  for (const group of DIGEST_CATEGORY_GROUPS) {
    const bucket = params.articles.filter((doc) => {
      if (assignedSlugs.has(doc.slug)) return false;
      return group.match(doc);
    });
    if (bucket.length === 0) continue;

    // Group items inside each category by primary NCR location cleanly
    const byLoc = new Map<string, CollectedNewsDocument[]>();
    for (const doc of bucket) {
      assignedSlugs.add(doc.slug);
      const loc = doc.aiAnalysis?.affectedLocations?.[0] ?? doc.location;
      locationsSet.add(loc);
      const arr = byLoc.get(loc) ?? [];
      arr.push(doc);
      byLoc.set(loc, arr);
    }

    const candidateLines: string[] = [];
    for (const [loc, locDocs] of byLoc.entries()) {
      for (const doc of locDocs.slice(0, 2)) {
        const ai = doc.aiStatus === "completed" ? doc.aiAnalysis : null;
        const headline = clipText(ai?.englishHeadline || doc.originalHeadline, 100);
        const pubTime = formatPublishedDateTime(
          doc.publishedAtIso,
          "en",
          doc.publishedTimeAvailable ?? true,
          doc.dateKey
        );
        candidateLines.push(
          `• <b>[${escapeTelegramHtml(loc)}]</b> <a href="${escapeTelegramHtml(doc.originalUrl)}">${escapeTelegramHtml(headline)}</a> — <i>${escapeTelegramHtml(doc.publisher)} (${escapeTelegramHtml(pubTime)})</i>`
        );
      }
    }

    const headerLine = `\n<b>${group.label}</b>`;
    if (currentLen + headerLine.length + footerLen >= TELEGRAM_SAFE_TEXT_MAX) {
      omittedCount += candidateLines.length;
      continue;
    }

    const addedForGroup: string[] = [``, `<b>${group.label}</b>`];
    let groupLen = headerLine.length + 1;
    let addedBullet = false;

    for (const bLine of candidateLines) {
      if (currentLen + groupLen + bLine.length + 1 + footerLen <= TELEGRAM_SAFE_TEXT_MAX) {
        addedForGroup.push(bLine);
        groupLen += bLine.length + 1;
        addedBullet = true;
      } else {
        omittedCount++;
      }
    }

    if (addedBullet) {
      categoriesIncluded.push(group.label);
      lines.push(...addedForGroup);
      currentLen += groupLen;
    }
  }

  if (omittedCount > 0) {
    lines.push(``, `<i>+${omittedCount} additional NCR report(s) available on the dashboard.</i>`);
  }
  lines.push(...footerLines);

  const text = lines.join("\n");

  return {
    text,
    noNewNewsFallback: false,
    categoriesIncluded,
    locationsIncluded: Array.from(locationsSet),
  };
}

export function formatDailyBriefingTelegramMessage(
  report: IntelligenceReportDocument
): string {
  const topGov = report.sections.governmentAnnouncements.slice(0, 2);
  const topInfra = report.sections.infrastructure.slice(0, 2);
  const topProj = report.sections.newProjects.slice(0, 2);
  const topMarket = report.sections.marketDevelopments.slice(0, 2);

  const lines: string[] = [
    `📊 <b>NCR REALTY NEWS — DAILY INTELLIGENCE BRIEFING</b>`,
    `📅 <i>Window: ${escapeTelegramHtml(report.windowStartDate)} to ${escapeTelegramHtml(report.windowEndDate)}</i>`,
    ``,
    `${escapeTelegramHtml(report.executiveSummaryEn)}`,
  ];

  const appendBlock = (title: string, items: typeof topGov) => {
    if (items.length === 0) return;
    lines.push(``, `<b>${title}</b>`);
    for (const item of items) {
      const badge = item.statusBadge ? ` [${escapeTelegramHtml(item.statusBadge)}]` : "";
      lines.push(
        `• <b>${escapeTelegramHtml(item.location)}${badge}:</b> <a href="${escapeTelegramHtml(item.originalUrl)}">${escapeTelegramHtml(clipText(item.headline, 120))}</a> <i>(${escapeTelegramHtml(item.publisher)})</i>`
      );
    }
  };

  appendBlock("🏛 Government & Policy", topGov);
  appendBlock("🚇 Infrastructure & Transport", topInfra);
  appendBlock("🏗 Projects & Builders", topProj);
  appendBlock("📈 Property Market & Finance", topMarket);

  if (report.risksAndOpportunitiesEn.length > 0) {
    lines.push(
      ``,
      `⚖️ <b>Key Signal:</b> ${escapeTelegramHtml(clipText(report.risksAndOpportunitiesEn[0], 220))}`
    );
  }

  lines.push(``, `<i>${escapeTelegramHtml(clipText(report.caveatEn, 180))}</i>`);
  const text = lines.join("\n");
  return text.length > TELEGRAM_SAFE_TEXT_MAX
    ? `${text.slice(0, TELEGRAM_SAFE_TEXT_MAX - 20)}...`
    : text;
}

export interface SendDailyDigestResult {
  configured: boolean;
  autoEnabled: boolean;
  digestDateKey: string;
  windowStartIso: string;
  windowEndIso: string;
  status: TelegramDigestRunDocument["status"];
  articlesConsidered: number;
  articlesIncluded: number;
  alreadyCoveredExcluded: number;
  noNewNewsFallback: boolean;
  categoriesIncluded: string[];
  locationsIncluded: string[];
  recipients: number;
  sent: number;
  duplicatesSkipped: number;
  failed: number;
  messagePreview?: string;
}

export async function getDailyDigestHistory(
  limit = 10
): Promise<TelegramDigestRunDocument[]> {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    return db
      .collection<TelegramDigestRunDocument>(COLLECTIONS.TELEGRAM_DIGEST_RUNS)
      .find({}, { projection: { _id: 0 } })
      .sort({ executedAtIso: -1 })
      .limit(limit)
      .toArray();
  } catch {
    return [];
  }
}

export async function sendDailyTelegramSummary(options?: {
  force?: boolean;
  dryRun?: boolean;
  nowOverride?: Date;
}): Promise<SendDailyDigestResult> {
  const cfg = getTelegramConfigStatus();
  const autoEnabled = process.env.TELEGRAM_AUTO_DAILY_DIGEST === "true";
  const now = options?.nowOverride ?? new Date();
  const ist = getIstClockParts(now);
  const digestDateKey = ist.dateKey;
  const fallbackStartIso = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const windowEndIso = now.toISOString();

  if (!autoEnabled && !options?.force && !options?.dryRun) {
    return {
      configured: cfg.botConfigured,
      autoEnabled,
      digestDateKey,
      windowStartIso: fallbackStartIso,
      windowEndIso,
      status: "skipped_disabled",
      articlesConsidered: 0,
      articlesIncluded: 0,
      alreadyCoveredExcluded: 0,
      noNewNewsFallback: false,
      categoriesIncluded: [],
      locationsIncluded: [],
      recipients: 0,
      sent: 0,
      duplicatesSkipped: 0,
      failed: 0,
    };
  }

  if (!options?.force && !options?.dryRun && !isWithinDailyDigestIstWindow(ist)) {
    return {
      configured: cfg.botConfigured,
      autoEnabled,
      digestDateKey,
      windowStartIso: fallbackStartIso,
      windowEndIso,
      status: "skipped_outside_window",
      articlesConsidered: 0,
      articlesIncluded: 0,
      alreadyCoveredExcluded: 0,
      noNewNewsFallback: false,
      categoriesIncluded: [],
      locationsIncluded: [],
      recipients: 0,
      sent: 0,
      duplicatesSkipped: 0,
      failed: 0,
    };
  }

  const runDigest = async (): Promise<SendDailyDigestResult> => {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const digestRunsCol = db.collection<TelegramDigestRunDocument>(
      COLLECTIONS.TELEGRAM_DIGEST_RUNS
    );
    const notifCol = db.collection<TelegramNotificationDocument>(
      COLLECTIONS.TELEGRAM_NOTIFICATIONS
    );
    const articlesCol = db.collection<CollectedNewsDocument>(
      COLLECTIONS.NEWS_ARTICLES
    );

    const existingToday = await digestRunsCol.findOne({ digestDateKey });
    if (existingToday?.status === "sent" && !options?.force) {
      return {
        configured: cfg.botConfigured,
        autoEnabled,
        digestDateKey,
        windowStartIso: existingToday.windowStartIso,
        windowEndIso: existingToday.windowEndIso,
        status: "skipped_already_sent",
        articlesConsidered: existingToday.articlesConsidered,
        articlesIncluded: existingToday.articlesIncluded,
        alreadyCoveredExcluded: existingToday.alreadyCoveredExcluded,
        noNewNewsFallback: existingToday.noNewNewsFallback,
        categoriesIncluded: existingToday.categoriesIncluded,
        locationsIncluded: existingToday.locationsIncluded,
        recipients: existingToday.recipients,
        sent: 0,
        duplicatesSkipped: 1,
        failed: 0,
      };
    }

    // Determine exact previous digest boundary & avoid repeating stories included in recent digests
    const previousSentRuns = await digestRunsCol
      .find({ status: "sent", digestDateKey: { $ne: digestDateKey } })
      .sort({ executedAtIso: -1 })
      .limit(2)
      .toArray();

    const previousDigest = previousSentRuns[0] ?? null;
    const windowStart = previousDigest
      ? new Date(previousDigest.windowEndIso)
      : new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const windowStartIso = windowStart.toISOString();

    const previouslyIncludedHashes = new Set<string>(
      previousSentRuns.flatMap((r) => r.includedContentHashes ?? [])
    );

    // Query live-collected qualifying articles within the digest window (never historical_backfill)
    const windowCandidates = await articlesCol
      .find({
        isNcrRelevant: { $ne: false },
        relevanceScore: { $gt: 0 },
        collectionOrigin: { $ne: "historical_backfill" },
        $or: [
          { collectedAt: { $gt: windowStart, $lte: now } },
          { aiProcessedAt: { $gt: windowStart, $lte: now } },
        ],
      })
      .sort({ relevanceScore: -1, publishedAt: -1, collectedAt: -1 })
      .limit(80)
      .toArray();

    let alreadyCoveredExcluded = 0;
    const includedArticles = windowCandidates.filter((doc) => {
      if (!previouslyIncludedHashes.has(doc.contentHash)) return true;
      // Allow re-inclusion only if AI enrichment completed newly during this window
      const updatedInWindow =
        doc.aiProcessedAt &&
        doc.aiProcessedAt.getTime() > windowStart.getTime() &&
        doc.collectedAt &&
        doc.collectedAt.getTime() <= windowStart.getTime();
      if (updatedInWindow) return true;
      alreadyCoveredExcluded++;
      return false;
    });

    const formatted = formatWindowDailyDigestTelegramMessage({
      digestDateKey,
      windowStartIso,
      windowEndIso,
      articles: includedArticles,
    });

    const recipients = await getActiveBroadcastChatIds();
    if (options?.dryRun) {
      return {
        configured: cfg.botConfigured && recipients.length > 0,
        autoEnabled,
        digestDateKey,
        windowStartIso,
        windowEndIso,
        status: "dry_run",
        articlesConsidered: windowCandidates.length,
        articlesIncluded: includedArticles.length,
        alreadyCoveredExcluded,
        noNewNewsFallback: formatted.noNewNewsFallback,
        categoriesIncluded: formatted.categoriesIncluded,
        locationsIncluded: formatted.locationsIncluded,
        recipients: recipients.length,
        sent: 0,
        duplicatesSkipped: 0,
        failed: 0,
        messagePreview: formatted.text,
      };
    }

    if (!cfg.botConfigured || recipients.length === 0) {
      return {
        configured: false,
        autoEnabled,
        digestDateKey,
        windowStartIso,
        windowEndIso,
        status: "failed",
        articlesConsidered: windowCandidates.length,
        articlesIncluded: includedArticles.length,
        alreadyCoveredExcluded,
        noNewNewsFallback: formatted.noNewNewsFallback,
        categoriesIncluded: formatted.categoriesIncluded,
        locationsIncluded: formatted.locationsIncluded,
        recipients: recipients.length,
        sent: 0,
        duplicatesSkipped: 0,
        failed: 0,
      };
    }

    const digestHash = `daily-digest-${digestDateKey}`;
    let sent = 0;
    let duplicatesSkipped = 0;
    let failed = 0;
    let lastError: string | null = null;

    for (const chatId of recipients) {
      const existingNotif = await notifCol.findOne({
        contentHash: digestHash,
        chatId,
        notificationType: "daily_digest",
        status: "sent",
      });
      if (existingNotif && !options?.force) {
        duplicatesSkipped++;
        continue;
      }

      const res = await sendTelegramMessage({
        chatId,
        text: formatted.text,
        disableWebPagePreview: true,
      });

      const msgTime = new Date();
      const notificationId = `tg-digest-${crypto
        .createHash("sha256")
        .update(`${digestHash}:${chatId}:${msgTime.getTime()}`)
        .digest("hex")
        .slice(0, 12)}`;

      await notifCol.updateOne(
        { contentHash: digestHash, chatId, notificationType: "daily_digest" },
        {
          $set: {
            notificationId,
            articleSlug: digestHash,
            canonicalUrl: `/ai-reports?period=daily`,
            headline: `NCR Realty News — 9:00 PM IST Daily Digest (${digestDateKey})`,
            location: "Delhi",
            category: "Top Developments",
            impactScore: 8.0,
            marketImpact: "High",
            impactDirection: "Neutral",
            originalUrl: `/ai-reports`,
            status: res.ok ? "sent" : "failed",
            telegramMessageId: res.messageId,
            error: res.error,
            updatedAt: msgTime,
          },
          $setOnInsert: {
            contentHash: digestHash,
            chatId,
            notificationType: "daily_digest",
            createdAt: msgTime,
            createdAtIso: msgTime.toISOString(),
          },
        },
        { upsert: true }
      );

      if (res.ok) {
        sent++;
      } else {
        failed++;
        lastError = res.error;
      }
      await sleep(PER_RECIPIENT_PAUSE_MS);
    }

    const finalStatus: TelegramDigestRunDocument["status"] =
      sent > 0 || duplicatesSkipped > 0 ? "sent" : "failed";

    const digestRunDoc: TelegramDigestRunDocument = {
      digestId: `digest-${digestDateKey}-${crypto.randomBytes(3).toString("hex")}`,
      digestDateKey,
      timezone: "Asia/Kolkata",
      scheduledIstTime: "21:00",
      windowStartIso,
      windowEndIso,
      status: finalStatus,
      articlesConsidered: windowCandidates.length,
      articlesIncluded: includedArticles.length,
      alreadyCoveredExcluded,
      noNewNewsFallback: formatted.noNewNewsFallback,
      includedContentHashes: includedArticles.map((d) => d.contentHash),
      categoriesIncluded: formatted.categoriesIncluded,
      locationsIncluded: formatted.locationsIncluded,
      recipients: recipients.length,
      sentCount: sent,
      failedCount: failed,
      error: lastError,
      executedAt: now,
      executedAtIso: windowEndIso,
    };

    await digestRunsCol.updateOne(
      { digestDateKey },
      { $set: digestRunDoc },
      { upsert: true }
    );

    // Also refresh daily IntelligenceReport snapshot safely when news exists
    await generateIntelligenceReport("daily", { forceRefresh: true }).catch(() => null);

    return {
      configured: true,
      autoEnabled,
      digestDateKey,
      windowStartIso,
      windowEndIso,
      status: finalStatus,
      articlesConsidered: windowCandidates.length,
      articlesIncluded: includedArticles.length,
      alreadyCoveredExcluded,
      noNewNewsFallback: formatted.noNewNewsFallback,
      categoriesIncluded: formatted.categoriesIncluded,
      locationsIncluded: formatted.locationsIncluded,
      recipients: recipients.length,
      sent,
      duplicatesSkipped,
      failed,
    };
  };

  if (options?.dryRun) {
    return runDigest();
  }

  const lockOwnerId = `digest-${digestDateKey}-${crypto.randomBytes(3).toString("hex")}`;
  try {
    return await withDigestLock(lockOwnerId, runDigest);
  } catch (err) {
    if (err instanceof PipelineLockError) {
      return {
        configured: cfg.botConfigured,
        autoEnabled,
        digestDateKey,
        windowStartIso: fallbackStartIso,
        windowEndIso,
        status: "skipped_already_sent",
        articlesConsidered: 0,
        articlesIncluded: 0,
        alreadyCoveredExcluded: 0,
        noNewNewsFallback: false,
        categoriesIncluded: [],
        locationsIncluded: [],
        recipients: 0,
        sent: 0,
        duplicatesSkipped: 1,
        failed: 0,
      };
    }
    throw err;
  }
}
