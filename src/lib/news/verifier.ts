import { extractOgImageFromHtml } from "@/lib/news/media";
import { BOT_USER_AGENT, isUrlAllowedByRobots } from "@/lib/news/robots";
import {
  ImageSourceType,
  NewsSourceType,
  VerificationStatus,
} from "@/types/collector";

const OFFICIAL_AUTHORITY_DOMAINS = [
  "rbi.org.in",
  "nhb.org.in",
  "dda.gov.in",
  "mohua.gov.in",
  "pib.gov.in",
  "up-rera.in",
  "upsida.org.in",
  "haryanarera.gov.in",
  "hsvphry.org.in",
  "yamunaexpresswayauthority.com",
  "greaternoidaauthority.in",
  "noidaauthorityonline.in",
  "gdaghaziabad.in",
  "ntender.gdaghaziabad.in",
  "gmda.gov.in",
  "nhai.gov.in",
  "delhimetrorail.com",
  "ncrtc.in",
];

const ESTABLISHED_PUBLISHER_DOMAINS = [
  "economictimes.indiatimes.com",
  "realty.economictimes.indiatimes.com",
  "hindustantimes.com",
  "thehindu.com",
  "indianexpress.com",
  "livemint.com",
  "business-standard.com",
  "moneycontrol.com",
];

export function isOfficialAuthorityDomain(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  if (/(^|[.-])staging([.-]|$)/i.test(host)) {
    return false;
  }
  return (
    OFFICIAL_AUTHORITY_DOMAINS.some(
      (d) => host === d || host.endsWith(`.${d}`)
    ) ||
    host.endsWith(".gov.in") ||
    host.endsWith(".nic.in")
  );
}

export function isEstablishedPublisherDomain(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return ESTABLISHED_PUBLISHER_DOMAINS.some(
    (d) => host === d || host.endsWith(`.${d}`)
  );
}

export interface UrlVerificationResult {
  verificationStatus: VerificationStatus;
  verificationNotes: string;
  urlHttpStatus: number | null;
  urlVerifiedAt: string;
  ogImageUrl: string | null;
  imageSource: ImageSourceType | null;
  lastModified?: string | null;
}

/**
 * Verifies source URL accessibility (respecting robots.txt & timeouts) and
 * optionally extracts og:image if the article does not already have an RSS image.
 * Never marks RSS stories as "Verified" unless they originate from an official
 * government/authority/RERA domain and pass URL accessibility checks.
 */
export async function verifySourceArticleUrl(
  articleUrl: string,
  options: {
    sourceType?: NewsSourceType;
    needOgImage?: boolean;
  } = {}
): Promise<UrlVerificationResult> {
  const verifiedAt = new Date().toISOString();

  let parsed: URL;
  try {
    parsed = new URL(articleUrl);
  } catch {
    return {
      verificationStatus: "Source Unavailable",
      verificationNotes: "Malformed article URL.",
      urlHttpStatus: null,
      urlVerifiedAt: verifiedAt,
      ogImageUrl: null,
      imageSource: null,
    };
  }

  const isAuthoritativeDomain = isOfficialAuthorityDomain(parsed.hostname);
  const isOfficial = isAuthoritativeDomain;
  const isLinkedFromOfficial = options.sourceType === "official" && !isAuthoritativeDomain;
  const isEstablished = isEstablishedPublisherDomain(parsed.hostname);

  try {
    const allowed = await isUrlAllowedByRobots(articleUrl);
    if (!allowed) {
      return {
        verificationStatus: isOfficial || isEstablished ? "Publisher Reported" : "Unverified",
        verificationNotes: "Direct URL fetch skipped per publisher robots.txt; attributed via RSS.",
        urlHttpStatus: null,
        urlVerifiedAt: verifiedAt,
        ogImageUrl: null,
        imageSource: null,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);

    const isPdfUrl = parsed.pathname.toLowerCase().endsWith(".pdf");
    // Use GET if we need og:image on HTML pages; for PDFs use HEAD so we don't download binary streams
    const method = options.needOgImage && !isPdfUrl ? "GET" : "HEAD";
    let res = await fetch(articleUrl, {
      method,
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": BOT_USER_AGENT,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });

    if (method === "HEAD" && (res.status === 405 || res.status === 403)) {
      res = await fetch(articleUrl, {
        method: "GET",
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": BOT_USER_AGENT,
          ...(isPdfUrl ? { Range: "bytes=0-1023" } : {}),
        },
        cache: "no-store",
      });
    }

    clearTimeout(timer);

    if (res.status === 404 || res.status === 410 || res.status >= 500) {
      return {
        verificationStatus: "Source Unavailable",
        verificationNotes: `Source URL returned HTTP ${res.status}.`,
        urlHttpStatus: res.status,
        urlVerifiedAt: verifiedAt,
        ogImageUrl: null,
        imageSource: null,
      };
    }

    const lastModified = isPdfUrl ? res.headers.get("last-modified") : null;
    let ogImageUrl: string | null = null;
    if (res.ok && options.needOgImage && !isPdfUrl) {
      const html = (await res.text()).slice(0, 65000);
      ogImageUrl = extractOgImageFromHtml(html, articleUrl);
    } else {
      // Close body stream cleanly when not reading HTML
      try {
        await res.body?.cancel();
      } catch {
        // Ignore stream cancel errors
      }
    }

    if (res.ok) {
      if (isOfficial) {
        return {
          verificationStatus: "Verified",
          verificationNotes: `Official authority URL verified (HTTP ${res.status}).`,
          urlHttpStatus: res.status,
          urlVerifiedAt: verifiedAt,
          ogImageUrl,
          imageSource: ogImageUrl ? "og_image" : null,
          lastModified,
        };
      }
      if (isEstablished) {
        return {
          verificationStatus: "Publisher Reported",
          verificationNotes: `Established publisher URL accessible (HTTP ${res.status}); awaiting official authority confirmation if applicable.`,
          urlHttpStatus: res.status,
          urlVerifiedAt: verifiedAt,
          ogImageUrl,
          imageSource: ogImageUrl ? "og_image" : null,
          lastModified,
        };
      }
      return {
        verificationStatus: "Unverified",
        verificationNotes: isLinkedFromOfficial
          ? `Linked from official portal, but host (${parsed.hostname}) is non-authoritative/staging (HTTP ${res.status}); unverified.`
          : `URL accessible (HTTP ${res.status}), third-party source requires corroboration.`,
        urlHttpStatus: res.status,
        urlVerifiedAt: verifiedAt,
        ogImageUrl,
        imageSource: ogImageUrl ? "og_image" : null,
        lastModified,
      };
    }

    // 401/403/429 (e.g., bot shield or paywall) -> never bypass, mark Unverified or Publisher Reported with note
    return {
      verificationStatus: "Unverified",
      verificationNotes: `Publisher URL returned HTTP ${res.status}; direct verification restricted.`,
      urlHttpStatus: res.status,
      urlVerifiedAt: verifiedAt,
      ogImageUrl: null,
      imageSource: null,
    };
  } catch {
    return {
      verificationStatus: "Unverified",
      verificationNotes: "Source URL verification timed out or failed network check.",
      urlHttpStatus: null,
      urlVerifiedAt: verifiedAt,
      ogImageUrl: null,
      imageSource: null,
    };
  }
}
