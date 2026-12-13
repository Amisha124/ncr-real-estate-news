const TELEGRAM_API_BASE = "https://api.telegram.org";

export function getTelegramConfigStatus(): {
  botConfigured: boolean;
  chatConfigured: boolean;
  channelConfigured: boolean;
  webhookSecretConfigured: boolean;
} {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? "";
  const channelId = process.env.TELEGRAM_CHANNEL_ID?.trim() ?? "";
  const webhookSecret =
    process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ||
    process.env.COLLECTION_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    "";

  return {
    botConfigured: token.length > 0,
    chatConfigured: chatId.length > 0,
    channelConfigured: channelId.length > 0,
    webhookSecretConfigured: webhookSecret.length > 0,
  };
}

export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sanitizeTelegramError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "Telegram API request failed";
  return raw
    .replace(/\/bot[A-Za-z0-9:_-]+/gi, "/bot[REDACTED]")
    .replace(/[0-9]{6,12}:[A-Za-z0-9_-]{20,}/g, "[REDACTED]")
    .slice(0, 220);
}

export async function checkTelegramBotHealth(): Promise<{
  botConfigured: boolean;
  chatConfigured: boolean;
  channelConfigured: boolean;
  connected: boolean;
  botUsername: string | null;
}> {
  const status = getTelegramConfigStatus();
  if (!status.botConfigured) {
    return {
      botConfigured: false,
      chatConfigured: status.chatConfigured,
      channelConfigured: status.channelConfigured,
      connected: false,
      botUsername: null,
    };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN!.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/getMe`, {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        botConfigured: true,
        chatConfigured: status.chatConfigured,
        channelConfigured: status.channelConfigured,
        connected: false,
        botUsername: null,
      };
    }

    const data = (await res.json()) as {
      ok?: boolean;
      result?: { username?: string };
    };
    return {
      botConfigured: true,
      chatConfigured: status.chatConfigured,
      channelConfigured: status.channelConfigured,
      connected: Boolean(data.ok),
      botUsername: data.result?.username ?? null,
    };
  } catch {
    clearTimeout(timer);
    return {
      botConfigured: true,
      chatConfigured: status.chatConfigured,
      channelConfigured: status.channelConfigured,
      connected: false,
      botUsername: null,
    };
  }
}

export async function sendTelegramMessage(params: {
  text: string;
  chatId?: string | number;
  disableWebPagePreview?: boolean;
}): Promise<{
  ok: boolean;
  messageId: number | null;
  error: string | null;
  errorCode: number | null;
  retryAfterSec: number | null;
  blockedByUser: boolean;
}> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? "";
  const targetChatId =
    params.chatId !== undefined
      ? String(params.chatId).trim()
      : process.env.TELEGRAM_CHAT_ID?.trim() ?? "";

  if (!token || !targetChatId) {
    return {
      ok: false,
      messageId: null,
      error: "Telegram credentials (TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID) are not configured.",
      errorCode: null,
      retryAfterSec: null,
      blockedByUser: false,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendMessage`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: targetChatId,
        text: params.text,
        parse_mode: "HTML",
        disable_web_page_preview: params.disableWebPagePreview ?? false,
      }),
      cache: "no-store",
    });
    clearTimeout(timer);

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id?: number };
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
    } | null;

    if (!res.ok || !json?.ok) {
      const errorCode = json?.error_code ?? (res.status || null);
      const description = json?.description || `Telegram HTTP ${res.status}`;
      const retryAfterSec =
        typeof json?.parameters?.retry_after === "number"
          ? json.parameters.retry_after
          : null;
      const blockedByUser =
        errorCode === 403 ||
        /blocked|deactivated|kicked|user is deactivated|chat not found/i.test(
          description
        );

      return {
        ok: false,
        messageId: null,
        error: sanitizeTelegramError(new Error(description)),
        errorCode,
        retryAfterSec,
        blockedByUser,
      };
    }

    return {
      ok: true,
      messageId: json.result?.message_id ?? null,
      error: null,
      errorCode: null,
      retryAfterSec: null,
      blockedByUser: false,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      ok: false,
      messageId: null,
      error: sanitizeTelegramError(err),
      errorCode: null,
      retryAfterSec: null,
      blockedByUser: false,
    };
  }
}
