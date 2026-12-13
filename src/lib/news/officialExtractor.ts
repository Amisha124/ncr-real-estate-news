import { stripHtmlAndEntities } from "@/lib/news/normalizer";
import { ImageSourceType } from "@/types/collector";

export interface ExtractedOfficialItem {
  headline: string;
  url: string;
  description: string;
  publishedRaw: string | null;
  publisherOverride?: string;
  rssImageUrl: string | null;
  rssImageSource: ImageSourceType;
}

function toAbsoluteUrl(baseUrl: string, href: string): string | null {
  try {
    return new URL(href.trim(), baseUrl).toString();
  } catch {
    return null;
  }
}

const MONTHS_MAP: Record<string, string> = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

export function extractDateFromTextOrUrl(
  urlText: string,
  headlineOrSurroundingText = ""
): string | null {
  // 1. HSVP filename upload timestamp: NEWS_202612101233_...pdf or PUBLIC_NOTICE_202608271444_...pdf
  const hsvpMatch = urlText.match(
    /(?:NEWS|PUBLIC_NOTICE)_(202[3-9])(\d{2})(\d{2})(\d{2})(\d{2})(?:_|[^0-9])/i
  );
  if (hsvpMatch) {
    const [, y, m, d, hh, mm] = hsvpMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}T${hh}:${mm}:00+05:30`;
    }
  }

  // 2. Scan_2026-12-11_11-22.pdf / New_Doc_2026-12-04_184125.pdf in URL/filename
  const scanTimeMatch = urlText.match(
    /(202[3-9])[-_](\d{2})[-_](\d{2})[_-](\d{2})[-:]?(\d{2})/
  );
  if (scanTimeMatch) {
    const [, y, m, d, hh, mm] = scanTimeMatch;
    if (
      Number(m) >= 1 &&
      Number(m) <= 12 &&
      Number(d) >= 1 &&
      Number(d) <= 31 &&
      Number(hh) <= 23 &&
      Number(mm) <= 59
    ) {
      return `${y}-${m}-${d}T${hh}:${mm}:00+05:30`;
    }
  }

  // 3. Explicit YYYY-MM-DD in URL path or filename first
  const isoUrlMatch = urlText.match(
    /(?:^|[^0-9])(202[3-9])[-_](\d{2})[-_](\d{2})(?:[^0-9]|$)/
  );
  if (isoUrlMatch) {
    const [, y, m, d] = isoUrlMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // 4. Hyphenated month-day-year in URL (e.g. Adobe-Scan-Jun-23-2026-1.pdf, DocScanner-Apr-24-2026)
  const monthUrlMatch = urlText.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[-_\s]+(\d{1,2})(?:st|nd|rd|th)?[-_,\s]+(202[3-9])\b/i
  );
  if (monthUrlMatch) {
    const mon = MONTHS_MAP[monthUrlMatch[1].toLowerCase()];
    const d = monthUrlMatch[2].padStart(2, "0");
    if (mon && Number(d) >= 1 && Number(d) <= 31) {
      return `${monthUrlMatch[3]}-${mon}-${d}`;
    }
  }

  // 5. Fallback compact YYYYMMDD in URL
  const compactUrlMatch = urlText.match(/(?:^|[^0-9])(202[3-9])(\d{2})(\d{2})/);
  if (compactUrlMatch) {
    const [, y, m, d] = compactUrlMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // 6. Inspect surrounding text / headline ONLY when not preceded by future-event markers ("auction on", "deadline")
  const textToScan = headlineOrSurroundingText
    .replace(
      /\b(?:scheduled\s+for\s+(?:e-?auction\s+)?on|e-?auction\s+on|held\s+on|deadline|till|upto|valid\s+until)\s+\d{1,2}[-./]\d{1,2}[-./]202\d\b/gi,
      " "
    );

  const dmyTextMatch = textToScan.match(
    /(?:^|[^0-9])(\d{2})[-./](\d{2})[-./](202[3-9])(?:[^0-9]|$)/
  );
  if (dmyTextMatch) {
    const [, d, m, y] = dmyTextMatch;
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  const monthFirstText = textToScan.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[-_\s]+(\d{1,2})(?:st|nd|rd|th)?[-_,\s]+(202[3-9])\b/i
  );
  if (monthFirstText) {
    const mon = MONTHS_MAP[monthFirstText[1].toLowerCase()];
    const d = monthFirstText[2].padStart(2, "0");
    if (mon && Number(d) >= 1 && Number(d) <= 31) {
      return `${monthFirstText[3]}-${mon}-${d}`;
    }
  }

  const dayFirstText = textToScan.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+(202[3-9])\b/i
  );
  if (dayFirstText) {
    const mon = MONTHS_MAP[dayFirstText[2].toLowerCase()];
    const d = dayFirstText[1].padStart(2, "0");
    if (mon && Number(d) >= 1 && Number(d) <= 31) {
      return `${dayFirstText[3]}-${mon}-${d}`;
    }
  }

  return null;
}

/**
 * Extracts official notices, orders, circulars, and schemes from publicly accessible
 * authority HTML portals where robots.txt permits automated collection.
 */
export function parseOfficialAuthorityHtml(
  sourceId: string,
  baseUrl: string,
  publisher: string,
  html: string
): ExtractedOfficialItem[] {
  const items: ExtractedOfficialItem[] = [];
  const seenUrls = new Set<string>();

  if (sourceId === "hsvp-official") {
    // HSVP /Home/Notices uses clickable notice blocks: onclick="window.open('/documents/notices/NEWS_YYYYMMDDHHMM_...pdf', '_blank')"
    const blockRegex =
      /onclick="window\.open\('([^']+\.pdf)'[^"]*"[\s\S]{0,1600}?>([\s\S]{0,1200}?)<div class="d-flex gap-3"/gi;
    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(html)) !== null) {
      const href = match[1];
      const innerHtml = match[2] ?? "";
      const absUrl = toAbsoluteUrl(baseUrl, href);
      if (!absUrl || seenUrls.has(absUrl)) continue;

      // Strip pills like NEW / Auction / Notice from start if present and extract main body text
      const rawText = stripHtmlAndEntities(
        innerHtml.replace(/<span[^>]*>[\s\S]*?<\/span>/gi, " ")
      );
      if (rawText.length < 18) continue;

      seenUrls.add(absUrl);
      const inferredDate = extractDateFromTextOrUrl(href, rawText);
      items.push({
        headline: rawText.slice(0, 220),
        url: absUrl,
        description: `${rawText} — Official Haryana Shehri Vikas Pradhikaran (HSVP) public notice.`,
        publishedRaw: inferredDate,
        publisherOverride: publisher,
        rssImageUrl: null,
        rssImageSource: "category_fallback",
      });
    }
    return items;
  }

  // Generic permitted official anchor extractor (YEIDA, UP RERA, NHB, DTCP, GDA, etc.)
  const anchorRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{6,260}?)<\/a>/gi;
  let m: RegExpExecArray | null;

  while ((m = anchorRegex.exec(html)) !== null) {
    const href = m[1].trim();
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) continue;
    const text = stripHtmlAndEntities(m[2]);
    if (text.length < 18 || text.length > 240) continue;

    // Require policy/notice/scheme/PDF relevance on authority homepages
    const isNoticeCandidate =
      /\.pdf(\?|$)/i.test(href) ||
      /(notice|order|circular|direction|scheme|allotment|auction|brochure|policy|group housing|plot|regulation|master plan|zonal plan|rera|amendment|extension|prime lending rate|plr|housing finance|building code|tdr)/i.test(
        `${text} ${href}`
      );
    if (!isNoticeCandidate) continue;

    // Skip navigation & unrelated IT/admin procurement or HR recruitment boilerplate
    if (
      /^(home|about|contact|skip|login|admin|citizen portal|sitemap|copyright|english file download)/i.test(
        text
      ) ||
      /(video conference|gem-bidding|gem_|stationery|housekeeping|iso certificate|laptop procurement|pre-bid|bid number|content design|request for proposal|rfp\)|empanelment of broker|assistant director|recruitment|vacancy|vacancies|deputation|retired personnel|content ownership|content review policy|content archival policy|hyper ?linking policy|website monitoring policy|privacy policy|copyright policy|terms of use|accessibility statement)/i.test(
        `${text} ${href}`
      )
    ) {
      continue;
    }

    const absUrl = toAbsoluteUrl(baseUrl, href);
    if (!absUrl || seenUrls.has(absUrl)) continue;
    // Skip links pointing to other states' RERA portals or malformed control-char URLs
    if (/rera\.mp\.gov|maharera|gujrera|karnataka|odisha|&#10;/i.test(absUrl)) {
      continue;
    }
    seenUrls.add(absUrl);

    const precedingText = stripHtmlAndEntities(
      html.slice(Math.max(0, m.index - 220), m.index)
    );
    const inferredDate = extractDateFromTextOrUrl(href, `${text} ${precedingText}`);
    items.push({
      headline: text,
      url: absUrl,
      description: `${text} — Official public notification/document published by ${publisher}.`,
      publishedRaw: inferredDate,
      publisherOverride: publisher,
      rssImageUrl: null,
      rssImageSource: "category_fallback",
    });
  }

  return items;
}
