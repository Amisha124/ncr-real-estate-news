import { NEWS_ARTICLES } from "@/data/newsData";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { mapCollectedDocToNewsArticle } from "@/lib/news/mapper";
import { filterArticles } from "@/lib/newsHelpers";
import {
  CollectedNewsDocument,
  CollectionOrigin,
  HistoricalBackfillRunDocument,
  NewsSourceDocument,
} from "@/types/collector";
import { syncSourceRegistry } from "@/lib/news/sources";
import {
  AnnouncementImplementationStatus,
  IntelligenceCategory,
  NcrLocation,
  NewsArticle,
  NewsCategory,
} from "@/types/news";
import { VerificationStatus } from "@/types/collector";

export interface QueryNewsOptions {
  location?: NcrLocation | "All";
  category?: NewsCategory | "All";
  intelligenceCategory?: IntelligenceCategory | "All";
  publisher?: string;
  authority?: string;
  developer?: string;
  project?: string;
  announcementStatus?: AnnouncementImplementationStatus | "All";
  verificationStatus?: VerificationStatus | "All";
  onlyGovernmentAnnouncements?: boolean;
  query?: string;
  startDate?: string;
  endDate?: string;
  onlyHighImpact?: boolean;
  collectionOrigin?: CollectionOrigin | "All";
  ids?: string[];
  limit?: number;
  allowDemoFallback?: boolean;
}

