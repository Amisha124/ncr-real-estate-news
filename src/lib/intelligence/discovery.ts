import { Db } from "mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { fetchWithRetry, ParsedFeedItem, parseRssOrAtomItems } from "@/lib/news/collector";
import {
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
import { isUrlAllowedByRobots } from "@/lib/news/robots";
import {
  extractAndVerifyProjectHeroImage,
  verifyImageUrlHealth,
  verifySourceArticleUrl,
} from "@/lib/news/verifier";
import {
  DISCOVERY_SOURCE_INVENTORY,
  DiscoveryMethod,
  DiscoverySourceEntry,
} from "@/lib/intelligence/discoverySources";
import {
  buildBuilderKey,
  buildProjectKey,
  resolveCanonicalBuilderName,
  resolveReraAuthorityFromId,
  syncArticleIntelligenceToCollections,
} from "@/lib/intelligence/persister";
import {
  BuilderIntelDocument,
  CollectedNewsDocument,
  DiscoveryCheckpointDocument,
  MasterVerificationLabel,
  RealEstateProjectDocument,
} from "@/types/collector";
import { NcrLocation, ProjectAssetType, ProjectLifecycleStatus } from "@/types/news";

const NON_PROJECT_URL_REGEX =
  /(\/blog|\/news|\/article|\/press|\/media|\/career|\/about|\/contact|\/privacy|\/terms|\/disclaimer|\/investor|\/annual-report|\/faq|\/gallery|\/video|\/testimonial|\/csr|\/esg|\/vendor|\/channel-partner|\/login|\/wp-content|\/tag\/|\/category\/|\/page\/|\/author\/|\/search|\/events|\/awards|\/mission|\/vision|\/management|\/leadership|\/team|\/board|\/overview|\/properties-in-|\/projects-in-|\/property-in-|\/flats-in-|\/best-flats-in-|\/buy-commercial-property-in|\/office-space-in-|\/plots-in-|\/villa-in-|\/\d+-bhk-flats-in-|\/ongoing-residential-|\/ongoing-commercial-|\/floor-plan|\/site-plan|\/price-list|\/payment-plan|\/location-map|\/construction-update|walkthrough|\/amenities\/?$|\/specifications\/?$|\/foodcourt\/?$|\/download|\/brochure|\.pdf$|\.jpe?g$|\.png$|\.webp$)/i;

const UNDERREP_URL_HINT_REGEX =
  /(greater[-_ ]?noida|noida[-_ ]?extension|ghaziabad|indirapuram|siddharth[-_ ]?vihar|raj[-_ ]?nagar|sohna|manesar|bhiwadi|dharuhera|faridabad|jewar|yamuna[-_ ]?expressway|yeida)/i;

const NON_NCR_CITY_REGEX =
  /\b(mumbai|navi-mumbai|navi mumbai|thane|pune|bengaluru|bangalore|hyderabad|chennai|kolkata|ahmedabad|kochi|jaipur|lucknow|kanpur|indore|chandigarh|new chandigarh|mohali|panchkula|ludhiana|jalandhar|amritsar|bhopal|nagpur|vadodara|surat|goa|patna|dehradun|rishikesh|kasauli|vrindavan|karnal|panipat|rohtak|hisar|shimla|solan|mysuru|mangaluru|coimbatore)\b/i;

const RERA_ID_REGEX =
  /\b(UPRERAPRJ[0-9A-Z]+|RC\/REP\/HARERA\/[A-Z0-9\/-]+|GGM\/[0-9]{3,4}\/[0-9]{3,4}\/[0-9]{4}\/[0-9A-Z\/-]+|HRERA-[A-Z0-9-]+|DLRERA[0-9A-Z]+|RAJ\/P\/[0-9]{4}\/[0-9]+)\b/i;

const NCR_MATCH_RULES: { location: NcrLocation; patterns: RegExp[] }[] = [
  {
    location: "Jewar",
    patterns: [/\bjewar\b/i, /noida international airport/i],
  },
  {
    location: "Yamuna Expressway",
    patterns: [/yamuna[\s-]+expressway/i, /\byeida\b/i],
  },
  {
    location: "Greater Noida",
    patterns: [/greater[\s-]+noida/i, /noida[\s-]+extension/i, /\btechzone\b/i],
  },
  {
    location: "Noida",
    patterns: [/\bnoida\b/i],
  },
  {
    location: "Gurugram",
    patterns: [
      /\bgurugram\b/i,
      /\bgurgaon\b/i,
      /dwarka[\s-]+expressway/i,
      /golf[\s-]+course[\s-]+(extension|road)/i,
      /southern[\s-]+peripheral[\s-]+road/i,
      /\bcyber[\s-]+city\b/i,
    ],
  },
  {
    location: "Sohna",
    patterns: [/\bsohna\b/i, /south of gurugram/i],
  },
  {
    location: "Manesar",
    patterns: [/\bmanesar\b/i],
  },
  {
    location: "Ghaziabad",
    patterns: [
      /\bghaziabad\b/i,
      /\bindirapuram\b/i,
      /\bvaishali\b/i,
      /raj[\s-]+nagar[\s-]+extension/i,
      /\bsiddharth[\s-]+vihar\b/i,
    ],
  },
  {
    location: "Faridabad",
    patterns: [/\bfaridabad\b/i, /\bneharpar\b/i],
  },
  {
    location: "Bhiwadi",
    patterns: [/\bbhiwadi\b/i],
  },
  {
    location: "Dharuhera",
    patterns: [/\bdharuhera\b/i],
  },
  {
    location: "Delhi",
    patterns: [
      /\bnew[\s-]+delhi\b/i,
      /\bdelhi\b/i,
      /\bdwarka\b/i,
      /\bkarkardooma\b/i,
      /\baerocity\b/i,
      /\bkarol[\s-]+bagh\b/i,
      /\bmoti[\s-]+nagar\b/i,
      /\bokhla\b/i,
      /\brohini\b/i,
    ],
  },
];

function extractTagMatches(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const val = stripHtmlAndEntities(match[1] ?? "").trim();
    if (val) out.push(val);
  }
  return out;
}

function extractUrlLocsFromSitemapXml(xml: string): {
  sitemaps: string[];
  urls: { url: string; lastmod: string | null }[];
} {
  const sitemaps: string[] = [];
  const urls: { url: string; lastmod: string | null }[] = [];

  if (/<sitemapindex\b/i.test(xml)) {
    const blocks = xml.match(/<sitemap\b[\s\S]*?<\/sitemap>/gi) ?? [];
    for (const block of blocks) {
      const locs = extractTagMatches(block, "loc");
      if (locs[0]) sitemaps.push(locs[0]);
    }
  }

  if (/<urlset\b/i.test(xml)) {
    const blocks = xml.match(/<url\b[\s\S]*?<\/url>/gi) ?? [];
    for (const block of blocks) {
      const locs = extractTagMatches(block, "loc");
      const mods = extractTagMatches(block, "lastmod");
      if (locs[0]) {
        urls.push({ url: locs[0], lastmod: mods[0] ?? null });
      }
    }
  }

  return { sitemaps, urls };
}

