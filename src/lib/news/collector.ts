import crypto from "crypto";
import { XMLParser } from "fast-xml-parser";
import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import {
  computeContentHash,
  createDeterministicSlug,
  normalizeDate,
  normalizeHeadlineForDedup,
  normalizeUrl,
  stripHeadlineSuffixes,
  stripHtmlAndEntities,
} from "@/lib/news/normalizer";
import { evaluateNcrRealtyRelevance } from "@/lib/news/relevance";
import { assignEventClusters } from "@/lib/news/clustering";
import { syncArticleIntelligenceToCollections } from "@/lib/intelligence/persister";
import {
  extractImageFromRssItem,
  isTopicMismatchedImage,
  isValidImageUrl,
  shouldUpgradeRssImageToOg,
} from "@/lib/news/media";
import { parseOfficialAuthorityHtml } from "@/lib/news/officialExtractor";
import {
  verifyImageUrlHealth,
  verifySourceArticleUrl,
} from "@/lib/news/verifier";
import { BOT_USER_AGENT, isUrlAllowedByRobots } from "@/lib/news/robots";
import { syncSourceRegistry } from "@/lib/news/sources";
import {
  CollectedNewsDocument,
  CollectionRunDocument,
  ImageSourceType,
  NewsSourceDocument,
  SourceRunSummary,
} from "@/types/collector";