export interface ArchivePaginationResult {
  articles: NewsArticle[];
  dataSource: "mongodb" | "demo-fallback";
  totalInDb: number;
  totalMatching: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ArchiveCoverageResult {
  dataSource: "mongodb" | "demo-fallback";
  totalInDb: number;
  liveCount: number;
  historicalCount: number;
  earliestDateKey: string | null;
  latestDateKey: string | null;
  countsByDate: Record<string, number>;
  recentBackfills: {
    runId: string;
    startDate: string;
    endDate: string;
    status: string;
    itemsInserted: number;
    duplicatesSkipped: number;
    completedAtIso: string;
  }[];
}

function buildNewsMongoFilter(options: QueryNewsOptions): Record<string, unknown> {
  const conditions: Record<string, unknown>[] = [];

  if (!(options.ids && options.ids.length > 0)) {
    conditions.push({ isNcrRelevant: { $ne: false } });
  }

  if (options.location && options.location !== "All") {
    conditions.push({
      $or: [
        { location: options.location },
        { matchedLocations: options.location },
        { "aiAnalysis.affectedLocations": options.location },
      ],
    });
  }

  if (options.category && options.category !== "All") {
    conditions.push({
      $or: [
        { category: options.category },
        { "aiAnalysis.category": options.category },
      ],
    });
  }

  if (options.intelligenceCategory && options.intelligenceCategory !== "All") {
    conditions.push({
      $or: [
        { intelligenceCategory: options.intelligenceCategory },
        { "aiAnalysis.intelligenceCategory": options.intelligenceCategory },
      ],
    });
  }

  if (options.onlyGovernmentAnnouncements) {
    conditions.push({
      $or: [
        { "governmentAnnouncement.isGovernmentAnnouncement": true },
        { "aiAnalysis.isGovernmentAnnouncement": true },
        { intelligenceCategory: "Government & Policy" },
      ],
    });
  }

  if (options.publisher && options.publisher.trim()) {
    const pubRx = new RegExp(
      options.publisher.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    conditions.push({ publisher: pubRx });
  }

  if (options.authority && options.authority.trim()) {
    const authRx = new RegExp(
      options.authority.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    conditions.push({
      $or: [
        { "entities.authorities": authRx },
        { "governmentAnnouncement.issuingAuthority": authRx },
        { "aiAnalysis.authorities": authRx },
        { "aiAnalysis.issuingAuthority": authRx },
        { originalHeadline: authRx },
      ],
    });
  }

  if (options.developer && options.developer.trim()) {
    const devRx = new RegExp(
      options.developer.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    conditions.push({
      $or: [
        { "entities.developers": devRx },
        { "aiAnalysis.developers": devRx },
        { "aiAnalysis.relatedEntities": devRx },
        { originalHeadline: devRx },
        { originalDescription: devRx },
      ],
    });
  }

  if (options.project && options.project.trim()) {
    const projRx = new RegExp(
      options.project.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    conditions.push({
      $or: [
        { "entities.projects": projRx },
        { "aiAnalysis.projects": projRx },
        { originalHeadline: projRx },
        { originalDescription: projRx },
      ],
    });
  }

  if (options.announcementStatus && options.announcementStatus !== "All") {
    conditions.push({
      $or: [
        { "governmentAnnouncement.implementationStatus": options.announcementStatus },
        { "aiAnalysis.announcementStatus": options.announcementStatus },
      ],
    });
  }

  if (options.verificationStatus && options.verificationStatus !== "All") {
    conditions.push({ verificationStatus: options.verificationStatus });
  }

  if (options.onlyHighImpact) {
    conditions.push({
      $or: [
        { impactLabel: "High Impact" },
        { "aiAnalysis.marketImpact": "High" },
      ],
    });
  }

  if (options.collectionOrigin === "historical_backfill") {
    conditions.push({ collectionOrigin: "historical_backfill" });
  } else if (options.collectionOrigin === "live") {
    conditions.push({
      $or: [
        { collectionOrigin: "live" },
        { collectionOrigin: { $exists: false } },
      ],
    });
  }

  if (options.startDate || options.endDate) {
    const dateRange: Record<string, string> = {};
    if (options.startDate) dateRange.$gte = options.startDate;
    if (options.endDate) dateRange.$lte = options.endDate;
    conditions.push({ dateKey: dateRange });
  }

  if (options.ids && options.ids.length > 0) {
    const cleanIds = options.ids
      .map((id) => id.trim())
      .filter((id) => /^[a-f0-9]{8,64}$/i.test(id))
      .slice(0, 100);
    if (cleanIds.length > 0) {
      conditions.push({
        $or: cleanIds.map((id) => ({
          contentHash: new RegExp(`^${id}`, "i"),
        })),
      });
    }
  }

  if (options.query && options.query.trim()) {
    const escaped = options.query
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    conditions.push({
      $or: [
        { originalHeadline: regex },
        { originalDescription: regex },
        { publisher: regex },
        { keywords: regex },
        { "aiAnalysis.englishHeadline": regex },
        { "aiAnalysis.hindiHeadline": regex },
        { "aiAnalysis.englishSummary": regex },
        { "aiAnalysis.hindiSummary": regex },
      ],
    });
  }

  return conditions.length > 0 ? { $and: conditions } : {};
}

export function computeFeedFreshness(
  articles: NewsArticle[],
  dbConnected: boolean
): {
  latestPublishedAtIso: string | null;
  isDataStale24h: boolean;
} {
  const newestWithDate = articles.find((a) => Boolean(a.publishedAt));
  const latestPublishedAtIso = newestWithDate?.publishedAt ?? null;
  const isDataStale24h =
    dbConnected &&
    articles.length > 0 &&
    (!latestPublishedAtIso ||
      Date.now() - Date.parse(latestPublishedAtIso) > 24 * 60 * 60 * 1000);
  return { latestPublishedAtIso, isDataStale24h };
}

export async function queryNewsFromDbOrFallback(
  options: QueryNewsOptions = {}
): Promise<{
  articles: NewsArticle[];
  dataSource: "mongodb" | "demo-fallback";
  totalInDb: number;
  dbConnected: boolean;
}> {
  const allowDemo = options.allowDemoFallback !== false;

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);

    const totalInDb = await col.countDocuments({ isNcrRelevant: { $ne: false } });
    if (totalInDb === 0) {
      if (!allowDemo) {
        return {
          articles: [],
          dataSource: "demo-fallback",
          totalInDb: 0,
          dbConnected: true,
        };
      }
      const demo = filterArticles(options);
      return {
        articles: options.limit ? demo.slice(0, options.limit) : demo,
        dataSource: "demo-fallback",
        totalInDb: 0,
        dbConnected: true,
      };
    }

    const mongoFilter = buildNewsMongoFilter(options);

    const docs = await col
      .find(mongoFilter)
      .sort({ publishedAt: -1, collectedAt: -1 })
      .limit(options.limit ?? 150)
      .toArray();

    return {
      articles: docs.map(mapCollectedDocToNewsArticle),
      dataSource: "mongodb",
      totalInDb,
      dbConnected: true,
    };
  } catch {
    if (!allowDemo) {
      return {
        articles: [],
        dataSource: "demo-fallback",
        totalInDb: 0,
        dbConnected: false,
      };
    }
    const demo = filterArticles(options);
    return {
      articles: options.limit ? demo.slice(0, options.limit) : demo,
      dataSource: "demo-fallback",
      totalInDb: 0,
      dbConnected: false,
    };
  }
}

export async function queryArchiveArticles(
  options: QueryNewsOptions & { page?: number; pageSize?: number } = {}
): Promise<ArchivePaginationResult> {
  const allowDemo = options.allowDemoFallback !== false;
  const pageSize =
    options.pageSize && options.pageSize > 0
      ? Math.min(Math.floor(options.pageSize), 50)
      : 15;
  const requestedPage =
    options.page && options.page > 0 ? Math.floor(options.page) : 1;

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
    const totalInDb = await col.countDocuments({ isNcrRelevant: { $ne: false } });

    if (totalInDb === 0) {
      if (!allowDemo) {
        return {
          articles: [],
          dataSource: "demo-fallback",
          totalInDb: 0,
          totalMatching: 0,
          page: 1,
          pageSize,
          totalPages: 1,
        };
      }
      const demoAll = filterArticles(options);
      const totalMatching = demoAll.length;
      const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
      const safePage = Math.min(requestedPage, totalPages);
      const offset = (safePage - 1) * pageSize;
      return {
        articles: demoAll.slice(offset, offset + pageSize),
        dataSource: "demo-fallback",
        totalInDb: 0,
        totalMatching,
        page: safePage,
        pageSize,
        totalPages,
      };
    }

    const mongoFilter = buildNewsMongoFilter(options);
    const totalMatching = await col.countDocuments(mongoFilter);
    const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const offset = (safePage - 1) * pageSize;

    const docs = await col
      .find(mongoFilter)
      .sort({ dateKey: -1, publishedAt: -1, collectedAt: -1 })
      .skip(offset)
      .limit(pageSize)
      .toArray();

    return {
      articles: docs.map(mapCollectedDocToNewsArticle),
      dataSource: "mongodb",
      totalInDb,
      totalMatching,
      page: safePage,
      pageSize,
      totalPages,
    };
  } catch {
    if (!allowDemo) {
      return {
        articles: [],
        dataSource: "demo-fallback",
        totalInDb: 0,
        totalMatching: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }
    const demoAll = filterArticles(options);
    const totalMatching = demoAll.length;
    const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const offset = (safePage - 1) * pageSize;
    return {
      articles: demoAll.slice(offset, offset + pageSize),
      dataSource: "demo-fallback",
      totalInDb: 0,
      totalMatching,
      page: safePage,
      pageSize,
      totalPages,
    };
  }
}

export async function getArchiveCalendarCoverage(
  options: Omit<QueryNewsOptions, "startDate" | "endDate" | "limit"> & {
    month?: string; // YYYY-MM
  } = {}
): Promise<ArchiveCoverageResult> {
  const allowDemo = options.allowDemoFallback !== false;
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
    const backfillCol = db.collection<HistoricalBackfillRunDocument>(
      COLLECTIONS.HISTORICAL_BACKFILL_RUNS
    );

    const totalInDb = await col.countDocuments({ isNcrRelevant: { $ne: false } });
    if (totalInDb === 0) {
      if (!allowDemo) {
        return {
          dataSource: "demo-fallback",
          totalInDb: 0,
          liveCount: 0,
          historicalCount: 0,
          earliestDateKey: null,
          latestDateKey: null,
          countsByDate: {},
          recentBackfills: [],
        };
      }
      const countsByDate: Record<string, number> = {};
      const demo = filterArticles(options);
      for (const item of demo) {
        if (!options.month || item.dateKey.startsWith(options.month)) {
          countsByDate[item.dateKey] = (countsByDate[item.dateKey] ?? 0) + 1;
        }
      }
      const keys = NEWS_ARTICLES.map((a) => a.dateKey).sort();
      return {
        dataSource: "demo-fallback",
        totalInDb: 0,
        liveCount: 0,
        historicalCount: 0,
        earliestDateKey: keys[0] ?? null,
        latestDateKey: keys[keys.length - 1] ?? null,
        countsByDate,
        recentBackfills: [],
      };
    }

    const baseFilter = buildNewsMongoFilter({
      location: options.location,
      category: options.category,
      intelligenceCategory: options.intelligenceCategory,
      publisher: options.publisher,
      authority: options.authority,
      developer: options.developer,
      project: options.project,
      announcementStatus: options.announcementStatus,
      verificationStatus: options.verificationStatus,
      query: options.query,
      collectionOrigin: options.collectionOrigin,
    });

    const monthConditions: Record<string, unknown>[] = [];
    if (Object.keys(baseFilter).length > 0) {
      monthConditions.push(baseFilter);
    }
    if (options.month && /^\d{4}-\d{2}$/.test(options.month)) {
      monthConditions.push({
        dateKey: {
          $gte: `${options.month}-01`,
          $lte: `${options.month}-31`,
        },
      });
    }

    const monthMatch =
      monthConditions.length > 0 ? { $and: monthConditions } : {};

    const [
      groupedCounts,
      earliestDoc,
      latestDoc,
      historicalCount,
      recentBackfills,
    ] = await Promise.all([
      col
        .aggregate<{ _id: string; count: number }>([
          { $match: monthMatch },
          { $group: { _id: "$dateKey", count: { $sum: 1 } } },
          { $sort: { _id: -1 } },
        ])
        .toArray(),
      col
        .find({}, { projection: { dateKey: 1 } })
        .sort({ dateKey: 1 })
        .limit(1)
        .toArray(),
      col
        .find({}, { projection: { dateKey: 1 } })
        .sort({ dateKey: -1 })
        .limit(1)
        .toArray(),
      col.countDocuments({
        isNcrRelevant: { $ne: false },
        collectionOrigin: "historical_backfill",
      }),
      backfillCol
        .find(
          {},
          {
            projection: {
              _id: 0,
              runId: 1,
              startDate: 1,
              endDate: 1,
              status: 1,
              itemsInserted: 1,
              duplicatesSkipped: 1,
              completedAt: 1,
            },
          }
        )
        .sort({ startedAt: -1 })
        .limit(5)
        .toArray(),
    ]);

    const countsByDate: Record<string, number> = {};
    for (const row of groupedCounts) {
      if (row._id) {
        countsByDate[row._id] = row.count;
      }
    }

    return {
      dataSource: "mongodb",
      totalInDb,
      liveCount: Math.max(0, totalInDb - historicalCount),
      historicalCount,
      earliestDateKey: earliestDoc[0]?.dateKey ?? null,
      latestDateKey: latestDoc[0]?.dateKey ?? null,
      countsByDate,
      recentBackfills: recentBackfills.map((b) => ({
        runId: b.runId,
        startDate: b.startDate,
        endDate: b.endDate,
        status: b.status,
        itemsInserted: b.itemsInserted,
        duplicatesSkipped: b.duplicatesSkipped,
        completedAtIso:
          b.completedAt instanceof Date
            ? b.completedAt.toISOString()
            : new Date(b.completedAt).toISOString(),
      })),
    };
  } catch {
    return {
      dataSource: "demo-fallback",
      totalInDb: 0,
      liveCount: 0,
      historicalCount: 0,
      earliestDateKey: null,
      latestDateKey: null,
      countsByDate: {},
      recentBackfills: [],
    };
  }
}

export async function getAiAnalyzedArticlesFromDb(
  limit = 12
): Promise<NewsArticle[]> {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
    const docs = await col
      .find({
        isNcrRelevant: { $ne: false },
        aiStatus: "completed",
        aiAnalysis: { $ne: null },
      })
      .sort({ "aiAnalysis.impactScore": -1, publishedAt: -1 })
      .limit(limit)
      .toArray();

    return docs.map(mapCollectedDocToNewsArticle);
  } catch {
    return [];
  }
}

export async function getArticleBySlugFromDbOrDemo(
  slug: string
): Promise<NewsArticle | null> {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
    const doc = await col.findOne({ slug });
    if (doc) {
      return mapCollectedDocToNewsArticle(doc);
    }
  } catch {
    // Fallback to demo data
  }