function detectNcrLocationsInText(text: string): NcrLocation[] {
  const found: NcrLocation[] = [];
  for (const rule of NCR_MATCH_RULES) {
    if (rule.patterns.some((re) => re.test(text))) {
      found.push(rule.location);
    }
  }
  return found;
}

function inferDistrict(city: NcrLocation): string {
  switch (city) {
    case "Gurugram":
    case "Sohna":
    case "Manesar":
      return "Gurugram (Haryana)";
    case "Noida":
    case "Greater Noida":
    case "Jewar":
    case "Yamuna Expressway":
      return "Gautam Buddha Nagar (UP)";
    case "Ghaziabad":
      return "Ghaziabad (UP)";
    case "Faridabad":
      return "Faridabad (Haryana)";
    case "Bhiwadi":
      return "Khairthal-Tijara / Alwar (Rajasthan NCR)";
    case "Dharuhera":
      return "Rewari (Haryana NCR)";
    case "Delhi":
    default:
      return "NCT of Delhi";
  }
}

function formatSlugAcronyms(raw: string): string {
  return raw.replace(/\b(dlf|m3m|spr|ats|gic|sco|nri|it|ncr)\b/gi, (m) => m.toUpperCase());
}

function isSloganOrGenericHeading(text: string): boolean {
  const t = text.trim();
  if (!t || t.length < 4 || t.length > 52) return true;
  if (
    /\b(tale of|curated by|expressway of realty|discovering|elevated|download|mission and vision|management|leadership|premium .* space|grade a office|exclusive elegance|dream home|overview|welcome to|mr\.|ms\.|mrs\.)\b/i.test(
      t
    )
  ) {
    return true;
  }
  if (t.split(/\s+/).length > 6) return true;
  return false;
}

function cleanTitleToProjectName(raw: string, developerName: string): string {
  let cleaned = stripHtmlAndEntities(raw)
    .split(/[|–\-•]/)[0]
    ?.trim() ?? "";

  cleaned = cleaned
    .replace(/\b(Official Website|Home|Projects in Gurugram|Projects in Noida|Residential Projects|Commercial Projects|Luxury Apartments in .*|Managed by .*)$/i, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.toLowerCase() === developerName.toLowerCase()) {
    return "";
  }
  return cleaned;
}

function deriveNameFromUrlSlug(url: string, developerName = ""): string {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "");
    const parts = pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] ?? "";
    if (!last) return "";
    let formatted = formatSlugAcronyms(
      last
        .replace(/\.html?|\.php/gi, "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .trim()
    );
    if (
      developerName &&
      !formatted.toLowerCase().includes(developerName.toLowerCase().split(" ")[0]) &&
      !isBadExtractedTitle(formatted)
    ) {
      if (/^(dlf|m3m|signature|godrej|eldeco|omaxe|max|sobha|prestige|ats|bhutani)/i.test(formatted)) {
        return formatted;
      }
      if (/^(signature global|max estates|dlf|m3m|bhutani)$/i.test(developerName) && formatted.split(/\s+/).length <= 3) {
        formatted = `${developerName} ${formatted}`;
      }
    }
    return formatted;
  } catch {
    return "";
  }
}

function pickCanonicalProjectName(
  url: string,
  h1: string,
  title: string,
  developerName: string
): string {
  const fromTitle = cleanTitleToProjectName(title, developerName);
  const fromH1 = cleanTitleToProjectName(h1, developerName);
  const fromSlug = deriveNameFromUrlSlug(url, developerName);

  if (fromTitle && !isSloganOrGenericHeading(fromTitle) && !isBadExtractedTitle(fromTitle)) {
    return formatSlugAcronyms(fromTitle);
  }
  if (fromH1 && !isSloganOrGenericHeading(fromH1) && !isBadExtractedTitle(fromH1)) {
    return formatSlugAcronyms(fromH1);
  }
  return fromSlug || fromTitle || fromH1;
}

function isBadExtractedTitle(name: string): boolean {
  const t = name.trim();
  if (!t || t.length < 4) return true;
  if (/^(404|not found|access denied|just a moment|attention required|projects?|residential|commercial|home|sitemap|error|download|mission and vision|management|leadership|overview|properties in .*|projects in .*)/i.test(t)) {
    return true;
  }
  if (/^(delhi|new delhi|gurugram|gurgaon|noida|greater noida|ghaziabad|faridabad|sohna|manesar|jewar|bhiwadi|dharuhera)$/i.test(t)) {
    return true;
  }
  if (/^(all projects|ongoing projects|upcoming projects|completed projects|delivered projects)/i.test(t)) {
    return true;
  }
  return false;
}

function isPromisingProjectUrl(url: string, developerName: string): boolean {
  if (NON_PROJECT_URL_REGEX.test(url)) return false;

  let pathname = "";
  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    return false;
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return false;

  // Reject clear non-NCR city slugs unless an NCR city is also present
  const ncrInUrl = detectNcrLocationsInText(pathname.replace(/[-_]/g, " ")).length > 0;
  if (NON_NCR_CITY_REGEX.test(pathname.replace(/[-_]/g, " ")) && !ncrInUrl) {
    return false;
  }

  // National multi-city builders require stronger project-path signals to avoid generic pages
  const multiCityDevs = new Set(["DLF", "Godrej Properties", "Omaxe", "Sobha", "Prestige", "Eldeco"]);
  if (multiCityDevs.has(developerName)) {
    const hasProjectSegment =
      /(\/homes|\/offices|\/commercial|\/residential|\/project|\/projects|gurugram|gurgaon|noida|greater-noida|delhi|faridabad|sohna|manesar|ghaziabad|bhiwadi)/i.test(
        pathname
      );
    if (!hasProjectSegment) return false;
  }

  // Reject generic directory / index leaves across all builders
  const normalizedPath = pathname.replace(/\/+$/, "");
  if (
    /^\/(ourprojects|ourprojects\/(commercial|residential)|projects|ongoing-projects|residential-projects|commercial-projects|rental-projects|retail-projects|about-us)$/i.test(
      normalizedPath
    )
  ) {
    return false;
  }

  // Reject single short generic directory slugs like "/residential" or "/commercial"
  const lastSeg = segments[segments.length - 1] ?? "";
  if (
    segments.length === 1 &&
    /^(residential|commercial|projects|retail|offices|homes|townships|plots|ncr|delhi|gurugram|noida)$/i.test(
      lastSeg
    )
  ) {
    return false;
  }

  return true;
}

