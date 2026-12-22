import { GoogleGenAI, Type } from "@google/genai";
import {
  CollectedNewsDocument,
  ConfidenceLevel,
  GeminiArticleAnalysis,
  ImpactDirection,
  MarketImpactLevel,
  RealEstateRelevanceType,
} from "@/types/collector";
import {
  AnnouncementImplementationStatus,
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NcrClassification,
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsCategory,
  ProjectAssetType,
  ProjectLifecycleStatus,
} from "@/types/news";

export function getGeminiModelName(): string {
  return (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export function getAiRequestTimeoutMs(): number {
  const raw = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? "30000");
  return Number.isFinite(raw) && raw >= 5000 ? Math.min(Math.floor(raw), 120000) : 30000;
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    englishHeadline: {
      type: Type.STRING,
      description: "Clear, factual English headline preserving source facts.",
    },
    hindiHeadline: {
      type: Type.STRING,
      description: "Accurate Hindi (Devanagari) translation of the headline.",
    },
    englishSummary: {
      type: Type.STRING,
      description: "Objective 3 to 5 sentence English news summary based strictly on the source.",
    },
    hindiSummary: {
      type: Type.STRING,
      description: "Natural 3 to 5 sentence Hindi (Devanagari) news summary based strictly on the source.",
    },
    category: {
      type: Type.STRING,
      enum: [...NEWS_CATEGORIES],
    },
    intelligenceCategory: {
      type: Type.STRING,
      enum: [...INTELLIGENCE_CATEGORIES],
      description: "Specific NCR intelligence category out of the 10 specialized domains.",
    },
    realEstateRelevance: {
      type: Type.STRING,
      enum: ["Direct", "Indirect", "Macro-Economic"],
    },
    relevanceRationale: {
      type: Type.STRING,
      description: "One sentence explaining how this is directly or indirectly relevant to Delhi NCR real estate.",
    },
    affectedLocations: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        enum: [...NCR_LOCATIONS],
      },
    },
    relatedEntities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Builders, developers, banks, or government authorities mentioned.",
    },
    authorities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Government ministries, regulators, courts, or authorities explicitly mentioned (e.g., DDA, YEIDA, HRERA, UP RERA, RBI).",
    },
    developers: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Builders or real estate companies explicitly mentioned in the source.",
    },
    projects: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Specific projects, expressways, metro lines, airports, or sectors explicitly named.",
    },
    importantDates: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Concrete dates, deadlines, or timelines explicitly stated in the source.",
    },
    importantAmounts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Budgets, fines, investment figures, prices, or land areas explicitly stated in the source.",
    },
    isGovernmentAnnouncement: {
      type: Type.BOOLEAN,
      description: "True only if the story reports a government decision, policy, ministry/cabinet action, RERA order, court ruling, RBI policy, or authority circular.",
    },
    issuingAuthority: {
      type: Type.STRING,
      description: "Name of issuing authority/court/ministry if isGovernmentAnnouncement is true, else empty string.",
    },
    announcementStatus: {
      type: Type.STRING,
      enum: [
        "Officially Announced",
        "Approved",
        "Proposed",
        "Under Consideration",
        "Implementation Underway",
        "Completed",
        "Reported",
      ],
      description: "NEVER label a proposal, draft, or plan as Approved. Choose Proposed or Under Consideration unless the source confirms official approval or notification.",
    },
    affectedWho: {
      type: Type.STRING,
      description: "Who is affected by the announcement/order (e.g., homebuyers, builders, landowners), or empty string.",
    },
    whatChanges: {
      type: Type.STRING,
      description: "Concise factual statement of what policy, rule, rate, or deadline changes.",
    },
    effectiveDate: {
      type: Type.STRING,
      description: "Effective date ONLY if explicitly mentioned in source text, otherwise empty string.",
    },
    verificationAssessment: {
      type: Type.STRING,
      enum: [
        "Confirmed Primary Source",
        "Corroborated News Report",
        "Single Publisher Report",
        "Unverified Claim",
      ],
    },
    impactExplanation: {
      type: Type.STRING,
      description: "1-2 sentence rationale explaining why the impactScore was assigned.",
    },
    keywords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "4 to 8 concise real estate and infrastructure keywords.",
    },
    marketImpact: {
      type: Type.STRING,
      enum: ["High", "Medium", "Low"],
    },
    impactScore: {
      type: Type.NUMBER,
      description: "Numeric NCR real estate impact score from 1.0 to 10.0.",
    },
    impactDirection: {
      type: Type.STRING,
      enum: ["Positive", "Negative", "Neutral", "Mixed"],
    },
    detailedImpactAnalysis: {
      type: Type.STRING,
      description: "Analytical explanation of potential effects on NCR property demand, supply, pricing, or regulation. Distinguish facts from AI interpretation without speculation.",
    },
    shortTermImpact: {
      type: Type.STRING,
      description: "Measured 3 to 6 month market outlook.",
    },
    longTermImpact: {
      type: Type.STRING,
      description: "Measured 1 to 5 year structural NCR corridor outlook.",
    },
    confidenceLevel: {
      type: Type.STRING,
      enum: ["High", "Medium", "Low"],
    },
    keyFactsAndFigures: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Only concrete facts, dates, budgets, areas, or percentages explicitly stated in the source.",
    },
    ncrClassification: {
      type: Type.STRING,
      enum: ["Direct NCR News", "NCR Impact News"],
      description: "Direct NCR News if directly about NCR locations/projects/builders/authorities; NCR Impact News if national/RBI/policy affecting NCR.",
    },
    verifiedFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Direct verified facts stated in primary/official material or unambiguously reported.",
    },
    reportedClaims: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Statements or allegations attributed to parties/reporters not independently verified.",
    },
    contradictionDetected: {
      type: Type.BOOLEAN,
      description: "True only if conflicting numbers, timelines, or claims exist within the source text.",
    },
    contradictionNotes: {
      type: Type.STRING,
      description: "Explanation of any detected contradiction, else empty string.",
    },
    extractedProjects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          projectName: { type: Type.STRING },
          developer: { type: Type.STRING },
          parentCompany: { type: Type.STRING },
          location: { type: Type.STRING, enum: [...NCR_LOCATIONS] },
          sectorOrLocality: { type: Type.STRING },
          district: { type: Type.STRING },
          projectType: {
            type: Type.STRING,
            enum: ["Residential", "Commercial", "Industrial", "Luxury", "Affordable", "Mixed-Use", "Township", "Unknown"],
          },
          tierCategory: {
            type: Type.STRING,
            enum: ["Luxury", "Premium", "Affordable", "Unknown"],
          },
          status: {
            type: Type.STRING,
            enum: ["Proposed", "Land Acquired", "Approval Pending", "Approved", "RERA Registered", "Launched", "Under Construction", "Completed", "Delayed", "Cancelled", "Unknown"],
          },
          description: { type: Type.STRING },
          landArea: { type: Type.STRING },
          totalUnits: { type: Type.STRING },
          estimatedInvestment: { type: Type.STRING },
          reraNumber: { type: Type.STRING },
          reraRegistrationDate: { type: Type.STRING },
          launchDate: { type: Type.STRING },
          expectedCompletionDate: { type: Type.STRING },
          actualCompletionDate: { type: Type.STRING },
          approvingAuthority: { type: Type.STRING },
          evidenceNote: { type: Type.STRING },
        },
        required: ["projectName", "developer", "location", "projectType", "status", "estimatedInvestment", "evidenceNote"],
      },
      description: "Explicitly named Delhi NCR real-estate projects (skip non-NCR cities like Mumbai). NEVER invent RERA numbers, units, dates, or investments; use 'Unknown' for missing fields and never assume Approved or Launched without evidence.",
    },
    extractedBuilders: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          builderName: { type: Type.STRING },
          parentCompany: { type: Type.STRING },
          headquarters: { type: Type.STRING },
          officialWebsite: { type: Type.STRING },
          actionType: { type: Type.STRING },
          segmentFocus: {
            type: Type.STRING,
            enum: ["Residential", "Commercial", "Industrial", "Luxury", "Affordable", "Unknown"],
          },
          investmentAmount: { type: Type.STRING },
          location: { type: Type.STRING, enum: [...NCR_LOCATIONS] },
          summary: { type: Type.STRING },
          isRegulatoryOrLegal: { type: Type.BOOLEAN },
        },
        required: ["builderName", "actionType", "investmentAmount", "location", "summary"],
      },
      description: "Explicitly named builders/developers operating in NCR. Use 'Unknown' if parentCompany, headquarters, website, or investment is omitted.",
    },
    extractedLand: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          developmentType: { type: Type.STRING },
          authority: { type: Type.STRING },
          location: { type: Type.STRING, enum: [...NCR_LOCATIONS] },
          areaOrPlots: { type: Type.STRING },
          amountOrReservePrice: { type: Type.STRING },
          status: { type: Type.STRING },
        },
        required: ["title", "developmentType", "authority", "location", "areaOrPlots", "amountOrReservePrice", "status"],
      },
      description: "Land acquisitions, allotments, auctions, zoning, or FAR updates explicitly described.",
    },
    extractedInfrastructure: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          corridorName: { type: Type.STRING },
          infraType: { type: Type.STRING },
          locations: { type: Type.ARRAY, items: { type: Type.STRING, enum: [...NCR_LOCATIONS] } },
          status: { type: Type.STRING },
          estimatedCost: { type: Type.STRING },
          authority: { type: Type.STRING },
        },
        required: ["corridorName", "infraType", "locations", "status", "estimatedCost", "authority"],
      },
      description: "Metro, RRTS, expressway, airport, industrial park, or logistics corridor updates explicitly mentioned.",
    },
    extractedMarketSignals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          location: { type: Type.STRING, enum: [...NCR_LOCATIONS] },
          segment: { type: Type.STRING },
          metricSummary: { type: Type.STRING },
          priceOrRateFigure: { type: Type.STRING },
          trendDirection: { type: Type.STRING, enum: ["Positive", "Negative", "Neutral", "Mixed"] },
        },
        required: ["location", "segment", "metricSummary", "priceOrRateFigure", "trendDirection"],
      },
      description: "Pricing, rental, sales, leasing, RBI/rate signals explicitly stated; use 'Unknown' if no numeric figure appears.",
    },
  },
  required: [
    "englishHeadline",
    "hindiHeadline",
    "englishSummary",
    "hindiSummary",
    "category",
    "realEstateRelevance",
    "relevanceRationale",
    "affectedLocations",
    "relatedEntities",
    "keywords",
    "marketImpact",
    "impactScore",
    "impactDirection",
    "detailedImpactAnalysis",
    "shortTermImpact",
    "longTermImpact",
    "confidenceLevel",
    "keyFactsAndFigures",
  ],
};

