import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { mapCollectedDocToNewsArticle } from "@/lib/news/mapper";
import {
  getCategoryFallbackImage,
  isTopicMismatchedImage,
  isValidImageUrl,
} from "@/lib/news/media";
import {
  auditAllBuildersMaster,
  auditAllProjectsEvidence,
  runIntelligenceDatabaseAudit,
} from "@/lib/intelligence/persister";
import { getDiscoveryCheckpoints } from "@/lib/intelligence/discovery";
import { DISCOVERY_SOURCE_INVENTORY } from "@/lib/intelligence/discoverySources";
import {
  AuthorityIntelDocument,
  BuilderIntelDocument,
  BuilderRelationshipAuditSummary,
  CollectedNewsDocument,
  DiscoveryCheckpointDocument,
  InfrastructureProjectDocument,
  IntelligenceEventDocument,
  LandDevelopmentDocument,
  MarketIntelligenceDocument,
  MasterVerificationLabel,
  ProjectEvidenceAuditSummary,
  RealEstateProjectDocument,
} from "@/types/collector";
import { NCR_LOCATIONS, NcrLocation, NewsArticle } from "@/types/news";

export interface MasterCoverageStats {
  totalProjects: number;
  totalBuilders: number;
  reraRegisteredProjects: number;
  withUnknownOrMissingInfo: number;
  missingReraCount: number;
  unknownStatusCount: number;
  unknownSectorCount: number;
  unknownPropertyTypeCount: number;
  byCity: {
    city: NcrLocation;
    projects: number;
    builders: number;
    hasIndexedCoverage: boolean;
  }[];
  byBuilder: {
    builderName: string;
    projects: number;
    officiallyVerified: number;
    locations: string[];
    verificationLabel: MasterVerificationLabel;
  }[];
  byPropertyType: { propertyType: string; count: number }[];
  byVerificationLabel: Record<MasterVerificationLabel, number>;
  honestGapNote: string;
}

export function deriveProjectVerificationLabel(
  p: RealEstateProjectDocument
): MasterVerificationLabel {
  if (p.masterVerificationLabel) return p.masterVerificationLabel;
  if (p.contradictionDetected) return "Conflicting Information";
  if (p.verificationStatus === "Verified") return "Officially Verified";
  if (p.verificationStatus === "Publisher Reported") return "Publisher Reported";
  return "AI Extracted - Pending Verification";
}