function extractHtmlMetaAndBody(html: string): {
  title: string;
  h1: string;
  description: string;
  bodyText: string;
  fullText: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ??
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);

  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const withoutChrome = withoutScripts
    .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ");

  const bodyText = stripHtmlAndEntities(withoutChrome).slice(0, 12000);
  const fullText = stripHtmlAndEntities(withoutScripts).slice(0, 15000);

  return {
    title: stripHtmlAndEntities(titleMatch?.[1] ?? ""),
    h1: stripHtmlAndEntities(h1Match?.[1] ?? ""),
    description: stripHtmlAndEntities(metaDescMatch?.[1] ?? ""),
    bodyText,
    fullText,
  };
}

function inferOfficialLifecycleStatus(text: string, hasReraId: boolean): ProjectLifecycleStatus {
  const lower = text.toLowerCase();
  if (/\b(ready to move|ready-to-move|delivered|possession offered|completed project|handed over)\b/i.test(lower)) {
    return "Completed";
  }
  if (/\b(under construction|construction in progress|work in progress)\b/i.test(lower)) {
    return "Under Construction";
  }
  if (hasReraId) {
    return "RERA Registered";
  }
  if (/\b(new launch|newly launched|bookings open|expressions of interest)\b/i.test(lower)) {
    return "Launched";
  }
  // Never assume "Approved", "RERA Registered", or "Launched" without supporting evidence
  return "Unknown";
}

function inferOfficialPropertyType(text: string, url: string): {
  projectType: ProjectAssetType;
  segmentCategory: "Residential" | "Commercial" | "Industrial" | "Mixed-Use" | "Unknown";
  tierCategory: "Luxury" | "Premium" | "Affordable" | "Unknown";
} {
  const combined = `${url} ${text}`.toLowerCase();
  const isMixed = /\bmixed[- ]use\b/i.test(combined);
  const isCommercial = /\b(commercial|office|retail|sco plots|shop-cum-office|cyber|mall|business park|it park)\b/i.test(
    combined
  );
  const isIndustrial = /\b(industrial|warehousing|logistics park)\b/i.test(combined);
  const isLuxury = /\b(luxury|ultra[- ]luxury|penthouses?|bespoke|estate residences)\b/i.test(combined);
  const isAffordable = /\b(affordable|ddjay|deendayal)\b/i.test(combined);
  const isResidential =
    /\b(residential|apartments?|flats?|villas?|floors?|residences|homes|township|plots?)\b/i.test(
      combined
    );

  let projectType: ProjectAssetType = "Unknown";
  if (isMixed) projectType = "Mixed-Use";
  else if (isIndustrial) projectType = "Industrial";
  else if (isCommercial && !isResidential) projectType = "Commercial";
  else if (isLuxury) projectType = "Luxury";
  else if (isAffordable) projectType = "Affordable";
  else if (isResidential) projectType = "Residential";
  else if (isCommercial) projectType = "Commercial";

  const segmentCategory: RealEstateProjectDocument["segmentCategory"] =
    isMixed
      ? "Mixed-Use"
      : isIndustrial
      ? "Industrial"
      : isCommercial && !isResidential
      ? "Commercial"
      : isResidential || isLuxury || isAffordable
      ? "Residential"
      : isCommercial
      ? "Commercial"
      : "Unknown";

  const tierCategory: RealEstateProjectDocument["tierCategory"] = isLuxury
    ? "Luxury"
    : isAffordable
    ? "Affordable"
    : /\b(premium)\b/i.test(combined)
    ? "Premium"
    : "Unknown";

  return { projectType, segmentCategory, tierCategory };
}

export interface DiscoveryBatchOptions {
  mode: "builder_sitemap" | "publication_rss" | "all";
  sourceIds?: string[];
  developers?: string[];
  cities?: NcrLocation[];
  page?: number;
  pageSize?: number;
  resume?: boolean;
  forceRevisit?: boolean;
  prioritizeUnderrepresented?: boolean;
  dryRun?: boolean;
}

export interface DiscoverySourceStat {
  sourceId: string;
  name: string;
  method: DiscoveryMethod;
  candidatesFound: number;
  processed: number;
  inserted: number;
  updated: number;
  duplicates: number;
  rejected: number;
  failed: number;
  notes: string;
}

export interface DiscoverySampleRecord {
  projectName: string;
  developer: string;
  location: NcrLocation;
  propertyType: ProjectAssetType;
  reraNumber: string;
  status: ProjectLifecycleStatus;
  verificationLabel: MasterVerificationLabel;
  sourceUrl: string;
  outcome: "inserted" | "updated" | "duplicate" | "rejected";
}

export interface DiscoveryBatchResult {
  checkpointKey: string;
  mode: DiscoveryBatchOptions["mode"];
  page: number;
  pageSize: number;
  totalCandidates: number;
  hasMore: boolean;
  nextPage: number | null;
  remainingBacklog: number;
  completedPages: number[];
  skippedCompletedPage: boolean;
  dryRun: boolean;
  processed: number;
  inserted: number;
  updated: number;
  duplicates: number;
  rejected: number;
  failed: number;
  telegramAlertsTriggered: 0;
  sourceStats: DiscoverySourceStat[];
  samples: DiscoverySampleRecord[];
  startedAtIso: string;
  completedAtIso: string;
  durationMs: number;
}

function buildCheckpointKey(options: DiscoveryBatchOptions): string {
  const parts: string[] = [`mode:${options.mode}`];
  if (options.prioritizeUnderrepresented) parts.push("underrep:1");
  if (options.cities?.length) parts.push(`cities:${[...options.cities].sort().join(",")}`);
  if (options.developers?.length) parts.push(`devs:${[...options.developers].sort().join(",")}`);
  if (options.sourceIds?.length) parts.push(`srcs:${[...options.sourceIds].sort().join(",")}`);
  return parts.join("|");
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const current = nextIdx++;
      if (current >= items.length) break;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(runners);
  return results;
}

export async function getDiscoveryCheckpoints(
  db: Db
): Promise<DiscoveryCheckpointDocument[]> {
  await ensureNewsIndexes(db);
  return db
    .collection<DiscoveryCheckpointDocument>(COLLECTIONS.DISCOVERY_CHECKPOINTS)
    .find({}, { projection: { _id: 0 } })
    .sort({ updatedAtIso: -1 })
    .toArray();
}

interface SitemapCandidate {
  source: DiscoverySourceEntry;
  url: string;
  canonicalUrl: string;
  lastmod: string | null;
}

const DISCOVERY_CACHE_TTL_MS = 10 * 60 * 1000;
const sitemapCandidateCache = new Map<
  string,
  {
    expiresAt: number;
    data: {
      candidates: SitemapCandidate[];
      sourceFoundCounts: [string, number][];
      sourceNotes: [string, string][];
    };
  }