function sanitizeStringArray(arr: unknown, max = 8): string[] {
  if (!Array.isArray(arr)) return [];
  return Array.from(
    new Set(
      arr
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim())
        .filter(Boolean)
    )
  ).slice(0, max);
}

export function validateAndNormalizeAnalysis(
  raw: Record<string, unknown>,
  fallbackDoc: Pick<
    CollectedNewsDocument,
    "location" | "category" | "intelligenceCategory" | "originalHeadline" | "sourceId"
  >,
  providerLabel = "Gemini"
): GeminiArticleAnalysis {
  const englishHeadline =
    typeof raw.englishHeadline === "string" && raw.englishHeadline.trim()
      ? raw.englishHeadline.trim()
      : fallbackDoc.originalHeadline;

  const hindiHeadline =
    typeof raw.hindiHeadline === "string" && raw.hindiHeadline.trim()
      ? raw.hindiHeadline.trim()
      : "";

  const englishSummary =
    typeof raw.englishSummary === "string" ? raw.englishSummary.trim() : "";
  const hindiSummary =
    typeof raw.hindiSummary === "string" ? raw.hindiSummary.trim() : "";

  if (!englishSummary || !hindiSummary || !hindiHeadline) {
    throw new Error(`${providerLabel} output missing required English or Hindi summary/headline.`);
  }

  const category: NewsCategory = NEWS_CATEGORIES.includes(
    raw.category as NewsCategory
  )
    ? (raw.category as NewsCategory)
    : fallbackDoc.category;

  const intelligenceCategory: IntelligenceCategory = INTELLIGENCE_CATEGORIES.includes(
    raw.intelligenceCategory as IntelligenceCategory
  )
    ? (raw.intelligenceCategory as IntelligenceCategory)
    : fallbackDoc.intelligenceCategory ?? "Property Market & Prices";

  const validStatuses: AnnouncementImplementationStatus[] = [
    "Officially Announced",
    "Approved",
    "Proposed",
    "Under Consideration",
    "Implementation Underway",
    "Completed",
    "Reported",
  ];
  const announcementStatus: AnnouncementImplementationStatus =
    validStatuses.includes(raw.announcementStatus as AnnouncementImplementationStatus)
      ? (raw.announcementStatus as AnnouncementImplementationStatus)
      : "Reported";

  const validVerifications = [
    "Confirmed Primary Source",
    "Corroborated News Report",
    "Single Publisher Report",
    "Unverified Claim",
  ] as const;
  const verificationAssessment = validVerifications.includes(
    raw.verificationAssessment as (typeof validVerifications)[number]
  )
    ? (raw.verificationAssessment as (typeof validVerifications)[number])
    : "Single Publisher Report";

  const validRel: RealEstateRelevanceType[] = [
    "Direct",
    "Indirect",
    "Macro-Economic",
  ];
  const realEstateRelevance: RealEstateRelevanceType = validRel.includes(
    raw.realEstateRelevance as RealEstateRelevanceType
  )
    ? (raw.realEstateRelevance as RealEstateRelevanceType)
    : "Direct";

  const validImpact: MarketImpactLevel[] = ["High", "Medium", "Low"];
  const marketImpact: MarketImpactLevel = validImpact.includes(
    raw.marketImpact as MarketImpactLevel
  )
    ? (raw.marketImpact as MarketImpactLevel)
    : "Medium";

  const validDir: ImpactDirection[] = [
    "Positive",
    "Negative",
    "Neutral",
    "Mixed",
  ];
  const impactDirection: ImpactDirection = validDir.includes(
    raw.impactDirection as ImpactDirection
  )
    ? (raw.impactDirection as ImpactDirection)
    : "Neutral";

  const validConf: ConfidenceLevel[] = ["High", "Medium", "Low"];
  const confidenceLevel: ConfidenceLevel = validConf.includes(
    raw.confidenceLevel as ConfidenceLevel
  )
    ? (raw.confidenceLevel as ConfidenceLevel)
    : "Medium";

  const rawLocations = sanitizeStringArray(raw.affectedLocations, 10).filter(
    (loc): loc is NcrLocation => NCR_LOCATIONS.includes(loc as NcrLocation)
  );
  const affectedLocations: NcrLocation[] =
    rawLocations.length > 0 ? rawLocations : [fallbackDoc.location];

  const numericScore =
    typeof raw.impactScore === "number" && Number.isFinite(raw.impactScore)
      ? Math.min(10, Math.max(1, Number(raw.impactScore.toFixed(1))))
      : marketImpact === "High"
      ? 8.5
      : marketImpact === "Medium"
      ? 6.5
      : 4.5;

  const ncrClassification: NcrClassification =
    raw.ncrClassification === "Direct NCR News" || raw.ncrClassification === "NCR Impact News"
      ? raw.ncrClassification
      : fallbackDoc.location === "Delhi" && realEstateRelevance === "Macro-Economic"
      ? "NCR Impact News"
      : "Direct NCR News";

  const VALID_ASSET_TYPES: ProjectAssetType[] = [
    "Residential", "Commercial", "Industrial", "Luxury", "Affordable", "Mixed-Use", "Township", "Unknown",
  ];
  const VALID_PROJ_STATUSES: ProjectLifecycleStatus[] = [
    "Proposed", "Land Acquired", "Approval Pending", "Approved", "RERA Registered", "Launched", "Under Construction", "Completed", "Delayed", "Cancelled", "Unknown",
  ];

  const strOrUnknown = (v: unknown) =>
    typeof v === "string" && v.trim() ? v.trim() : "Unknown";
  const validTiers = ["Luxury", "Premium", "Affordable", "Unknown"] as const;
  const validSegFocus = ["Residential", "Commercial", "Industrial", "Luxury", "Affordable", "Unknown"] as const;

  const extractedProjects = Array.isArray(raw.extractedProjects)
    ? raw.extractedProjects
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
        .map((p) => ({
          projectName: typeof p.projectName === "string" ? p.projectName.trim() : "",
          developer: strOrUnknown(p.developer),
          parentCompany: strOrUnknown(p.parentCompany),
          location: NCR_LOCATIONS.includes(p.location as NcrLocation)
            ? (p.location as NcrLocation)
            : fallbackDoc.location,
          sectorOrLocality: strOrUnknown(p.sectorOrLocality),
          district: strOrUnknown(p.district),
          projectType: VALID_ASSET_TYPES.includes(p.projectType as ProjectAssetType)
            ? (p.projectType as ProjectAssetType)
            : "Unknown",
          tierCategory: validTiers.includes(p.tierCategory as (typeof validTiers)[number])
            ? (p.tierCategory as (typeof validTiers)[number])
            : "Unknown",
          status: VALID_PROJ_STATUSES.includes(p.status as ProjectLifecycleStatus)
            ? (p.status as ProjectLifecycleStatus)
            : "Unknown",
          description: typeof p.description === "string" ? p.description.trim() : "",
          landArea: strOrUnknown(p.landArea),
          totalUnits: strOrUnknown(p.totalUnits),
          estimatedInvestment: strOrUnknown(p.estimatedInvestment),
          reraNumber: strOrUnknown(p.reraNumber),
          reraRegistrationDate: strOrUnknown(p.reraRegistrationDate),
          launchDate: strOrUnknown(p.launchDate),
          expectedCompletionDate: strOrUnknown(p.expectedCompletionDate),
          actualCompletionDate: strOrUnknown(p.actualCompletionDate),
          approvingAuthority: strOrUnknown(p.approvingAuthority),
          evidenceNote: typeof p.evidenceNote === "string" ? p.evidenceNote.trim() : "",
        }))
        .filter((p) => p.projectName.length >= 3)
        .slice(0, 4)
    : [];

  const extractedBuilders = Array.isArray(raw.extractedBuilders)
    ? raw.extractedBuilders
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === "object"))
        .map((b) => ({
          builderName: typeof b.builderName === "string" ? b.builderName.trim() : "",
          parentCompany: strOrUnknown(b.parentCompany),
          headquarters: strOrUnknown(b.headquarters),
          officialWebsite: strOrUnknown(b.officialWebsite),
          actionType: typeof b.actionType === "string" && b.actionType.trim() ? b.actionType.trim() : "Update",
          segmentFocus: validSegFocus.includes(b.segmentFocus as (typeof validSegFocus)[number])
            ? (b.segmentFocus as (typeof validSegFocus)[number])
            : "Unknown",
          investmentAmount: strOrUnknown(b.investmentAmount),
          location: NCR_LOCATIONS.includes(b.location as NcrLocation)
            ? (b.location as NcrLocation)
            : fallbackDoc.location,
          summary: typeof b.summary === "string" ? b.summary.trim() : "",
          isRegulatoryOrLegal: Boolean(b.isRegulatoryOrLegal),
        }))
        .filter((b) => b.builderName.length >= 2)
        .slice(0, 4)
    : [];

  const extractedLand = Array.isArray(raw.extractedLand)
    ? raw.extractedLand
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === "object"))
        .map((l) => ({
          title: typeof l.title === "string" ? l.title.trim() : "",
          developmentType: typeof l.developmentType === "string" && l.developmentType.trim() ? l.developmentType.trim() : "Unknown",
          authority: typeof l.authority === "string" && l.authority.trim() ? l.authority.trim() : "Unknown",
          location: NCR_LOCATIONS.includes(l.location as NcrLocation)
            ? (l.location as NcrLocation)
            : fallbackDoc.location,
          areaOrPlots: typeof l.areaOrPlots === "string" && l.areaOrPlots.trim() ? l.areaOrPlots.trim() : "Unknown",
          amountOrReservePrice:
            typeof l.amountOrReservePrice === "string" && l.amountOrReservePrice.trim()
              ? l.amountOrReservePrice.trim()
              : "Unknown",
          status: typeof l.status === "string" && l.status.trim() ? l.status.trim() : "Unknown",
        }))
        .filter((l) => l.title.length >= 5)
        .slice(0, 4)
    : [];

  const extractedInfrastructure = Array.isArray(raw.extractedInfrastructure)
    ? raw.extractedInfrastructure
        .filter((inf): inf is Record<string, unknown> => Boolean(inf && typeof inf === "object"))
        .map((inf) => ({
          corridorName: typeof inf.corridorName === "string" ? inf.corridorName.trim() : "",
          infraType: typeof inf.infraType === "string" && inf.infraType.trim() ? inf.infraType.trim() : "Connectivity",
          locations: sanitizeStringArray(inf.locations, 6).filter((loc): loc is NcrLocation =>
            NCR_LOCATIONS.includes(loc as NcrLocation)
          ),
          status: typeof inf.status === "string" && inf.status.trim() ? inf.status.trim() : "Unknown",
          estimatedCost:
            typeof inf.estimatedCost === "string" && inf.estimatedCost.trim() ? inf.estimatedCost.trim() : "Unknown",
          authority: typeof inf.authority === "string" && inf.authority.trim() ? inf.authority.trim() : "Unknown",
        }))
        .filter((inf) => inf.corridorName.length >= 3)
        .slice(0, 4)
    : [];

  const extractedMarketSignals = Array.isArray(raw.extractedMarketSignals)
    ? raw.extractedMarketSignals
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
        .map((m) => ({
          location: NCR_LOCATIONS.includes(m.location as NcrLocation)
            ? (m.location as NcrLocation)
            : fallbackDoc.location,
          segment: typeof m.segment === "string" && m.segment.trim() ? m.segment.trim() : "Market Trends",
          metricSummary: typeof m.metricSummary === "string" ? m.metricSummary.trim() : "",
          priceOrRateFigure:
            typeof m.priceOrRateFigure === "string" && m.priceOrRateFigure.trim()
              ? m.priceOrRateFigure.trim()
              : "Unknown",
          trendDirection: validDir.includes(m.trendDirection as ImpactDirection)
            ? (m.trendDirection as ImpactDirection)
            : "Neutral",
        }))
        .filter((m) => m.metricSummary.length >= 6)
        .slice(0, 4)
    : [];

  return {
    englishHeadline,
    hindiHeadline,
    englishSummary,
    hindiSummary,
    category,
    intelligenceCategory,
    realEstateRelevance,
    ncrClassification,
    relevanceRationale:
      typeof raw.relevanceRationale === "string"
        ? raw.relevanceRationale.trim()
        : "",
    affectedLocations,
    relatedEntities: sanitizeStringArray(raw.relatedEntities, 8),
    authorities: sanitizeStringArray(raw.authorities, 6),
    developers: sanitizeStringArray(raw.developers, 6),
    projects: sanitizeStringArray(raw.projects, 6),
    importantDates: sanitizeStringArray(raw.importantDates, 6),
    importantAmounts: sanitizeStringArray(raw.importantAmounts, 6),
    isGovernmentAnnouncement: Boolean(raw.isGovernmentAnnouncement),
    issuingAuthority:
      typeof raw.issuingAuthority === "string" && raw.issuingAuthority.trim()
        ? raw.issuingAuthority.trim()
        : null,
    announcementStatus,
    affectedWho:
      typeof raw.affectedWho === "string" && raw.affectedWho.trim()
        ? raw.affectedWho.trim()
        : null,
    whatChanges:
      typeof raw.whatChanges === "string" && raw.whatChanges.trim()
        ? raw.whatChanges.trim()
        : null,
    effectiveDate:
      typeof raw.effectiveDate === "string" && raw.effectiveDate.trim()
        ? raw.effectiveDate.trim()
        : null,
    verificationAssessment,
    impactExplanation:
      typeof raw.impactExplanation === "string"
        ? raw.impactExplanation.trim()
        : "",
    verifiedFacts: sanitizeStringArray(raw.verifiedFacts, 6),
    reportedClaims: sanitizeStringArray(raw.reportedClaims, 6),
    contradictionDetected: Boolean(raw.contradictionDetected),
    contradictionNotes:
      typeof raw.contradictionNotes === "string" && raw.contradictionNotes.trim()
        ? raw.contradictionNotes.trim()
        : null,
    extractedProjects,
    extractedBuilders,
    extractedLand,
    extractedInfrastructure,
    extractedMarketSignals,
    keywords: sanitizeStringArray(raw.keywords, 8),
    marketImpact,
    impactScore: numericScore,
    impactDirection,
    detailedImpactAnalysis:
      typeof raw.detailedImpactAnalysis === "string"
        ? raw.detailedImpactAnalysis.trim()
        : "",
    shortTermImpact:
      typeof raw.shortTermImpact === "string" ? raw.shortTermImpact.trim() : "",
    longTermImpact:
      typeof raw.longTermImpact === "string" ? raw.longTermImpact.trim() : "",
    confidenceLevel,
    keyFactsAndFigures: sanitizeStringArray(raw.keyFactsAndFigures, 8),
  };
}