export function computeMasterCoverageStats(
  projects: RealEstateProjectDocument[],
  builders: BuilderIntelDocument[]
): MasterCoverageStats {
  const byCity = NCR_LOCATIONS.map((city) => {
    const cityProjCount = projects.filter(
      (p) => p.location === city || (p.matchedLocations ?? []).includes(city)
    ).length;
    const cityBldCount = builders.filter((b) => (b.activeLocations ?? []).includes(city)).length;
    return {
      city,
      projects: cityProjCount,
      builders: cityBldCount,
      hasIndexedCoverage: cityProjCount > 0 || cityBldCount > 0,
    };
  });

  const builderMap = new Map<
    string,
    {
      builderName: string;
      projects: number;
      officiallyVerified: number;
      locations: Set<string>;
      verificationLabel: MasterVerificationLabel;
    }
  >();

  for (const b of builders) {
    builderMap.set(b.builderName, {
      builderName: b.builderName,
      projects: 0,
      officiallyVerified: 0,
      locations: new Set(b.activeLocations ?? []),
      verificationLabel: b.masterVerificationLabel ?? "Publisher Reported",
    });
  }

  const propTypeCounts = new Map<string, number>();
  const verificationCounts: Record<MasterVerificationLabel, number> = {
    "Officially Verified": 0,
    "Publisher Reported": 0,
    "AI Extracted - Pending Verification": 0,
    "Conflicting Information": 0,
  };

  let reraRegisteredProjects = 0;
  let withUnknownOrMissingInfo = 0;
  let missingReraCount = 0;
  let unknownStatusCount = 0;
  let unknownSectorCount = 0;
  let unknownPropertyTypeCount = 0;

  for (const p of projects) {
    const label = deriveProjectVerificationLabel(p);
    verificationCounts[label] = (verificationCounts[label] ?? 0) + 1;
    const hasVerifiedRera = Boolean(p.reraNumber && p.reraNumber !== "Unknown");
    if (hasVerifiedRera) {
      reraRegisteredProjects++;
    } else {
      missingReraCount++;
    }
    if (p.status === "Unknown") unknownStatusCount++;
    if (!p.sectorOrLocality || p.sectorOrLocality === "Unknown") unknownSectorCount++;
    if (!p.projectType || p.projectType === "Unknown") unknownPropertyTypeCount++;
    if (
      !hasVerifiedRera ||
      p.status === "Unknown" ||
      !p.sectorOrLocality ||
      p.sectorOrLocality === "Unknown" ||
      !p.projectType ||
      p.projectType === "Unknown"
    ) {
      withUnknownOrMissingInfo++;
    }

    const pt = p.projectType || "Unknown";
    propTypeCounts.set(pt, (propTypeCounts.get(pt) ?? 0) + 1);

    const dev = p.developer || "Unknown";
    if (!builderMap.has(dev)) {
      builderMap.set(dev, {
        builderName: dev,
        projects: 0,
        officiallyVerified: 0,
        locations: new Set(),
        verificationLabel: label,
      });
    }
    const entry = builderMap.get(dev)!;
    entry.projects += 1;
    if (label === "Officially Verified") {
      entry.officiallyVerified += 1;
      entry.verificationLabel = "Officially Verified";
    }
    if (p.location) entry.locations.add(p.location);
  }

  const byBuilder = Array.from(builderMap.values())
    .map((entry) => ({
      builderName: entry.builderName,
      projects: entry.projects,
      officiallyVerified: entry.officiallyVerified,
      locations: Array.from(entry.locations),
      verificationLabel: entry.verificationLabel,
    }))
    .sort((a, b) => b.projects - a.projects || a.builderName.localeCompare(b.builderName));

  const byPropertyType = Array.from(propTypeCounts.entries())
    .map(([propertyType, count]) => ({ propertyType, count }))
    .sort((a, b) => b.count - a.count);

  const uncoveredCities = byCity.filter((c) => !c.hasIndexedCoverage).map((c) => c.city);
  const honestGapNote =
    uncoveredCities.length > 0
      ? `Locations with 0 indexed projects (${uncoveredCities.join(", ")}) reflect incomplete public RSS/RERA feed coverage rather than an absence of real-world projects.`
      : "All 12 NCR zones currently have source-backed project coverage.";

  return {
    totalProjects: projects.length,
    totalBuilders: builders.length,
    reraRegisteredProjects,
    withUnknownOrMissingInfo,
    missingReraCount,
    unknownStatusCount,
    unknownSectorCount,
    unknownPropertyTypeCount,
    byCity,
    byBuilder,
    byPropertyType,
    byVerificationLabel: verificationCounts,
    honestGapNote,
  };
}

function resolveProjectFallbackImage(p: RealEstateProjectDocument): string {
  const hint = `${p.projectName} ${p.projectType} ${p.segmentCategory ?? ""} ${p.sectorOrLocality ?? ""} residential housing`;
  const cat =
    p.segmentCategory === "Commercial" || p.segmentCategory === "Industrial"
      ? "Market Developments"
      : "Top Developments";
  return getCategoryFallbackImage(p.city || p.location, cat, hint);
}

