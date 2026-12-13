import { ImageSourceType } from "@/types/collector";
import { NcrLocation, NewsCategory } from "@/types/news";

export function isValidImageUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const lower = trimmed.toLowerCase();
    // Skip obvious tracking pixels or spacer gifs
    if (
      lower.includes("pixel") ||
      lower.includes("1x1") ||
      lower.includes("spacer") ||
      lower.endsWith(".svg")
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
  const trimmed = candidate.trim();
  if (!trimmed) return null;
  try {
    const resolved = new URL(trimmed, articleUrl).toString();
    return isValidImageUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

function pickUrlFromMediaNode(node: unknown): string | null {
  if (!node) return null;
  if (typeof node === "string") return isValidImageUrl(node) ? node.trim() : null;
  if (Array.isArray(node)) {
    for (const entry of node) {
      const found = pickUrlFromMediaNode(entry);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const attrUrl = obj["@_url"] ?? obj["@_href"] ?? obj["url"];
    if (isValidImageUrl(attrUrl)) return attrUrl.trim();
  }
  return null;
}

/**
 * Priority 1: Extract image URL from RSS enclosure / media:content / media:thumbnail / description <img>.
 */
export function extractImageFromRssItem(
  item: Record<string, unknown>,
  rawDescriptionHtml: string,
  articleUrl: string
): { imageUrl: string | null; imageSource: ImageSourceType } {
  const mediaCandidate =
    pickUrlFromMediaNode(item["media:content"]) ??
    pickUrlFromMediaNode(item["media:thumbnail"]) ??
    pickUrlFromMediaNode(
      (item["media:group"] as Record<string, unknown> | undefined)?.[
        "media:content"
      ]
    );

  if (mediaCandidate) {
    const resolved = resolveImageUrl(mediaCandidate, articleUrl);
    if (resolved) {
      return { imageUrl: resolved, imageSource: "rss_media" };
    }
  }

  const enclosure = item.enclosure as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
  const encList = Array.isArray(enclosure) ? enclosure : enclosure ? [enclosure] : [];
  for (const enc of encList) {
    const type = String(enc?.["@_type"] ?? "").toLowerCase();
    const url = enc?.["@_url"];
    if ((!type || type.startsWith("image/")) && typeof url === "string") {
      const resolved = resolveImageUrl(url, articleUrl);
      if (resolved) {
        return { imageUrl: resolved, imageSource: "rss_media" };
      }
    }
  }

  // Inline <img> inside RSS description / content:encoded
  const imgMatch = rawDescriptionHtml.match(
    /<img[^>]+src=["']([^"']+)["']/i
  )?.[1];
  if (imgMatch) {
    const resolved = resolveImageUrl(imgMatch, articleUrl);
    if (resolved) {
      return { imageUrl: resolved, imageSource: "publisher_image" };
    }
  }

  return { imageUrl: null, imageSource: "category_fallback" };
}

/**
 * Priority 2: Extract Open Graph og:image or twitter:image from fetched HTML.
 */
export function extractOgImageFromHtml(
  html: string,
  articleUrl: string
): string | null {
  if (!html) return null;

  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
  ];

  for (const regex of patterns) {
    const match = html.match(regex)?.[1];
    if (match) {
      const resolved = resolveImageUrl(match, articleUrl);
      if (resolved) return resolved;
    }
  }

  return null;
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
    hint.includes("policy") ||
    hint.includes("repo rate") ||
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
    hint.includes("residential") ||
    hint.includes("housing") ||
    hint.includes("apartment") ||
    hint.includes("flat") ||
    hint.includes("homebuyer") ||
    hint.includes("township")
  ) {
    return location === "Gurugram"
      ? "/images/news/gurugram-skyline.svg"
      : location === "Faridabad"
      ? "/images/news/faridabad-urban.svg"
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
