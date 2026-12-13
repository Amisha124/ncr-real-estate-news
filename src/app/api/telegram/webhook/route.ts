import { NextRequest, NextResponse, connection } from "next/server";
import { verifyTelegramWebhook } from "@/lib/news/auth";
import {
  getTelegramConfigStatus,
  sendTelegramMessage,
} from "@/lib/telegram/client";
import { handleTelegramCommand } from "@/lib/telegram/commands";

interface TelegramUpdatePayload {
  update_id?: number;
  message?: {
    message_id?: number;
    text?: string;
    chat?: {
      id?: number | string;
      type?: string;
    };
  };
}

export async function POST(req: NextRequest) {
  await connection();

  const auth = verifyTelegramWebhook(req);
  if (!auth.configured) {
    return NextResponse.json(
      {
        status: "error",
        message: "Webhook verification secret is not configured.",
      },
      { status: 503 }
    );
  }

  if (!auth.authorized) {
    return NextResponse.json(
      {
        status: "error",
        message: "Invalid Telegram webhook secret token.",
      },
      { status: 401 }
    );
  }

  let update: TelegramUpdatePayload;
  try {
    update = (await req.json()) as TelegramUpdatePayload;
  } catch {
    return NextResponse.json(
      { status: "error", message: "Invalid webhook JSON payload." },
      { status: 400 }
    );
  }

  const text = update?.message?.text?.trim();
  const chatId = update?.message?.chat?.id;

  if (!text || chatId === undefined || chatId === null) {
    return NextResponse.json(
      { ok: true, ignored: true, reason: "No text message or chat ID present." },
      { status: 200 }
    );
  }

  const { command, replyText } = await handleTelegramCommand(text, {
    chatId,
    chatType: update?.message?.chat?.type,
  });
  const cfg = getTelegramConfigStatus();

  if (!cfg.botConfigured) {
    return NextResponse.json(
      {
        ok: true,
        delivered: false,
        reason: "TELEGRAM_BOT_TOKEN is not configured.",
        command,
        replyPreview: replyText,
      },
      { status: 200 }
    );
  }

  const sendResult = await sendTelegramMessage({
    chatId,
    text: replyText,
    disableWebPagePreview: true,
  });

  return NextResponse.json(
    {
      ok: true,
      delivered: sendResult.ok,
      command,
      messageId: sendResult.messageId,
      error: sendResult.error,
    },
    { status: 200 }
  );
}
