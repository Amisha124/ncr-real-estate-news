import crypto from "crypto";
import { getDatabase } from "@/lib/mongodb";
import { fetchWithRetry, parseRssOrAtomItems } from "@/lib/news/collector";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import {
  extractBoundedHeadHtml,
  extractOgImageFromHtml,
  isTopicMismatchedImage,
  isValidImageUrl,
  shouldUpgradeRssImageToOg,
} from "@/lib/news/media";
import {
  computeContentHash,
  createDeterministicSlug,
  formatIstDateKey,
  normalizeDate,
  normalizeUrl,
  stripHtmlAndEntities,
} from "@/lib/news/normalizer";
import { evaluateNcrRealtyRelevance } from "@/lib/news/relevance";
import { BOT_USER_AGENT, isUrlAllowedByRobots } from "@/lib/news/robots";
import {
  verifyImageUrlHealth,
  verifySourceArticleUrl,
} from "@/lib/news/verifier";
import {
  BackfillSourceSummary,
  CollectedNewsDocument,
  HistoricalBackfillRunDocument,
  ImageSourceType,
  NewsSourceConfig,
} from "@/types/collector";

export interface HistoricalBackfillOptions {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  keywords?: string;
  maxArticles?: number;
  triggeredBy?: "manual" | "api";
}

