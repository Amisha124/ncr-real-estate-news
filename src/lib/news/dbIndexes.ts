import { Db } from "mongodb";

export const COLLECTIONS = {
  NEWS_ARTICLES: "news_articles",
  NEWS_SOURCES: "news_sources",
  COLLECTION_RUNS: "collection_runs",
  HISTORICAL_BACKFILL_RUNS: "historical_backfill_runs",
  AI_PROCESSING_RUNS: "ai_processing_runs",
  TELEGRAM_NOTIFICATIONS: "telegram_notifications",
  TELEGRAM_SUBSCRIBERS: "telegram_subscribers",
  TELEGRAM_DIGEST_RUNS: "telegram_digest_runs",
  PIPELINE_LOCKS: "pipeline_locks",
  PIPELINE_RUNS: "pipeline_runs",
  INTELLIGENCE_REPORTS: "intelligence_reports",
  REAL_ESTATE_PROJECTS: "real_estate_projects",
  BUILDERS: "builders",
  AUTHORITIES: "authorities",
  LAND_DEVELOPMENTS: "land_developments",
  INFRASTRUCTURE_PROJECTS: "infrastructure_projects",
  MARKET_INTELLIGENCE: "market_intelligence",
  INTELLIGENCE_EVENTS: "intelligence_events",
  DISCOVERY_CHECKPOINTS: "discovery_checkpoints",
} as const;

const globalForIndexes = globalThis as typeof globalThis & {
  _ncrIndexesPromise?: Promise<void>;
};

