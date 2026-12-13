import { NextRequest, NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyAiProcessingSecret } from "@/lib/news/auth";
import {
  getDiscoveryCheckpoints,
  runControlledMasterDiscovery,
} from "@/lib/intelligence/discovery";
import { DISCOVERY_SOURCE_INVENTORY } from "@/lib/intelligence/discoverySources";
import { NCR_LOCATIONS, NcrLocation } from "@/types/news";

export const maxDuration = 300;

export async function GET() {
  await connection();

  const enabledCount = DISCOVERY_SOURCE_INVENTORY.filter((s) => s.enabled).length;
  const restrictedCount = DISCOVERY_SOURCE_INVENTORY.filter((s) => !s.enabled).length;

  let checkpoints = [] as Awaited<ReturnType<typeof getDiscoveryCheckpoints>>;
  try {
    const db = await getDatabase();
    checkpoints = await getDiscoveryCheckpoints(db);
  } catch {
    checkpoints = [];
  }

  return NextResponse.json({
    status: "ok",
    summary: {
      totalConfiguredSources: DISCOVERY_SOURCE_INVENTORY.length,
      enabledSources: enabledCount,
      restrictedOrUnavailableSources: restrictedCount,
      supportedModes: ["builder_sitemap", "publication_rss", "all"],
      telegramAlertsTriggered: 0,
      robotsRespected: true,
    },
    checkpoints,
    sourceInventory: DISCOVERY_SOURCE_INVENTORY,
    timestamp: new Date().toISOString(),
  });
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
      { status: "error", message: "Unauthorized discovery request." },
      { status: 401 }
    );
  }

  try {
    let body: {
      mode?: "builder_sitemap" | "publication_rss" | "all";
      sourceIds?: string[];
      developers?: string[];
      cities?: string[];
      page?: number;
      pageSize?: number;
      resume?: boolean;
      forceRevisit?: boolean;
      prioritizeUnderrepresented?: boolean;
      dryRun?: boolean;
    } = {};

    try {
      body = (await req.json()) as typeof body;
    } catch {
      body = {};
    }

    const mode =
      body.mode === "builder_sitemap" ||
      body.mode === "publication_rss" ||
      body.mode === "all"
        ? body.mode
        : "builder_sitemap";

    const validCities = Array.isArray(body.cities)
      ? body.cities.filter((c): c is NcrLocation =>
          (NCR_LOCATIONS as readonly string[]).includes(c)
        )
      : undefined;

    const db = await getDatabase();
    const result = await runControlledMasterDiscovery(db, {
      mode,
      sourceIds: Array.isArray(body.sourceIds) ? body.sourceIds : undefined,
      developers: Array.isArray(body.developers) ? body.developers : undefined,
      cities: validCities && validCities.length > 0 ? validCities : undefined,
      page: typeof body.page === "number" ? body.page : undefined,
      pageSize: typeof body.pageSize === "number" ? body.pageSize : 12,
      resume: Boolean(body.resume),
      forceRevisit: Boolean(body.forceRevisit),
      prioritizeUnderrepresented: Boolean(body.prioritizeUnderrepresented),
      dryRun: Boolean(body.dryRun),
    });

    return NextResponse.json({
      status: "ok",
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "Discovery batch failed",
      },
      { status: 500 }
    );
  }
}
