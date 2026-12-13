import { NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { syncSourceRegistry } from "@/lib/news/sources";
import { CollectionRunDocument } from "@/types/collector";

export async function GET() {
  await connection();

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    await syncSourceRegistry(db);

    const articlesCol = db.collection(COLLECTIONS.NEWS_ARTICLES);
    const sourcesCol = db.collection(COLLECTIONS.NEWS_SOURCES);
    const runsCol = db.collection<CollectionRunDocument>(
      COLLECTIONS.COLLECTION_RUNS
    );

    const [
      totalArticles,
      enabledSources,
      totalSources,
      recentRuns,
      byLocation,
      byCategory,
      liveDatedDocs,
    ] = await Promise.all([
      articlesCol.countDocuments(),
      sourcesCol.countDocuments({ enabled: true }),
      sourcesCol.countDocuments(),
      runsCol.find({}).sort({ startedAt: -1 }).limit(5).toArray(),
      articlesCol
        .aggregate<{ _id: string; count: number }>([
          { $group: { _id: "$location", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray(),
      articlesCol
        .aggregate<{ _id: string; count: number }>([
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray(),
      articlesCol
        .find(
          { collectionOrigin: { $ne: "historical_backfill" }, publishedAtIso: { $ne: null } },
          { projection: { _id: 0, publishedAtIso: 1, collectedAtIso: 1 } }
        )
        .toArray(),
    ]);

    const allLags = liveDatedDocs
      .map((d) =>
        Math.max(
          0,
          Math.round(
            ((Date.parse(String(d.collectedAtIso)) - Date.parse(String(d.publishedAtIso))) /
              3600000) *
              10
          ) / 10
        )
      )
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b);
    const recent7dLags = allLags.filter((h) => h <= 168);

    return NextResponse.json(
      {
        status: "ok",
        totalArticles,
        sources: {
          enabled: enabledSources,
          total: totalSources,
        },
        freshness: {
          datedLiveCount: allLags.length,
          recent7dCount: recent7dLags.length,
          medianLagAllLiveHours:
            allLags.length > 0 ? allLags[Math.floor(allLags.length / 2)] : null,
          medianLagRecent7dHours:
            recent7dLags.length > 0
              ? recent7dLags[Math.floor(recent7dLags.length / 2)]
              : null,
        },
        latestRun: recentRuns[0] ?? null,
        recentRuns,
        breakdown: {
          byLocation,
          byCategory,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        message: "Unable to load collection status.",
      },
      { status: 503 }
    );
  }
}
