import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { TelegramSubscriberDocument } from "@/types/collector";

export async function subscribeTelegramChat(
  rawChatId: string | number,
  chatType = "private"
): Promise<{
  alreadyActive: boolean;
  wasPreviouslyInactive: boolean;
}> {
  const chatId = String(rawChatId).trim();
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const col = db.collection<TelegramSubscriberDocument>(
    COLLECTIONS.TELEGRAM_SUBSCRIBERS
  );
  const now = new Date();
  const nowIso = now.toISOString();

  const existing = await col.findOne({ chatId });
  const alreadyActive = existing?.status === "active";
  const wasPreviouslyInactive =
    existing !== null && existing.status !== "active";

  await col.updateOne(
    { chatId },
    {
      $set: {
        chatType: chatType || "private",
        status: "active",
        unsubscribedAt: null,
        unsubscribedAtIso: null,
        lastError: null,
        consecutiveFailures: 0,
        updatedAt: now,
        ...(alreadyActive
          ? {}
          : { subscribedAt: now, subscribedAtIso: nowIso }),
      },
      $setOnInsert: {
        chatId,
        lastDeliveryAt: null,
        lastDeliveryAtIso: null,
        deliveryCount: 0,
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return { alreadyActive, wasPreviouslyInactive };
}

export async function unsubscribeTelegramChat(
  rawChatId: string | number
): Promise<{
  wasSubscribed: boolean;
}> {
  const chatId = String(rawChatId).trim();
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const col = db.collection<TelegramSubscriberDocument>(
    COLLECTIONS.TELEGRAM_SUBSCRIBERS
  );
  const now = new Date();
  const nowIso = now.toISOString();

  const existing = await col.findOne({ chatId });
  const wasSubscribed = existing?.status === "active";

  await col.updateOne(
    { chatId },
    {
      $set: {
        status: "unsubscribed",
        unsubscribedAt: now,
        unsubscribedAtIso: nowIso,
        updatedAt: now,
      },
      $setOnInsert: {
        chatId,
        chatType: "private",
        subscribedAt: now,
        subscribedAtIso: nowIso,
        lastDeliveryAt: null,
        lastDeliveryAtIso: null,
        lastError: null,
        consecutiveFailures: 0,
        deliveryCount: 0,
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return { wasSubscribed };
}

export async function recordSubscriberDeliveryResult(params: {
  chatId: string;
  ok: boolean;
  error?: string | null;
  blockedByUser?: boolean;
}): Promise<void> {
  const db = await getDatabase();
  const col = db.collection<TelegramSubscriberDocument>(
    COLLECTIONS.TELEGRAM_SUBSCRIBERS
  );
  const now = new Date();
  const nowIso = now.toISOString();

  if (params.ok) {
    await col.updateOne(
      { chatId: params.chatId },
      {
        $set: {
          lastDeliveryAt: now,
          lastDeliveryAtIso: nowIso,
          lastError: null,
          consecutiveFailures: 0,
          updatedAt: now,
        },
        $inc: { deliveryCount: 1 },
      }
    );
    return;
  }

  await col.updateOne(
    { chatId: params.chatId },
    {
      $set: {
        ...(params.blockedByUser ? { status: "blocked" as const } : {}),
        lastError: params.error ?? "Delivery failed",
        updatedAt: now,
      },
      $inc: { consecutiveFailures: 1 },
    }
  );
}

export async function getActiveBroadcastChatIds(): Promise<string[]> {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const col = db.collection<TelegramSubscriberDocument>(
    COLLECTIONS.TELEGRAM_SUBSCRIBERS
  );

  const activeSubscribers = await col
    .find({ status: "active" }, { projection: { chatId: 1 } })
    .sort({ subscribedAt: 1 })
    .toArray();

  const recipientSet = new Set<string>(
    activeSubscribers.map((s) => s.chatId).filter(Boolean)
  );

  const extraDestinations = [
    process.env.TELEGRAM_CHAT_ID?.trim(),
    process.env.TELEGRAM_CHANNEL_ID?.trim(),
  ].filter((id): id is string => Boolean(id && id.length > 0));

  for (const destId of extraDestinations) {
    if (!recipientSet.has(destId)) {
      const destDoc = await col.findOne(
        { chatId: destId },
        { projection: { status: 1 } }
      );
      if (!destDoc || destDoc.status === "active") {
        recipientSet.add(destId);
      }
    }
  }

  return Array.from(recipientSet);
}

export async function getSubscriberCounts(): Promise<{
  totalSubscribers: number;
  activeSubscribers: number;
  unsubscribedCount: number;
  blockedCount: number;
}> {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const col = db.collection<TelegramSubscriberDocument>(
    COLLECTIONS.TELEGRAM_SUBSCRIBERS
  );

  const [totalSubscribers, activeSubscribers, unsubscribedCount, blockedCount] =
    await Promise.all([
      col.countDocuments({}),
      col.countDocuments({ status: "active" }),
      col.countDocuments({ status: "unsubscribed" }),
      col.countDocuments({ status: "blocked" }),
    ]);

  return {
    totalSubscribers,
    activeSubscribers,
    unsubscribedCount,
    blockedCount,
  };
}
