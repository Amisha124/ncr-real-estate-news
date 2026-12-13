import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { GovernmentAnnouncementsPanel } from "@/components/dashboard/GovernmentAnnouncementsPanel";
import { Landmark } from "lucide-react";

async function GovAnnouncementsLoader() {
  await connection();
  const { articles } = await queryNewsFromDbOrFallback({
    onlyGovernmentAnnouncements: true,
    limit: 60,
  });

  const approvedCount = articles.filter(
    (a) =>
      a.governmentAnnouncement?.implementationStatus === "Approved" ||
      a.governmentAnnouncement?.implementationStatus === "Officially Announced"
  ).length;
  const proposedCount = articles.filter(
    (a) =>
      a.governmentAnnouncement?.implementationStatus === "Proposed" ||
      a.governmentAnnouncement?.implementationStatus === "Under Consideration"
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#003B3B] text-[#E5AD45]">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              Government, Policy &amp; Regulatory Desk
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Official announcements from MoHUA, RBI, DDA, YEIDA, HSVP, GMDA, UP
              RERA, HRERA, &amp; courts — strictly distinguishing proposals from
              confirmed approvals
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-800/60">
            Approved / Official: {approvedCount}
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-700/60">
            Proposed / Review: {proposedCount}
          </span>
        </div>
      </div>

      <GovernmentAnnouncementsPanel
        articles={articles}
        limit={40}
        compact={false}
      />
    </div>
  );
}

export default function GovernmentAnnouncementsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading NCR government &amp; regulatory announcements...
        </div>
      }
    >
      <GovAnnouncementsLoader />
    </Suspense>
  );
}
