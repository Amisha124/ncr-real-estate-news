import crypto from "crypto";
import { AnyBulkWriteOperation, Db } from "mongodb";
import { COLLECTIONS } from "@/lib/news/dbIndexes";
import { isTopicMismatchedImage, isValidImageUrl } from "@/lib/news/media";
import { normalizeHeadlineForDedup, stripHeadlineSuffixes } from "@/lib/news/normalizer";
import {
  classifyIntelligenceCategory,
  detectGovernmentAnnouncement,
  extractBasicEntities,
} from "@/lib/news/relevance";
import { CollectedNewsDocument } from "@/types/collector";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "over", "under",
  "after", "amid", "near", "new", "more", "says", "said", "gets", "will", "have",
  "been", "across", "real", "estate", "property", "news", "delhi", "ncr", "india",
  "worth", "about", "around", "percent",
]);

function tokenizeHeadline(text: string): Set<string> {
  const words = normalizeHeadlineForDedup(text)
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return new Set(words);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const w of a) {
    if (b.has(w)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isDistinctOfficialNoticePair(
  a: { sourceId: string; headline: string; url: string },
  b: { sourceId: string; headline: string; url: string }
): boolean {
  const isOfficialA =
    a.sourceId.includes("official") || a.sourceId.includes("rbi") || a.sourceId.includes("nhb");
  if (!isOfficialA || a.sourceId !== b.sourceId) return false;
  // Different official PDF notices/batches (e.g. "Normal" vs "P, GP and SP", or "53rd Batch" vs "54th Batch")
  // are materially separate releases and must NOT be collapsed as syndication.
  return normalizeHeadlineForDedup(a.headline) !== normalizeHeadlineForDedup(b.headline);
}

/**
 * Links multiple publisher reports covering the same announcement, policy,
 * or development within +/- 4.5 days into shared event clusters without deleting
 * or modifying individual publisher records or URLs.
 */
export async function assignEventClusters(db: Db): Promise<{
  totalProcessed: number;
  clustersWithMultipleReports: number;
  articlesUpdated: number;
}> {
  const col = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
  const docs = await col
    .find(
      { isNcrRelevant: { $ne: false } },
      {
        projection: {
          slug: 1,
          originalHeadline: 1,
          originalDescription: 1,
          originalUrl: 1,
          publisher: 1,
          sourceId: 1,
          location: 1,
          matchedLocations: 1,
          dateKey: 1,
          publishedAt: 1,
          verificationStatus: 1,
          intelligenceCategory: 1,
          entities: 1,
          governmentAnnouncement: 1,
          imageUrl: 1,
          imageSource: 1,
          aiAnalysis: 1,
        },
      }
    )
    .sort({ publishedAt: -1, collectedAt: -1 })
    .limit(1000)
    .toArray();

  // Backfill missing classification/entities on older MongoDB articles non-destructively via bulkWrite
  const backfillOps: AnyBulkWriteOperation<CollectedNewsDocument>[] = [];
  for (const d of docs) {
    if (!d.intelligenceCategory || !d.entities) {
      const headline = d.aiAnalysis?.englishHeadline || d.originalHeadline;
      const desc = d.aiAnalysis?.englishSummary || d.originalDescription || "";
      const isOfficial =
        d.sourceId?.includes("official") ||
        d.sourceId?.includes("rbi") ||
        d.sourceId?.includes("ncrtc");
      const entities = d.entities ?? extractBasicEntities(headline, desc);
      const intelCat =
        d.aiAnalysis?.intelligenceCategory ??
        d.intelligenceCategory ??
        classifyIntelligenceCategory(
          headline,
          desc,
          isOfficial ? "official" : "publication"
        );
      const govAnn =
        d.governmentAnnouncement ??
        detectGovernmentAnnouncement(
          headline,
          desc,
          d.publisher,
          isOfficial ? "official" : "publication",
          d.dateKey,
          entities
        );
      backfillOps.push({
        updateOne: {
          filter: { slug: d.slug },
          update: {
            $set: {
              intelligenceCategory: intelCat,
              entities,
              ...(govAnn ? { governmentAnnouncement: govAnn } : {}),
            },
          },
        },
      });
    }
  }
  if (backfillOps.length > 0) {
    await col.bulkWrite(backfillOps, { ordered: false });
  }

  const items = docs.map((d) => {
    const rawHead = stripHeadlineSuffixes(d.aiAnalysis?.englishHeadline || d.originalHeadline);
    return {
      slug: d.slug,
      sourceId: d.sourceId ?? "",
      url: d.originalUrl ?? "",
      headline: rawHead,
      normHeadline: normalizeHeadlineForDedup(rawHead),
      publisher: d.publisher,
      verificationStatus: d.verificationStatus ?? "Publisher Reported",
      descLength: (d.originalDescription ?? "").length,
      location: d.location,
      matchedLocations: d.matchedLocations ?? [d.location],
      dateKey: d.dateKey,
      imageUrl: d.imageUrl ?? null,
      imageSource: d.imageSource ?? "category_fallback",
      dateMs: d.publishedAt ? new Date(d.publishedAt).getTime() : Date.parse(`${d.dateKey}T12:00:00Z`),
      tokens: tokenizeHeadline(rawHead),
    };
  });

  const visited = new Set<number>();
  const clusters: { members: typeof items; maxSim: number }[] = [];

  for (let i = 0; i < items.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);
    const group = [items[i]];
    let maxSim = 1;

    for (let j = i + 1; j < items.length; j++) {
      if (visited.has(j)) continue;
      if (isDistinctOfficialNoticePair(items[i], items[j])) continue;

      const daysApart = Math.abs(items[i].dateMs - items[j].dateMs) / 86400000;
      if (Number.isFinite(daysApart) && daysApart > 4.5) continue;

      const exactNormMatch = items[i].normHeadline === items[j].normHeadline;
      const sharesArea =
        items[i].location === items[j].location ||
        items[i].location === "Delhi" ||
        items[j].location === "Delhi" ||
        items[i].matchedLocations.some((loc) => items[j].matchedLocations.includes(loc));
      if (!exactNormMatch && !sharesArea) continue;

      const sim = exactNormMatch ? 1 : jaccardSimilarity(items[i].tokens, items[j].tokens);
      if (exactNormMatch || sim >= 0.45) {
        visited.add(j);
        group.push(items[j]);
        maxSim = Math.min(1, Math.max(sim, exactNormMatch ? 1 : sim));
      }
    }

    clusters.push({ members: group, maxSim: group.length > 1 ? Math.round(maxSim * 100) / 100 : 1 });
  }

  let clustersWithMultipleReports = 0;
  let articlesUpdated = 0;
  const clusterOps: AnyBulkWriteOperation<CollectedNewsDocument>[] = [];

  for (const cluster of clusters) {
    const slugs = cluster.members.map((m) => m.slug);
    const uniquePublishers = new Set(cluster.members.map((m) => m.publisher)).size;

    if (cluster.members.length > 1) {
      clustersWithMultipleReports++;
    }

    // Choose canonical primary article: Verified > richest description > earliest entry
    const canonicalMember = [...cluster.members].sort((a, b) => {
      const verRank = (s: string) => (s === "Verified" ? 2 : s === "Publisher Reported" ? 1 : 0);
      const diffVer = verRank(b.verificationStatus) - verRank(a.verificationStatus);
      if (diffVer !== 0) return diffVer;
      return b.descLength - a.descLength;
    })[0];

    const sortedKey = [...slugs].sort().join("|");
    const eventClusterId = `evt-${crypto
      .createHash("sha256")
      .update(sortedKey)
      .digest("hex")
      .slice(0, 10)}`;
    const eventTitle = canonicalMember.headline;
    const matchConfidence =
      cluster.members.length <= 1
        ? null
        : cluster.members.every((m) => m.normHeadline === canonicalMember.normHeadline)
        ? "Exact"
        : cluster.maxSim >= 0.72
        ? "Syndicated"
        : "Related";

    // Select the highest-trust authentic photograph within this event cluster as sibling fallback
    const bestImageMember = [...cluster.members]
      .filter(
        (m) =>
          Boolean(m.imageUrl) &&
          m.imageSource !== "category_fallback" &&
          isValidImageUrl(m.imageUrl) &&
          !isTopicMismatchedImage(m.imageUrl!, m.headline, "", m.dateKey)
      )
      .sort((a, b) => {
        const srcRank = (s: string) =>
          s === "og_image" ? 3 : s === "rss_media" ? 2 : s === "publisher_image" ? 1 : 0;
        const diffSrc = srcRank(b.imageSource) - srcRank(a.imageSource);
        if (diffSrc !== 0) return diffSrc;
        return b.descLength - a.descLength;
      })[0];

    for (const member of cluster.members) {
      const relatedSlugs = slugs.filter((s) => s !== member.slug);
      clusterOps.push({
        updateOne: {
          filter: { slug: member.slug },
          update: {
            $set: {
              eventCluster: {
                eventClusterId,
                eventTitle,
                relatedArticleSlugs: relatedSlugs,
                relatedPublishersCount: uniquePublishers,
                canonicalArticleSlug: canonicalMember.slug,
                canonicalPublisher: canonicalMember.publisher,
                isSyndicatedSecondary:
                  cluster.members.length > 1 && member.slug !== canonicalMember.slug,
                matchConfidence,
                similarityScore: cluster.members.length > 1 ? cluster.maxSim : null,
                clusterImageUrl: bestImageMember?.imageUrl ?? null,
                clusterImagePublisher: bestImageMember?.publisher ?? null,
              },
            },
          },
        },
      });
      articlesUpdated++;
    }
  }

  if (clusterOps.length > 0) {
    await col.bulkWrite(clusterOps, { ordered: false });
  }

  return {
    totalProcessed: items.length,
    clustersWithMultipleReports,
    articlesUpdated,
  };
}
