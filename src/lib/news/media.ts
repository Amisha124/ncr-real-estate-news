import { ImageSourceType } from "@/types/collector";
import { NcrLocation, NewsCategory } from "@/types/news";

export function decodeHtmlUrlEntities(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/&amp;/gi, "&")
    .replace(/&#0*38;/gi, "&")
    .replace(/&#x0*26;/gi, "&")
    .replace(/^["']|["']$/g, "")
    .trim();
}

/**
 * Rejects known generic publisher brand logos, fallback banners (e.g. HT's "DELHI NEWS" banner),
 * and local fallback SVGs so they are not misclassified as authentic article photos.
 */
export function isGenericPlaceholderImageUrl(rawUrl: string): boolean {
  const lower = rawUrl.trim().toLowerCase();
  if (!lower) return true;
  if (lower.startsWith("/images/news/")) return true;

  const placeholderMarkers = [
    "cities_image_ai_generated",
    "gemini_generated",
    "ai_generated",
    "/ai_",
    "/gemin_",
    "_ai_17",
    "thehindu.com/theme/images/og-image",
    "thehindu.com/theme/images/amp-og-image",
    "/theme/images/og-image",
    "/theme/images/amp-og-image",
    "i.ytimg.com/vi/",
    "img.youtube.com/vi/",
    "propscience.s3.ap-south-1.amazonaws.com/backoffice_blogs/",
    "/client/project/front/images/face-book",
    "stagingupsida.com/",
    "nhb.org.in/wp-content/uploads/2022/12/pic1.jpg",
    "/assets/font/masterplan",
    "404-image",
    "loading-buffering",
    "google-icon-",
    "-unsplash-",
    "legal500.com/intelligence-og-",
    "bptp-ui-new.netlify.app/img/og-image",
    "nyoooz.com/visual-assets/library/",
    "/visual-assets/library/",
    "nyoooz.com/api/og",
    "/api/og?",
    "story_image_bank",
    "propscience.com/asset/images/backoffice/advertise/",
    "images/seo/seo.",
    "msid-47529300",
    "nhb-logo",
    "rbi-logo",
    "dda-logo",
    "rera-logo",
    "site-logo",
    "brand-logo",
    "brand_logo",
    "apple-touch-icon",
    "favicon",
    "default-image",
    "default_image",
    "fallback-image",
    "og-default",
    "og_default",
    "share-default",
    "app-icon",
    "no-image",
    "no_image",
    "placeholder",
    "ssl.gstatic.com/gnews",
    "news.google.com/",
  ];
  if (placeholderMarkers.some((marker) => lower.includes(marker))) {
    return true;
  }

  // Reject Times Group micro-thumbnails (e.g. imgsize-103.cms)
  if (/[,?&/]imgsize-\d{1,3}(?:[,.]|$)/i.test(lower)) {
    return true;
  }

  try {
    const parsed = new URL(lower);
    const pathname = parsed.pathname;
    if (pathname.endsWith("/") && pathname.length > 1) {
      return true;
    }
    if (
      /\/(?:[a-z0-9_-]*[-_])?(?:logo|default|placeholder|avatar|favicon|site-icon|brandmark)(?:[-_](?:white|dark|black|transp|transparent|header|footer|user-login|\d+x\d+).*)?\.(png|jpe?g|webp|gif|ico)$/i.test(
        pathname
      ) ||
      /\/white-logo-[a-z0-9_-]+\.(png|jpe?g|webp|gif)$/i.test(pathname) ||
      (parsed.hostname.includes("the420.in") && /\/yeida-\d+\.(png|jpe?g|webp)$/i.test(pathname))
    ) {
      return true;
    }
    if (
      /\/(section|category|default|fallback)[_-]?(banner|image|thumb|logo)\.(png|jpe?g|webp|gif)$/i.test(
        pathname
      ) ||
      /(^|\/)(section|brand)[_-]?banner\//i.test(pathname) ||
      /\/poster-[a-z0-9-]+-brand-[a-z]{2}\.(png|jpe?g|webp)$/i.test(pathname) ||
      /-brand-(en|hi)\.(png|jpe?g|webp)$/i.test(pathname) ||
      /_transp(?:-\d+)?\.(png|jpe?g|webp)$/i.test(pathname)
    ) {
      return true;
    }
    if (
      parsed.hostname.includes("propscience.s3.") &&
      (/_\d+_law(?:__\d+_)?\.(png|jpe?g|webp)$/i.test(pathname) ||
        /_\d+_\d+(?:_\d+)?(?:__\d+_)?\.(png|jpe?g|webp)$/i.test(pathname) ||
        /_\d+_(?:expressway|airport|metro|logistics|review|robots_in_park|clean_air_initiative)(?:__\d+_)?\.(png|jpe?g|webp)$/i.test(
          pathname
        ))
    ) {
      return true;
    }
    // Generic Google News lh3 app icons lacking high-res article asset sizing
    if (
      parsed.hostname.includes("googleusercontent.com") &&
      (pathname.includes("news") || !pathname.includes("=") || /=s0-w\d{1,3}$/i.test(pathname))
    ) {
      return true;
    }
  } catch {
    return true;
  }

  return false;
}

const OFF_TOPIC_IMAGE_TOKENS = [
  "neet",
  "jee",
  "upsc",
  "cricket",
  "ipl",
  "t20",
  "bollywood",
  "horoscope",
  "astrology",
  "zodiac",
  "recipe",
  "cinema",
  "movie-review",
  "box-office",
  "crude",
  "crude-oil",
  "oil-price",
];

// Explicit non-NCR cities/states/regulators in library filenames or alt tags that
// indicate a recycled cross-region wire graphic unless also mentioned in the headline.
const CROSS_REGION_MISMATCH_TOKENS = [
  "sebi",
  "chandigarh",
  "manimajra",
  "maharashtra",
  "maharera",
  "pimpri",
  "chinchwad",
  "rajasthan",
  "jaipur",
  "udaipur",
  "barmer",
  "kota",
  "bihar",
  "karnataka",
  "mumbai",
  "pune",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "chennai",
  "kolkata",
  "ahmedabad",
];

function containsBoundedToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i");
  return regex.test(text);
}

/**
 * Rejects unmistakable off-topic wire/library photographs, AI-illustration alt labels,
 * and cross-state/stale recycled stock filenames without false-positive substring rejections.
 */
export function isTopicMismatchedImage(
  imageUrl: string,
  headline = "",
  altText = "",
  articleDateKey = ""
): boolean {
  const altLower = altText.toLowerCase();
  if (
    altLower.includes("ai-generated") ||
    altLower.includes("ai generated") ||
    altLower.trim().startsWith("poster:")
  ) {
    return true;
  }

  if (!headline.trim()) return false;

  let pathAndQuery = imageUrl;
  let hostLower = "";
  try {
    const parsed = new URL(imageUrl);
    hostLower = parsed.hostname.toLowerCase();
    pathAndQuery = `${parsed.pathname} ${parsed.search}`;
  } catch {
    // Use raw string fallback if unparsable
  }

  try {
    pathAndQuery = decodeURIComponent(pathAndQuery);
  } catch {
    // Keep undecoded string if malformed percent encoding
  }

  const metadataText = `${pathAndQuery} ${altText}`.trim();
  if (!metadataText) return false;

  for (const token of OFF_TOPIC_IMAGE_TOKENS) {
    if (
      containsBoundedToken(metadataText, token) &&
      !containsBoundedToken(headline, token)
    ) {
      return true;
    }
  }

  for (const token of CROSS_REGION_MISMATCH_TOKENS) {
    if (
      containsBoundedToken(metadataText, token) &&
      !containsBoundedToken(headline, token)
    ) {
      return true;
    }
  }

  // Reject state/regulator filename mismatches (e.g. UP-RERA graphic on Rajasthan housing article)
  if (
    (/\bup[-_ ]?rera\b/i.test(metadataText) || /\buttar[-_ ]?pradesh\b/i.test(metadataText)) &&
    !/\b(up|up[-_ ]?rera|uttar[-_ ]?pradesh|noida|greater[- ]noida|ghaziabad|yamuna|jewar|yeida|gnida|lucknow)\b/i.test(
      headline
    )
  ) {
    return true;
  }
  if (
    /\b(?:ha|h)rera\b/i.test(metadataText) &&
    !/\b(harera|hrera|haryana|gurugram|gurgaon|faridabad|sohna|manesar|panchkula)\b/i.test(
      headline
    )
  ) {
    return true;
  }

  // Reject stale (>= 8 year old) Rediff library file photos reused on newer dispatches
  if (hostLower.includes("im.rediff.com")) {
    const rediffYear = pathAndQuery.match(/\/money\/(20\d{2})\//)?.[1];
    const artYear = articleDateKey.match(/^(20\d{2})-/)?.[1];
    if (rediffYear && artYear && Number(artYear) - Number(rediffYear) >= 8) {
      return true;
    }
  }

  // Recycled library graphics on Propscience S3 with stale upload prefixes or mismatched topic names
  if (hostLower.includes("propscience.s3.")) {
    const prefixYear = pathAndQuery.match(/\/backoffice_blogs\/(20\d{2})\d{10}_/)?.[1];
    const artYear = articleDateKey.match(/^(20\d{2})-/)?.[1];
    if (prefixYear && artYear && Number(artYear) - Number(prefixYear) >= 2) {
      return true;
    }
    const namedTopic = pathAndQuery.match(/_\d+_([a-z0-9_]+)\.(?:png|jpe?g|webp)$/i)?.[1];
    if (namedTopic) {
      const topicTokens = namedTopic
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 4 && !HEADLINE_ENTITY_STOPWORDS.has(t));
      if (topicTokens.length === 1 && !containsBoundedToken(headline, topicTokens[0])) {
        return true;
      }
      if (topicTokens.length >= 2) {
        const matchedCount = topicTokens.filter((t) =>
          containsBoundedToken(headline, t)
        ).length;
        if (matchedCount < 2) {
          return true;
        }
      }
    }
  }

  return false;
}

/**
 * Identifies low-resolution publisher RSS thumbnails (such as ET Realty /thumb/img-size-*.cms)
 * that should be upgraded to the full article og:image when robots.txt allows.
 */
export function shouldUpgradeRssImageToOg(
  rawUrl: string | null | undefined
): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const decoded = decodeHtmlUrlEntities(rawUrl).toLowerCase();
  return (
    decoded.includes("etimg.etb2bimg.com/thumb/img-size-") ||
    /\/thumb\/img-size-\d+\/.*\.cms/.test(decoded)
  );
}

export function isValidImageUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string") return false;
  const decoded = decodeHtmlUrlEntities(rawUrl);
  if (!decoded) return false;
  try {
    const parsed = new URL(decoded);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const lower = decoded.toLowerCase();
    const pathname = parsed.pathname.toLowerCase();
    // Skip tracking pixels, spacer gifs, vector/icon files, and generic publisher logos
    if (
      lower.includes("pixel") ||
      lower.includes("1x1") ||
      lower.includes("spacer") ||
      pathname.endsWith(".svg") ||
      pathname.endsWith(".ico") ||
      isGenericPlaceholderImageUrl(decoded)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resolveImageUrl(
  candidate: string | undefined | null,
  articleUrl: string
): string | null {
  if (!candidate) return null;
  const decoded = decodeHtmlUrlEntities(candidate);
  if (!decoded) return null;
  try {
    const resolved = new URL(decoded, articleUrl).toString();
    return isValidImageUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function pickUrlFromMediaNode(
  node: unknown,
  headline = "",
  articleUrl = ""
): string | null {
  if (!node) return null;
  if (typeof node === "string") {
    const resolved = articleUrl
      ? resolveImageUrl(node, articleUrl)
      : isValidImageUrl(decodeHtmlUrlEntities(node))
      ? decodeHtmlUrlEntities(node)
      : null;
    if (resolved && !isTopicMismatchedImage(resolved, headline)) {
      return resolved;
    }
    return null;
  }
  if (Array.isArray(node)) {
    for (const entry of node) {
      const found = pickUrlFromMediaNode(entry, headline, articleUrl);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const width = Number(obj["@_width"] ?? obj["width"] ?? 0);
    const height = Number(obj["@_height"] ?? obj["height"] ?? 0);
    if ((width > 0 && width < 180) || (height > 0 && height < 100)) {
      return null;
    }

    const altText = String(
      obj["media:title"] ?? obj["title"] ?? obj["@_alt"] ?? obj["alt"] ?? ""
    );
    const attrUrl = obj["@_url"] ?? obj["@_href"] ?? obj["url"];
    if (typeof attrUrl === "string") {
      const resolved = articleUrl
        ? resolveImageUrl(attrUrl, articleUrl)
        : isValidImageUrl(decodeHtmlUrlEntities(attrUrl))
        ? decodeHtmlUrlEntities(attrUrl)
        : null;
      if (resolved && !isTopicMismatchedImage(resolved, headline, altText)) {
        return resolved;
      }
    }
  }
  return null;
}

function extractFirstImgSrcFromHtml(
  html: string,
  headline = "",
  articleUrl = ""
): string | null {
  const imgTagRegex = /<img\b([^>]+)>/gi;
  let tagMatch: RegExpExecArray | null;
  while ((tagMatch = imgTagRegex.exec(html)) !== null) {
    const attrs = tagMatch[1];
    const width = Number(attrs.match(/\bwidth=["']?(\d+)/i)?.[1] ?? 0);
    const height = Number(attrs.match(/\bheight=["']?(\d+)/i)?.[1] ?? 0);
    if ((width > 0 && width < 140) || (height > 0 && height < 80)) {
      continue;
    }

    const altText = attrs.match(/\balt=["']([^"']*)["']/i)?.[1] ?? "";
    const attrPatterns = [
      /\bdata-src=["']([^"']+)["']/i,
      /\bdata-lazy-src=["']([^"']+)["']/i,
      /\bdata-original=["']([^"']+)["']/i,
      /\bsrc=["']([^"']+)["']/i,
    ];
    let candidate: string | null = null;
    for (const pat of attrPatterns) {
      const val = attrs.match(pat)?.[1];
      if (val) {
        candidate = val;
        break;
      }
    }
    if (!candidate) {
      const srcset = attrs.match(/\bsrcset=["']([^"']+)["']/i)?.[1];
      if (srcset) {
        candidate = srcset.split(",")[0]?.trim().split(/\s+/)[0] ?? null;
      }
    }
    if (!candidate) continue;

    const resolved = articleUrl
      ? resolveImageUrl(candidate, articleUrl)
      : isValidImageUrl(decodeHtmlUrlEntities(candidate))
      ? decodeHtmlUrlEntities(candidate)
      : null;
    if (resolved && !isTopicMismatchedImage(resolved, headline, altText)) {
      return resolved;
    }
  }
  return null;
}

/**
 * Priority 1: Extract image URL from RSS enclosure / media:content / media:thumbnail / description <img>.
 */
export function extractImageFromRssItem(
  item: Record<string, unknown>,
  rawDescriptionHtml: string,
  articleUrl: string,
  headline = ""
): { imageUrl: string | null; imageSource: ImageSourceType } {
  const mediaGroup = item["media:group"] as Record<string, unknown> | undefined;
  const mediaCandidate =
    pickUrlFromMediaNode(item["media:content"], headline, articleUrl) ??
    pickUrlFromMediaNode(item["media:thumbnail"], headline, articleUrl) ??
    pickUrlFromMediaNode(mediaGroup?.["media:content"], headline, articleUrl) ??
    pickUrlFromMediaNode(mediaGroup?.["media:thumbnail"], headline, articleUrl);

  if (mediaCandidate) {
    return { imageUrl: mediaCandidate, imageSource: "rss_media" };
  }

  const enclosure = item.enclosure as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
  const encList = Array.isArray(enclosure) ? enclosure : enclosure ? [enclosure] : [];
  for (const enc of encList) {
    const type = String(enc?.["@_type"] ?? "").toLowerCase();
    const url = enc?.["@_url"];
    if ((!type || type.startsWith("image/")) && typeof url === "string") {
      const resolved = resolveImageUrl(url, articleUrl);
      if (resolved && !isTopicMismatchedImage(resolved, headline)) {
        return { imageUrl: resolved, imageSource: "rss_media" };
      }
    }
  }

  // Inline <img> inside RSS description / content:encoded
  const imgMatch = extractFirstImgSrcFromHtml(
    rawDescriptionHtml,
    headline,
    articleUrl
  );
  if (imgMatch) {
    return { imageUrl: imgMatch, imageSource: "publisher_image" };
  }

  return { imageUrl: null, imageSource: "category_fallback" };
}

function extractJsonLdImages(html: string): string[] {
  const urls: string[] = [];
  const ldRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  const collect = (node: unknown) => {
    if (!node) return;
    if (typeof node === "string") {
      urls.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const entry of node) collect(entry);
      return;
    }
    if (typeof node === "object") {
      const obj = node as Record<string, unknown>;
      if ("url" in obj && typeof obj.url === "string") {
        urls.push(obj.url);
      }
      if ("contentUrl" in obj && typeof obj.contentUrl === "string") {
        urls.push(obj.contentUrl);
      }
      if ("image" in obj) {
        collect(obj.image);
      }
      if ("thumbnailUrl" in obj) {
        collect(obj.thumbnailUrl);
      }
      if ("@graph" in obj) {
        collect(obj["@graph"]);
      }
    }
  };

  while ((match = ldRegex.exec(html)) !== null) {
    const rawJson = match[1]?.trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      collect(parsed);
    } catch {
      // Fall back to regex extraction inside malformed JSON-LD blocks
      const imgProp = rawJson.match(/"image"\s*:\s*"([^"]+)"/i)?.[1];
      if (imgProp) urls.push(imgProp);
    }
  }

  return urls;
}

export function extractBoundedHeadHtml(
  rawHtml: string,
  maxChars = 160000
): string {
  if (!rawHtml) return "";
  const headEndIdx = rawHtml.search(/<\/head>/i);
  if (headEndIdx > 0 && headEndIdx <= 240000) {
    // Include slightly past </head> to capture top JSON-LD blocks when present
    return rawHtml.slice(0, Math.min(rawHtml.length, Math.max(maxChars, headEndIdx + 12000)));
  }
  return rawHtml.slice(0, maxChars);
}

/**
 * Priority 2: Extract Open Graph, Twitter image, link[image_src], or JSON-LD image from HTML.
 */
function extractMetaContent(html: string, key: string): string {
  const p1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const p2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i"
  );
  return html.match(p1)?.[1] ?? html.match(p2)?.[1] ?? "";
}

export interface HtmlImageCandidate {
  url: string;
  source: "og_image" | "twitter_image" | "link_image_src" | "json_ld" | "body_img";
  altText: string;
  width: number;
  height: number;
  score: number;
}

const HEADLINE_ENTITY_STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "over", "under",
  "after", "near", "new", "says", "said", "gets", "will", "have", "been",
  "delhi", "ncr", "india", "news", "real", "estate", "property", "latest",
  "crore", "lakh", "plan", "plans", "gets", "work", "over", "amid", "after",
]);

function extractEntityTokensForImageMatch(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !HEADLINE_ENTITY_STOPWORDS.has(w))
    .slice(0, 12);
}

function scoreImageCandidate(
  url: string,
  source: HtmlImageCandidate["source"],
  altText: string,
  width: number,
  height: number,
  headline: string
): number {
  let score =
    source === "og_image"
      ? 60
      : source === "twitter_image"
      ? 55
      : source === "json_ld"
      ? 50
      : source === "link_image_src"
      ? 45
      : 35;

  if (width >= 800 || height >= 450) score += 15;
  else if (width >= 400 || height >= 220) score += 8;

  const lowerUrl = url.toLowerCase();
  const metaBlob = `${lowerUrl} ${altText.toLowerCase()}`;
  const headlineTokens = extractEntityTokensForImageMatch(headline);
  let matches = 0;
  for (const tok of headlineTokens) {
    if (metaBlob.includes(tok)) matches++;
  }
  score += Math.min(24, matches * 8);

  if (
    lowerUrl.includes("the420.in/wp-content/uploads/") &&
    /\/yeida-\d+\.(png|jpe?g|webp)$/i.test(lowerUrl)
  ) {
    score -= 30;
  }
  if (lowerUrl.includes("urbanacres.in/")) {
    score -= 10;
  }
  if (lowerUrl.includes("propscience.s3.")) {
    score -= 25;
  }

  return score;
}

function extractBodyContentImgCandidates(
  html: string,
  articleUrl: string,
  headline: string
): HtmlImageCandidate[] {
  const articleSectionMatch =
    html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ??
    html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ??
    html;

  const strippedChrome = articleSectionMatch
    .replace(/<header\b[\s\S]*?<\/header>/gi, " ")
    .replace(/<nav\b[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[\s\S]*?<\/footer>/gi, " ")
    .replace(/<aside\b[\s\S]*?<\/aside>/gi, " ");

  const results: HtmlImageCandidate[] = [];
  const imgRegex = /<img\b([^>]+)>/gi;
  let tagMatch: RegExpExecArray | null;

  while ((tagMatch = imgRegex.exec(strippedChrome)) !== null && results.length < 12) {
    const attrs = tagMatch[1];
    const rawPre = strippedChrome
      .slice(Math.max(0, tagMatch.index - 240), tagMatch.index)
      .toLowerCase();
    const lastContainerClose = Math.max(
      rawPre.lastIndexOf("</div>"),
      rawPre.lastIndexOf("</section>")
    );
    const localContext =
      lastContainerClose >= 0 ? rawPre.slice(lastContainerClose) : rawPre;
    if (
      /(?:sidebar|widget|related[-_ ]posts?|trending[-_ ]|behind[-_ ]the[-_ ]money|youtube[-_ ]|video[-_ ]widget)/i.test(
        `${localContext} ${attrs}`
      )
    ) {
      continue;
    }

    const width = Number(attrs.match(/\bwidth=["']?(\d+)/i)?.[1] ?? 0);
    const height = Number(attrs.match(/\bheight=["']?(\d+)/i)?.[1] ?? 0);
    if ((width > 0 && width < 240) || (height > 0 && height < 130)) {
      continue;
    }

    const altText = attrs.match(/\balt=["']([^"']*)["']/i)?.[1] ?? "";
    const candidate =
      attrs.match(/\bdata-src=["']([^"']+)["']/i)?.[1] ??
      attrs.match(/\bdata-lazy-src=["']([^"']+)["']/i)?.[1] ??
      attrs.match(/\bdata-original=["']([^"']+)["']/i)?.[1] ??
      attrs.match(/\bsrc=["']([^"']+)["']/i)?.[1] ??
      attrs.match(/\bsrcset=["']([^"']+)["']/i)?.[1]?.split(",")[0]?.trim().split(/\s+/)[0] ??
      null;
    if (!candidate) continue;

    // Decode Next.js image optimization wrappers (/_next/image?url=...)
    let normalizedCandidate = decodeHtmlUrlEntities(candidate);
    if (normalizedCandidate.includes("/_next/image?")) {
      try {
        const parsedNext = new URL(normalizedCandidate, articleUrl);
        const innerUrl = parsedNext.searchParams.get("url");
        if (innerUrl) normalizedCandidate = decodeHtmlUrlEntities(innerUrl);
      } catch {
        // Keep raw candidate
      }
    }

    const resolved = articleUrl
      ? resolveImageUrl(normalizedCandidate, articleUrl)
      : isValidImageUrl(normalizedCandidate)
      ? normalizedCandidate
      : null;
    if (!resolved || isTopicMismatchedImage(resolved, headline, altText)) {
      continue;
    }

    results.push({
      url: resolved,
      source: "body_img",
      altText,
      width,
      height,
      score: scoreImageCandidate(resolved, "body_img", altText, width, height, headline),
    });
  }

  return results;
}

/**
 * Extracts and ranks multiple authentic image candidates from HTML
 * (og:image, twitter:image, link[image_src], JSON-LD, and article body <img> tags).
 */
export function extractImageCandidatesFromHtml(
  html: string,
  articleUrl: string,
  headline = ""
): HtmlImageCandidate[] {
  if (!html) return [];

  const seen = new Set<string>();
  const candidates: HtmlImageCandidate[] = [];
  const pushCandidate = (
    rawCandidate: string,
    source: HtmlImageCandidate["source"],
    altText = "",
    width = 0,
    height = 0
  ) => {
    const resolved = resolveImageUrl(rawCandidate, articleUrl);
    if (!resolved || seen.has(resolved)) return;
    if (isTopicMismatchedImage(resolved, headline, altText)) return;
    seen.add(resolved);
    candidates.push({
      url: resolved,
      source,
      altText,
      width,
      height,
      score: scoreImageCandidate(resolved, source, altText, width, height, headline),
    });
  };

  const ogWidth = Number(extractMetaContent(html, "og:image:width") || 0);
  const ogHeight = Number(extractMetaContent(html, "og:image:height") || 0);
  const ogAlt = extractMetaContent(html, "og:image:alt");
  const ogTooSmall =
    (ogWidth > 0 && ogWidth < 200) || (ogHeight > 0 && ogHeight < 110);

  const ogPatterns = [
    /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:secure_url["']/gi,
    /<meta[^>]+property=["']og:image:url["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image:url["']/gi,
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/gi,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/gi,
  ];

  if (!ogTooSmall) {
    for (const regex of ogPatterns) {
      let match: RegExpExecArray | null;
      while ((match = regex.exec(html)) !== null) {
        if (match[1]) pushCandidate(match[1], "og_image", ogAlt, ogWidth, ogHeight);
      }
    }
  }

  const secondaryPatterns: Array<[RegExp, HtmlImageCandidate["source"]]> = [
    [/<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/gi, "twitter_image"],
    [/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image:src["']/gi, "twitter_image"],
    [/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/gi, "twitter_image"],
    [/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/gi, "twitter_image"],
    [/<meta[^>]+property=["']twitter:image["'][^>]+content=["']([^"']+)["']/gi, "twitter_image"],
    [/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']twitter:image["']/gi, "twitter_image"],
    [/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi, "link_image_src"],
    [/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']image_src["']/gi, "link_image_src"],
  ];

  const twitterAlt = extractMetaContent(html, "twitter:image:alt");
  for (const [regex, srcType] of secondaryPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      if (match[1]) pushCandidate(match[1], srcType, srcType === "twitter_image" ? twitterAlt : "");
    }
  }

  for (const jsonLdCandidate of extractJsonLdImages(html)) {
    pushCandidate(jsonLdCandidate, "json_ld");
  }

  for (const bodyImg of extractBodyContentImgCandidates(html, articleUrl, headline)) {
    if (!seen.has(bodyImg.url)) {
      seen.add(bodyImg.url);
      candidates.push(bodyImg);
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

/**
 * Extracts ranked candidate images for official real-estate developer project pages,
 * supporting Open Graph, Twitter, JSON-LD, Next.js _next/image hero assets, and body renders
 * while filtering navigation icons, generic brand logos, and ISO badges.
 */
export function extractProjectImageCandidatesFromHtml(
  html: string,
  pageUrl: string,
  projectName = "",
  developerName = ""
): HtmlImageCandidate[] {
  const hint = `${projectName} ${developerName} residential commercial elevation banner facade`.trim();
  return extractImageCandidatesFromHtml(html, pageUrl, hint).filter((c) => {
    const lower = c.url.toLowerCase();
    return (
      !lower.includes("iso.") &&
      !lower.includes("menu.") &&
      !lower.includes("close.") &&
      !lower.includes("google-review") &&
      !lower.includes("whatsapp") &&
      !lower.includes("project-random") &&
      !lower.includes("thumbnail-bg") &&
      !lower.includes("new-delhi.webp")
    );
  });
}

export function extractOgImageFromHtml(
  html: string,
  articleUrl: string,
  headline = ""
): string | null {
  const ranked = extractImageCandidatesFromHtml(html, articleUrl, headline);
  return ranked[0]?.url ?? null;
}

/**
 * Priority 4: Category & NCR location-specific fallback image (never one identical image for all stories).
 */
export function getCategoryFallbackImage(
  location: NcrLocation,
  category: NewsCategory,
  headlineHint = ""
): string {
  const hint = headlineHint.toLowerCase();

  if (
    hint.includes("jewar") ||
    hint.includes("airport") ||
    hint.includes("aviation")
  ) {
    return "/images/news/jewar-airport.svg";
  }
  if (
    hint.includes("metro") ||
    hint.includes("rrts") ||
    hint.includes("rapid rail") ||
    hint.includes("dmrc") ||
    hint.includes("namo bharat")
  ) {
    return "/images/news/metro-rrts.svg";
  }
  if (
    hint.includes("expressway") ||
    hint.includes("highway") ||
    hint.includes("flyover") ||
    hint.includes("bridge")
  ) {
    return "/images/news/expressway-infra.svg";
  }
  if (
    hint.includes("rbi") ||
    hint.includes("rera") ||
    hint.includes("dda") ||
    hint.includes("supreme court") ||
    hint.includes("high court") ||
    hint.includes("nclt") ||
    hint.includes("insolvency") ||
    hint.includes("policy") ||
    hint.includes("repo rate") ||
    hint.includes("home loan") ||
    hint.includes("housing finance") ||
    hint.includes("mortgage") ||
    hint.includes("stamp duty") ||
    hint.includes("circle rate") ||
    hint.includes("regulation")
  ) {
    return "/images/news/delhi-policy.svg";
  }
  if (
    hint.includes("commercial") ||
    hint.includes("office") ||
    hint.includes("it park") ||
    hint.includes("reit") ||
    hint.includes("retail") ||
    hint.includes("mall")
  ) {
    return "/images/news/noida-commercial.svg";
  }
  if (
    hint.includes("industrial") ||
    hint.includes("warehousing") ||
    hint.includes("logistics") ||
    hint.includes("sez")
  ) {
    return "/images/news/manesar-industrial.svg";
  }
  if (
    hint.includes("land") ||
    hint.includes("plot") ||
    hint.includes("auction") ||
    hint.includes("allotment") ||
    hint.includes("yeida")
  ) {
    return location === "Yamuna Expressway" || location === "Jewar"
      ? "/images/news/expressway-infra.svg"
      : location === "Delhi"
      ? "/images/news/delhi-policy.svg"
      : "/images/news/greater-noida-township.svg";
  }
  if (
    hint.includes("residential") ||
    hint.includes("housing") ||
    hint.includes("apartment") ||
    hint.includes("flat") ||
    hint.includes("homebuyer") ||
    hint.includes("township") ||
    hint.includes("luxury") ||
    hint.includes("builder")
  ) {
    return location === "Gurugram"
      ? "/images/news/gurugram-skyline.svg"
      : location === "Faridabad"
      ? "/images/news/faridabad-urban.svg"
      : location === "Sohna"
      ? "/images/news/sohna-aravalli.svg"
      : "/images/news/greater-noida-township.svg";
  }

  if (category === "Infrastructure Updates") {
    if (location === "Jewar") return "/images/news/jewar-airport.svg";
    if (location === "Ghaziabad" || location === "Delhi") {
      return "/images/news/metro-rrts.svg";
    }
    return "/images/news/expressway-infra.svg";
  }
  if (category === "Government Announcements") {
    return "/images/news/delhi-policy.svg";
  }
  if (category === "Market Developments") {
    if (location === "Noida") return "/images/news/noida-commercial.svg";
    if (location === "Manesar") return "/images/news/manesar-industrial.svg";
    return "/images/news/gurugram-skyline.svg";
  }

  switch (location) {
    case "Jewar":
      return "/images/news/jewar-airport.svg";
    case "Yamuna Expressway":
      return "/images/news/expressway-infra.svg";
    case "Gurugram":
      return "/images/news/gurugram-skyline.svg";
    case "Noida":
      return "/images/news/noida-commercial.svg";
    case "Greater Noida":
      return "/images/news/greater-noida-township.svg";
    case "Ghaziabad":
      return "/images/news/metro-rrts.svg";
    case "Faridabad":
      return "/images/news/faridabad-urban.svg";
    case "Sohna":
      return "/images/news/sohna-aravalli.svg";
    case "Manesar":
      return "/images/news/manesar-industrial.svg";
    case "Delhi":
    default:
      return "/images/news/delhi-policy.svg";
  }
}