  return NEWS_ARTICLES.find((a) => a.slug === slug) ?? null;
}

export async function getAdjacentArticlesFromDbOrDemo(
  current: NewsArticle
): Promise<{ previous: NewsArticle | null; next: NewsArticle | null }> {
  const { articles } = await queryNewsFromDbOrFallback({ limit: 150 });
  const index = articles.findIndex((a) => a.slug === current.slug);
  if (index === -1) {
    return { previous: null, next: null };
  }
  return {
    previous: index > 0 ? articles[index - 1] : null,
    next: index < articles.length - 1 ? articles[index + 1] : null,
  };
}

export async function getRelatedArticlesFromDbOrDemo(
  current: NewsArticle,
  limit = 3
): Promise<NewsArticle[]> {
  const { articles } = await queryNewsFromDbOrFallback({ limit: 100 });
  return articles
    .filter((item) => item.slug !== current.slug)
    .sort((a, b) => {
      const aScore =
        (a.location === current.location ? 2 : 0) +
        (a.category === current.category ? 1 : 0);
      const bScore =
        (b.location === current.location ? 2 : 0) +
        (b.category === current.category ? 1 : 0);
      if (bScore !== aScore) return bScore - aScore;
      const timeA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const timeB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return timeB - timeA;
    })
    .slice(0, limit);
}

export async function getSourceHealthSummary(): Promise<NewsSourceDocument[]> {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    const sourcesCol = db.collection<NewsSourceDocument>(COLLECTIONS.NEWS_SOURCES);
    const count = await sourcesCol.countDocuments();
    if (count < 20) {
      await syncSourceRegistry(db);
    }
    return sourcesCol
      .find({}, { projection: { _id: 0 } })
      .sort({ enabled: -1, "reliability.score": -1, name: 1 })
      .toArray();
  } catch {
    return [];
  }
}