export function buildArticleAnalysisPrompt(doc: CollectedNewsDocument): string {
  return [
    "You are an institutional Delhi NCR real estate intelligence analyst for 'NCR Realty News'.",
    "Analyze ONLY the provided source article metadata and description below.",
    "STRICT FACTUALITY RULES:",
    "- Do NOT invent project names, costs, RERA approvals, launch dates, prices, returns, or claims not stated in the source.",
    "- Set unknown/missing numeric figures, project types, or statuses to 'Unknown'. NEVER assume a project is 'Approved' or 'Launched' without explicit supporting evidence.",
    "- Classify ncrClassification as 'Direct NCR News' (directly about NCR cities, corridors, projects, builders, or authorities) vs 'NCR Impact News' (national RBI/policy/economy affecting NCR).",
    "- Separate verifiedFacts from reportedClaims and AI interpretation (detailedImpactAnalysis, shortTermImpact, longTermImpact).",
    "- Flag contradictionDetected=true only if numbers, approvals, or timelines inside the source contradict each other.",
    "- NEVER label a proposal, draft policy, or committee review as 'Approved'; set announcementStatus accurately.",
    "- Never label publisher-reported news as 'Confirmed Primary Source' unless the source itself is an official government/regulator/court release.",
    "- Write 3 to 5 crisp, readable sentences for both englishSummary and hindiSummary (in natural Hindi Devanagari).",
    "- Map affectedLocations strictly to relevant Delhi NCR corridors from the allowed enum.",
    "",
    `Source Publisher: ${doc.publisher}`,
    `Published Date (IST): ${doc.dateKey}`,
    `Matched Location Hint: ${doc.location}`,
    `Original Headline: ${doc.originalHeadline}`,
    `Original Description: ${doc.originalDescription}`,
  ].join("\n");
}