interface HistoricalCandidate {
  url: string;
  headline?: string;
  description?: string;
  publishedRaw: string | null;
  imageUrl?: string | null;
  imageSource?: ImageSourceType;
  publisher: string;
  sourceConfig: NewsSourceConfig;
  method: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const URL_NCR_SLUGS = [
  "delhi",
  "gurugram",
  "gurgaon",
  "noida",
  "greater-noida",
  "ghaziabad",
  "faridabad",
  "sohna",
  "manesar",
  "jewar",
  "yamuna-expressway",
  "dwarka-expressway",
  "ncr",
  "yeida",
  "dda",
  "gmda",
  "rera",
  "real-estate",
  "realty",
  "housing",
  "property",
  "metro",
  "rrts",
  "rbi",
  "home-loan",
  "repo-rate",
  "residential",
  "commercial",
  "infrastructure",
];

const ET_REALTY_SOURCE: NewsSourceConfig = {
  sourceId: "et-realty-archive-sitemap",
  name: "ET Realty — Historical Archive Sitemap",
  url: "https://realty.economictimes.indiatimes.com/jcms-sitemaps/realty/monthly/sitemap-index.xml",
  type: "publication",
  publisher: "ET Realty",
  enabled: true,
  geographicCoverage: ["All NCR", "Delhi", "Gurugram", "Noida"],
  defaultCategory: "Top Developments",
  reliability: {
    tier: "Industry Specialist",
    score: 9.2,
    notes: "ET Realty official monthly sitemap historical archive",
  },
  rateLimitMs: 350,
  respectRobotsTxt: true,
};

const HT_ARCHIVE_SOURCE: NewsSourceConfig = {
  sourceId: "ht-archive-sitemap",
  name: "Hindustan Times — Real Estate & NCR Archive",
  url: "https://www.hindustantimes.com/sitemap/index.xml",
  type: "publication",
  publisher: "Hindustan Times",
  enabled: true,
  geographicCoverage: ["All NCR", "Delhi", "Gurugram", "Noida"],
  defaultCategory: "Top Developments",
  reliability: {
    tier: "Tier-1 National",
    score: 8.9,
    notes: "Hindustan Times official monthly sitemap archive",
  },
  rateLimitMs: 350,
  respectRobotsTxt: true,
};

const IE_ARCHIVE_SOURCE: NewsSourceConfig = {
  sourceId: "indian-express-archive",
  name: "The Indian Express — Daily & Delhi Archive",
  url: "https://indianexpress.com/sitemap.xml",
  type: "rss",
  publisher: "The Indian Express",
  enabled: true,
  geographicCoverage: ["Delhi", "Gurugram", "Noida", "Faridabad", "Ghaziabad"],
  defaultCategory: "High-Impact News",
  reliability: {
    tier: "Tier-1 National",
    score: 9.0,
    notes: "The Indian Express daily XML sitemap & paginated Delhi RSS",
  },
  rateLimitMs: 350,
  respectRobotsTxt: true,
};

const WAYBACK_ARCHIVE_SOURCE: NewsSourceConfig = {
  sourceId: "wayback-rss-snapshots",
  name: "Internet Archive — Historical Publisher RSS Snapshots",
  url: "https://web.archive.org/cdx/search/cdx",
  type: "official",
  publisher: "Archived Publisher Feeds",
  enabled: true,
  geographicCoverage: ["All NCR", "National Macro"],
  defaultCategory: "Market Developments",
  reliability: {
    tier: "API Aggregator",
    score: 8.5,
    notes: "Preserved RSS snapshots from ET Realty, HT Real Estate, Indian Express & RBI",
  },
  rateLimitMs: 500,
  respectRobotsTxt: false,
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function getMonthsBetween(
  startDate: string,
  endDate: string
): { year: number; monthIndex: number; monthName: string }[] {
  const [sy, sm] = startDate.split("-").map(Number);
  const [ey, em] = endDate.split("-").map(Number);
  const out: { year: number; monthIndex: number; monthName: string }[] = [];

  let y = ey;
  let m = em - 1;
  while (y > sy || (y === sy && m >= sm - 1)) {
    out.push({ year: y, monthIndex: m, monthName: MONTH_NAMES[m] });
    m--;
    if (m < 0) {
      m = 11;
      y--;
    }
    if (out.length >= 24) break;
  }
  return out;
}

function getSampledDatesBetween(
  startDate: string,
  endDate: string,
  maxDays = 10
): string[] {
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return [];
  }

  const totalDays = Math.floor((endMs - startMs) / 86400000) + 1;
  if (totalDays <= maxDays) {
    const dates: string[] = [];
    for (let ms = endMs; ms >= startMs; ms -= 86400000) {
      dates.push(new Date(ms).toISOString().slice(0, 10));
    }
    return dates;
  }

  const step = Math.max(1, Math.floor((totalDays - 1) / (maxDays - 1)));
  const sampled: string[] = [];
  for (let i = 0; i < totalDays; i += step) {
    const ms = endMs - i * 86400000;
    if (ms >= startMs) {
      sampled.push(new Date(ms).toISOString().slice(0, 10));
    }
    if (sampled.length >= maxDays) break;
  }
  return sampled;
}

function urlMatchesSlugFilter(url: string, extraKeywords?: string): boolean {
  const lower = url.toLowerCase();
  const hasNcrOrRealty = URL_NCR_SLUGS.some((kw) => lower.includes(kw));
  if (!hasNcrOrRealty) return false;

  if (extraKeywords && extraKeywords.trim()) {
    const tokens = extraKeywords
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    if (tokens.length > 0 && !tokens.some((tok) => lower.includes(tok))) {
      return false;
    }
  }
  return true;
}

function extractUrlBlocksFromSitemapXml(xmlText: string): {
  loc: string;
  lastmod: string | null;
}[] {
  const blocks: { loc: string; lastmod: string | null }[] = [];
  const urlBlockRegex = /<url>([\s\S]*?)<\/url>/gi;
  let match: RegExpExecArray | null;

  while ((match = urlBlockRegex.exec(xmlText)) !== null) {
    const inner = match[1];
    const locMatch = inner.match(/<loc>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/loc>/i);
    if (!locMatch) continue;
    const loc = locMatch[1].trim();
    const lastmodMatch = inner.match(
      /<lastmod>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/lastmod>/i
    );
    blocks.push({
      loc,
      lastmod: lastmodMatch ? lastmodMatch[1].trim() : null,
    });
  }

  return blocks;
}

function decodeMetaContent(raw: string | undefined | null): string {
  return raw ? stripHtmlAndEntities(raw) : "";
}

function extractHtmlMetaTag(html: string, attrName: string, attrVal: string): string {
  const p1 = new RegExp(
    `<meta[^>]+${attrName}=["']${attrVal}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const p2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${attrVal}["']`,
    "i"
  );
  return decodeMetaContent(html.match(p1)?.[1] ?? html.match(p2)?.[1] ?? "");
}

async function fetchHtmlArticleMetadata(
  articleUrl: string,
  fallbackHeadline?: string,
  fallbackPublishedRaw?: string | null
): Promise<{
  ok: boolean;
  blocked: boolean;
  httpStatus: number | null;
  headline: string;
  description: string;
  publishedRaw: string | null;
  ogImageUrl: string | null;
}> {
  const allowed = await isUrlAllowedByRobots(articleUrl);
  if (!allowed) {
    return {
      ok: false,
      blocked: true,
      httpStatus: null,
      headline: fallbackHeadline ?? "",
      description: "",
      publishedRaw: fallbackPublishedRaw ?? null,
      ogImageUrl: null,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);

  try {
    const res = await fetch(articleUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": BOT_USER_AGENT,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        blocked: res.status === 401 || res.status === 403 || res.status === 429,
        httpStatus: res.status,
        headline: fallbackHeadline ?? "",
        description: "",
        publishedRaw: fallbackPublishedRaw ?? null,
        ogImageUrl: null,
      };
    }

    const html = extractBoundedHeadHtml(await res.text());
    const titleTag = stripHtmlAndEntities(
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""
    )
      .replace(/\s*[|\-–]\s*(ET Realty|Hindustan Times|The Indian Express).*$/i, "")
      .trim();

    const ogTitle = extractHtmlMetaTag(html, "property", "og:title");
    const headline = ogTitle || titleTag || fallbackHeadline || "";
    const description =
      extractHtmlMetaTag(html, "property", "og:description") ||
      extractHtmlMetaTag(html, "name", "description") ||
      "";
    const publishedRaw =
      extractHtmlMetaTag(html, "property", "article:published_time") ||
      extractHtmlMetaTag(html, "name", "publish-date") ||
      extractHtmlMetaTag(html, "name", "pubdate") ||
      html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1] ||
      fallbackPublishedRaw ||
      null;
    const ogImageUrl = extractOgImageFromHtml(html, res.url || articleUrl, headline);

    return {
      ok: true,
      blocked: false,
      httpStatus: res.status,
      headline,
      description,
      publishedRaw,
      ogImageUrl,
    };
  } catch {
    clearTimeout(timer);
    return {
      ok: false,
      blocked: false,
      httpStatus: null,
      headline: fallbackHeadline ?? "",
      description: "",
      publishedRaw: fallbackPublishedRaw ?? null,
      ogImageUrl: null,
    };
  }
}

