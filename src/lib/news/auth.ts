import crypto from "crypto";
import { NextRequest } from "next/server";

function getConfiguredSecrets(): string[] {
  return [
    process.env.AI_PROCESSING_SECRET,
    process.env.COLLECTION_SECRET,
    process.env.CRON_SECRET,
  ]
    .filter((s): s is string => Boolean(s && s.trim().length > 0))
    .map((s) => s.trim());
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCollectionSecret(req: NextRequest): {
  authorized: boolean;
  configured: boolean;
} {
  const secrets = [process.env.COLLECTION_SECRET, process.env.CRON_SECRET]
    .filter((s): s is string => Boolean(s && s.trim().length > 0))
    .map((s) => s.trim());

  if (secrets.length === 0) {
    return { authorized: false, configured: false };
  }

  const headerSecret = req.headers.get("x-collection-secret") ?? "";
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerSecret = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const provided = (headerSecret || bearerSecret).trim();
  if (!provided) {
    return { authorized: false, configured: true };
  }

  const authorized = secrets.some((secret) => safeEqual(secret, provided));
  return {
    authorized,
    configured: true,
  };
}

export function verifyAiProcessingSecret(req: NextRequest): {
  authorized: boolean;
  configured: boolean;
} {
  const secrets = getConfiguredSecrets();
  if (secrets.length === 0) {
    return { authorized: false, configured: false };
  }

  const aiHeader = req.headers.get("x-ai-secret") ?? "";
  const collectionHeader = req.headers.get("x-collection-secret") ?? "";
  const authHeader = req.headers.get("authorization") ?? "";
  const bearerSecret = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const provided = (aiHeader || collectionHeader || bearerSecret).trim();
  if (!provided) {
    return { authorized: false, configured: true };
  }

  const authorized = secrets.some((secret) => safeEqual(secret, provided));
  return { authorized, configured: true };
}

export function verifyTelegramWebhook(req: NextRequest): {
  authorized: boolean;
  configured: boolean;
} {
  const expected =
    process.env.TELEGRAM_WEBHOOK_SECRET ||
    process.env.COLLECTION_SECRET ||
    process.env.CRON_SECRET ||
    "";

  if (!expected) {
    return { authorized: false, configured: false };
  }

  const tgHeader = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!tgHeader) {
    return { authorized: false, configured: true };
  }

  return {
    authorized: safeEqual(expected.trim(), tgHeader.trim()),
    configured: true,
  };
}