export async function ensureNewsIndexes(db: Db): Promise<void> {
  if (!globalForIndexes._ncrIndexesPromise) {
    globalForIndexes._ncrIndexesPromise = (async () => {
      const articles = db.collection(COLLECTIONS.NEWS_ARTICLES);
      const sources = db.collection(COLLECTIONS.NEWS_SOURCES);
      const runs = db.collection(COLLECTIONS.COLLECTION_RUNS);
      const backfillRuns = db.collection(COLLECTIONS.HISTORICAL_BACKFILL_RUNS);
      const aiRuns = db.collection(COLLECTIONS.AI_PROCESSING_RUNS);
      const tgNotifications = db.collection(COLLECTIONS.TELEGRAM_NOTIFICATIONS);
      const tgSubscribers = db.collection(COLLECTIONS.TELEGRAM_SUBSCRIBERS);
      const tgDigestRuns = db.collection(COLLECTIONS.TELEGRAM_DIGEST_RUNS);
      const pipelineLocks = db.collection(COLLECTIONS.PIPELINE_LOCKS);
      const pipelineRuns = db.collection(COLLECTIONS.PIPELINE_RUNS);
      const reports = db.collection(COLLECTIONS.INTELLIGENCE_REPORTS);
      const projects = db.collection(COLLECTIONS.REAL_ESTATE_PROJECTS);
      const builders = db.collection(COLLECTIONS.BUILDERS);
      const authorities = db.collection(COLLECTIONS.AUTHORITIES);
      const landDevs = db.collection(COLLECTIONS.LAND_DEVELOPMENTS);
      const infraProjects = db.collection(COLLECTIONS.INFRASTRUCTURE_PROJECTS);
      const marketIntel = db.collection(COLLECTIONS.MARKET_INTELLIGENCE);
      const intelEvents = db.collection(COLLECTIONS.INTELLIGENCE_EVENTS);
      const discoveryCheckpoints = db.collection(COLLECTIONS.DISCOVERY_CHECKPOINTS);

      // Migrate legacy 2-key unique index on telegram_notifications to per-subscriber deduplication
      try {
        const existingNotifIndexes = await tgNotifications.indexes();
        const legacyIdx = existingNotifIndexes.find(
          (idx) =>
            idx.name === "contentHash_1_notificationType_1" ||
            (idx.key &&
              Object.keys(idx.key).length === 2 &&
              idx.key.contentHash === 1 &&
              idx.key.notificationType === 1)
        );
        if (legacyIdx?.name) {
          await tgNotifications.dropIndex(legacyIdx.name);
        }
        const fallbackChatId =
          process.env.TELEGRAM_CHAT_ID?.trim() || "legacy-default";
        await tgNotifications.updateMany(
          { $or: [{ chatId: { $exists: false } }, { chatId: "" }, { chatId: null }] },
          { $set: { chatId: fallbackChatId } }
        );
      } catch {
        // Collection may not exist yet on first run
      }

      await Promise.all([
        articles.createIndex({ canonicalUrl: 1 }, { unique: true }),
        articles.createIndex({ contentHash: 1 }, { unique: true }),
        articles.createIndex({ slug: 1 }, { unique: true }),
        articles.createIndex({ publishedAt: -1 }),
        articles.createIndex({ dateKey: -1, publishedAt: -1 }),
        articles.createIndex({ dateKey: -1, location: 1, category: 1 }),
        articles.createIndex({ intelligenceCategory: 1, publishedAt: -1 }),
        articles.createIndex({ "governmentAnnouncement.isGovernmentAnnouncement": 1, publishedAt: -1 }),
        articles.createIndex({ "eventCluster.eventClusterId": 1 }),
        articles.createIndex({ "entities.authorities": 1 }),
        articles.createIndex({ "entities.developers": 1 }),
        articles.createIndex({ "entities.projects": 1 }),
        articles.createIndex({ collectionOrigin: 1, dateKey: -1 }),
        articles.createIndex({ sourceId: 1, collectedAt: -1 }),
        articles.createIndex({ aiStatus: 1, publishedAt: -1 }),
        articles.createIndex({ aiProcessedAt: -1 }),
        articles.createIndex({ verificationStatus: 1, publishedAt: -1 }),
        articles.createIndex({
          originalHeadline: "text",
          originalDescription: "text",
          keywords: "text",
          publisher: "text",
        }),
        sources.createIndex({ sourceId: 1 }, { unique: true }),
        sources.createIndex({ enabled: 1, type: 1 }),
        runs.createIndex({ runId: 1 }, { unique: true }),
        runs.createIndex({ startedAt: -1 }),
        backfillRuns.createIndex({ runId: 1 }, { unique: true }),
        backfillRuns.createIndex({ startedAt: -1 }),
        aiRuns.createIndex({ runId: 1 }, { unique: true }),
        aiRuns.createIndex({ dateKey: -1, startedAt: -1 }),
        tgNotifications.createIndex(
          { contentHash: 1, chatId: 1, notificationType: 1 },
          { unique: true }
        ),
        tgNotifications.createIndex({ notificationId: 1 }, { unique: true }),
        tgNotifications.createIndex({ chatId: 1, createdAt: -1 }),
        tgNotifications.createIndex({ status: 1, nextRetryAt: 1, createdAt: 1 }),
        tgNotifications.createIndex({ status: 1, createdAt: -1 }),
        tgNotifications.createIndex({ createdAt: -1 }),
        tgSubscribers.createIndex({ chatId: 1 }, { unique: true }),
        tgSubscribers.createIndex({ status: 1, updatedAt: -1 }),
        tgDigestRuns.createIndex({ digestDateKey: 1 }, { unique: true }),
        tgDigestRuns.createIndex({ executedAtIso: -1 }),
        pipelineLocks.createIndex({ lockId: 1 }, { unique: true }),
        pipelineRuns.createIndex({ runId: 1 }, { unique: true }),
        pipelineRuns.createIndex({ startedAt: -1 }),
        reports.createIndex({ reportId: 1 }, { unique: true }),
        reports.createIndex({ period: 1, dateKey: -1 }),
        projects.createIndex({ projectKey: 1 }, { unique: true }),
        projects.createIndex({ location: 1, status: 1, lastUpdatedAtIso: -1 }),
        projects.createIndex({ builderKey: 1, status: 1 }),
        projects.createIndex({ reraStatus: 1, sectorOrLocality: 1 }),
        builders.createIndex({ builderKey: 1 }, { unique: true }),
        builders.createIndex({ activeLocations: 1, lastUpdatedAtIso: -1 }),
        builders.createIndex({ knownProjectKeys: 1 }),
        authorities.createIndex({ authorityKey: 1 }, { unique: true }),
        authorities.createIndex({ lastUpdatedAtIso: -1 }),
        landDevs.createIndex({ landKey: 1 }, { unique: true }),
        landDevs.createIndex({ location: 1, lastUpdatedAtIso: -1 }),
        infraProjects.createIndex({ infraKey: 1 }, { unique: true }),
        infraProjects.createIndex({ lastUpdatedAtIso: -1 }),
        marketIntel.createIndex({ marketKey: 1 }, { unique: true }),
        marketIntel.createIndex({ location: 1, dateKey: -1 }),
        intelEvents.createIndex({ eventKey: 1 }, { unique: true }),
        intelEvents.createIndex({ ncrClassification: 1, dateKey: -1 }),
        discoveryCheckpoints.createIndex({ checkpointKey: 1 }, { unique: true }),
      ]);
    })().catch((err) => {
      globalForIndexes._ncrIndexesPromise = undefined;
      throw err;
    });
  }

  return globalForIndexes._ncrIndexesPromise;
}
