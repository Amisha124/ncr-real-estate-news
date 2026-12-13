import { NextRequest, NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import {
  auditAllBuildersMaster,
  auditAllProjectsEvidence,
  backfillAllIntelligenceCollections,
} from "@/lib/intelligence/persister";
import {
  filterMasterProjects,
  loadIntelligenceHubData,
} from "@/lib/intelligence/queries";

export async function GET(req: NextRequest) {
  await connection();
  const data = await loadIntelligenceHubData();
  const sp = req.nextUrl.searchParams;

  const filteredProjects = filterMasterProjects(data.projects, {
    city: sp.get("city") ?? undefined,
    sector: sp.get("sector") ?? undefined,
    builder: sp.get("builder") ?? undefined,
    propertyType: sp.get("propertyType") ?? undefined,
    status: sp.get("status") ?? undefined,
    reraStatus: sp.get("reraStatus") ?? undefined,
    verificationLabel: sp.get("verificationLabel") ?? undefined,
    startDate: sp.get("startDate") ?? undefined,
    endDate: sp.get("endDate") ?? undefined,
    q: sp.get("q") ?? undefined,
  });

  const cityFilter = sp.get("city");
  const qLower = (sp.get("q") ?? "").trim().toLowerCase();

  const filteredBuilders = data.builders.filter((b) => {
    if (
      cityFilter &&
      cityFilter !== "All" &&
      !b.activeLocations.includes(cityFilter as never)
    ) {
      return false;
    }
    if (qLower) {
      const hay = `${b.builderName} ${b.parentCompany ?? ""} ${b.projectNames.join(" ")} ${b.activeLocations.join(" ")}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  return NextResponse.json(
    {
      status: data.connected ? "ok" : "unavailable",
      counts: {
        projects: filteredProjects.length,
        totalProjectsInDb: data.projects.length,
        builders: filteredBuilders.length,
        totalBuildersInDb: data.builders.length,
        authorities: data.authorities.length,
        landDevelopments: data.landDevelopments.length,
        infrastructure: data.infrastructure.length,
        marketIntelligence: data.marketIntelligence.length,
        events: data.events.length,
        directNcrEvents: data.events.filter(
          (e) => e.ncrClassification === "Direct NCR News"
        ).length,
        ncrImpactEvents: data.events.filter(
          (e) => e.ncrClassification === "NCR Impact News"
        ).length,
      },
      ...data,
      projects: filteredProjects,
      builders: filteredBuilders,
      timestamp: new Date().toISOString(),
    },
    { status: data.connected ? 200 : 503 }
  );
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
      { status: "error", message: "Unauthorized intelligence sync request." },
      { status: 401 }
    );
  }

  try {
    let pruneInvalidArtifacts = false;
    let auditOnly = false;
    let repairBuilderLinks = false;
    try {
      const body = (await req.json()) as {
        pruneInvalidArtifacts?: boolean;
        auditOnly?: boolean;
        repairBuilderLinks?: boolean;
      };
      if (typeof body?.pruneInvalidArtifacts === "boolean") {
        pruneInvalidArtifacts = body.pruneInvalidArtifacts;
      }
      if (typeof body?.auditOnly === "boolean") {
        auditOnly = body.auditOnly;
      }
      if (typeof body?.repairBuilderLinks === "boolean") {
        repairBuilderLinks = body.repairBuilderLinks;
      }
    } catch {
      // optional JSON body
    }

    const db = await getDatabase();
    if (auditOnly) {
      const [evidenceAudit, builderAudit] = await Promise.all([
        auditAllProjectsEvidence(db),
        auditAllBuildersMaster(db, { repairMissingLinks: repairBuilderLinks }),
      ]);
      return NextResponse.json(
        {
          status: "ok",
          evidenceAudit,
          builderAudit,
          timestamp: new Date().toISOString(),
        },
        { status: 200 }
      );
    }

    const res = await backfillAllIntelligenceCollections(db, {
      pruneInvalidArtifacts,
    });
    const [evidenceAudit, builderAudit] = await Promise.all([
      auditAllProjectsEvidence(db),
      auditAllBuildersMaster(db, { repairMissingLinks: repairBuilderLinks }),
    ]);
    return NextResponse.json(
      {
        status: "ok",
        ...res,
        evidenceAudit,
        builderAudit,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { status: "error", message: "Failed to synchronize intelligence collections." },
      { status: 500 }
    );
  }
}