export function assertNormalizedAnalysisComplete(
  analysis: GeminiArticleAnalysis,
  providerLabel = "AI"
): void {
  if (
    !analysis.englishHeadline ||
    analysis.englishHeadline.length < 6 ||
    !analysis.englishSummary ||
    analysis.englishSummary.length < 20 ||
    !analysis.hindiHeadline ||
    analysis.hindiHeadline.length < 4 ||
    !analysis.hindiSummary ||
    analysis.hindiSummary.length < 15
  ) {
    throw new Error(`Incomplete bilingual AI summary fields returned by ${providerLabel}.`);
  }
}

export async function analyzeArticleWithGemini(
  doc: CollectedNewsDocument
): Promise<{ model: string; analysis: GeminiArticleAnalysis }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const model = getGeminiModelName();
  const timeoutMs = getAiRequestTimeoutMs();
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildArticleAnalysisPrompt(doc);

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error(`Gemini API request timed out after ${timeoutMs}ms.`));
    }, timeoutMs);
  });

  let response: Awaited<ReturnType<typeof ai.models.generateContent>>;
  try {
    response = await Promise.race([
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          abortSignal: controller.signal,
          responseMimeType: "application/json",
          responseSchema: ANALYSIS_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
      }),
      timeoutPromise,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Empty response received from Gemini model.");
  }

  const parsed = JSON.parse(text) as Record<string, unknown>;
  const analysis = validateAndNormalizeAnalysis(parsed, doc, "Gemini");
  assertNormalizedAnalysisComplete(analysis, "Gemini");

  return { model, analysis };
}
