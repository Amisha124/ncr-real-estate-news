"use client";

import Link from "next/link";
import { BellRing, CheckCircle2, Send, AlertCircle } from "lucide-react";
import { TelegramStatusSummary } from "@/types/collector";

export function TelegramWidget({
  telegramSummary,
}: {
  telegramSummary: TelegramStatusSummary | null;
}) {
  if (!telegramSummary) return null;

  const hasRecipients =
    telegramSummary.chatConfigured ||
    telegramSummary.channelConfigured ||
    telegramSummary.stats.activeSubscribers > 0;
  const isConfigured = telegramSummary.botConfigured && hasRecipients;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-primary)]">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Telegram Alerts
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              NCR Realty News Bot Desk
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            isConfigured
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60"
              : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60"
          }`}
        >
          {isConfigured ? (
            <>
              <CheckCircle2 className="w-3 h-3" />
              <span>Connected</span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3 h-3" />
              <span>Not Configured</span>
            </>
          )}
        </span>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Subscribers
          </div>
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {telegramSummary.stats.totalSubscribers}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Active
          </div>
          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
            {telegramSummary.stats.activeSubscribers}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Sent
          </div>
          <div className="text-sm font-bold text-[var(--text-primary)]">
            {telegramSummary.stats.totalSent}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Failed
          </div>
          <div className="text-sm font-bold text-rose-700 dark:text-rose-300">
            {telegramSummary.stats.totalFailed}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Pending Queue
          </div>
          <div className="text-sm font-bold text-[#E5AD45]">
            {telegramSummary.stats.totalPending ??
              telegramSummary.stats.pendingHighImpact}
          </div>
        </div>
        <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
          <div className="text-[10px] font-semibold uppercase text-[var(--text-muted)]">
            Eligible
          </div>
          <div className="text-sm font-bold text-[var(--accent-primary)]">
            {telegramSummary.stats.eligibleHighImpact}
          </div>
        </div>
      </div>

      {/* Recent Notification History */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <BellRing className="w-3 h-3 text-[var(--accent-primary)]" />
          <span>Recent Alert History</span>
        </div>

        {telegramSummary.recentNotifications.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {isConfigured
              ? "No Telegram alerts dispatched yet. Newly collected NCR news automatically queues for delivery to active destinations."
              : telegramSummary.botConfigured
                ? "Bot token configured. Send /start to the bot on Telegram to register active subscribers."
                : "Configure TELEGRAM_BOT_TOKEN in .env.local to activate automatic Telegram broadcasts."}
          </p>
        ) : (
          <div className="space-y-2">
            {telegramSummary.recentNotifications.slice(0, 4).map((item) => (
              <Link
                key={item.notificationId}
                href={`/article/${item.articleSlug}`}
                className="block p-2.5 rounded-lg bg-[var(--bg-surface-alt)]/70 hover:bg-[var(--accent-soft)]/50 transition-colors"
              >
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <span className="font-bold text-[var(--accent-primary)]">
                    {item.location} • {item.impactScore.toFixed(1)}/10
                  </span>
                  <span
                    className={`font-semibold uppercase ${
                      item.status === "sent"
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[var(--text-primary)] line-clamp-2">
                  {item.headline}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Bot Commands Reference */}
      <div className="pt-2.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">
          Commands:
        </span>{" "}
        <code>/start</code>, <code>/stop</code>, <code>/latest</code>,{" "}
        <code>/more</code>, <code>/gurugram</code>, <code>/noida</code>,{" "}
        <code>/delhi</code>, <code>/topnews</code>, <code>/report</code>,{" "}
        <code>/help</code>
      </div>
    </div>
  );
}