export async function loadIntelligenceHubData() {
  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);

    const [
      rawProjects,
      builders,
      authorities,
      landDevelopments,
      infrastructure,
      marketIntelligence,
      events,
      rawRecentDocs,
      audit,
      evidenceAudit,
      builderAudit,
      checkpoints,
    ] = await Promise.all([
      db
        .collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS)
        .find({}, { projection: { _id: 0 } })
        .sort({ latestDevelopmentDate: -1, lastUpdatedAtIso: -1 })
        .limit(2500)
        .toArray(),
      db
        .collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS)
        .find({}, { projection: { _id: 0 } })
        .sort({ launchesCount: -1, lastUpdatedAtIso: -1 })
        .limit(500)
        .toArray(),
      db
        .collection<AuthorityIntelDocument>(COLLECTIONS.AUTHORITIES)
        .find({}, { projection: { _id: 0 } })
        .sort({ announcementsCount: -1, lastUpdatedAtIso: -1 })
        .limit(80)
        .toArray(),
      db
        .collection<LandDevelopmentDocument>(COLLECTIONS.LAND_DEVELOPMENTS)
        .find({}, { projection: { _id: 0 } })
        .sort({ lastUpdatedAtIso: -1 })
        .limit(80)
        .toArray(),
      db
        .collection<InfrastructureProjectDocument>(COLLECTIONS.INFRASTRUCTURE_PROJECTS)
        .find({}, { projection: { _id: 0 } })
        .sort({ lastUpdatedAtIso: -1 })
        .limit(80)
        .toArray(),
      db
        .collection<MarketIntelligenceDocument>(COLLECTIONS.MARKET_INTELLIGENCE)
        .find({}, { projection: { _id: 0 } })
        .sort({ dateKey: -1, lastUpdatedAtIso: -1 })
        .limit(80)
        .toArray(),
      db
        .collection<IntelligenceEventDocument>(COLLECTIONS.INTELLIGENCE_EVENTS)
        .find({}, { projection: { _id: 0 } })
        .sort({ dateKey: -1, lastUpdatedAtIso: -1 })
        .limit(100)
        .toArray(),
      db
        .collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES)
        .find({})
        .sort({ publishedAt: -1, collectedAt: -1 })
        .limit(60)
        .toArray(),
      runIntelligenceDatabaseAudit(db),
      auditAllProjectsEvidence(db),
      auditAllBuildersMaster(db),
      getDiscoveryCheckpoints(db),
    ]);

    const linkedArticleSlugs = Array.from(
      new Set(
        rawProjects.flatMap((p) =>
          (p.sourceArticleIds ?? []).filter(
            (id) => id && !id.startsWith("official-sitemap-")
          )
        )
      )
    );
    const linkedArticleDocs =
      linkedArticleSlugs.length > 0
        ? await db
            .collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES)
            .find(
              { slug: { $in: linkedArticleSlugs } },
              {
                projection: {
                  _id: 0,
                  slug: 1,
                  imageUrl: 1,
                  imageSource: 1,
                  imageAttribution: 1,
                  publisher: 1,
                  originalHeadline: 1,
                  dateKey: 1,
                },
              }
            )
            .toArray()
        : [];
    const linkedArticleMap = new Map(linkedArticleDocs.map((a) => [a.slug, a]));

    const projects: RealEstateProjectDocument[] = rawProjects.map((p) => {
      const fallbackImageUrl = resolveProjectFallbackImage(p);
      const storedValid =
        p.imageUrl && isValidImageUrl(p.imageUrl) ? p.imageUrl : null;
      if (storedValid) {
        return {
          ...p,
          imageUrl: storedValid,
          imageSource:
            p.imageSource && p.imageSource !== "category_fallback"
              ? p.imageSource
              : "official_builder",
          fallbackImageUrl,
        };
      }

      for (const slug of p.sourceArticleIds ?? []) {
        const linked = linkedArticleMap.get(slug);
        if (
          linked?.imageUrl &&
          linked.imageSource !== "category_fallback" &&
          isValidImageUrl(linked.imageUrl) &&
          !isTopicMismatchedImage(
            linked.imageUrl,
            linked.originalHeadline ?? p.projectName,
            "",
            linked.dateKey ?? ""
          )
        ) {
          return {
            ...p,
            imageUrl: linked.imageUrl,
            imageSource: "linked_article",
            imageAttribution: linked.imageAttribution ?? linked.publisher,
            fallbackImageUrl,
          };
        }
      }

      return {
        ...p,
        imageUrl: fallbackImageUrl,
        imageSource: "category_fallback",
        imageAttribution: null,
        fallbackImageUrl,
      };
    });

    const recentArticles: NewsArticle[] = rawRecentDocs.map(mapCollectedDocToNewsArticle);
    const coverage = computeMasterCoverageStats(projects, builders);

    return {
      connected: true,
      projects,
      builders,
      authorities,
      landDevelopments,
      infrastructure,
      marketIntelligence,
      events,
      recentArticles,
      audit,
      evidenceAudit: evidenceAudit as ProjectEvidenceAuditSummary,
      builderAudit: builderAudit as BuilderRelationshipAuditSummary,
      checkpoints: checkpoints as DiscoveryCheckpointDocument[],
      coverage,
      sourceInventory: DISCOVERY_SOURCE_INVENTORY,
    };
  } catch {
    return {
      connected: false,
      projects: [],
      builders: [],
      authorities: [],
      landDevelopments: [],
      infrastructure: [],
      marketIntelligence: [],
      events: [],
      recentArticles: [],
      audit: null,
      evidenceAudit: null as ProjectEvidenceAuditSummary | null,
      builderAudit: null as BuilderRelationshipAuditSummary | null,
      checkpoints: [] as DiscoveryCheckpointDocument[],
      coverage: computeMasterCoverageStats([], []),
      sourceInventory: DISCOVERY_SOURCE_INVENTORY,
    };
  }
}