async function gatherEtRealtyCandidates(
  startDate: string,
  endDate: string,
  keywords?: string
): Promise<{ candidates: HistoricalCandidate[]; note: string | null }> {
  const months = getMonthsBetween(startDate, endDate).slice(0, 6);
  const candidates: HistoricalCandidate[] = [];

  let anyFetched = false;
  for (const m of months) {
    const sitemapUrl = `https://realty.economictimes.indiatimes.com/jcms-sitemaps/realty/monthly/${m.year}-${m.monthName}-1.xml`;
    if (!(await isUrlAllowedByRobots(sitemapUrl))) continue;

    const res = await fetchWithRetry(sitemapUrl, 1).catch(() => ({
      ok: false,
      status: 0,
      text: "",
    }));
    if (!res.ok) continue;
    anyFetched = true;

    const entries = extractUrlBlocksFromSitemapXml(res.text);
    const perDateCount = new Map<string, number>();
    for (const entry of entries) {
      if (!entry.lastmod) continue;
      const { dateKey } = normalizeDate(entry.lastmod);
      if (dateKey < startDate || dateKey > endDate) continue;
      if (!urlMatchesSlugFilter(entry.loc, keywords)) continue;

      const dayCount = perDateCount.get(dateKey) ?? 0;
      if (dayCount >= 4) continue;
      perDateCount.set(dateKey, dayCount + 1);

      candidates.push({
        url: entry.loc,
        publishedRaw: entry.lastmod,
        publisher: ET_REALTY_SOURCE.publisher,
        sourceConfig: ET_REALTY_SOURCE,
        method: "et-realty-monthly-sitemap",
      });
    }
    await sleep(180);
  }

  return {
    candidates: candidates.slice(0, 45),
    note: anyFetched
      ? null
      : "No ET Realty monthly archive sitemaps found for selected months.",
  };
}