>();

const rssFeedCandidateCache = new Map<
  string,
  {
    expiresAt: number;
    items: ParsedFeedItem[];
  }
>();

async function gatherSitemapCandidates(
  sources: DiscoverySourceEntry[],
  citiesFilter?: NcrLocation[]
): Promise<{
  candidates: SitemapCandidate[];
  sourceFoundCounts: Map<string, number>;
  sourceNotes: Map<string, string>;
}> {
  const cacheKey = `${sources.map((s) => s.sourceId).sort().join(",")}|${(citiesFilter ?? []).slice().sort().join(",")}`;
  const cached = sitemapCandidateCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      candidates: cached.data.candidates,
      sourceFoundCounts: new Map(cached.data.sourceFoundCounts),
      sourceNotes: new Map(cached.data.sourceNotes),
    };
  }

  const candidates: SitemapCandidate[] = [];
  const seenUrls = new Set<string>();
  const sourceFoundCounts = new Map<string, number>();
  const sourceNotes = new Map<string, string>();

  for (const src of sources) {
    if (!src.enabled || !src.robotsAllowed || src.method !== "builder_sitemap") continue;
    if (
      citiesFilter &&
      citiesFilter.length > 0 &&
      !src.coverageCities.includes("All NCR") &&
      !citiesFilter.some((c) => src.coverageCities.includes(c))
    ) {
      sourceNotes.set(src.sourceId, "Filtered out by requested cities parameter.");
      continue;
    }

    const urlsToInspect = [...(src.sitemapUrls ?? [])];
    const discoveredForSource: SitemapCandidate[] = [];
    let inspectedFiles = 0;

    try {
      while (urlsToInspect.length > 0 && inspectedFiles < 6) {
        const smUrl = urlsToInspect.shift()!;
        inspectedFiles++;
        const allowed = await isUrlAllowedByRobots(smUrl);
        if (!allowed) continue;

        const fetched = await fetchWithRetry(smUrl, 1);
        if (!fetched.ok || !fetched.text) continue;

        const parsed = extractUrlLocsFromSitemapXml(fetched.text);
        if (parsed.sitemaps.length > 0) {
          // Prioritize project/residential/commercial child sitemaps before generic ones
          const sortedChildren = [...parsed.sitemaps].sort((a, b) => {
            const aScore = /(project|residential|commercial|property|properties|ncr)/i.test(a) ? 0 : 1;
            const bScore = /(project|residential|commercial|property|properties|ncr)/i.test(b) ? 0 : 1;
            return aScore - bScore;
          });
          for (const child of sortedChildren.slice(0, 5)) {
            if (!/(post|blog|news|author|category|tag|page-sitemap)/i.test(child)) {
              urlsToInspect.push(child);
            }
          }
        }

        for (const u of parsed.urls) {
          if (!isPromisingProjectUrl(u.url, src.developerName ?? src.name)) continue;
          const canon = normalizeUrl(u.url);
          if (!canon || seenUrls.has(canon)) continue;
          seenUrls.add(canon);
          discoveredForSource.push({
            source: src,
            url: u.url,
            canonicalUrl: canon,
            lastmod: u.lastmod,
          });
        }
      }

      sourceFoundCounts.set(src.sourceId, discoveredForSource.length);
      sourceNotes.set(
        src.sourceId,
        discoveredForSource.length > 0
          ? `${discoveredForSource.length} NCR-candidate URLs parsed from official sitemap`
          : "No promising NCR project URLs matched in sitemap."
      );
      candidates.push(...discoveredForSource);
    } catch (err) {
      sourceFoundCounts.set(src.sourceId, 0);
      sourceNotes.set(
        src.sourceId,
        err instanceof Error ? err.message : "Sitemap fetch failed"
      );
    }
  }

  sitemapCandidateCache.set(cacheKey, {
    expiresAt: Date.now() + DISCOVERY_CACHE_TTL_MS,
    data: {
      candidates,
      sourceFoundCounts: Array.from(sourceFoundCounts.entries()),
      sourceNotes: Array.from(sourceNotes.entries()),
    },
  });

  return { candidates, sourceFoundCounts, sourceNotes };
}