export interface ParsedFeedItem {
  headline: string;
  url: string;
  description: string;
  publishedRaw: string | null;
  publisherOverride?: string;
  rssImageUrl: string | null;
  rssImageSource: ImageSourceType;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface FetchRetryOptions {
  maxRetries?: number;
  timeoutMs?: number;
  retryBaseDelayMs?: number;
}

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function fetchWithRetry(
  url: string,
  maxRetriesOrOptions: number | FetchRetryOptions = 2
): Promise<{ ok: boolean; status: number; text: string }> {
  const opts: FetchRetryOptions =
    typeof maxRetriesOrOptions === "number"
      ? { maxRetries: maxRetriesOrOptions }
      : maxRetriesOrOptions;

  const maxRetries =
    opts.maxRetries ?? parsePositiveIntEnv("NEWS_FETCH_MAX_RETRIES", 2);
  const timeoutMs = Math.min(
    Math.max(
      opts.timeoutMs ?? parsePositiveIntEnv("NEWS_FETCH_TIMEOUT_MS", 12000),
      3000
    ),
    45000
  );
  const retryBaseDelayMs = opts.retryBaseDelayMs ?? 750;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": BOT_USER_AGENT,
          Accept:
            "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.8",
        },
        cache: "no-store",
      });
      clearTimeout(timer);

      // Do not retry client/auth/rate-limit blocks (401/403/404/429)
      if (res.status === 401 || res.status === 403 || res.status === 404 || res.status === 429) {
        return { ok: false, status: res.status, text: "" };
      }

      if (res.ok) {
        const text = await res.text();
        return { ok: true, status: res.status, text };
      }

      lastError = Object.assign(new Error(`HTTP ${res.status}`), {
        httpStatus: res.status,
      });
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }

    if (attempt < maxRetries) {
      await sleep(retryBaseDelayMs * Math.pow(2, attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to fetch feed after retries");
}

function getPublishedSortMs(publishedRaw: string | null): number {
  if (!publishedRaw) return -1;
  const norm = normalizeDate(publishedRaw);
  return norm.publishedAt ? norm.publishedAt.getTime() : -1;
}

function extractText(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if (typeof obj["#text"] === "string") return obj["#text"];
    if (typeof obj["@_href"] === "string") return obj["@_href"];
  }
  return "";
}

function extractAtomLink(linkField: unknown): string {
  if (!linkField) return "";
  if (typeof linkField === "string") return linkField;
  if (Array.isArray(linkField)) {
    const alt = linkField.find(
      (l) =>
        typeof l === "object" &&
        l !== null &&
        ((l as Record<string, unknown>)["@_rel"] === "alternate" ||
          !(l as Record<string, unknown>)["@_rel"])
    );
    return extractText(alt ?? linkField[0]);
  }
  return extractText(linkField);
}

export function parseRssOrAtomItems(xmlText: string): ParsedFeedItem[] {
  const parsed = xmlParser.parse(xmlText) as Record<string, unknown>;
  const items: ParsedFeedItem[] = [];

  // RSS 2.0: rss.channel.item
  const rss = parsed.rss as Record<string, unknown> | undefined;
  const channel = rss?.channel as Record<string, unknown> | undefined;
  if (channel?.item) {
    const rawItems = Array.isArray(channel.item) ? channel.item : [channel.item];
    for (const raw of rawItems) {
      const item = raw as Record<string, unknown>;
      const headline = stripHtmlAndEntities(extractText(item.title));
      const url = extractText(item.link).trim();
      const rawDescHtml = extractText(
        item.description ?? item["content:encoded"] ?? item.summary
      );
      const rawImageHtml = [
        extractText(item.description),
        extractText(item["content:encoded"]),
        extractText(item.summary),
      ]
        .filter(Boolean)
        .join("\n");
      const description = stripHtmlAndEntities(rawDescHtml);
      const publishedRaw =
        stripHtmlAndEntities(
          extractText(item.pubDate ?? item["dc:date"] ?? item.published)
        ) || null;
      const sourceLabel = stripHtmlAndEntities(extractText(item.source)).trim();
      const cleanedHeadline =
        sourceLabel && headline.endsWith(` - ${sourceLabel}`)
          ? headline.slice(0, -(` - ${sourceLabel}`).length).trim()
          : headline;
      const img = extractImageFromRssItem(
        item,
        rawImageHtml,
        url,
        cleanedHeadline
      );
      if (cleanedHeadline && url) {
        items.push({
          headline: cleanedHeadline,
          url,
          description,
          publishedRaw,
          publisherOverride: sourceLabel || undefined,
          rssImageUrl: img.imageUrl,
          rssImageSource: img.imageSource,
        });
      }
    }
    return items;
  }

  // Atom: feed.entry
  const feed = parsed.feed as Record<string, unknown> | undefined;
  if (feed?.entry) {
    const rawEntries = Array.isArray(feed.entry) ? feed.entry : [feed.entry];
    for (const raw of rawEntries) {
      const entry = raw as Record<string, unknown>;
      const headline = stripHtmlAndEntities(extractText(entry.title));
      const url = extractAtomLink(entry.link).trim();
      const rawDescHtml = extractText(entry.summary ?? entry.content);
      const rawImageHtml = [
        extractText(entry.content),
        extractText(entry.summary),
      ]
        .filter(Boolean)
        .join("\n");
      const description = stripHtmlAndEntities(rawDescHtml);
      const publishedRaw =
        stripHtmlAndEntities(extractText(entry.published ?? entry.updated)) ||
        null;
      const img = extractImageFromRssItem(entry, rawImageHtml, url, headline);
      if (headline && url) {
        items.push({
          headline,
          url,
          description,
          publishedRaw,
          rssImageUrl: img.imageUrl,
          rssImageSource: img.imageSource,
        });
      }
    }
    return items;
  }

  // RDF / RSS 1.0: rdf:RDF.item
  const rdf = parsed["rdf:RDF"] as Record<string, unknown> | undefined;
  if (rdf?.item) {
    const rawItems = Array.isArray(rdf.item) ? rdf.item : [rdf.item];
    for (const raw of rawItems) {
      const item = raw as Record<string, unknown>;
      const headline = stripHtmlAndEntities(extractText(item.title));
      const url = extractText(item.link).trim();
      const rawDescHtml = extractText(item.description ?? item.summary);
      const description = stripHtmlAndEntities(rawDescHtml);
      const publishedRaw =
        stripHtmlAndEntities(extractText(item["dc:date"] ?? item.pubDate)) ||
        null;
      const img = extractImageFromRssItem(item, rawDescHtml, url, headline);
      if (headline && url) {
        items.push({
          headline,
          url,
          description,
          publishedRaw,
          rssImageUrl: img.imageUrl,
          rssImageSource: img.imageSource,
        });
      }
    }
  }

  return items;
}

async function fetchApiSourceItems(
  source: NewsSourceDocument
): Promise<ParsedFeedItem[]> {
  if (!source.requiresEnvKey) return [];
  const apiKey = process.env[source.requiresEnvKey];
  if (!apiKey) {
    throw new Error(`Optional API key ${source.requiresEnvKey} is not configured.`);
  }

  const endpoint = new URL(source.url);
  endpoint.searchParams.set("apikey", apiKey);
  endpoint.searchParams.set("country", "in");
  endpoint.searchParams.set("q", "Delhi NCR real estate OR Noida OR Gurugram OR Jewar");
  endpoint.searchParams.set("language", "en");

  const res = await fetchWithRetry(endpoint.toString(), 1);
  if (!res.ok) {
    throw new Error(`API returned HTTP ${res.status}`);
  }

  const json = JSON.parse(res.text) as {
    results?: Array<{
      title?: string;
      link?: string;
      description?: string;
      pubDate?: string;
      source_id?: string;
      image_url?: string;
    }>;
  };

  return (json.results ?? [])
    .filter((r) => r.title && r.link)
    .map((r) => ({
      headline: stripHtmlAndEntities(r.title ?? ""),
      url: (r.link ?? "").trim(),
      description: stripHtmlAndEntities(r.description ?? ""),
      publishedRaw: r.pubDate ?? null,
      publisherOverride: r.source_id,
      rssImageUrl: isValidImageUrl(r.image_url) ? r.image_url.trim() : null,
      rssImageSource: isValidImageUrl(r.image_url)
        ? "publisher_image"
        : "category_fallback",
    }));
}

export interface RunCollectionOptions {
  triggeredBy?: "manual" | "api";
  sourceIds?: string[];
  limitPerSource?: number;
  maxDurationMs?: number;
}

export async function runNewsCollection(
  options: RunCollectionOptions = {}
): Promise<CollectionRunDocument> {
  const startedAt = new Date();
  const runId = `run-${startedAt.toISOString().replace(/[:.]/g, "-")}-${crypto
    .randomBytes(3)
    .toString("hex")}`;

  const db = await getDatabase();
  await ensureNewsIndexes(db);
  await syncSourceRegistry(db);

  const sourcesCol = db.collection<NewsSourceDocument>(COLLECTIONS.NEWS_SOURCES);
  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const runsCol = db.collection<CollectionRunDocument>(
    COLLECTIONS.COLLECTION_RUNS
  );

  const sourceQuery: Record<string, unknown> = { enabled: true };
  if (options.sourceIds && options.sourceIds.length > 0) {
    sourceQuery.sourceId = { $in: options.sourceIds };
  }

  const rawSources = await sourcesCol.find(sourceQuery).toArray();
  // Prioritize direct official & publisher RSS feeds before Google News wrapper feeds
  // so authentic publisher URLs and RSS images win same-story deduplication.
  const sources = [...rawSources].sort((a, b) => {
    const isGnewsA =
      a.sourceId.startsWith("gnews-") || a.url.includes("news.google.com");
    const isGnewsB =
      b.sourceId.startsWith("gnews-") || b.url.includes("news.google.com");
    if (isGnewsA !== isGnewsB) return isGnewsA ? 1 : -1;
    return 0;
  });

  const sourceResults: SourceRunSummary[] = [];
  const seenBatchUrls = new Set<string>();
  const seenBatchHashes = new Set<string>();
  const seenBatchHeadlineKeys = new Set<string>();
  const seenNonOfficialHeadlinePubKeys = new Set<string>();

  // Preload recent 14 days of DB article keys in one query so repeated hourly runs
  // skip known articles & syndicated mirrors immediately without per-article findOne roundtrips.
  const dedupLookbackDate = new Date(startedAt.getTime() - 14 * 24 * 60 * 60 * 1000);
  const recentDocs = await articlesCol
    .find(
      {
        $or: [
          { collectedAt: { $gte: dedupLookbackDate } },
          { publishedAt: { $gte: dedupLookbackDate } },
        ],
      },
      {
        projection: {
          _id: 0,
          canonicalUrl: 1,
          contentHash: 1,
          originalHeadline: 1,
          publisher: 1,
          dateKey: 1,
          sourceId: 1,
        },
      }
    )
    .toArray();

  for (const r of recentDocs) {
    if (r.canonicalUrl) seenBatchUrls.add(r.canonicalUrl);
    if (r.contentHash) seenBatchHashes.add(r.contentHash);
    const isOfficialRec =
      r.sourceId?.includes("official") ||
      r.sourceId?.includes("rbi") ||
      r.sourceId?.includes("nhb");
    const normHead = normalizeHeadlineForDedup(
      stripHeadlineSuffixes(r.originalHeadline ?? "")
    );
    if (normHead.length > 10 && !isOfficialRec) {
      if (r.dateKey) {
        seenBatchHeadlineKeys.add(`${normHead}::${r.dateKey}`);
      }
      if (r.publisher) {
        seenNonOfficialHeadlinePubKeys.add(
          `${normHead}::${r.publisher.toLowerCase().trim()}`
        );
      }
    }
  }

  const collectionDeadlineMs =
    options.maxDurationMs && options.maxDurationMs > 0
      ? startedAt.getTime() + options.maxDurationMs
      : null;

  let sourcesSucceeded = 0;
  let sourcesFailed = 0;
  let itemsParsed = 0;
  let itemsRelevant = 0;
  let itemsInserted = 0;
  let duplicatesSkipped = 0;

  const limitPerSource =
    options.limitPerSource && options.limitPerSource > 0
      ? options.limitPerSource
      : 60;

  const FEED_FETCH_CONCURRENCY = 8;
  type FetchedSourcePayload =
    | { kind: "skipped"; error: string; attemptIso: string; durationMs: number }
    | {
        kind: "ok";
        rawItems: ParsedFeedItem[];
        sourceHttpStatus: number | null;
        attemptIso: string;
        fetchDurationMs: number;
      }
    | {
        kind: "error";
        err: unknown;
        attemptIso: string;
        durationMs: number;
      };

  const fetchedPayloads = new Array<FetchedSourcePayload>(sources.length);
  const hostNextAllowedAt = new Map<string, number>();
  let nextSourceIdx = 0;

  async function paceSourceHost(sourceUrl: string, rateLimitMs: number) {
    let host = "default";
    try {
      host = new URL(sourceUrl).hostname.toLowerCase();
    } catch {
      return;
    }
    const minGapMs = host.includes("news.google.com")
      ? Math.max(rateLimitMs || 550, 1100)
      : Math.max(rateLimitMs || 450, 400);
    const now = Date.now();
    const slotAt = Math.max(now, hostNextAllowedAt.get(host) ?? now);
    hostNextAllowedAt.set(host, slotAt + minGapMs);
    const waitMs = slotAt - now;
    if (waitMs > 0) {
      await sleep(waitMs);
    }
  }

  async function fetchWorker() {
    while (true) {
      const idx = nextSourceIdx++;
      if (idx >= sources.length) break;
      const source = sources[idx];
      await paceSourceHost(source.url, source.rateLimitMs);
      const fetchStart = Date.now();
      const attemptIso = new Date().toISOString();

      try {
        if (source.respectRobotsTxt) {
          const allowed = await isUrlAllowedByRobots(source.url);
          if (!allowed) {
            fetchedPayloads[idx] = {
              kind: "skipped",
              error: "Blocked by publisher robots.txt policy",
              attemptIso,
              durationMs: Date.now() - fetchStart,
            };
            continue;
          }
        }

        let rawItems: ParsedFeedItem[] = [];
        let sourceHttpStatus: number | null = null;
        if (source.type === "api" || source.collectionMethod === "api") {
          rawItems = await fetchApiSourceItems(source);
          sourceHttpStatus = 200;
        } else {
          const res = await fetchWithRetry(source.url, {
            maxRetries: Math.min(
              source.maxRetries ?? parsePositiveIntEnv("NEWS_FETCH_MAX_RETRIES", 1),
              2
            ),
            timeoutMs: Math.min(
              source.timeoutMs ?? parsePositiveIntEnv("NEWS_FETCH_TIMEOUT_MS", 10000),
              16000
            ),
          });
          sourceHttpStatus = res.status;
          if (!res.ok) {
            throw Object.assign(new Error(`HTTP ${res.status} returned by feed`), {
              httpStatus: res.status,
            });
          }
          if (source.collectionMethod === "html_notices") {
            rawItems = parseOfficialAuthorityHtml(
              source.sourceId,
              source.url,
              source.publisher,
              res.text
            );
          } else {
            rawItems = parseRssOrAtomItems(res.text);
          }
        }

        fetchedPayloads[idx] = {
          kind: "ok",
          rawItems,
          sourceHttpStatus,
          attemptIso,
          fetchDurationMs: Date.now() - fetchStart,
        };
      } catch (err) {
        fetchedPayloads[idx] = {
          kind: "error",
          err,
          attemptIso,
          durationMs: Date.now() - fetchStart,
        };
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(FEED_FETCH_CONCURRENCY, Math.max(1, sources.length)) },
      () => fetchWorker()
    )
  );

  const cutoff24hMs = Date.now() - 24 * 60 * 60 * 1000;

  for (let idx = 0; idx < sources.length; idx++) {
    const source = sources[idx];
    const payload = fetchedPayloads[idx];
    const processStart = Date.now();
    const attemptIso = payload?.attemptIso ?? new Date().toISOString();

    try {
      if (!payload || payload.kind === "skipped") {
        const msg =
          payload?.kind === "skipped"
            ? payload.error
            : "Skipped source fetch.";
        await sourcesCol.updateOne(
          { sourceId: source.sourceId },
          {
            $set: {
              lastAttemptAt: attemptIso,
              lastError: msg,
              updatedAt: attemptIso,
            },
          }
        );
        sourceResults.push({
          sourceId: source.sourceId,
          sourceName: source.name,
          type: source.type,
          status: "skipped",
          parsed: 0,
          relevant: 0,
          inserted: 0,
          duplicates: 0,
          durationMs: payload?.durationMs ?? 0,
          error: msg,
        });
        continue;
      }

      if (payload.kind === "error") {
        throw payload.err;
      }

      const { rawItems, sourceHttpStatus, fetchDurationMs } = payload;

      // Prioritize news published in the last 24h (IST-normalized), then newest descending
      const sortedItems = [...rawItems].sort((a, b) => {
        const msA = getPublishedSortMs(a.publishedRaw);
        const msB = getPublishedSortMs(b.publishedRaw);
        const freshA = msA >= cutoff24hMs ? 1 : 0;
        const freshB = msB >= cutoff24hMs ? 1 : 0;
        if (freshA !== freshB) return freshB - freshA;
        return msB - msA;
      });
      const cappedItems = sortedItems.slice(0, limitPerSource);
      let srcRelevant = 0;
      let srcInserted = 0;
      let srcDuplicates = 0;

      const isOfficialSource = source.type === "official";
      const candidates: Array<{
        item: ParsedFeedItem;
        canonicalUrl: string;
        contentHash: string;
        publisher: string;
        collectedAt: Date;
        originalPublishedRaw: string | null;
        publishedAt: Date | null;
        publishedAtIso: string | null;
        publishedTimeAvailable: boolean;
        dateKey: string;
        relevance: ReturnType<typeof evaluateNcrRealtyRelevance>;
      }> = [];

      for (const item of cappedItems) {
        const canonicalUrl = normalizeUrl(item.url);
        if (!canonicalUrl) continue;

        const collectedAt = new Date();
        const {
          originalPublishedRaw,
          publishedAt,
          publishedAtIso,
          publishedTimeAvailable,
          dateKey,
        } = normalizeDate(item.publishedRaw, collectedAt);
        const publisher = item.publisherOverride || source.publisher;

        const relevance = evaluateNcrRealtyRelevance(
          item.headline,
          item.description,
          { ...source, publisher, sourceId: source.sourceId },
          dateKey
        );
        if (!relevance.isRelevant) continue;

        srcRelevant++;
        const contentHash = computeContentHash(
          item.headline,
          publisher,
          dateKey
        );
        const normHead = normalizeHeadlineForDedup(
          stripHeadlineSuffixes(item.headline)
        );
        const normHeadlineKey = `${normHead}::${dateKey}`;
        const normHeadlinePubKey = `${normHead}::${publisher
          .toLowerCase()
          .trim()}`;

        // In-batch & recent-14d cross-run deduplication
        if (
          seenBatchUrls.has(canonicalUrl) ||
          seenBatchHashes.has(contentHash) ||
          (!isOfficialSource &&
            normHead.length > 10 &&
            (seenBatchHeadlineKeys.has(normHeadlineKey) ||
              seenNonOfficialHeadlinePubKeys.has(normHeadlinePubKey)))
        ) {
          srcDuplicates++;
          continue;
        }
        seenBatchUrls.add(canonicalUrl);
        seenBatchHashes.add(contentHash);
        if (!isOfficialSource && normHead.length > 10) {
          seenBatchHeadlineKeys.add(normHeadlineKey);
          seenNonOfficialHeadlinePubKeys.add(normHeadlinePubKey);
        }

        candidates.push({
          item,
          canonicalUrl,
          contentHash,
          publisher,
          collectedAt,
          originalPublishedRaw,
          publishedAt,
          publishedAtIso,
          publishedTimeAvailable,
          dateKey,
          relevance,
        });
      }

      // Batch DB duplicate lookup for older articles beyond the 14-day preload window
      let newCandidates = candidates;
      if (candidates.length > 0) {
        const candidateUrls = candidates.map((c) => c.canonicalUrl);
        const candidateHashes = candidates.map((c) => c.contentHash);
        const existingDocs = await articlesCol
          .find(
            {
              $or: [
                { canonicalUrl: { $in: candidateUrls } },
                { contentHash: { $in: candidateHashes } },
              ],
            },
            { projection: { _id: 0, canonicalUrl: 1, contentHash: 1 } }
          )
          .toArray();
        const existingUrls = new Set(existingDocs.map((d) => d.canonicalUrl));
        const existingHashes = new Set(existingDocs.map((d) => d.contentHash));

        newCandidates = candidates.filter((c) => {
          if (
            existingUrls.has(c.canonicalUrl) ||
            existingHashes.has(c.contentHash)
          ) {
            srcDuplicates++;
            return false;
          }
          return true;
        });
      }

      const hitSoftDeadline =
        collectionDeadlineMs !== null && Date.now() >= collectionDeadlineMs;

      if (hitSoftDeadline && newCandidates.length > 0) {
        sourceResults.push({
          sourceId: source.sourceId,
          sourceName: source.name,
          type: source.type,
          status: "skipped",
          parsed: cappedItems.length,
          relevant: srcRelevant,
          inserted: 0,
          duplicates: srcDuplicates,
          durationMs: fetchDurationMs + (Date.now() - processStart),
          error: "Deferred verification to stay within pipeline time budget.",
        });
        itemsParsed += cappedItems.length;
        itemsRelevant += srcRelevant;
        duplicatesSkipped += srcDuplicates;
        continue;
      }

      const ARTICLE_VERIFY_CONCURRENCY = 4;
      let nextCandidateIdx = 0;

      async function verifyAndInsertWorker() {
        while (true) {
          if (
            collectionDeadlineMs !== null &&
            Date.now() >= collectionDeadlineMs
          ) {
            break;
          }
          const cIdx = nextCandidateIdx++;
          if (cIdx >= newCandidates.length) break;
          const candidate = newCandidates[cIdx];
          const {
            item,
            canonicalUrl,
            contentHash,
            publisher,
            collectedAt,
            originalPublishedRaw,
            publishedAt,
            publishedAtIso,
            publishedTimeAvailable,
            dateKey,
            relevance,
          } = candidate;

          const upgradeRssThumb = shouldUpgradeRssImageToOg(item.rssImageUrl);
          const rssImageHealthy =
            !upgradeRssThumb &&
            Boolean(item.rssImageUrl) &&
            !isTopicMismatchedImage(item.rssImageUrl!, item.headline, "", dateKey) &&
            (await verifyImageUrlHealth(item.rssImageUrl!));

          // Verify source URL accessibility and resolve og:image if RSS image is missing, unhealthy, or a low-res thumb stub
          const urlCheck = await verifySourceArticleUrl(item.url, {
            sourceType: source.type,
            needOgImage: !rssImageHealthy || upgradeRssThumb,
            headline: item.headline,
          });

          // If official PDF notice had no date in HTML/filename, use static PDF Last-Modified header
          const effectiveDateMeta =
            !publishedAt &&
            source.collectionMethod === "html_notices" &&
            urlCheck.lastModified
              ? normalizeDate(urlCheck.lastModified, collectedAt)
              : {
                  originalPublishedRaw,
                  publishedAt,
                  publishedAtIso,
                  publishedTimeAvailable,
                  dateKey,
                };

          let finalImageUrl: string | null = null;
          let finalImageSource: ImageSourceType = "category_fallback";

          if (rssImageHealthy && item.rssImageUrl) {
            finalImageUrl = item.rssImageUrl;
            finalImageSource = item.rssImageSource;
          } else if (
            urlCheck.ogImageUrl &&
            !isTopicMismatchedImage(
              urlCheck.ogImageUrl,
              item.headline,
              "",
              effectiveDateMeta.dateKey
            )
          ) {
            finalImageUrl = urlCheck.ogImageUrl;
            finalImageSource = urlCheck.imageSource ?? "og_image";
          }

          const slug = createDeterministicSlug(item.headline, canonicalUrl);
          const collectionLagHours =
            effectiveDateMeta.publishedTimeAvailable &&
            effectiveDateMeta.publishedAt
              ? Math.max(
                  0,
                  Math.round(
                    ((collectedAt.getTime() -
                      effectiveDateMeta.publishedAt.getTime()) /
                      3600000) *
                      10
                  ) / 10
                )
              : null;
          const isBreaking =
            effectiveDateMeta.publishedTimeAvailable &&
            collectionLagHours !== null &&
            collectionLagHours <= 24 &&
            relevance.relevanceScore >= 6.5;
          const isArchivalFeedNotice =
            effectiveDateMeta.publishedAt !== null &&
            collectedAt.getTime() - effectiveDateMeta.publishedAt.getTime() >
              168 * 3600000;

          const doc: CollectedNewsDocument = {
            slug,
            originalHeadline: item.headline,
            originalUrl: item.url,
            canonicalUrl,
            contentHash,
            publisher,
            originalPublishedRaw: effectiveDateMeta.originalPublishedRaw,
            publishedAt: effectiveDateMeta.publishedAt,
            publishedAtIso: effectiveDateMeta.publishedAtIso,
            publishedTimeAvailable: effectiveDateMeta.publishedTimeAvailable,
            dateKey: effectiveDateMeta.dateKey,
            collectedAt,
            collectedAtIso: collectedAt.toISOString(),
            collectionLagHours,
            isBreaking,
            location: relevance.primaryLocation,
            matchedLocations: relevance.matchedLocations,
            category: relevance.category,
            intelligenceCategory: relevance.intelligenceCategory,
            ncrClassification: relevance.ncrClassification,
            keywords: relevance.keywords,
            originalDescription:
              item.description ||
              `${item.headline} — Reported by ${publisher}. Open original source for full article.`,
            governmentAnnouncement: relevance.governmentAnnouncement,
            entities: relevance.entities,
            eventCluster: null,
            imageUrl: finalImageUrl,
            imageSource: finalImageSource,
            imageAttribution: finalImageUrl ? publisher : null,
            verificationStatus: urlCheck.verificationStatus,
            verificationNotes: urlCheck.verificationNotes,
            urlHttpStatus: urlCheck.urlHttpStatus,
            urlVerifiedAt: urlCheck.urlVerifiedAt,
            language: "en",
            sourceId: source.sourceId,
            sourceName: source.name,
            isNcrRelevant: true,
            collectionOrigin: isArchivalFeedNotice
              ? "historical_backfill"
              : "live",
            historicalMethod: isArchivalFeedNotice ? "rss_feed_archive" : null,
            backfillRange: null,
            impactLabel: relevance.impactLabel,
            relevanceScore: relevance.relevanceScore,
            aiStatus: "pending",
            aiModel: null,
            aiProcessedAt: null,
            aiProcessedAtIso: null,
            aiAttempts: 0,
            aiLastError: null,
            aiProcessingLockAt: null,
            aiAnalysis: null,
          };

          try {
            const upsertRes = await articlesCol.updateOne(
              { canonicalUrl },
              { $setOnInsert: doc },
              { upsert: true }
            );
            if (upsertRes.upsertedCount > 0) {
              srcInserted++;
              await syncArticleIntelligenceToCollections(db, doc).catch(
                () => null
              );
            } else {
              srcDuplicates++;
            }
          } catch (err: unknown) {
            // Handle unique index race on contentHash or slug gracefully as duplicate
            const mongoErr = err as { code?: number };
            if (mongoErr?.code === 11000) {
              srcDuplicates++;
            } else {
              throw err;
            }
          }
        }
      }

      if (newCandidates.length > 0) {
        await Promise.all(
          Array.from(
            {
              length: Math.min(
                ARTICLE_VERIFY_CONCURRENCY,
                newCandidates.length
              ),
            },
            () => verifyAndInsertWorker()
          )
        );
      }

      sourcesSucceeded++;
      itemsParsed += cappedItems.length;
      itemsRelevant += srcRelevant;
      itemsInserted += srcInserted;
      duplicatesSkipped += srcDuplicates;

      const finishIso = new Date().toISOString();
      const durationMs = fetchDurationMs + (Date.now() - processStart);
      await sourcesCol.updateOne(
        { sourceId: source.sourceId },
        {
          $set: {
            lastAttemptAt: attemptIso,
            lastSuccessAt: finishIso,
            lastHttpStatus: sourceHttpStatus,
            lastDurationMs: durationMs,
            lastParsedCount: cappedItems.length,
            lastRelevantCount: srcRelevant,
            lastError: null,
            lastFetchedCount: srcInserted,
            consecutiveFailures: 0,
            updatedAt: finishIso,
          },
          $inc: { totalCollectedCount: srcInserted },
        }
      );

      sourceResults.push({
        sourceId: source.sourceId,
        sourceName: source.name,
        type: source.type,
        status: "success",
        parsed: cappedItems.length,
        relevant: srcRelevant,
        inserted: srcInserted,
        duplicates: srcDuplicates,
        durationMs,
        error: null,
      });
    } catch (err) {
      sourcesFailed++;
      const message =
        err instanceof Error ? err.message : "Unknown source error";
      const errStatus =
        typeof err === "object" && err !== null && "httpStatus" in err
          ? Number((err as { httpStatus?: number }).httpStatus ?? null)
          : null;
      const failIso = new Date().toISOString();
      const durationMs =
        (payload?.kind === "error" ? payload.durationMs : 0) +
        (Date.now() - processStart);

      await sourcesCol.updateOne(
        { sourceId: source.sourceId },
        {
          $set: {
            lastAttemptAt: attemptIso,
            lastFailedAt: failIso,
            lastHttpStatus: Number.isFinite(errStatus) ? errStatus : null,
            lastDurationMs: durationMs,
            lastParsedCount: 0,
            lastRelevantCount: 0,
            lastFetchedCount: 0,
            lastError: message.slice(0, 300),
            updatedAt: failIso,
          },
          $inc: { consecutiveFailures: 1 },
        }
      );

      sourceResults.push({
        sourceId: source.sourceId,
        sourceName: source.name,
        type: source.type,
        status: "failed",
        parsed: 0,
        relevant: 0,
        inserted: 0,
        duplicates: 0,
        durationMs,
        error: message.slice(0, 300),
      });
    }
  }

  if (itemsInserted > 0) {
    await assignEventClusters(db).catch(() => null);
  }

  const completedAt = new Date();
  const runStatus: CollectionRunDocument["status"] =
    sourcesFailed === 0
      ? "completed"
      : sourcesSucceeded > 0
      ? "partial"
      : "failed";

  const runDoc: CollectionRunDocument = {
    runId,
    triggeredBy: options.triggeredBy ?? "api",
    startedAt,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
    status: runStatus,
    sourcesAttempted: sources.length,
    sourcesSucceeded,
    sourcesFailed,
    itemsParsed,
    itemsRelevant,
    itemsInserted,
    duplicatesSkipped,
    sourceResults,
  };

  await runsCol.insertOne(runDoc);
  return runDoc;
}