async function gatherHindustanTimesCandidates(
  startDate: string,
  endDate: string,
  keywords?: string
): Promise<{ candidates: HistoricalCandidate[]; note: string | null }> {
  const months = getMonthsBetween(startDate, endDate).slice(0, 3);
  const candidates: HistoricalCandidate[] = [];
  let anyFetched = false;

  for (const m of months) {
    const monthLower = m.monthName.toLowerCase();
    const sitemapUrl = `https://www.hindustantimes.com/sitemap/${monthLower}-${m.year}.xml`;
    if (!(await isUrlAllowedByRobots(sitemapUrl))) continue;

    const res = await fetchWithRetry(sitemapUrl, 1).catch(() => ({
      ok: false,
      status: 0,
      text: "",
    }));
    if (!res.ok) continue;
    anyFetched = true;

    const urlBlockRegex = /<url>([\s\S]*?)<\/url>/gi;
    let match: RegExpExecArray | null;
    let addedThisMonth = 0;
    while ((match = urlBlockRegex.exec(res.text)) !== null) {
      const inner = match[1];
      const locMatch = inner.match(/<loc>([^<]+)<\/loc>/i);
      if (!locMatch) continue;
      const loc = locMatch[1].trim();
      const lower = loc.toLowerCase();
      const isTargetSection =
        lower.includes("/real-estate/") ||
        lower.includes("/cities/delhi-news/") ||
        lower.includes("/cities/gurugram-news/") ||
        lower.includes("/cities/noida-news/");
      if (!isTargetSection) continue;
      if (!urlMatchesSlugFilter(loc, keywords)) continue;

      const lastmodMatch = inner.match(/<lastmod>([^<]+)<\/lastmod>/i);
      const lastmod = lastmodMatch ? lastmodMatch[1].trim() : null;
      if (!lastmod) continue;
      const { dateKey } = normalizeDate(lastmod);
      if (dateKey < startDate || dateKey > endDate) continue;

      candidates.push({
        url: loc,
        publishedRaw: lastmod,
        publisher: HT_ARCHIVE_SOURCE.publisher,
        sourceConfig: HT_ARCHIVE_SOURCE,
        method: "ht-monthly-sitemap",
      });

      addedThisMonth++;
      if (addedThisMonth >= 12 || candidates.length >= 30) break;
    }
    if (candidates.length >= 30) break;
    await sleep(200);
  }

  return {
    candidates,
    note: anyFetched
      ? null
      : "No Hindustan Times monthly sitemap accessible for selected months.",
  };
}

async function gatherIndianExpressCandidates(
  startDate: string,
  endDate: string,
  keywords?: string
): Promise<{ candidates: HistoricalCandidate[]; note: string | null }> {
  const candidates: HistoricalCandidate[] = [];
  const sampledDates = getSampledDatesBetween(startDate, endDate, 8);
  let anyOk = false;

  for (const dateStr of sampledDates) {
    const [yyyy, mm, dd] = dateStr.split("-");
    const sitemapUrl = `https://indianexpress.com/sitemap.xml?yyyy=${yyyy}&mm=${mm}&dd=${dd}`;
    if (!(await isUrlAllowedByRobots(sitemapUrl))) continue;

    const res = await fetchWithRetry(sitemapUrl, 1).catch(() => ({
      ok: false,
      status: 0,
      text: "",
    }));
    if (!res.ok) continue;
    anyOk = true;

    const entries = extractUrlBlocksFromSitemapXml(res.text);
    for (const entry of entries) {
      const lower = entry.loc.toLowerCase();
      const inDelhiOrBusiness =
        lower.includes("/cities/delhi/") ||
        lower.includes("/business/") ||
        lower.includes("/india/");
      if (!inDelhiOrBusiness) continue;
      if (!urlMatchesSlugFilter(entry.loc, keywords)) continue;

      const { dateKey } = normalizeDate(entry.lastmod);
      if (dateKey < startDate || dateKey > endDate) continue;

      candidates.push({
        url: entry.loc,
        publishedRaw: entry.lastmod,
        publisher: IE_ARCHIVE_SOURCE.publisher,
        sourceConfig: IE_ARCHIVE_SOURCE,
        method: "indian-express-daily-sitemap",
      });
      if (candidates.length >= 18) break;
    }
    if (candidates.length >= 18) break;
    await sleep(160);
  }

  return {
    candidates,
    note: anyOk
      ? null
      : "Indian Express daily sitemaps returned no accessible entries.",
  };
}

