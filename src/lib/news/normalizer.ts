import crypto from "crypto";

const TRACKING_PARAM_PREFIXES = ["utm_", "ga_", "mc_"];
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "yclid",
  "ref",
  "ref_src",
  "source",
  "ncid",
  "cmpid",
  "ito",
  "from",
]);

export function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    parsed.protocol = parsed.protocol.toLowerCase();
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    parsed.hash = "";

    const keptParams: [string, string][] = [];
    parsed.searchParams.forEach((value, key) => {
      const lower = key.toLowerCase();
      const isTracking =
        TRACKING_PARAMS.has(lower) ||
        TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix));
      if (!isTracking) {
        keptParams.push([key, value]);
      }
    });

    keptParams.sort((a, b) => a[0].localeCompare(b[0]));
    parsed.search = "";
    for (const [k, v] of keptParams) {
      parsed.searchParams.append(k, v);
    }

    let normalized = parsed.toString();
    if (normalized.endsWith("/") && parsed.pathname !== "/") {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  } catch {
    return trimmed;
  }
}

export function stripHtmlAndEntities(input: string): string {
  if (!input) return "";
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

export function formatIstDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "12";
  const day = parts.find((p) => p.type === "day")?.value ?? "13";
  return `${year}-${month}-${day}`;
}

/**
 * Normalizes publisher timestamps accurately to UTC + IST dateKey.
 * - Never invents a timestamp when rawDate is missing/invalid.
 * - Flags publishedTimeAvailable=false if publisher supplied a date without time.
 * - Assumes +05:30 (IST) if Indian publisher feed supplied HH:MM without an explicit timezone offset.
 */
export function normalizeDate(
  rawDate?: string | null,
  fallbackCollectedDate: Date = new Date()
): {
  originalPublishedRaw: string | null;
  publishedAt: Date | null;
  publishedAtIso: string | null;
  publishedTimeAvailable: boolean;
  dateKey: string;
} {
  const cleaned = rawDate ? stripHtmlAndEntities(rawDate) : "";
  if (!cleaned) {
    return {
      originalPublishedRaw: null,
      publishedAt: null,
      publishedAtIso: null,
      publishedTimeAvailable: false,
      dateKey: formatIstDateKey(fallbackCollectedDate),
    };
  }

  const hasTimeComponent = /\d{1,2}:\d{2}/.test(cleaned);
  const hasExplicitTimezone = /(Z|GMT|UTC|IST|[+-]\d{2}:?\d{2})\s*$/i.test(
    cleaned
  );

  let parseTarget = cleaned;
  if (hasTimeComponent && !hasExplicitTimezone) {
    // Indian RSS/authority feeds omitting TZ offset publish in IST (+05:30)
    parseTarget = `${cleaned} +0530`;
  } else if (!hasTimeComponent && /^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    parseTarget = `${cleaned}T12:00:00+05:30`;
  }

  let parsed = new Date(parseTarget);
  if (Number.isNaN(parsed.getTime())) {
    parsed = new Date(cleaned);
  }

  const now = Date.now();
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() > now + 86400000) {
    return {
      originalPublishedRaw: cleaned,
      publishedAt: null,
      publishedAtIso: null,
      publishedTimeAvailable: false,
      dateKey: formatIstDateKey(fallbackCollectedDate),
    };
  }

  return {
    originalPublishedRaw: cleaned,
    publishedAt: parsed,
    publishedAtIso: parsed.toISOString(),
    publishedTimeAvailable: hasTimeComponent,
    dateKey: formatIstDateKey(parsed),
  };
}

const HEADLINE_PUBLISHER_SUFFIXES = [
  "Real Estate News",
  "Hindustan Times",
  "The Times of India",
  "Times of India",
  "The Indian Express",
  "Indian Express",
  "ET Realty",
  "ET Infra",
  "Economic Times",
  "Business Standard",
  "Livemint",
  "Mint",
  "The Hindu",
  "Moneycontrol",
  "PropNewsTime",
  "Construction World India",
  "Construction World",
  "Construction Week India",
  "Property News",
  "ANI News",
  "Press Trust of India",
  "NDTV Profit",
  "CNBC TV18",
  "Financial Express",
  "Amar Ujala",
  "Navbharat Times",
  "Hindustan",
];

/**
 * Strips trailing syndicated publisher/desk suffixes such as
 * "| Hindustan Times" or "| Real Estate News" without altering factual content.
 */
export function stripHeadlineSuffixes(headline: string): string {
  let clean = stripHtmlAndEntities(headline).trim();
  const suffixGroup = HEADLINE_PUBLISHER_SUFFIXES.map((s) =>
    s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  ).join("|");
  const trailingRx = new RegExp(
    `(?:\\s*(?:\\||—|–|-)\\s*(?:${suffixGroup})(?:\\s+News)?)+\\s*$`,
    "i"
  );
  // Iteratively strip chained suffixes (e.g. "| Real Estate News | Hindustan Times")
  for (let i = 0; i < 3; i++) {
    const next = clean.replace(trailingRx, "").trim();
    if (next === clean) break;
    clean = next;
  }
  return clean;
}

/**
 * Normalizes headline punctuation, whitespace, currency notation, and common
 * formatting variations for deterministic near-duplicate comparison.
 */
export function normalizeHeadlineForDedup(headline: string): string {
  return stripHeadlineSuffixes(headline)
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/(\d+)\s*k\b/gi, (_, n) => `${n}000`)
    .replace(/\b(\d+(?:\.\d+)?)\s*pc\b/gi, "$1 percent")
    .replace(/%/g, " percent ")
    .replace(/(?:₹|rs\.?|inr)\s*/gi, " ")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeContentHash(
  headline: string,
  publisher: string,
  dateKey: string
): string {
  const cleanHeadline = normalizeHeadlineForDedup(headline);
  const cleanPublisher = publisher.toLowerCase().trim();
  const payload = `${cleanHeadline}|${cleanPublisher}|${dateKey}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export function createDeterministicSlug(
  headline: string,
  canonicalUrl: string
): string {
  const base = headline
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 68);
  const shortHash = crypto
    .createHash("sha256")
    .update(canonicalUrl)
    .digest("hex")
    .slice(0, 8);
  return `${base || "ncr-news"}-${shortHash}`;
}
