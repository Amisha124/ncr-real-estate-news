import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { formatIstDateKey } from "@/lib/news/normalizer";
import { CollectionRunDocument } from "@/types/collector";
import { NCR_LOCATIONS } from "@/types/news";

export interface DashboardMetrics {
  dbConnected: boolean;
  latestPublishedAtIso: string | null;
  latestCollectedAtIso: string | null;
  isDataStale24h: boolean;
  todayIstDateKey: string;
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
    nextScheduledCollection: string | null;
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
  const now = new Date();
  const todayIstDateKey = formatIstDateKey(now);

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);

    const articlesCol = db.collection(COLLECTIONS.NEWS_ARTICLES);
    const sourcesCol = db.collection(COLLECTIONS.NEWS_SOURCES);
    const runsCol = db.collection<CollectionRunDocument>(
      COLLECTIONS.COLLECTION_RUNS
    );

    const cutoff24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
      totalNewsArchive,
      activeNewsSources,
      newLast24Hours,
      latestArticleDoc,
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
      articlesCol.findOne(
        { isNcrRelevant: { $ne: false }, publishedAt: { $ne: null } },
        {
          sort: { publishedAt: -1, collectedAt: -1 },
          projection: {
            _id: 0,
            publishedAt: 1,
            publishedAtIso: 1,
            collectedAt: 1,
            collectedAtIso: 1,
          },
        }
      ),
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
    const latestPublishedAtIso = latestArticleDoc?.publishedAt
      ? new Date(latestArticleDoc.publishedAt).toISOString()
      : (latestArticleDoc?.publishedAtIso as string | null) ?? null;
    const latestCollectedAtIso = latestArticleDoc?.collectedAt
      ? new Date(latestArticleDoc.collectedAt).toISOString()
      : run
      ? new Date(run.completedAt).toISOString()
      : null;

    const latestPubMs = latestPublishedAtIso
      ? Date.parse(latestPublishedAtIso)
      : NaN;
    const isDataStale24h =
      totalNewsArchive > 0 &&
      (newLast24Hours === 0 ||
        !Number.isFinite(latestPubMs) ||
        latestPubMs < cutoff24h.getTime());

    return {
      dbConnected: true,
      latestPublishedAtIso,
      latestCollectedAtIso,
      isDataStale24h,
      todayIstDateKey,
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
        nextScheduledCollection: "Hourly (GitHub Actions) • Daily 8:30 PM IST (Vercel)",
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
      latestPublishedAtIso: null,
      latestCollectedAtIso: null,
      isDataStale24h: false,
      todayIstDateKey,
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