async function gatherWaybackRssCandidates(
  startDate: string,
  endDate: string
): Promise<{ candidates: HistoricalCandidate[]; note: string | null }> {
  const targetFeeds: { feedUrl: string; publisher: string }[] = [
    {
      feedUrl: "https://realty.economictimes.indiatimes.com/rss/topstories",
      publisher: "ET Realty",
    },
    {
      feedUrl: "https://www.hindustantimes.com/feeds/rss/real-estate/rssfeed.xml",
      publisher: "Hindustan Times",
    },
    {
      feedUrl: "https://indianexpress.com/section/cities/delhi/feed/",
      publisher: "The Indian Express",
    },
    {
      feedUrl: "https://rbi.org.in/pressreleases_rss.xml",
      publisher: "Reserve Bank of India",
    },
  ];

  // Expand CDX query window by +14 days after endDate so articles published inside [startDate, endDate]
  // are captured even if the snapshot was archived slightly after publication.
  const fromCompact = startDate.replace(/-/g, "");
  const expandedEnd = new Date(
    Date.parse(`${endDate}T00:00:00Z`) + 14 * 86400000
  );
  const toCompact = expandedEnd.toISOString().slice(0, 10).replace(/-/g, "");

  const candidates: HistoricalCandidate[] = [];
  let cdxReachable = false;

  for (const target of targetFeeds) {
    const cdxUrl = `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(
      target.feedUrl
    )}&from=${fromCompact}&to=${toCompact}&output=json&filter=statuscode:200&collapse=timestamp:6&limit=3`;

    const cdxRes = await fetchWithRetry(cdxUrl, 0).catch(() => ({
      ok: false,
      status: 0,
      text: "",
    }));
    if (!cdxRes.ok) continue;
    cdxReachable = true;

    let rows: string[][] = [];
    try {
      rows = JSON.parse(cdxRes.text) as string[][];
    } catch {
      continue;
    }
    if (!Array.isArray(rows) || rows.length <= 1) continue;

    for (const row of rows.slice(1, 4)) {
      const timestamp = row[1];
      const origUrl = row[2];
      if (!timestamp || !origUrl) continue;

      const snapshotUrl = `https://web.archive.org/web/${timestamp}id_/${origUrl}`;
      const xmlRes = await fetchWithRetry(snapshotUrl, 0).catch(() => ({
        ok: false,
        status: 0,
        text: "",
      }));
      if (!xmlRes.ok) continue;

      const items = parseRssOrAtomItems(xmlRes.text);
      for (const item of items) {
        if (!item.publishedRaw) continue;
        const { publishedAt, dateKey } = normalizeDate(item.publishedRaw);
        if (!publishedAt || dateKey < startDate || dateKey > endDate) continue;

        candidates.push({
          url: item.url,
          headline: item.headline,
          description: item.description,
          publishedRaw: item.publishedRaw,
          imageUrl: item.rssImageUrl,
          imageSource: item.rssImageSource,
          publisher: item.publisherOverride || target.publisher,
          sourceConfig: WAYBACK_ARCHIVE_SOURCE,
          method: "wayback-rss-snapshot",
        });
      }
      await sleep(250);
    }
  }

  return {
    candidates: candidates.slice(0, 25),
    note: cdxReachable
      ? null
      : "Internet Archive Wayback CDX API was unreachable or returned no snapshots for this window.",
  };
}

async function gatherNewsDataArchiveCandidates(
  startDate: string,
  endDate: string,
  keywords?: string
): Promise<{
  configured: boolean;
  candidates: HistoricalCandidate[];
  note: string | null;
}> {
  const apiKey = process.env.NEWSDATA_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      candidates: [],
      note: "Optional NEWSDATA_API_KEY is not configured.",
    };
  }

  const endpoint = new URL("https://newsdata.io/api/1/archive");
  endpoint.searchParams.set("apikey", apiKey);
  endpoint.searchParams.set("country", "in");
  endpoint.searchParams.set("language", "en");
  endpoint.searchParams.set("from_date", startDate);
  endpoint.searchParams.set("to_date", endDate);
  endpoint.searchParams.set(
    "q",
    keywords?.trim()
      ? `${keywords.trim()} AND (Delhi OR NCR OR Noida OR Gurugram OR real estate)`
      : "Delhi NCR real estate OR Noida OR Gurugram OR Jewar"
  );

  const res = await fetchWithRetry(endpoint.toString(), 1).catch(() => ({
    ok: false,
    status: 0,
    text: "",
  }));

  if (!res.ok) {
    return {
      configured: true,
      candidates: [],
      note: `NewsData.io Archive API returned HTTP ${res.status} (paid archive tier or rate limit).`,
    };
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

  const apiSource: NewsSourceConfig = {
    sourceId: "newsdata-ncr-archive",
    name: "NewsData.io — Historical Archive API",
    url: "https://newsdata.io/api/1/archive",
    type: "api",
    publisher: "NewsData.io",
    enabled: true,
    geographicCoverage: ["All NCR"],
    defaultCategory: "Market Developments",
    reliability: {
      tier: "API Aggregator",
      score: 8.2,
      notes: "Permitted historical JSON news archive API",
    },
    rateLimitMs: 500,
    respectRobotsTxt: false,
  };

  const candidates: HistoricalCandidate[] = (json.results ?? [])
    .filter((r) => r.title && r.link && r.pubDate)
    .map((r) => ({
      url: r.link!.trim(),
      headline: stripHtmlAndEntities(r.title!),
      description: stripHtmlAndEntities(r.description ?? ""),
      publishedRaw: r.pubDate ?? null,
      imageUrl: isValidImageUrl(r.image_url) ? r.image_url!.trim() : null,
      imageSource: isValidImageUrl(r.image_url)
        ? "publisher_image"
        : "category_fallback",
      publisher: r.source_id || "NewsData.io",
      sourceConfig: apiSource,
      method: "newsdata-archive-api",
    }));

  return {
    configured: true,
    candidates,
    note: candidates.length === 0 ? "No NewsData.io archive matches found." : null,
  };
}

