import {
  extractBoundedHeadHtml,
  extractImageCandidatesFromHtml,
  extractProjectImageCandidatesFromHtml,
  isValidImageUrl,
} from "@/lib/news/media";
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
  resolvedUrl?: string | null;
}

const GOOGLE_NEWS_BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function hasSupportedImageMagicBytes(buf: Uint8Array): boolean {
  if (buf.length < 12) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return true;
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return true;
  return false;
}

/**
 * Resolves Google News RSS wrapper URLs (news.google.com/rss/articles/...)
 * to the underlying publisher article URL via HTTP redirect or Google News's
 * public batchexecute (Fbv4je) metadata lookup. Returns the original URL if
 * resolution fails or is not a Google News wrapper link.
 */
export async function resolveGoogleNewsArticleUrl(
  articleUrl: string
): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(articleUrl);
  } catch {
    return articleUrl;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host.includes("news.google.com") ||
    (!parsed.pathname.includes("/articles/") &&
      !parsed.pathname.includes("/read/"))
  ) {
    return articleUrl;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6500);
  try {
    const res = await fetch(articleUrl, {
      method: "GET",
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": GOOGLE_NEWS_BROWSER_UA,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      cache: "no-store",
    });

    if (res.url && !res.url.toLowerCase().includes("news.google.com")) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore stream close errors
      }
      return res.url;
    }

    if (!res.ok) return articleUrl;
    const html = await res.text();
    const sg = html.match(/data-n-a-sg="([^"]+)"/)?.[1];
    const ts = html.match(/data-n-a-ts="(\d+)"/)?.[1];
    const id = html.match(/data-n-a-id="([^"]+)"/)?.[1];
    if (!sg || !ts || !id) return articleUrl;

    const payload = [
      "garturlreq",
      [
        [
          "X",
          "X",
          ["X", "X"],
          null,
          null,
          1,
          1,
          "US:en",
          null,
          1,
          null,
          null,
          null,
          null,
          null,
          0,
          1,
        ],
        "X",
        "X",
        1,
        [1, 1, 1],
        1,
        1,
        null,
        0,
        0,
        null,
        0,
      ],
      id,
      Number(ts),
      sg,
    ];
    const reqBody =
      "f.req=" +
      encodeURIComponent(
        JSON.stringify([[["Fbv4je", JSON.stringify(payload), null, "generic"]]])
      );

    for (let attempt = 0; attempt < 2; attempt++) {
      const batchCtrl = new AbortController();
      const batchTimer = setTimeout(() => batchCtrl.abort(), 6500);
      try {
        const bRes = await fetch(
          "https://news.google.com/_/DotsSplashUi/data/batchexecute?rpcids=Fbv4je",
          {
            method: "POST",
            signal: batchCtrl.signal,
            headers: {
              "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
              "User-Agent": GOOGLE_NEWS_BROWSER_UA,
            },
            body: reqBody,
            cache: "no-store",
          }
        );
        if (bRes.ok) {
          const bText = await bRes.text();
          const line = bText.split("\n").find((l) => l.includes("Fbv4je"));
          if (line) {
            const parsedOuter = JSON.parse(line) as unknown[];
            const firstRow = Array.isArray(parsedOuter[0]) ? parsedOuter[0] : null;
            const innerStr = typeof firstRow?.[2] === "string" ? firstRow[2] : null;
            if (innerStr) {
              const inner = JSON.parse(innerStr) as unknown[];
              const candidate = typeof inner[1] === "string" ? inner[1].trim() : "";
              if (
                candidate &&
                /^https?:\/\//i.test(candidate) &&
                !candidate.toLowerCase().includes("news.google.com")
              ) {
                return candidate;
              }
            }
          }
        }
      } catch {
        // Retry once on transient timeout/abort
      } finally {
        clearTimeout(batchTimer);
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    return articleUrl;
  } catch {
    return articleUrl;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validates remote image health via HEAD + ranged GET fallback:
 * rejects 4xx/5xx responses, non-image HTML responses, and < 2.5 KB stubs
 * (such as 103 B TOI stubs and 1.4-2.4 KB 100x100 ET RSS thumbs) while
 * falling back to ranged GET when CDNs return Content-Length: 0/20 on HEAD
 * or application/octet-stream (such as Hindustan Times CDN).
 */
export async function verifyImageUrlHealth(imageUrl: string): Promise<boolean> {
  if (!isValidImageUrl(imageUrl)) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  let needRangedGet = false;

  try {
    const res = await fetch(imageUrl, {
      method: "HEAD",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": GOOGLE_NEWS_BROWSER_UA },
    });
    try {
      await res.body?.cancel();
    } catch {
      // Ignore stream cancel errors
    }

    if (res.status === 405) {
      needRangedGet = true;
    } else if (res.status === 429) {
      // Transient CDN rate-limit (e.g. ImageKit): pause briefly and verify once via ranged GET
      await new Promise((r) => setTimeout(r, 600));
      needRangedGet = true;
    } else if (!res.ok) {
      return false;
    } else {
      const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
      if (
        contentType &&
        !contentType.startsWith("image/") &&
        !contentType.includes("octet-stream")
      ) {
        return false;
      }

      const contentLengthHeader = res.headers.get("content-length");
      const byteLength =
        contentLengthHeader !== null ? Number(contentLengthHeader) : null;

      if (
        byteLength === null ||
        byteLength === 0 ||
        (Number.isFinite(byteLength) && byteLength < 2500) ||
        contentType.includes("octet-stream")
      ) {
        // Verify actual image bytes via ranged GET before rejecting tiny HEAD metadata (e.g. HT CDN Content-Length: 20)
        needRangedGet = true;
      }
    }
  } catch {
    needRangedGet = true;
  } finally {
    clearTimeout(timeout);
  }

  if (!needRangedGet) return true;

  for (let getAttempt = 0; getAttempt < 2; getAttempt++) {
    const getCtrl = new AbortController();
    const getTimeout = setTimeout(() => getCtrl.abort(), 5000);
    try {
      const res = await fetch(imageUrl, {
        method: "GET",
        signal: getCtrl.signal,
        redirect: "follow",
        headers: {
          "User-Agent": GOOGLE_NEWS_BROWSER_UA,
          Range: "bytes=0-4095",
        },
        cache: "no-store",
      });

      if (res.status === 429) {
        try {
          await res.body?.cancel();
        } catch {
          // Ignore stream cancel errors
        }
        if (getAttempt === 0) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        // Persistent HTTP 429 blocks live image rendering; reject instead of storing broken URLs
        return false;
      }

      if (!res.ok) return false;

      const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
      if (
        contentType &&
        !contentType.startsWith("image/") &&
        !contentType.includes("octet-stream")
      ) {
        try {
          await res.body?.cancel();
        } catch {
          // Ignore stream cancel errors
        }
        return false;
      }

      const contentRange = res.headers.get("content-range") ?? "";
      const totalFromRange = Number(contentRange.match(/\/(\d+)$/)?.[1] ?? 0);
      if (totalFromRange > 0 && totalFromRange < 2500) {
        try {
          await res.body?.cancel();
        } catch {
          // Ignore stream cancel errors
        }
        return false;
      }

      const buf = new Uint8Array(await res.arrayBuffer());
      if (!hasSupportedImageMagicBytes(buf)) {
        return false;
      }

      if (res.status !== 206 && buf.length < 2500) {
        return false;
      }

      if (totalFromRange === 0 && buf.length < 2500 && !contentRange) {
        return false;
      }

      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(getTimeout);
    }
  }

  return false;
}

const hostRateSlots = new Map<string, number>();

async function paceHostRequest(hostname: string, minGapMs = 450): Promise<void> {
  const host = hostname.toLowerCase();
  const now = Date.now();
  const slot = Math.max(now, hostRateSlots.get(host) ?? now);
  hostRateSlots.set(host, slot + minGapMs);
  const waitMs = slot - now;
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

/**
 * Verifies source URL accessibility (respecting robots.txt & timeouts),
 * resolves Google News wrapper URLs to real publisher pages, and
 * extracts og:image if the article does not already have an authentic image.
 * Never marks RSS stories as "Verified" unless they originate from an official
 * government/authority/RERA domain and pass URL accessibility checks.
 */
export async function verifySourceArticleUrl(
  articleUrl: string,
  options: {
    sourceType?: NewsSourceType;
    needOgImage?: boolean;
    headline?: string;
  } = {}
): Promise<UrlVerificationResult> {
  const verifiedAt = new Date().toISOString();
  const targetUrl = await resolveGoogleNewsArticleUrl(articleUrl);

  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return {
      verificationStatus: "Source Unavailable",
      verificationNotes: "Malformed article URL.",
      urlHttpStatus: null,
      urlVerifiedAt: verifiedAt,
      ogImageUrl: null,
      imageSource: null,
      resolvedUrl: null,
    };
  }

  const isAuthoritativeDomain = isOfficialAuthorityDomain(parsed.hostname);
  const isOfficial = isAuthoritativeDomain;
  const isLinkedFromOfficial = options.sourceType === "official" && !isAuthoritativeDomain;
  const isEstablished = isEstablishedPublisherDomain(parsed.hostname);

  try {
    const allowed = await isUrlAllowedByRobots(targetUrl);
    if (!allowed) {
      return {
        verificationStatus: isOfficial || isEstablished ? "Publisher Reported" : "Unverified",
        verificationNotes: "Direct URL fetch skipped per publisher robots.txt; attributed via RSS.",
        urlHttpStatus: null,
        urlVerifiedAt: verifiedAt,
        ogImageUrl: null,
        imageSource: null,
        resolvedUrl: targetUrl !== articleUrl ? targetUrl : null,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let res: Response;
    const isPdfUrl = parsed.pathname.toLowerCase().endsWith(".pdf");
    // Use GET if we need og:image on HTML pages; for PDFs use HEAD so we don't download binary streams
    const method = options.needOgImage && !isPdfUrl ? "GET" : "HEAD";

    await paceHostRequest(parsed.hostname, 450);

    try {
      res = await fetch(targetUrl, {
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
        res = await fetch(targetUrl, {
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
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 404 || res.status === 410 || res.status >= 500) {
      return {
        verificationStatus: "Source Unavailable",
        verificationNotes: `Source URL returned HTTP ${res.status}.`,
        urlHttpStatus: res.status,
        urlVerifiedAt: verifiedAt,
        ogImageUrl: null,
        imageSource: null,
        resolvedUrl: targetUrl !== articleUrl ? targetUrl : null,
      };
    }

    const lastModified = isPdfUrl ? res.headers.get("last-modified") : null;
    let ogImageUrl: string | null = null;
    let extractedImageSource: ImageSourceType | null = null;
    if (res.ok && options.needOgImage && !isPdfUrl) {
      const fullHtml = await res.text();
      const headSlice = extractBoundedHeadHtml(fullHtml, 220000);
      const candidates = extractImageCandidatesFromHtml(
        headSlice,
        res.url || targetUrl,
        options.headline ?? ""
      );
      for (const candidate of candidates.slice(0, 5)) {
        if (await verifyImageUrlHealth(candidate.url)) {
          ogImageUrl = candidate.url;
          extractedImageSource =
            candidate.source === "body_img" ? "publisher_image" : "og_image";
          break;
        }
      }
    } else {
      // Close body stream cleanly when not reading HTML
      try {
        await res.body?.cancel();
      } catch {
        // Ignore stream cancel errors
      }
    }

    if (res.ok) {
      const resolvedOut = targetUrl !== articleUrl ? targetUrl : null;
      if (isOfficial) {
        return {
          verificationStatus: "Verified",
          verificationNotes: `Official authority URL verified (HTTP ${res.status}).`,
          urlHttpStatus: res.status,
          urlVerifiedAt: verifiedAt,
          ogImageUrl,
          imageSource: extractedImageSource,
          lastModified,
          resolvedUrl: resolvedOut,
        };
      }
      if (isEstablished) {
        return {
          verificationStatus: "Publisher Reported",
          verificationNotes: `Established publisher URL accessible (HTTP ${res.status}); awaiting official authority confirmation if applicable.`,
          urlHttpStatus: res.status,
          urlVerifiedAt: verifiedAt,
          ogImageUrl,
          imageSource: extractedImageSource,
          lastModified,
          resolvedUrl: resolvedOut,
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
        imageSource: extractedImageSource,
        lastModified,
        resolvedUrl: resolvedOut,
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
      resolvedUrl: targetUrl !== articleUrl ? targetUrl : null,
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

/**
 * Extracts and health-verifies a genuine hero/OG image from an already-fetched
 * or permitted official developer project page, respecting robots.txt and rate pacing.
 */
export async function extractAndVerifyProjectHeroImage(
  pageUrl: string,
  projectName: string,
  developerName: string,
  prefetchedHtml?: string
): Promise<string | null> {
  let html = prefetchedHtml;
  let effectiveUrl = pageUrl;

  if (!html) {
    let parsed: URL;
    try {
      parsed = new URL(pageUrl);
    } catch {
      return null;
    }
    const allowed = await isUrlAllowedByRobots(pageUrl);
    if (!allowed) return null;

    await paceHostRequest(parsed.hostname, 450);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7500);
    try {
      const res = await fetch(pageUrl, {
        method: "GET",
        signal: ctrl.signal,
        redirect: "follow",
        headers: {
          "User-Agent": BOT_USER_AGENT,
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        },
        cache: "no-store",
      });
      if (!res.ok) return null;
      effectiveUrl = res.url || pageUrl;
      html = await res.text();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  const candidates = extractProjectImageCandidatesFromHtml(
    html.slice(0, 260000),
    effectiveUrl,
    projectName,
    developerName
  );
  for (const candidate of candidates.slice(0, 3)) {
    if (await verifyImageUrlHealth(candidate.url)) {
      return candidate.url;
    }
  }
  return null;
}