export async function runControlledMasterDiscovery(
  db: Db,
  options: DiscoveryBatchOptions
): Promise<DiscoveryBatchResult> {
  const startedAt = Date.now();
  const startedAtIso = new Date(startedAt).toISOString();
  await ensureNewsIndexes(db);

  const checkpointsCol = db.collection<DiscoveryCheckpointDocument>(
    COLLECTIONS.DISCOVERY_CHECKPOINTS
  );
  const checkpointKey = buildCheckpointKey(options);
  const existingCheckpoint = await checkpointsCol.findOne({ checkpointKey });

  const pageSize = Math.min(30, Math.max(1, Math.floor(options.pageSize ?? 12)));
  const dryRun = Boolean(options.dryRun);
  const completedSet = new Set(existingCheckpoint?.completedPages ?? []);

  let page = options.page ? Math.max(1, Math.floor(options.page)) : 1;
  if (options.resume && !options.page) {
    let candidatePage = Math.max(1, (existingCheckpoint?.lastCompletedPage ?? 0) + 1);
    while (completedSet.has(candidatePage)) {
      candidatePage++;
    }
    page = candidatePage;
  }

  // Skip already-completed pages safely unless forceRevisit is explicitly enabled
  if (!dryRun && !options.forceRevisit && existingCheckpoint && completedSet.has(page)) {
    const completedPagesSorted = [...completedSet].sort((a, b) => a - b);
    const totalCand = existingCheckpoint.totalCandidates;
    const maxPages = totalCand > 0 ? Math.ceil(totalCand / pageSize) : page;
    let nextUncompleted: number | null = page + 1;
    while (nextUncompleted <= maxPages && completedSet.has(nextUncompleted)) {
      nextUncompleted++;
    }
    if (nextUncompleted > maxPages) nextUncompleted = null;

    return {
      checkpointKey,
      mode: options.mode,
      page,
      pageSize,
      totalCandidates: totalCand,
      hasMore: nextUncompleted !== null,
      nextPage: nextUncompleted,
      remainingBacklog: Math.max(0, totalCand - completedPagesSorted.length * pageSize),
      completedPages: completedPagesSorted,
      skippedCompletedPage: true,
      dryRun,
      processed: 0,
      inserted: 0,
      updated: 0,
      duplicates: 0,
      rejected: 0,
      failed: 0,
      telegramAlertsTriggered: 0,
      sourceStats: [],
      samples: [],
      startedAtIso,
      completedAtIso: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
    };
  }

  const selectedSources = DISCOVERY_SOURCE_INVENTORY.filter((s) => {
    if (!s.enabled || !s.robotsAllowed) return false;
    if (options.mode !== "all" && s.method !== options.mode) return false;
    if (options.sourceIds?.length && !options.sourceIds.includes(s.sourceId)) return false;
    if (options.developers?.length && s.developerName) {
      const devLower = s.developerName.toLowerCase();
      if (!options.developers.some((d) => d.toLowerCase() === devLower)) return false;
    }
    return true;
  });

  const statsMap = new Map<string, DiscoverySourceStat>();
  for (const s of selectedSources) {
    statsMap.set(s.sourceId, {
      sourceId: s.sourceId,
      name: s.name,
      method: s.method,
      candidatesFound: 0,
      processed: 0,
      inserted: 0,
      updated: 0,
      duplicates: 0,
      rejected: 0,
      failed: 0,
      notes: "Queued",
    });
  }

  const samples: DiscoverySampleRecord[] = [];
  let totalCandidates = 0;
  let processed = 0;
  let inserted = 0;
  let updated = 0;
  let duplicates = 0;
  let rejected = 0;
  let failed = 0;

  const projectsCol = db.collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS);
  const buildersCol = db.collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS);
  const articlesCol = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);

  // =========================================================================
  // RUNNER A: OFFICIAL BUILDER SITEMAP DISCOVERY (Officially Verified)
  // =========================================================================
  const sitemapSources = selectedSources.filter((s) => s.method === "builder_sitemap");
  if (sitemapSources.length > 0) {
    const { candidates, sourceFoundCounts, sourceNotes } = await gatherSitemapCandidates(
      sitemapSources,
      options.cities
    );

    for (const s of sitemapSources) {
      const st = statsMap.get(s.sourceId);
      if (st) {
        st.candidatesFound = sourceFoundCounts.get(s.sourceId) ?? 0;
        st.notes = sourceNotes.get(s.sourceId) ?? st.notes;
      }
    }

    // Interleave across builders so a single 500-URL sitemap never starves other NCR developers on page 1
    const bySource = new Map<string, SitemapCandidate[]>();
    for (const c of candidates) {
      const list = bySource.get(c.source.sourceId) ?? [];
      list.push(c);
      bySource.set(c.source.sourceId, list);
    }
    if (options.prioritizeUnderrepresented) {
      for (const [sid, list] of bySource.entries()) {
        list.sort((a, b) => {
          const aScore = UNDERREP_URL_HINT_REGEX.test(a.url) ? 0 : 1;
          const bScore = UNDERREP_URL_HINT_REGEX.test(b.url) ? 0 : 1;
          return aScore - bScore;
        });
        bySource.set(sid, list);
      }
    }
    const interleaved: SitemapCandidate[] = [];
    const iterators = Array.from(bySource.values());
    let idx = 0;
    while (interleaved.length < candidates.length) {
      let pushedAny = false;
      for (const bucket of iterators) {
        if (idx < bucket.length) {
          interleaved.push(bucket[idx]);
          pushedAny = true;
        }
      }
      if (!pushedAny) break;
      idx++;
    }

    totalCandidates += interleaved.length;
    const offset = (page - 1) * pageSize;
    const pageSlice = interleaved.slice(offset, offset + pageSize);

    const outcomes = await runWithConcurrency(pageSlice, 4, async (item) => {
      try {
        // Fast pre-check: is canonical URL already recorded in real_estate_projects?
        const urlAlreadyPresent = await projectsCol.findOne(
          { originalSourceUrls: { $in: [item.url, item.canonicalUrl] } },
          {
            projection: {
              projectKey: 1,
              projectName: 1,
              developer: 1,
              location: 1,
              projectType: 1,
              reraNumber: 1,
              status: 1,
              masterVerificationLabel: 1,
            },
          }
        );

        if (urlAlreadyPresent) {
          return {
            sourceId: item.source.sourceId,
            kind: "duplicate" as const,
            sample: {
              projectName: urlAlreadyPresent.projectName,
              developer: urlAlreadyPresent.developer,
              location: urlAlreadyPresent.location,
              propertyType: urlAlreadyPresent.projectType,
              reraNumber: urlAlreadyPresent.reraNumber ?? "Unknown",
              status: urlAlreadyPresent.status,
              verificationLabel:
                urlAlreadyPresent.masterVerificationLabel ?? "Officially Verified",
              sourceUrl: item.url,
              outcome: "duplicate" as const,
            },
          };
        }

        const robotsOk = await isUrlAllowedByRobots(item.url);
        if (!robotsOk) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        const pageRes = await fetchWithRetry(item.url, 1);
        if (!pageRes.ok || !pageRes.text) {
          return { sourceId: item.source.sourceId, kind: "failed" as const };
        }

        const meta = extractHtmlMetaAndBody(pageRes.text);
        const devName = resolveCanonicalBuilderName(
          item.source.developerName ?? item.source.name
        );
        const rawCandidateName = pickCanonicalProjectName(
          item.url,
          meta.h1,
          meta.title,
          devName
        );

        if (isBadExtractedTitle(rawCandidateName)) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        const primaryHeaderBlob = `${item.url} ${meta.title} ${meta.h1} ${meta.description}`;
        const headerNcrMatches = detectNcrLocationsInText(primaryHeaderBlob);
        const leadBody = meta.bodyText.slice(0, 2200);
        const nonNcrInLead = NON_NCR_CITY_REGEX.test(
          `${primaryHeaderBlob} ${leadBody.slice(0, 1200)}`
        );

        let detectedLocations =
          headerNcrMatches.length > 0
            ? headerNcrMatches
            : nonNcrInLead
            ? []
            : detectNcrLocationsInText(leadBody);

        if (detectedLocations.length === 0) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        const reraMatch =
          meta.bodyText.match(RERA_ID_REGEX) ?? meta.fullText.match(RERA_ID_REGEX);
        const reraNumber = reraMatch?.[1]?.trim() || "Unknown";
        const reraStatus: RealEstateProjectDocument["reraStatus"] =
          reraNumber !== "Unknown" ? "Registered" : "Not Sourced / Unknown";
        const reraAuthority = resolveReraAuthorityFromId(reraNumber);

        // Cross-check state RERA authority against detected city to avoid footer/ad bleed
        if (/HARERA\/GGM|^GGM\//i.test(reraNumber) && headerNcrMatches.length === 0) {
          const ggmZone: NcrLocation = /\bsohna\b/i.test(primaryHeaderBlob)
            ? "Sohna"
            : /\bmanesar\b/i.test(primaryHeaderBlob)
            ? "Manesar"
            : "Gurugram";
          detectedLocations = [ggmZone, ...detectedLocations.filter((c) => c !== ggmZone)];
        }

        const primaryCity = detectedLocations[0];
        if (options.cities?.length && !detectedLocations.some((c) => options.cities!.includes(c))) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        const status = inferOfficialLifecycleStatus(
          `${meta.h1} ${meta.description} ${meta.bodyText.slice(0, 2000)}`,
          reraNumber !== "Unknown"
        );
        const { projectType, segmentCategory, tierCategory } = inferOfficialPropertyType(
          `${meta.title} ${meta.h1} ${meta.description}`,
          item.url
        );

        const matchBlob = `${primaryHeaderBlob} ${leadBody}`;
        const sectorMatch = matchBlob.match(
          /\b(?:Sector\s+\d+[A-Z]?(?:\s*[-–&]\s*\d+[A-Z]?)?|Dwarka Expressway|Golf Course Extension Road|Southern Peripheral Road|Noida Extension|Greater Noida West|Yamuna Expressway|Sohna Road|New Gurgaon)\b/i
        );
        const sectorOrLocality = sectorMatch?.[0]?.trim() || "Unknown";

        const areaMatch = meta.bodyText.match(/\b(\d{1,4}(?:\.\d+)?\s+acres?)\b/i);
        const unitsMatch = meta.bodyText.match(
          /\b(\d{2,5}\s+(?:units|apartments|residences|villas|floors|plots))\b/i
        );
        const projectKey = buildProjectKey(rawCandidateName, devName, primaryCity);
        const builderKey = buildBuilderKey(devName);
        const nowIso = new Date().toISOString();
        const verifiedDateKey = formatIstDateKey(new Date());

        if (dryRun) {
          return {
            sourceId: item.source.sourceId,
            kind: "inserted" as const,
            sample: {
              projectName: rawCandidateName,
              developer: devName,
              location: primaryCity,
              propertyType: projectType,
              reraNumber,
              status,
              verificationLabel: "Officially Verified" as MasterVerificationLabel,
              sourceUrl: item.url,
              outcome: "inserted" as const,
            },
          };
        }

        const existingProj = await projectsCol.findOne(
          { projectKey },
          { projection: { projectKey: 1, originalSourceUrls: 1, imageUrl: 1 } }
        );
        const alreadyHasUrl =
          existingProj?.originalSourceUrls?.includes(item.url) ||
          existingProj?.originalSourceUrls?.includes(item.canonicalUrl);

        if (alreadyHasUrl) {
          return { sourceId: item.source.sourceId, kind: "duplicate" as const };
        }

        const verifiedHeroImage =
          existingProj?.imageUrl && isValidImageUrl(existingProj.imageUrl)
            ? null
            : await extractAndVerifyProjectHeroImage(
                item.url,
                rawCandidateName,
                devName,
                pageRes.text
              );

        const sourceToken = `official-sitemap-${item.source.sourceId}-${projectKey.slice(-8)}`;
        const histEntry = {
          dateKey: verifiedDateKey,
          status: status !== "Unknown" ? status : "Official Registry Indexed",
          summary: (meta.description || meta.title || rawCandidateName).slice(0, 260),
          sourceArticleSlug: sourceToken,
          originalUrl: item.url,
          publisher: `${devName} (Official Website)`,
          recordedAtIso: nowIso,
        };

        await projectsCol.updateOne(
          { projectKey },
          {
            $set: {
              projectName: rawCandidateName,
              developer: devName,
              builderKey,
              location: primaryCity,
              city: primaryCity,
              district: inferDistrict(primaryCity),
              ...(sectorOrLocality !== "Unknown" ? { sectorOrLocality } : {}),
              ...(projectType !== "Unknown" ? { projectType, segmentCategory } : {}),
              ...(tierCategory !== "Unknown" ? { tierCategory } : {}),
              ...(meta.description ? { description: meta.description.slice(0, 320) } : {}),
              ...(areaMatch?.[1] ? { landArea: areaMatch[1] } : {}),
              ...(unitsMatch?.[1] ? { totalUnits: unitsMatch[1] } : {}),
              ...(reraNumber !== "Unknown" ? { reraNumber, reraStatus } : {}),
              ...(reraAuthority !== "Unknown" ? { approvingAuthority: reraAuthority } : {}),
              ...(status !== "Unknown"
                ? {
                    status,
                    latestDevelopment: `Official developer listing verified: ${rawCandidateName}`,
                    latestDevelopmentDate: verifiedDateKey,
                  }
                : {}),
              lastVerifiedAt: nowIso,
              verificationStatus: "Verified",
              masterVerificationLabel: "Officially Verified",
              confidenceLevel: "High",
              contradictionDetected: false,
              contradictionNotes: null,
              requiresManualVerification: false,
              ...(verifiedHeroImage
                ? {
                    imageUrl: verifiedHeroImage,
                    imageSource: "official_builder" as const,
                    imageAttribution: `${devName} Official`,
                  }
                : {}),
              lastUpdatedAtIso: nowIso,
            },
            $addToSet: {
              aliases: rawCandidateName,
              originalSourceUrls: { $each: [item.url, item.canonicalUrl] },
              publishers: `${devName} Official`,
              matchedLocations: { $each: detectedLocations },
              sourceArticleIds: sourceToken,
              history: histEntry,
            },
            $setOnInsert: {
              projectKey,
              parentCompany: "Unknown",
              ...(sectorOrLocality === "Unknown" ? { sectorOrLocality: "Unknown" } : {}),
              ...(projectType === "Unknown"
                ? { projectType: "Unknown", segmentCategory: "Unknown" }
                : {}),
              ...(tierCategory === "Unknown" ? { tierCategory: "Unknown" } : {}),
              ...(!areaMatch?.[1] ? { landArea: "Unknown" } : {}),
              ...(!unitsMatch?.[1] ? { totalUnits: "Unknown" } : {}),
              estimatedInvestment: "Unknown",
              ...(reraNumber === "Unknown"
                ? { reraNumber: "Unknown", reraStatus: "Not Sourced / Unknown" }
                : {}),
              reraRegistrationDate: "Unknown",
              launchDate: "Unknown",
              expectedCompletionDate: "Unknown",
              actualCompletionDate: "Unknown",
              ...(reraAuthority === "Unknown" ? { approvingAuthority: "Unknown" } : {}),
              ...(status === "Unknown"
                ? {
                    status: "Unknown",
                    latestDevelopment: `Official developer project page verified: ${rawCandidateName}`,
                    latestDevelopmentDate: verifiedDateKey,
                  }
                : {}),
              firstSeenAtIso: nowIso,
            },
          },
          { upsert: true }
        );

        const existingBuilder = await buildersCol.findOne(
          { builderKey },
          { projection: { builderKey: 1, knownProjectKeys: 1 } }
        );
        const alreadyCountedProj = existingBuilder?.knownProjectKeys?.includes(projectKey) ?? false;

        await buildersCol.updateOne(
          { builderKey },
          {
            $set: {
              builderName: devName,
              officialWebsite: item.source.url,
              lastVerifiedAt: nowIso,
              masterVerificationLabel: "Officially Verified",
              lastUpdatedAtIso: nowIso,
            },
            $addToSet: {
              activeLocations: { $each: detectedLocations },
              knownProjectKeys: projectKey,
              projectNames: rawCandidateName,
              originalSourceUrls: item.url,
              sourceArticleIds: sourceToken,
              activityHistory: {
                dateKey: verifiedDateKey,
                status: "Official Project Verified",
                summary: `Verified official project page: ${rawCandidateName} (${primaryCity})`,
                sourceArticleSlug: sourceToken,
                originalUrl: item.url,
                publisher: `${devName} Official`,
                recordedAtIso: nowIso,
              },
            },
            ...(!alreadyCountedProj
              ? {
                  $inc: {
                    residentialProjectsCount: segmentCategory === "Residential" ? 1 : 0,
                    commercialProjectsCount: segmentCategory === "Commercial" ? 1 : 0,
                    industrialProjectsCount: segmentCategory === "Industrial" ? 1 : 0,
                    luxuryProjectsCount: tierCategory === "Luxury" ? 1 : 0,
                    affordableProjectsCount: tierCategory === "Affordable" ? 1 : 0,
                    completedProjectsCount: status === "Completed" ? 1 : 0,
                    ongoingProjectsCount:
                      status === "Under Construction" ||
                      status === "Launched" ||
                      status === "RERA Registered"
                        ? 1
                        : 0,
                  },
                }
              : {}),
            $setOnInsert: {
              builderKey,
              parentCompany: "Unknown",
              headquarters: "Unknown",
              isNewNcrEntrant: false,
              latestNewsHeadline: `Official Registry: ${devName} — ${rawCandidateName}`,
              latestNewsDate: verifiedDateKey,
              launchesCount: 0,
              landAcquisitionsCount: 0,
              delayedProjectsCount: 0,
              investments: [],
            },
          },
          { upsert: true }
        );

        const kind = existingProj ? ("updated" as const) : ("inserted" as const);
        return {
          sourceId: item.source.sourceId,
          kind,
          sample: {
            projectName: rawCandidateName,
            developer: devName,
            location: primaryCity,
            propertyType: projectType,
            reraNumber,
            status,
            verificationLabel: "Officially Verified" as MasterVerificationLabel,
            sourceUrl: item.url,
            outcome: existingProj ? ("updated" as const) : ("inserted" as const),
          },
        };
      } catch {
        return { sourceId: item.source.sourceId, kind: "failed" as const };
      }
    });

    for (const out of outcomes) {
      const st = statsMap.get(out.sourceId)!;
      st.processed++;
      processed++;
      if (out.kind === "inserted") {
        inserted++;
        st.inserted++;
      } else if (out.kind === "updated") {
        updated++;
        st.updated++;
      } else if (out.kind === "duplicate") {
        duplicates++;
        st.duplicates++;
      } else if (out.kind === "rejected") {
        rejected++;
        st.rejected++;
      } else {
        failed++;
        st.failed++;
      }
      if ("sample" in out && out.sample && samples.length < 18) {
        samples.push(out.sample);
      }
    }
  }

  // =========================================================================
  // RUNNER B: PUBLICATION RSS WIRE DISCOVERY (90-Day Builder & RERA News)
  // =========================================================================
  const rssSources = selectedSources.filter((s) => s.method === "publication_rss");
  if (rssSources.length > 0) {
    interface RssCandidate {
      source: DiscoverySourceEntry;
      headline: string;
      url: string;
      description: string;
      publishedRaw: string | null;
      publisherOverride?: string;
      rssImageUrl: string | null;
      rssImageSource: CollectedNewsDocument["imageSource"];
    }

    const rssBuckets: RssCandidate[][] = [];
    for (const src of rssSources) {
      const st = statsMap.get(src.sourceId)!;
      try {
        const cachedFeed = rssFeedCandidateCache.get(src.sourceId);
        let items: ParsedFeedItem[];
        if (cachedFeed && cachedFeed.expiresAt > Date.now()) {
          items = cachedFeed.items;
        } else {
          const res = await fetchWithRetry(src.url, 1);
          if (!res.ok || !res.text) {
            st.notes = `RSS returned HTTP ${res.status}`;
            st.failed++;
            failed++;
            continue;
          }
          items = parseRssOrAtomItems(res.text);
          rssFeedCandidateCache.set(src.sourceId, {
            expiresAt: Date.now() + DISCOVERY_CACHE_TTL_MS,
            items,
          });
        }
        st.candidatesFound = items.length;
        st.notes = `${items.length} RSS items retrieved from 90-day wire`;
        rssBuckets.push(items.map((it) => ({ source: src, ...it })));
      } catch (err) {
        st.notes = err instanceof Error ? err.message : "RSS fetch error";
        st.failed++;
        failed++;
      }
    }

    // Round-robin interleave across RSS wires so underrepresented wires are fairly processed on each page
    const rssPool: RssCandidate[] = [];
    let rIdx = 0;
    const totalRss = rssBuckets.reduce((sum, b) => sum + b.length, 0);
    while (rssPool.length < totalRss) {
      let pushed = false;
      for (const bucket of rssBuckets) {
        if (rIdx < bucket.length) {
          rssPool.push(bucket[rIdx]);
          pushed = true;
        }
      }
      if (!pushed) break;
      rIdx++;
    }

    totalCandidates += rssPool.length;
    const offset = (page - 1) * pageSize;
    const rssSlice = rssPool.slice(offset, offset + pageSize);

    const rssOutcomes = await runWithConcurrency(rssSlice, 4, async (item) => {
      try {
        const canonicalUrl = normalizeUrl(item.url);
        const collectedDate = new Date();
        const normDate = normalizeDate(item.publishedRaw, collectedDate);
        const resolvedPublisher = item.publisherOverride || item.source.name;
        const contentHash = computeContentHash(item.headline, resolvedPublisher, normDate.dateKey);

        const existingArticle = await articlesCol.findOne(
          { $or: [{ canonicalUrl }, { contentHash }] },
          { projection: { slug: 1, originalHeadline: 1, location: 1 } }
        );

        if (existingArticle) {
          return { sourceId: item.source.sourceId, kind: "duplicate" as const };
        }

        const relevance = evaluateNcrRealtyRelevance(
          item.headline,
          item.description,
          {
            type: "publication",
            geographicCoverage: ["All NCR"],
            defaultCategory: "Top Developments",
            publisher: resolvedPublisher,
          },
          normDate.dateKey
        );

        if (!relevance.isRelevant) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        if (
          options.cities?.length &&
          !relevance.matchedLocations.some((c) => options.cities!.includes(c))
        ) {
          return { sourceId: item.source.sourceId, kind: "rejected" as const };
        }

        if (dryRun) {
          return { sourceId: item.source.sourceId, kind: "inserted" as const };
        }

        const slug = createDeterministicSlug(item.headline, canonicalUrl);
        const upgradeRssThumb = shouldUpgradeRssImageToOg(item.rssImageUrl);
        const rssImgOk =
          !upgradeRssThumb &&
          isValidImageUrl(item.rssImageUrl) &&
          !isTopicMismatchedImage(item.rssImageUrl!, item.headline, "", normDate.dateKey) &&
          (await verifyImageUrlHealth(item.rssImageUrl!));

        const verification = await verifySourceArticleUrl(item.url, {
          sourceType: "publication",
          needOgImage: !rssImgOk || upgradeRssThumb,
          headline: item.headline,
        });

        let finalImageUrl = rssImgOk ? item.rssImageUrl : null;
        let finalImageSource = finalImageUrl ? item.rssImageSource : "category_fallback";
        let imageAttribution: string | null = finalImageUrl
          ? `Image via ${resolvedPublisher}`
          : null;

        if (
          !finalImageUrl &&
          isValidImageUrl(verification.ogImageUrl) &&
          !isTopicMismatchedImage(
            verification.ogImageUrl,
            item.headline,
            "",
            normDate.dateKey
          )
        ) {
          finalImageUrl = verification.ogImageUrl;
          finalImageSource = verification.imageSource ?? "og_image";
          imageAttribution = `Image via ${resolvedPublisher}`;
        }

        const doc: CollectedNewsDocument = {
          slug,
          originalHeadline: item.headline,
          originalUrl: item.url,
          canonicalUrl,
          contentHash,
          publisher: resolvedPublisher,
          originalPublishedRaw: normDate.originalPublishedRaw,
          publishedAt: normDate.publishedAt,
          publishedAtIso: normDate.publishedAtIso,
          publishedTimeAvailable: normDate.publishedTimeAvailable,
          dateKey: normDate.dateKey,
          collectedAt: collectedDate,
          collectedAtIso: collectedDate.toISOString(),
          location: relevance.primaryLocation,
          matchedLocations: relevance.matchedLocations,
          category: relevance.category,
          intelligenceCategory: relevance.intelligenceCategory,
          ncrClassification: relevance.ncrClassification,
          keywords: relevance.keywords,
          originalDescription: item.description,
          governmentAnnouncement: relevance.governmentAnnouncement,
          entities: relevance.entities,
          imageUrl: finalImageUrl,
          imageSource: finalImageSource,
          imageAttribution,
          verificationStatus: verification.verificationStatus,
          verificationNotes: verification.verificationNotes,
          urlHttpStatus: verification.urlHttpStatus,
          urlVerifiedAt: verification.urlVerifiedAt,
          language: "en",
          sourceId: item.source.sourceId,
          sourceName: item.source.name,
          // Marked historical_backfill so Telegram never auto-broadcasts discovery items
          collectionOrigin: "historical_backfill",
          historicalMethod: "registry_discovery",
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

        await articlesCol.insertOne(doc);
        await syncArticleIntelligenceToCollections(db, doc);

        return {
          sourceId: item.source.sourceId,
          kind: "inserted" as const,
          sample: {
            projectName: relevance.entities.projects[0] || item.headline.slice(0, 72),
            developer: relevance.entities.developers[0] || resolvedPublisher,
            location: relevance.primaryLocation,
            propertyType: "Unknown" as ProjectAssetType,
            reraNumber: "Unknown",
            status: "Unknown" as ProjectLifecycleStatus,
            verificationLabel: "Publisher Reported" as MasterVerificationLabel,
            sourceUrl: item.url,
            outcome: "inserted" as const,
          },
        };
      } catch {
        return { sourceId: item.source.sourceId, kind: "failed" as const };
      }
    });

    for (const out of rssOutcomes) {
      const st = statsMap.get(out.sourceId)!;
      st.processed++;
      processed++;
      if (out.kind === "inserted") {
        inserted++;
        st.inserted++;
      } else if (out.kind === "duplicate") {
        duplicates++;
        st.duplicates++;
      } else if (out.kind === "rejected") {
        rejected++;
        st.rejected++;
      } else {
        failed++;
        st.failed++;
      }
      if ("sample" in out && out.sample && samples.length < 18) {
        samples.push(out.sample);
      }
    }
  }

  const completedAt = Date.now();
  const completedAtIso = new Date(completedAt).toISOString();
  const updatedCompletedSet = new Set(completedSet);
  if (!dryRun && processed > 0) {
    updatedCompletedSet.add(page);
  }
  const completedPagesSorted = [...updatedCompletedSet].sort((a, b) => a - b);
  const maxPage = totalCandidates > 0 ? Math.ceil(totalCandidates / pageSize) : page;
  let nextPage: number | null = page + 1;
  while (nextPage <= maxPage && updatedCompletedSet.has(nextPage)) {
    nextPage++;
  }
  if (nextPage > maxPage) nextPage = null;
  const hasMore = nextPage !== null;
  const remainingBacklog = Math.max(0, totalCandidates - completedPagesSorted.length * pageSize);

  if (!dryRun) {
    await checkpointsCol.updateOne(
      { checkpointKey },
      {
        $set: {
          checkpointKey,
          mode: options.mode,
          totalCandidates,
          pageSize,
          hasMore,
          status: hasMore ? "in_progress" : "completed",
          updatedAtIso: completedAtIso,
        },
        $max: {
          lastCompletedPage: processed > 0 ? page : existingCheckpoint?.lastCompletedPage ?? 0,
        },
        ...(processed > 0 ? { $addToSet: { completedPages: page } } : {}),
        $inc: {
          "cumulativeStats.processed": processed,
          "cumulativeStats.inserted": inserted,
          "cumulativeStats.updated": updated,
          "cumulativeStats.duplicates": duplicates,
          "cumulativeStats.rejected": rejected,
          "cumulativeStats.failed": failed,
        },
        $setOnInsert: {
          startedAtIso,
          ...(processed === 0 ? { completedPages: [] } : {}),
        },
      },
      { upsert: true }
    );
  }

  return {
    checkpointKey,
    mode: options.mode,
    page,
    pageSize,
    totalCandidates,
    hasMore,
    nextPage,
    remainingBacklog,
    completedPages: completedPagesSorted,
    skippedCompletedPage: false,
    dryRun,
    processed,
    inserted,
    updated,
    duplicates,
    rejected,
    failed,
    telegramAlertsTriggered: 0,
    sourceStats: Array.from(statsMap.values()),
    samples,
    startedAtIso,
    completedAtIso,
    durationMs: completedAt - startedAt,
  };
}