export async function runHistoricalBackfill(
  options: HistoricalBackfillOptions
): Promise<HistoricalBackfillRunDocument> {
  const startedAt = new Date();
  const todayIst = formatIstDateKey(startedAt);
  const startDate = options.startDate.trim();
  const endDate = options.endDate.trim();
  const keywords = options.keywords?.trim() || null;

  if (!isValidDateKey(startDate) || !isValidDateKey(endDate)) {
    throw new Error("Start Date and End Date must be valid YYYY-MM-DD dates.");
  }
  if (startDate > endDate) {
    throw new Error("Start Date must be earlier than or equal to End Date.");
  }
  if (startDate > todayIst) {
    throw new Error("Start Date cannot be in the future.");
  }

  const effectiveEnd = endDate > todayIst ? todayIst : endDate;
  const maxArticles = Math.min(Math.max(options.maxArticles ?? 25, 1), 50);

  const db = await getDatabase();
  await ensureNewsIndexes(db);
  const articlesCol = db.collection<CollectedNewsDocument>(
    COLLECTIONS.NEWS_ARTICLES
  );
  const backfillRunsCol = db.collection<HistoricalBackfillRunDocument>(
    COLLECTIONS.HISTORICAL_BACKFILL_RUNS
  );

  const runId = `backfill-${startedAt.toISOString().replace(/[:.]/g, "-")}-${crypto
    .randomBytes(3)
    .toString("hex")}`;

  const seenUrls = new Set<string>();
  const seenHashes = new Set<string>();
  const sourceResults: BackfillSourceSummary[] = [];

  let totalInserted = 0;
  let totalDuplicates = 0;
  let totalRelevant = 0;
  let totalInspected = 0;

  async function processCandidateBatch(
    sourceId: string,
    sourceName: string,
    method: string,
    batch: HistoricalCandidate[],
    gatherNote: string | null,
    skippedReason?: BackfillSourceSummary["status"]
  ) {
    const t0 = Date.now();
    if (skippedReason) {
      sourceResults.push({
        sourceId,
        sourceName,
        method,
        status: skippedReason,
        candidatesInspected: 0,
        relevant: 0,
        inserted: 0,
        duplicates: 0,
        durationMs: Date.now() - t0,
        note: gatherNote,
      });
      return;
    }

    let inspected = 0;
    let relevantCount = 0;
    let inserted = 0;
    let duplicates = 0;
    let robotsSkipped = 0;

    for (const candidate of batch) {
      if (totalInserted >= maxArticles || inspected >= Math.max(maxArticles * 2, 24)) {
        break;
      }
      const canonicalUrl = normalizeUrl(candidate.url);
      if (!canonicalUrl) continue;

      if (seenUrls.has(canonicalUrl)) {
        duplicates++;
        continue;
      }

      // Check existing DB canonicalUrl early to avoid redundant remote HTML requests
      const existingByUrl = await articlesCol.findOne(
        { canonicalUrl },
        { projection: { _id: 1 } }
      );
      if (existingByUrl) {
        seenUrls.add(canonicalUrl);
        duplicates++;
        continue;
      }

      inspected++;

      let headline = candidate.headline ?? "";
      let description = candidate.description ?? "";
      let publishedRaw = candidate.publishedRaw;
      let rssOrOgImage = candidate.imageUrl ?? null;
      let imageSource: ImageSourceType =
        candidate.imageSource ?? "category_fallback";
      let alreadyVerifiedHttpStatus: number | null = null;

      // Fetch HTML metadata when sitemap candidate didn't include headline/description/image
      if (!headline || !description) {
        const meta = await fetchHtmlArticleMetadata(
          candidate.url,
          headline,
          publishedRaw
        );
        if (meta.blocked) {
          robotsSkipped++;
          continue;
        }
        if (!meta.ok && !headline) {
          continue;
        }
        if (meta.ok) {
          alreadyVerifiedHttpStatus = meta.httpStatus;
        }
        headline = meta.headline || headline;
        description = meta.description || description;
        publishedRaw = meta.publishedRaw || publishedRaw;
        if (!rssOrOgImage && meta.ogImageUrl) {
          rssOrOgImage = meta.ogImageUrl;
          imageSource = "og_image";
        }
      }

      if (!headline || !publishedRaw) continue;

      const dateInfo = normalizeDate(publishedRaw);
      // Never invent a date or store out-of-range articles into the requested range
      if (!dateInfo.publishedAt || dateInfo.dateKey < startDate || dateInfo.dateKey > effectiveEnd) {
        continue;
      }

      if (keywords) {
        const haystack = `${headline} ${description}`.toLowerCase();
        const toks = keywords
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length >= 2);
        if (toks.length > 0 && !toks.some((t) => haystack.includes(t))) {
          continue;
        }
      }

      const relevance = evaluateNcrRealtyRelevance(
        headline,
        description,
        candidate.sourceConfig
      );
      if (!relevance.isRelevant) continue;

      relevantCount++;
      const contentHash = computeContentHash(
        headline,
        candidate.publisher,
        dateInfo.dateKey
      );

      if (seenHashes.has(contentHash)) {
        duplicates++;
        continue;
      }

      const existingByHash = await articlesCol.findOne(
        { $or: [{ canonicalUrl }, { contentHash }] },
        { projection: { _id: 1 } }
      );
      if (existingByHash) {
        seenUrls.add(canonicalUrl);
        seenHashes.add(contentHash);
        duplicates++;
        continue;
      }

      seenUrls.add(canonicalUrl);
      seenHashes.add(contentHash);

      if (
        rssOrOgImage &&
        (shouldUpgradeRssImageToOg(rssOrOgImage) ||
          !isValidImageUrl(rssOrOgImage) ||
          isTopicMismatchedImage(rssOrOgImage, headline, "", dateInfo.dateKey) ||
          !(await verifyImageUrlHealth(rssOrOgImage)))
      ) {
        rssOrOgImage = null;
        imageSource = "category_fallback";
      }

      const urlCheck =
        alreadyVerifiedHttpStatus !== null && alreadyVerifiedHttpStatus < 400
          ? {
              verificationStatus:
                candidate.sourceConfig.type === "official"
                  ? ("Verified" as const)
                  : ("Publisher Reported" as const),
              verificationNotes: `Publisher URL accessible (HTTP ${alreadyVerifiedHttpStatus}).`,
              urlHttpStatus: alreadyVerifiedHttpStatus,
              urlVerifiedAt: new Date().toISOString(),
              ogImageUrl: rssOrOgImage,
              imageSource,
            }
          : await verifySourceArticleUrl(candidate.url, {
              sourceType: candidate.sourceConfig.type,
              needOgImage: !rssOrOgImage,
              headline,
            });

      const candidateOg =
        urlCheck.ogImageUrl &&
        !isTopicMismatchedImage(urlCheck.ogImageUrl, headline, "", dateInfo.dateKey)
          ? urlCheck.ogImageUrl
          : null;
      const finalImageUrl = rssOrOgImage ?? candidateOg ?? null;
      const finalImageSource: ImageSourceType = rssOrOgImage
        ? imageSource
        : candidateOg
        ? urlCheck.imageSource ?? "og_image"
        : "category_fallback";

      const now = new Date();
      const slug = createDeterministicSlug(headline, canonicalUrl);

      const doc: CollectedNewsDocument = {
        slug,
        originalHeadline: headline,
        originalUrl: candidate.url,
        canonicalUrl,
        contentHash,
        publisher: candidate.publisher,
        originalPublishedRaw: dateInfo.originalPublishedRaw,
        publishedAt: dateInfo.publishedAt,
        publishedAtIso: dateInfo.publishedAtIso,
        publishedTimeAvailable: dateInfo.publishedTimeAvailable,
        dateKey: dateInfo.dateKey,
        collectedAt: now,
        collectedAtIso: now.toISOString(),
        location: relevance.primaryLocation,
        matchedLocations: relevance.matchedLocations,
        category: relevance.category,
        keywords: relevance.keywords,
        originalDescription:
          description ||
          `${headline} — Historical dispatch published by ${candidate.publisher}.`,
        imageUrl: finalImageUrl,
        imageSource: finalImageSource,
        imageAttribution: finalImageUrl ? candidate.publisher : null,
        verificationStatus: urlCheck.verificationStatus,
        verificationNotes: `${urlCheck.verificationNotes} Imported via ${candidate.method}.`,
        urlHttpStatus: urlCheck.urlHttpStatus,
        urlVerifiedAt: urlCheck.urlVerifiedAt,
        language: "en",
        sourceId: candidate.sourceConfig.sourceId,
        sourceName: candidate.sourceConfig.name,
        collectionOrigin: "historical_backfill",
        historicalMethod: candidate.method,
        backfillRange: { startDate, endDate: effectiveEnd },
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
        const res = await articlesCol.updateOne(
          { canonicalUrl },
          { $setOnInsert: doc },
          { upsert: true }
        );
        if (res.upsertedCount > 0) {
          inserted++;
          totalInserted++;
        } else {
          duplicates++;
        }
      } catch (err: unknown) {
        const mongoErr = err as { code?: number };
        if (mongoErr?.code === 11000) {
          duplicates++;
        } else {
          throw err;
        }
      }

      await sleep(120);
    }

    totalInspected += inspected;
    totalRelevant += relevantCount;
    totalDuplicates += duplicates;

    const status: BackfillSourceSummary["status"] =
      inserted > 0 || duplicates > 0
        ? "success"
        : robotsSkipped > 0 && inspected === robotsSkipped
        ? "skipped_robots"
        : "no_data";

    sourceResults.push({
      sourceId,
      sourceName,
      method,
      status,
      candidatesInspected: inspected,
      relevant: relevantCount,
      inserted,
      duplicates,
      durationMs: Date.now() - t0,
      note:
        gatherNote ??
        (inserted === 0 && duplicates === 0
          ? "No new matching NCR real-estate articles available in this source for the selected range."
          : null),
    });
  }

  // Run compliant historical sources sequentially so rate limits stay polite
  const [etRes, htRes, ieRes, wbRes, ndRes] = await Promise.allSettled([
    gatherEtRealtyCandidates(startDate, effectiveEnd, keywords ?? undefined),
    gatherHindustanTimesCandidates(startDate, effectiveEnd, keywords ?? undefined),
    gatherIndianExpressCandidates(startDate, effectiveEnd, keywords ?? undefined),
    gatherWaybackRssCandidates(startDate, effectiveEnd),
    gatherNewsDataArchiveCandidates(startDate, effectiveEnd, keywords ?? undefined),
  ]);

  if (etRes.status === "fulfilled") {
    await processCandidateBatch(
      ET_REALTY_SOURCE.sourceId,
      ET_REALTY_SOURCE.name,
      "et-realty-monthly-sitemap",
      etRes.value.candidates,
      etRes.value.note
    );
  }
  if (totalInserted < maxArticles && htRes.status === "fulfilled") {
    await processCandidateBatch(
      HT_ARCHIVE_SOURCE.sourceId,
      HT_ARCHIVE_SOURCE.name,
      "ht-monthly-sitemap",
      htRes.value.candidates,
      htRes.value.note
    );
  }
  if (totalInserted < maxArticles && ieRes.status === "fulfilled") {
    await processCandidateBatch(
      IE_ARCHIVE_SOURCE.sourceId,
      IE_ARCHIVE_SOURCE.name,
      "indian-express-daily-sitemap",
      ieRes.value.candidates,
      ieRes.value.note
    );
  }
  if (totalInserted < maxArticles && wbRes.status === "fulfilled") {
    await processCandidateBatch(
      WAYBACK_ARCHIVE_SOURCE.sourceId,
      WAYBACK_ARCHIVE_SOURCE.name,
      "wayback-rss-snapshot",
      wbRes.value.candidates,
      wbRes.value.note
    );
  }
  if (ndRes.status === "fulfilled") {
    await processCandidateBatch(
      "newsdata-ncr-archive",
      "NewsData.io — Historical Archive API",
      "newsdata-archive-api",
      ndRes.value.candidates,
      ndRes.value.note,
      ndRes.value.configured ? undefined : "skipped_unconfigured"
    );
  }

  const completedAt = new Date();
  const sourcesWithResults = sourceResults.filter(
    (s) => s.status === "success"
  ).length;

  const status: HistoricalBackfillRunDocument["status"] =
    totalInserted > 0
      ? "completed"
      : totalDuplicates > 0 || sourcesWithResults > 0
      ? "partial"
      : "no_data";

  const runDoc: HistoricalBackfillRunDocument = {
    runId,
    triggeredBy: options.triggeredBy ?? "api",
    startDate,
    endDate: effectiveEnd,
    keywords,
    startedAt,
    completedAt,
    durationMs: completedAt.getTime() - startedAt.getTime(),
    status,
    sourcesAttempted: sourceResults.length,
    sourcesWithResults,
    candidatesInspected: totalInspected,
    itemsRelevant: totalRelevant,
    itemsInserted: totalInserted,
    duplicatesSkipped: totalDuplicates,
    sourceResults,
  };

  await backfillRunsCol.insertOne(runDoc);
  return runDoc;
}
