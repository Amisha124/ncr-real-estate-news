import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { CollectionRunDocument } from "@/types/collector";
import { NCR_LOCATIONS } from "@/types/news";

export interface DashboardMetrics {
  dbConnected: boolean;
  stats: {
    totalNewsArchive: number;
    activeNewsSources: number;
    newLast24Hours: number;
    ncrLocationsCovered: number;
  };
  recentCollection: {
    lastCollectionIso: string | null;
    articlesCollected: number | null;
    successfulSources: number | null;
    failedSources: number | null;
    totalSourcesAttempted: number | null;
    nextScheduledCollection: string | null; // null when Phase 5 scheduling is not configured
  };
  marketSnapshot: {
    avgPropertyPrice: string | null;
    homeLoanRate: string | null;
    newProjectLaunches: string | null;
    rentalIndicator: string | null;
  };
  priceTrend: {
    label: string;
    dateKey: string;
    avgPriceSqFt: number;
  }[];
}

export async function getRealDashboardMetrics(): Promise<DashboardMetrics> {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);

    const articlesCol = db.collection(COLLECTIONS.NEWS_ARTICLES);
    const sourcesCol = db.collection(COLLECTIONS.NEWS_SOURCES);
    const runsCol = db.collection<CollectionRunDocument>(
      COLLECTIONS.COLLECTION_RUNS
    );

    const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      totalNewsArchive,
      activeNewsSources,
      newLast24Hours,
      latestRun,
      snapshotDoc,
      trendDocs,
    ] = await Promise.all([
      articlesCol.countDocuments({ isNcrRelevant: { $ne: false } }),
      sourcesCol.countDocuments({ enabled: true }),
      articlesCol.countDocuments({
        isNcrRelevant: { $ne: false },
        publishedAt: { $gte: cutoff24h },
      }),
      runsCol.find({}).sort({ startedAt: -1 }).limit(1).toArray(),
      db
        .collection<{
          avgPropertyPrice?: string;
          homeLoanRate?: string;
          newProjectLaunches?: string;
          rentalIndicator?: string;
        }>("market_metrics")
        .findOne({}, { sort: { updatedAt: -1 } })
        .catch(() => null),
      db
        .collection<{
          label: string;
          dateKey: string;
          avgPriceSqFt: number;
        }>("price_trends")
        .find({}, { projection: { _id: 0 } })
        .sort({ dateKey: 1 })
        .limit(24)
        .toArray()
        .catch(() => []),
    ]);

    const run = latestRun[0] ?? null;

    return {
      dbConnected: true,
      stats: {
        totalNewsArchive,
        activeNewsSources,
        newLast24Hours,
        ncrLocationsCovered: NCR_LOCATIONS.length,
      },
      recentCollection: {
        lastCollectionIso: run
          ? new Date(run.completedAt).toISOString()
          : null,
        articlesCollected: run ? run.itemsInserted : null,
        successfulSources: run ? run.sourcesSucceeded : null,
        failedSources: run ? run.sourcesFailed : null,
        totalSourcesAttempted: run ? run.sourcesAttempted : null,
        nextScheduledCollection: null, // Phase 5 cron scheduling not yet configured
      },
      marketSnapshot: {
        avgPropertyPrice: snapshotDoc?.avgPropertyPrice ?? null,
        homeLoanRate: snapshotDoc?.homeLoanRate ?? null,
        newProjectLaunches: snapshotDoc?.newProjectLaunches ?? null,
        rentalIndicator: snapshotDoc?.rentalIndicator ?? null,
      },
      priceTrend: Array.isArray(trendDocs)
        ? trendDocs.filter(
            (p) =>
              typeof p.avgPriceSqFt === "number" &&
              Number.isFinite(p.avgPriceSqFt)
          )
        : [],
    };
  } catch {
    return {
      dbConnected: false,
      stats: {
        totalNewsArchive: 0,
        activeNewsSources: 0,
        newLast24Hours: 0,
        ncrLocationsCovered: NCR_LOCATIONS.length,
      },
      recentCollection: {
        lastCollectionIso: null,
        articlesCollected: null,
        successfulSources: null,
        failedSources: null,
        totalSourcesAttempted: null,
        nextScheduledCollection: null,
      },
      marketSnapshot: {
        avgPropertyPrice: null,
        homeLoanRate: null,
        newProjectLaunches: null,
        rentalIndicator: null,
      },
      priceTrend: [],
    };
  }
}
