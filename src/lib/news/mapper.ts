import { WithId } from "mongodb";
import {
  decodeHtmlUrlEntities,
  getCategoryFallbackImage,
  isTopicMismatchedImage,
  isValidImageUrl,
} from "@/lib/news/media";
import { stripHtmlAndEntities } from "@/lib/news/normalizer";
import { formatPublishedDateTime } from "@/lib/newsHelpers";
import {
  classifyIntelligenceCategory,
  detectGovernmentAnnouncement,
  extractBasicEntities,
} from "@/lib/news/relevance";
import { CollectedNewsDocument } from "@/types/collector";
import { ImpactLabel, NcrLocation, NewsArticle, NewsCategory } from "@/types/news";

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "publisher-source";
  }
}

function mapImpactLabelFromAi(
  marketImpact: "High" | "Medium" | "Low",
  direction: "Positive" | "Negative" | "Neutral" | "Mixed",
  category: NewsCategory,
  fallback: ImpactLabel
): ImpactLabel {
  if (marketImpact === "High") return "High Impact";
  if (category === "Government Announcements") return "Policy Shift";
  if (category === "Infrastructure Updates") return "Infrastructure Boost";
  if (direction === "Positive") return "Positive Growth";
  return fallback;
}

export function mapCollectedDocToNewsArticle(
  doc: WithId<CollectedNewsDocument> | CollectedNewsDocument
): NewsArticle {
  const decodedOriginalHeadline = stripHtmlAndEntities(doc.originalHeadline);
  const cleanDescription =
    stripHtmlAndEntities(doc.originalDescription || "") ||
    `${decodedOriginalHeadline} — Published by ${doc.publisher}.`;

  const domain = getHostname(doc.originalUrl);
  const ai = doc.aiStatus === "completed" ? doc.aiAnalysis : null;
  const aiPending = !ai;

  const resolvedCategory: NewsCategory = ai?.category ?? doc.category;
  const resolvedIntelligenceCategory =
    ai?.intelligenceCategory ??
    doc.intelligenceCategory ??
    classifyIntelligenceCategory(decodedOriginalHeadline, cleanDescription);
  const fallbackEntities =
    doc.entities ?? extractBasicEntities(decodedOriginalHeadline, cleanDescription);
  const resolvedGovAnnouncement =
    doc.governmentAnnouncement ??
    (ai?.isGovernmentAnnouncement
      ? {
          isGovernmentAnnouncement: true,
          issuingAuthority: ai.issuingAuthority ?? fallbackEntities.authorities[0] ?? null,
          announcementTitle: ai.englishHeadline || decodedOriginalHeadline,
          actualAnnouncementDate: doc.dateKey,
          affectedWho: ai.affectedWho ?? null,
          whatChanges: ai.whatChanges ?? null,
          effectiveDate: ai.effectiveDate ?? null,
          implementationStatus: ai.announcementStatus ?? "Reported",
        }
      : detectGovernmentAnnouncement(
          decodedOriginalHeadline,
          cleanDescription,
          doc.publisher,
          doc.sourceId.includes("official") || doc.sourceId.includes("rbi") || doc.sourceId.includes("ncrtc")
            ? "official"
            : "publication",
          doc.dateKey,
          fallbackEntities
        ));
  const resolvedLocations: NcrLocation[] =
    ai?.affectedLocations && ai.affectedLocations.length > 0
      ? ai.affectedLocations
      : doc.matchedLocations;
  const primaryLocation: NcrLocation = resolvedLocations[0] ?? doc.location;
  const resolvedKeywords =
    ai?.keywords && ai.keywords.length > 0 ? ai.keywords : doc.keywords;

  const resolvedImpactLabel = ai
    ? mapImpactLabelFromAi(
        ai.marketImpact,
        ai.impactDirection,
        resolvedCategory,
        doc.impactLabel
      )
    : doc.impactLabel;

  const headlineContextForImage = `${decodedOriginalHeadline} ${
    ai?.englishHeadline ?? ""
  }`.trim();
  const fallbackImageUrl = getCategoryFallbackImage(
    primaryLocation,
    resolvedCategory,
    decodedOriginalHeadline
  );
  const cleanedStoredImageUrl = doc.imageUrl
    ? decodeHtmlUrlEntities(doc.imageUrl)
    : null;
  const hasAuthenticImage = Boolean(
    cleanedStoredImageUrl &&
      isValidImageUrl(cleanedStoredImageUrl) &&
      !isTopicMismatchedImage(
        cleanedStoredImageUrl,
        headlineContextForImage,
        "",
        doc.dateKey
      )
  );
  const rawClusterImageUrl = doc.eventCluster?.clusterImageUrl
    ? decodeHtmlUrlEntities(doc.eventCluster.clusterImageUrl)
    : null;
  const hasValidClusterFallback = Boolean(
    !hasAuthenticImage &&
      rawClusterImageUrl &&
      isValidImageUrl(rawClusterImageUrl) &&
      !isTopicMismatchedImage(
        rawClusterImageUrl,
        headlineContextForImage,
        "",
        doc.dateKey
      )
  );
  const resolvedImageUrl = hasAuthenticImage
    ? cleanedStoredImageUrl!
    : hasValidClusterFallback
    ? rawClusterImageUrl!
    : fallbackImageUrl;
  const resolvedImageSource = hasAuthenticImage
    ? doc.imageSource && doc.imageSource !== "category_fallback"
      ? doc.imageSource
      : "rss_media"
    : hasValidClusterFallback
    ? "publisher_image"
    : "category_fallback";

  const collectedAtIso =
    doc.collectedAtIso ??
    (doc.collectedAt ? new Date(doc.collectedAt).toISOString() : null);
  const timeAvail = doc.publishedTimeAvailable ?? Boolean(doc.publishedAtIso);
  const publishedMs = doc.publishedAtIso ? Date.parse(doc.publishedAtIso) : NaN;
  const collectedMs = collectedAtIso ? Date.parse(collectedAtIso) : NaN;
  const computedLagHours =
    doc.collectionLagHours !== undefined
      ? doc.collectionLagHours
      : timeAvail && Number.isFinite(publishedMs) && Number.isFinite(collectedMs)
      ? Math.max(0, Math.round(((collectedMs - publishedMs) / 3600000) * 10) / 10)
      : null;
  const displayTimeIst = formatPublishedDateTime(
    doc.publishedAtIso ?? null,
    "en",
    timeAvail,
    doc.dateKey
  );
  // Strict breaking-news freshness guard: never mark multi-day or undated archival items as breaking
  const ageHoursFromNow = Number.isFinite(publishedMs)
    ? (Date.now() - publishedMs) / 3600000
    : Infinity;
  const isFreshBreaking =
    timeAvail &&
    Number.isFinite(ageHoursFromNow) &&
    ageHoursFromNow <= 24 &&
    (doc.collectionOrigin ?? "live") !== "historical_backfill" &&
    (Boolean(doc.isBreaking) || (ai?.impactScore ?? doc.relevanceScore) >= 7.0);

  const enHeadline = stripHtmlAndEntities(
    ai?.englishHeadline || decodedOriginalHeadline
  );
  const enSummary = stripHtmlAndEntities(ai?.englishSummary || cleanDescription);
  const hiHeadline = stripHtmlAndEntities(
    ai?.hindiHeadline || decodedOriginalHeadline
  );
  const hiSummary = stripHtmlAndEntities(ai?.hindiSummary || cleanDescription);

  const enAi = ai
    ? {
        executiveTakeaway: ai.detailedImpactAnalysis || ai.relevanceRationale,
        priceImpactOutlook: `${ai.marketImpact} Market Impact (${ai.impactDirection}) • ${ai.shortTermImpact}`,
        affectedSegments:
          ai.relatedEntities.length > 0
            ? ai.relatedEntities
            : resolvedKeywords.slice(0, 4),
        actionableInsight: ai.longTermImpact,
        shortTermImpact: ai.shortTermImpact,
        longTermImpact: ai.longTermImpact,
        keyFactsAndFigures: ai.keyFactsAndFigures,
        relatedEntities: ai.relatedEntities,
      }
    : {
        executiveTakeaway:
          "Automated Gemini AI analysis is pending. Original publisher details and links are preserved.",
        priceImpactOutlook: "Pending Gemini AI market impact assessment.",
        affectedSegments:
          resolvedKeywords.length > 0
            ? resolvedKeywords.slice(0, 4)
            : [resolvedCategory],
        actionableInsight:
          "Run AI batch processing or review the original publisher article link below.",
      };

  const hiAi = ai
    ? {
        executiveTakeaway: ai.hindiSummary,
        priceImpactOutlook: `बाजार प्रभाव: ${ai.marketImpact} (${ai.impactDirection}) • अल्पकालिक दृष्टिकोण: ${ai.shortTermImpact}`,
        affectedSegments:
          ai.relatedEntities.length > 0
            ? ai.relatedEntities
            : resolvedKeywords.slice(0, 4),
        actionableInsight: `दीर्घकालिक दृष्टिकोण: ${ai.longTermImpact}`,
        shortTermImpact: ai.shortTermImpact,
        longTermImpact: ai.longTermImpact,
        keyFactsAndFigures: ai.keyFactsAndFigures,
        relatedEntities: ai.relatedEntities,
      }
    : {
        executiveTakeaway:
          "इस समाचार का स्वचालित Gemini AI विश्लेषण अभी लंबित है। मूल प्रकाशक विवरण और लिंक सुरक्षित हैं।",
        priceImpactOutlook: "Gemini AI बाजार प्रभाव मूल्यांकन लंबित।",
        affectedSegments:
          resolvedKeywords.length > 0
            ? resolvedKeywords.slice(0, 4)
            : [resolvedCategory],
        actionableInsight:
          "पूर्ण प्राथमिक विवरण के लिए नीचे दिए गए मूल प्रकाशक लिंक को देखें।",
      };

  return {
    id: doc.contentHash.slice(0, 16),
    slug: doc.slug,
    publisher: doc.publisher,
    originalSourceDomain: domain,
    originalUrl: doc.originalUrl,
    originalLanguage: doc.language,
    publishedAt: doc.publishedAtIso ?? null,
    publishedTimeAvailable: timeAvail,
    collectedAt: collectedAtIso,
    collectionLagHours: computedLagHours,
    displayTimeIst,
    dateKey: doc.dateKey,
    location: primaryLocation,
    matchedLocations: resolvedLocations,
    category: resolvedCategory,
    intelligenceCategory: resolvedIntelligenceCategory,
    impactLabel: resolvedImpactLabel,
    impactScore: ai?.impactScore ?? doc.relevanceScore,
    readTimeMinutes: ai ? 3 : 2,
    imageUrl: resolvedImageUrl,
    fallbackImageUrl,
    imageAttribution: hasAuthenticImage
      ? doc.imageAttribution ?? doc.publisher
      : hasValidClusterFallback
      ? `${doc.eventCluster?.clusterImagePublisher ?? "Syndicated Partner"} (Same-Event Photo)`
      : null,
    imageSource: resolvedImageSource,
    imageAlt: `${primaryLocation} — ${resolvedCategory}`,
    verificationStatus: doc.verificationStatus ?? "Publisher Reported",
    verificationNotes: doc.verificationNotes,
    isBreaking: isFreshBreaking,
    isHighImpact:
      resolvedImpactLabel === "High Impact" ||
      (ai?.impactScore ?? doc.relevanceScore) >= 8.2,
    isLiveCollected: true,
    collectionOrigin: doc.collectionOrigin ?? "live",
    historicalMethod: doc.historicalMethod ?? null,
    isAiPending: aiPending,
    aiStatus: doc.aiStatus ?? "pending",
    aiModel: doc.aiModel ?? null,
    aiProcessedAt: doc.aiProcessedAtIso ?? null,
    marketImpact: ai?.marketImpact,
    impactDirection: ai?.impactDirection,
    confidenceLevel: ai?.confidenceLevel,
    realEstateRelevance: ai?.realEstateRelevance,
    ncrClassification: ai?.ncrClassification ?? doc.ncrClassification ?? "Direct NCR News",
    verifiedFacts: ai?.verifiedFacts ?? doc.verifiedFacts ?? ai?.keyFactsAndFigures ?? [],
    reportedClaims: ai?.reportedClaims ?? doc.reportedClaims ?? [],
    contradictionDetected: ai?.contradictionDetected ?? doc.contradictionDetected ?? false,
    contradictionNotes: ai?.contradictionNotes ?? doc.contradictionNotes ?? null,
    impactExplanation: ai?.impactExplanation || ai?.relevanceRationale || null,
    governmentAnnouncement: resolvedGovAnnouncement,
    entities: fallbackEntities,
    eventCluster: doc.eventCluster ?? null,
    sourceId: doc.sourceId,
    tags:
      resolvedKeywords.length > 0
        ? resolvedKeywords
        : [primaryLocation, resolvedCategory],
    translations: {
      en: {
        headline: enHeadline,
        shortDescription: enSummary.slice(0, 260),
        summary: enSummary,
        body: [
          enSummary,
          cleanDescription !== enSummary ? cleanDescription : "",
          `Primary Source Attribution: Reported by ${doc.publisher} (${doc.sourceName}). Original Headline: "${decodedOriginalHeadline}". Use the Original Article Reference link below for the full publisher dispatch.`,
        ].filter(Boolean),
        aiAnalysis: enAi,
      },
      hi: {
        headline: hiHeadline,
        shortDescription: hiSummary.slice(0, 260),
        summary: hiSummary,
        body: [
          hiSummary,
          `स्रोत विवरण: यह समाचार ${doc.publisher} (${doc.sourceName}) से संकलित है। मूल शीर्षक: "${decodedOriginalHeadline}"। पूर्ण लेख के लिए नीचे मूल स्रोत लिंक देखें।`,
        ],
        aiAnalysis: hiAi,
      },
    },
  };
}
