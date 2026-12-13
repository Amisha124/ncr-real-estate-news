import { Suspense } from "react";
import { connection } from "next/server";
import { loadIntelligenceHubData } from "@/lib/intelligence/queries";
import { IntelligenceHubClient } from "@/components/intelligence/IntelligenceHubClient";

async function IntelligenceHubLoader() {
  await connection();
  const data = await loadIntelligenceHubData();

  return (
    <IntelligenceHubClient
      connected={data.connected}
      projects={data.projects}
      builders={data.builders}
      authorities={data.authorities}
      landDevelopments={data.landDevelopments}
      infrastructure={data.infrastructure}
      marketIntelligence={data.marketIntelligence}
      events={data.events}
      recentArticles={data.recentArticles}
      coverage={data.coverage}
      evidenceAudit={data.evidenceAudit}
      builderAudit={data.builderAudit}
      checkpoints={data.checkpoints}
    />
  );
}

export default function IntelligencePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading NCR Realty Intelligence Hub...
        </div>
      }
    >
      <IntelligenceHubLoader />
    </Suspense>
  );
}