export interface MasterFilterParams {
  city?: string;
  sector?: string;
  builder?: string;
  propertyType?: string;
  status?: string;
  reraStatus?: string;
  verificationLabel?: string;
  startDate?: string;
  endDate?: string;
  q?: string;
}

export function filterMasterProjects(
  projects: RealEstateProjectDocument[],
  params: MasterFilterParams
): RealEstateProjectDocument[] {
  const q = (params.q ?? "").trim().toLowerCase();
  const sector = (params.sector ?? "").trim().toLowerCase();
  const builder = (params.builder ?? "").trim().toLowerCase();

  return projects.filter((p) => {
    if (
      params.city &&
      params.city !== "All" &&
      p.location !== params.city &&
      !(p.matchedLocations ?? []).includes(params.city as NcrLocation)
    ) {
      return false;
    }
    if (sector && !(p.sectorOrLocality ?? "").toLowerCase().includes(sector)) {
      return false;
    }
    if (builder && !p.developer.toLowerCase().includes(builder)) {
      return false;
    }
    if (
      params.propertyType &&
      params.propertyType !== "All" &&
      p.projectType !== params.propertyType &&
      p.segmentCategory !== params.propertyType
    ) {
      return false;
    }
    if (params.status && params.status !== "All" && p.status !== params.status) {
      return false;
    }
    if (
      params.reraStatus &&
      params.reraStatus !== "All" &&
      (p.reraStatus ?? "Not Sourced / Unknown") !== params.reraStatus
    ) {
      return false;
    }
    if (
      params.verificationLabel &&
      params.verificationLabel !== "All" &&
      deriveProjectVerificationLabel(p) !== params.verificationLabel
    ) {
      return false;
    }
    if (params.startDate && (p.latestDevelopmentDate ?? "") < params.startDate) {
      return false;
    }
    if (params.endDate && (p.latestDevelopmentDate ?? "9999-12-31") > params.endDate) {
      return false;
    }
    if (q) {
      const hay = `${p.projectName} ${p.developer} ${p.location} ${p.sectorOrLocality ?? ""} ${p.description ?? ""} ${p.latestDevelopment ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
