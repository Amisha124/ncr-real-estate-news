import crypto from "crypto";
import { Db } from "mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { isTopicMismatchedImage, isValidImageUrl } from "@/lib/news/media";
import {
  classifyIntelligenceCategory,
  detectGovernmentAnnouncement,
  extractBasicEntities,
} from "@/lib/news/relevance";
import {
  AuthorityIntelDocument,
  BuilderIntelDocument,
  BuilderRelationshipAuditSummary,
  CollectedNewsDocument,
  ConfidenceLevel,
  InfrastructureProjectDocument,
  IntelligenceEventDocument,
  IntelligenceHistoryEntry,
  LandDevelopmentDocument,
  MarketIntelligenceDocument,
  MasterVerificationLabel,
  ProjectEvidenceAuditRecord,
  ProjectEvidenceAuditSummary,
  RealEstateProjectDocument,
} from "@/types/collector";
import {
  NcrClassification,
  NcrLocation,
  ProjectAssetType,
  ProjectLifecycleStatus,
} from "@/types/news";

function makeKey(prefix: string, raw: string): string {
  const norm = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const digest = crypto
    .createHash("sha256")
    .update(raw.toLowerCase().trim())
    .digest("hex")
    .slice(0, 8);
  return `${prefix}-${norm || "item"}-${digest}`;
}

const BUILDER_CANONICAL_ALIAS_MAP: Record<string, string> = {
  dlf: "DLF",
  "dlf limited": "DLF",
  "dlf ltd": "DLF",
  m3m: "M3M",
  "m3m india": "M3M",
  godrej: "Godrej Properties",
  "godrej properties": "Godrej Properties",
  "signature global": "Signature Global",
  "signature global india": "Signature Global",
  max: "Max Estates",
  "max estates": "Max Estates",
  "max ventures": "Max Estates",
  "emaar india": "Emaar India",
  emaar: "Emaar India",
  "ats greens": "ATS",
  "ats infrastructure": "ATS",
  ats: "ATS",
  omaxe: "Omaxe",
  "omaxe ltd": "Omaxe",
  "omaxe limited": "Omaxe",
  bhutani: "Bhutani",
  "bhutani infra": "Bhutani",
  "bhutani group": "Bhutani",
  eldeco: "Eldeco",
  "eldeco group": "Eldeco",
  gaurs: "Gaurs Group",
  "gaursons": "Gaurs Group",
  "gaursons india": "Gaurs Group",
  "gaurs group": "Gaurs Group",
  "county group": "County Group",
  sobha: "Sobha",
  "sobha ltd": "Sobha",
  prestige: "Prestige",
  "prestige estates": "Prestige",
  "prestige group": "Prestige",
  bptp: "BPTP",
  "bptp limited": "BPTP",
  "ace group": "ACE Group",
  "l t realty": "L&T Realty",
  "l&t realty": "L&T Realty",
  "larsen toubro": "L&T Realty",
  supertech: "Supertech",
};

export function resolveCanonicalBuilderName(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned || cleaned === "Unknown") return "Unknown";
  const key = cleaned
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (BUILDER_CANONICAL_ALIAS_MAP[key]) {
    return BUILDER_CANONICAL_ALIAS_MAP[key];
  }
  const norm = normalizeCanonicalName(cleaned);
  return BUILDER_CANONICAL_ALIAS_MAP[norm] ?? cleaned;
}

export function resolveReraAuthorityFromId(reraNumber?: string): string {
  if (!reraNumber || reraNumber === "Unknown") return "Unknown";
  const upper = reraNumber.toUpperCase();
  if (upper.startsWith("UPRERA")) return "UP RERA";
  if (upper.includes("HARERA/GGM") || upper.startsWith("GGM/")) return "HRERA Gurugram";
  if (upper.includes("HRERA-PKL") || upper.includes("HARERA/PKL")) return "HRERA Panchkula";
  if (upper.includes("HARERA") || upper.includes("HRERA")) return "Haryana RERA";
  if (upper.startsWith("DLRERA")) return "Delhi RERA";
  if (upper.startsWith("RAJ/P/")) return "Rajasthan RERA";
  return "Unknown";
}

export function normalizeCanonicalName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(ltd|limited|pvt|private|inc|india|project|projects|group|properties|realty|developers)\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildBuilderKey(builderName: string): string {
  const canonical = resolveCanonicalBuilderName(builderName);
  const norm = normalizeCanonicalName(canonical) || canonical.toLowerCase().trim();
  return makeKey("bld", norm);
}

export function buildProjectKey(
  projectName: string,
  developer: string,
  location: NcrLocation
): string {
  const cleanProj = normalizeCanonicalName(projectName) || projectName.toLowerCase().trim();
  const cleanDev =
    developer && developer !== "Unknown"
      ? normalizeCanonicalName(developer)
      : "unknown";
  return makeKey("proj", `${cleanProj}:${cleanDev}:${location.toLowerCase()}`);
}

function inferDistrictForCity(city: NcrLocation): string {
  switch (city) {
    case "Gurugram":
    case "Sohna":
    case "Manesar":
      return "Gurugram (Haryana)";
    case "Noida":
    case "Greater Noida":
    case "Jewar":
    case "Yamuna Expressway":
      return "Gautam Buddha Nagar (UP)";
    case "Ghaziabad":
      return "Ghaziabad (UP)";
    case "Faridabad":
      return "Faridabad (Haryana)";
    case "Bhiwadi":
      return "Khairthal-Tijara / Alwar (Rajasthan NCR)";
    case "Dharuhera":
      return "Rewari (Haryana NCR)";
    case "Delhi":
    default:
      return "NCT of Delhi";
  }
}

function extractSectorFromText(text: string): string {
  const matches = text.match(
    /\b(?:Sector\s+\d+[A-Z]?(?:\s*[-–&]\s*\d+[A-Z]?)?|West Delhi|South Delhi|Dwarka Expressway|Noida Extension|Greater Noida West|Golf Course Extension|Southern Peripheral Road|Indirapuram|Raj Nagar Extension|Yamuna Expressway|Jewar)\b/gi
  );
  if (!matches || matches.length === 0) return "Unknown";
  return Array.from(new Set(matches.map((m) => m.trim()))).slice(0, 2).join(", ");
}

function inferProjectStatusFromText(
  text: string,
  fallback: ProjectLifecycleStatus = "Unknown"
): ProjectLifecycleStatus {
  const lower = text.toLowerCase();
  if (/\b(cancelled|canceled|scrapped|revoked)\b/.test(lower)) return "Cancelled";
  if (/\b(stalled|delayed|defaulted|nclt|protest|urges supreme court|revive|stuck)\b/.test(lower)) {
    return "Delayed";
  }
  if (/\b(completed|delivered|handed over|operational)\b/.test(lower)) return "Completed";
  if (/\b(under construction|construction underway|work underway)\b/.test(lower)) {
    return "Under Construction";
  }
  if (/\b(rera registered|rera registration|maharera nod|hrera registered|up rera registered)\b/.test(lower)) {
    return "RERA Registered";
  }
  if (/\b(launched|launches|debut|unveils|opens bookings)\b/.test(lower)) return "Launched";
  if (/\b(approved|cabinet approves|greenlit|clearance granted)\b/.test(lower)) {
    return "Approved";
  }
  if (/\b(approval pending|seeks approval|awaiting nod)\b/.test(lower)) {
    return "Approval Pending";
  }
  if (/\b(wins .* bid|land acquired|acquires .* acres|land allotment|allotted)\b/.test(lower)) {
    return "Land Acquired";
  }
  if (/\b(plans|proposed|proposal|considering|to invest|eyes)\b/.test(lower)) {
    return "Proposed";
  }
  return fallback;
}

function inferProjectTier(text: string): "Luxury" | "Premium" | "Affordable" | "Unknown" {
  const lower = text.toLowerCase();
  if (/\b(luxury|ultra-luxury|ultra luxury|camellias|arbour)\b/.test(lower)) return "Luxury";
  if (/\b(affordable|ews|lig|ddjay)\b/.test(lower)) return "Affordable";
  if (/\b(premium)\b/.test(lower)) return "Premium";
  return "Unknown";
}

function inferProjectType(text: string): ProjectAssetType {
  const lower = text.toLowerCase();
  if (/\b(luxury)\b/.test(lower) && /\b(residential|apartment|housing|flat|villa)\b/.test(lower)) {
    return "Luxury";
  }
  if (/\b(affordable housing)\b/.test(lower)) return "Affordable";
  if (/\b(township|singapore city)\b/.test(lower)) return "Township";
  if (/\b(industrial|logistics|warehousing|data centre|data center)\b/.test(lower)) {
    return "Industrial";
  }
  if (/\b(commercial|office|mall|retail|it park|corporate)\b/.test(lower)) {
    return "Commercial";
  }
  if (/\b(mixed-use|mixed use)\b/.test(lower)) return "Mixed-Use";
  if (/\b(residential|housing|apartment|flat|villa|group housing)\b/.test(lower)) {
    return "Residential";
  }
  return "Unknown";
}

function isNonNcrProjectArticle(headline: string, description: string): boolean {
  const lower = `${headline} ${description}`.toLowerCase();
  return (
    /\b(mumbai|maharera|bengaluru|bangalore|pune|hyderabad|chennai|kolkata|ahmedabad)\b/.test(
      lower
    ) && !/\b(delhi|gurugram|gurgaon|noida|greater noida|ghaziabad|faridabad|sohna|manesar|jewar|yamuna expressway|bhiwadi|dharuhera)\b/.test(
      headline.toLowerCase()
    )
  );
}

function inferConfidence(doc: CollectedNewsDocument): ConfidenceLevel {
  if (doc.aiAnalysis?.confidenceLevel) return doc.aiAnalysis.confidenceLevel;
  if (doc.verificationStatus === "Verified") return "High";
  if (doc.verificationStatus === "Publisher Reported") return "Medium";
  return "Low";
}

function inferNcrClassification(doc: CollectedNewsDocument): NcrClassification {
  if (doc.aiAnalysis?.ncrClassification) return doc.aiAnalysis.ncrClassification;
  if (doc.ncrClassification) return doc.ncrClassification;
  const macroAuths = ["Reserve Bank of India (RBI)", "MoHUA"];
  if (
    doc.entities?.authorities?.some((a) => macroAuths.includes(a)) &&
    doc.location === "Delhi"
  ) {
    return "NCR Impact News";
  }
  return "Direct NCR News";
}

function isInvalidArtifactProjectName(name: string): boolean {
  const t = name.trim();
  if (!t || t.length < 3) return true;
  if (/heritage walk|cultural walk|marathon|flower show/i.test(t)) return true;
  if (/^sector\s+\d+[a-z]?$/i.test(t)) return true;
  if (/^(delhi metro|namo bharat|dwarka expressway|jewar airport|noida international airport|golf course extension|yamuna expressway|sohna road|noida extension|greater noida west|new gurgaon)$/i.test(t)) {
    return true;
  }
  if (/^(delhi|new delhi|gurugram|gurgaon|noida|greater noida|ghaziabad|faridabad|sohna|manesar|jewar|bhiwadi|dharuhera)$/i.test(t)) {
    return true;
  }
  if (/^(download|mission and vision|management|leadership|overview)$/i.test(t)) {
    return true;
  }
  if (/^(mr\.|ms\.|mrs\.)\s/i.test(t)) {
    return true;
  }
  if (
    /\b(walkthrough|floor[- ]?plan|site[- ]?plan|price[- ]?list|payment[- ]?plan|location[- ]?map|construction[- ]?update|amenities|specifications|foodcourt|clubhouse|thank[- ]?you)\b/i.test(
      t
    )
  ) {
    return true;
  }
  if (
    /^(title|property in .*|flats in .*|buy commercial property in .*|office space in .*|best flats in .*|plots in .*|villa in .*|bhiwadi plots new launch|new commercial property in .*)$/i.test(
      t
    )
  ) {
    return true;
  }
  return false;
}

function hasStatusConflict(prevStatus: ProjectLifecycleStatus, nextStatus: ProjectLifecycleStatus): boolean {
  if (prevStatus === "Unknown" || nextStatus === "Unknown" || prevStatus === nextStatus) {
    return false;
  }
  const positiveStates = new Set<ProjectLifecycleStatus>(["Approved", "Launched", "Completed"]);
  const negativeStates = new Set<ProjectLifecycleStatus>(["Delayed", "Cancelled"]);
  return (
    (positiveStates.has(prevStatus) && negativeStates.has(nextStatus)) ||
    (negativeStates.has(prevStatus) && positiveStates.has(nextStatus))
  );
}

export function resolveMasterVerificationLabel(
  doc: CollectedNewsDocument,
  hasConflict: boolean,
  prevLabel?: MasterVerificationLabel
): MasterVerificationLabel {
  if (hasConflict || doc.aiAnalysis?.contradictionDetected) {
    return "Conflicting Information";
  }
  if (prevLabel === "Officially Verified" || doc.verificationStatus === "Verified") {
    return "Officially Verified";
  }
  if (doc.verificationStatus === "Publisher Reported") {
    return "Publisher Reported";
  }
  if (doc.aiStatus === "completed") {
    return "AI Extracted - Pending Verification";
  }
  return "Publisher Reported";
}

/**
 * Synchronizes extracted Project Master, Builder Master, Authority, Land,
 * Infrastructure, Market, and Event intelligence records into MongoDB idempotently,
 * linking entities and preserving full historical activity.
 */
export async function syncArticleIntelligenceToCollections(
  db: Db,
  doc: CollectedNewsDocument
): Promise<{
  projectsUpdated: number;
  buildersUpdated: number;
  authoritiesUpdated: number;
  landUpdated: number;
  infraUpdated: number;
  marketUpdated: number;
  eventsUpdated: number;
}> {
  const ai = doc.aiStatus === "completed" ? doc.aiAnalysis : null;
  const nowIso = new Date().toISOString();
  const headline = ai?.englishHeadline || doc.originalHeadline;
  const summary = ai?.englishSummary || doc.originalDescription || headline;
  const combinedText = `${headline} ${summary}`;
  const confidence = inferConfidence(doc);
  const ncrClass = inferNcrClassification(doc);
  const entities = doc.entities ?? extractBasicEntities(headline, summary);
  const intelCat =
    ai?.intelligenceCategory ??
    doc.intelligenceCategory ??
    classifyIntelligenceCategory(headline, summary);

  const histEntry: IntelligenceHistoryEntry = {
    dateKey: doc.dateKey,
    status: ai?.announcementStatus || doc.governmentAnnouncement?.implementationStatus || "Reported",
    summary: summary.slice(0, 260),
    sourceArticleSlug: doc.slug,
    publisher: doc.publisher,
    originalUrl: doc.originalUrl,
    recordedAtIso: nowIso,
  };

  let projectsUpdated = 0;
  let buildersUpdated = 0;
  let authoritiesUpdated = 0;
  let landUpdated = 0;
  let infraUpdated = 0;
  let marketUpdated = 0;
  let eventsUpdated = 0;

  const nonNcrArticle = isNonNcrProjectArticle(headline, summary);
  const sectorHint = extractSectorFromText(combinedText);
  const linkedProjectKeysForBuilders: string[] = [];
  const linkedAuthorityKeys: string[] = [];
  const linkedLandKeys: string[] = [];
  const linkedInfraKeys: string[] = [];

  // 1. REAL ESTATE PROJECTS (Project Master Database)
  const projectsCol = db.collection<RealEstateProjectDocument>(
    COLLECTIONS.REAL_ESTATE_PROJECTS
  );

  // Extract grounded project entries if this is genuinely an NCR article
  type ExtractedProjInput = NonNullable<NonNullable<CollectedNewsDocument["aiAnalysis"]>["extractedProjects"]>[number];
  const candidateProjects: ExtractedProjInput[] = [];

  if (!nonNcrArticle) {
    if (ai?.extractedProjects && ai.extractedProjects.length > 0) {
      for (const p of ai.extractedProjects) {
        if (!isInvalidArtifactProjectName(p.projectName)) {
          candidateProjects.push(p);
        }
      }
    } else {
      // Grounded rule-based detection for well-known NCR named projects when AI hasn't processed yet
      const dev0 = entities.developers?.[0] || "Unknown";
      const namedMatch = combinedText.match(
        /\b(Aravista|Noida Sports City|Singapore City|The Westpark|DLF Camellias|DLF Arbour|DLF Privana)\b/i
      );
      if (namedMatch) {
        candidateProjects.push({
          projectName: namedMatch[1].trim(),
          developer: dev0,
          parentCompany: "Unknown",
          location: doc.location,
          sectorOrLocality: sectorHint,
          district: inferDistrictForCity(doc.location),
          projectType: inferProjectType(combinedText),
          tierCategory: inferProjectTier(combinedText),
          status: inferProjectStatusFromText(combinedText),
          description: summary.slice(0, 300),
          landArea: "Unknown",
          totalUnits: "Unknown",
          estimatedInvestment: entities.importantAmounts?.[0] || "Unknown",
          reraNumber: "Unknown",
          reraRegistrationDate: "Unknown",
          launchDate: "Unknown",
          expectedCompletionDate: "Unknown",
          actualCompletionDate: "Unknown",
          approvingAuthority: entities.authorities?.[0] || "Unknown",
          evidenceNote: headline,
        });
      } else if (
        /\b(Landmark Group)\b/i.test(combinedText) &&
        /\b(commercial project|residential project|housing project)\b/i.test(combinedText)
      ) {
        candidateProjects.push({
          projectName: `${doc.location} Commercial Project (Landmark Group)`,
          developer: "Landmark Group",
          parentCompany: "Unknown",
          location: doc.location,
          sectorOrLocality: sectorHint,
          district: inferDistrictForCity(doc.location),
          projectType: inferProjectType(combinedText),
          tierCategory: inferProjectTier(combinedText),
          status: inferProjectStatusFromText(combinedText, "Proposed"),
          description: summary.slice(0, 300),
          landArea: "Unknown",
          totalUnits: "Unknown",
          estimatedInvestment: entities.importantAmounts?.[0] || "Unknown",
          reraNumber: "Unknown",
          reraRegistrationDate: "Unknown",
          launchDate: "Unknown",
          expectedCompletionDate: "Unknown",
          actualCompletionDate: "Unknown",
          approvingAuthority: entities.authorities?.[0] || "Unknown",
          evidenceNote: headline,
        });
      } else if (
        dev0 === "Signature Global" &&
        /\b(residential|housing)\b/i.test(combinedText) &&
        /\b(west delhi|sector)\b/i.test(combinedText)
      ) {
        candidateProjects.push({
          projectName: `Signature Global ${sectorHint !== "Unknown" ? sectorHint : doc.location} Residential Project`,
          developer: "Signature Global",
          parentCompany: "Signature Global (India) Ltd.",
          location: doc.location,
          sectorOrLocality: sectorHint,
          district: inferDistrictForCity(doc.location),
          projectType: "Residential",
          tierCategory: inferProjectTier(combinedText),
          status: inferProjectStatusFromText(combinedText, "Proposed"),
          description: summary.slice(0, 300),
          landArea: "Unknown",
          totalUnits: "Unknown",
          estimatedInvestment: entities.importantAmounts?.[0] || "Unknown",
          reraNumber: "Unknown",
          reraRegistrationDate: "Unknown",
          launchDate: "Unknown",
          expectedCompletionDate: "Unknown",
          actualCompletionDate: "Unknown",
          approvingAuthority: entities.authorities?.[0] || "Unknown",
          evidenceNote: headline,
        });
      } else if (
        dev0 === "L&T Realty" &&
        /\b(aravista|luxury apartments|gurugram housing market)\b/i.test(combinedText)
      ) {
        candidateProjects.push({
          projectName: "Aravista",
          developer: "L&T Realty",
          parentCompany: "Larsen & Toubro",
          location: doc.location,
          sectorOrLocality: sectorHint !== "Unknown" ? sectorHint : "Sector 86",
          district: inferDistrictForCity(doc.location),
          projectType: "Luxury",
          tierCategory: "Luxury",
          status: inferProjectStatusFromText(combinedText, "Launched"),
          description: summary.slice(0, 300),
          landArea: "Unknown",
          totalUnits: "Unknown",
          estimatedInvestment: entities.importantAmounts?.[0] || "Unknown",
          reraNumber: "Unknown",
          reraRegistrationDate: "Unknown",
          launchDate: doc.dateKey,
          expectedCompletionDate: "Unknown",
          actualCompletionDate: "Unknown",
          approvingAuthority: entities.authorities?.[0] || "Unknown",
          evidenceNote: headline,
        });
      } else if (
        dev0 === "Supertech" &&
        /\b(16|stalled)\b/i.test(combinedText)
      ) {
        candidateProjects.push({
          projectName: "Stalled Supertech Projects (16 Projects)",
          developer: "Supertech",
          parentCompany: "Unknown",
          location: doc.location,
          sectorOrLocality: sectorHint,
          district: inferDistrictForCity(doc.location),
          projectType: "Residential",
          tierCategory: "Unknown",
          status: "Delayed",
          description: summary.slice(0, 300),
          landArea: "Unknown",
          totalUnits: "Unknown",
          estimatedInvestment: entities.importantAmounts?.[0] || "Unknown",
          reraNumber: "Unknown",
          reraRegistrationDate: "Unknown",
          launchDate: "Unknown",
          expectedCompletionDate: "Unknown",
          actualCompletionDate: "Unknown",
          approvingAuthority: "UP RERA",
          evidenceNote: headline,
        });
      }
    }
  }

  for (const proj of candidateProjects) {
    const rawDev =
      proj.developer && proj.developer !== "Unknown"
        ? proj.developer
        : entities.developers?.[0] || "Unknown";
    const cleanDev = resolveCanonicalBuilderName(rawDev);
    const resolvedBuilderKey =
      cleanDev !== "Unknown" ? buildBuilderKey(cleanDev) : null;
    const projectKey = buildProjectKey(proj.projectName, cleanDev, proj.location);
    linkedProjectKeysForBuilders.push(projectKey);

    const existing = await projectsCol.findOne(
      { projectKey },
      { projection: { sourceArticleIds: 1, status: 1, latestDevelopmentDate: 1, masterVerificationLabel: 1, imageUrl: 1, imageSource: 1 } }
    );
    const usableArticleImage =
      doc.imageUrl &&
      doc.imageSource !== "category_fallback" &&
      isValidImageUrl(doc.imageUrl) &&
      !isTopicMismatchedImage(doc.imageUrl, headline, "", doc.dateKey)
        ? doc.imageUrl
        : null;
    const shouldAttachArticleImage = Boolean(
      usableArticleImage &&
        (!existing?.imageUrl || existing.imageSource !== "official_builder")
    );
    const alreadyLinked = existing?.sourceArticleIds?.includes(doc.slug) ?? false;
    const resolvedStatus =
      proj.status !== "Unknown"
        ? proj.status
        : inferProjectStatusFromText(combinedText);
    const conflict =
      existing && existing.status
        ? hasStatusConflict(existing.status, resolvedStatus)
        : false;

    const reraNum = proj.reraNumber && proj.reraNumber !== "Unknown" ? proj.reraNumber : "Unknown";
    const reraStatus: RealEstateProjectDocument["reraStatus"] =
      reraNum !== "Unknown"
        ? "Registered"
        : resolvedStatus === "Approval Pending"
        ? "Pending"
        : "Not Sourced / Unknown";

    const sectorVal =
      proj.sectorOrLocality && proj.sectorOrLocality !== "Unknown"
        ? proj.sectorOrLocality
        : sectorHint;
    const districtVal =
      proj.district && proj.district !== "Unknown"
        ? proj.district
        : inferDistrictForCity(proj.location);
    const segCat: RealEstateProjectDocument["segmentCategory"] =
      proj.projectType === "Commercial"
        ? "Commercial"
        : proj.projectType === "Industrial"
        ? "Industrial"
        : proj.projectType === "Mixed-Use"
        ? "Mixed-Use"
        : proj.projectType !== "Unknown"
        ? "Residential"
        : "Unknown";

    const isNewerThanStored =
      !existing?.latestDevelopmentDate || doc.dateKey >= existing.latestDevelopmentDate;

    await projectsCol.updateOne(
      { projectKey },
      {
        $set: {
          projectName: proj.projectName,
          ...(cleanDev !== "Unknown" ? { developer: cleanDev } : {}),
          ...(resolvedBuilderKey ? { builderKey: resolvedBuilderKey } : {}),
          ...(proj.parentCompany && proj.parentCompany !== "Unknown"
            ? { parentCompany: proj.parentCompany }
            : {}),
          location: proj.location,
          city: proj.location,
          ...(sectorVal !== "Unknown" ? { sectorOrLocality: sectorVal } : {}),
          district: districtVal,
          ...(proj.projectType !== "Unknown" ? { projectType: proj.projectType } : {}),
          ...(segCat !== "Unknown" ? { segmentCategory: segCat } : {}),
          ...(proj.tierCategory && proj.tierCategory !== "Unknown"
            ? { tierCategory: proj.tierCategory }
            : {}),
          ...(proj.description ? { description: proj.description.slice(0, 320) } : {}),
          ...(proj.landArea && proj.landArea !== "Unknown" ? { landArea: proj.landArea } : {}),
          ...(proj.totalUnits && proj.totalUnits !== "Unknown"
            ? { totalUnits: proj.totalUnits }
            : {}),
          ...(proj.estimatedInvestment !== "Unknown"
            ? { estimatedInvestment: proj.estimatedInvestment }
            : {}),
          ...(reraNum !== "Unknown" ? { reraNumber: reraNum } : {}),
          ...(proj.reraRegistrationDate && proj.reraRegistrationDate !== "Unknown"
            ? { reraRegistrationDate: proj.reraRegistrationDate }
            : {}),
          ...(reraStatus !== "Not Sourced / Unknown" ? { reraStatus } : {}),
          ...(proj.launchDate && proj.launchDate !== "Unknown"
            ? { launchDate: proj.launchDate }
            : {}),
          ...(proj.expectedCompletionDate && proj.expectedCompletionDate !== "Unknown"
            ? { expectedCompletionDate: proj.expectedCompletionDate }
            : {}),
          ...(proj.actualCompletionDate && proj.actualCompletionDate !== "Unknown"
            ? { actualCompletionDate: proj.actualCompletionDate }
            : {}),
          ...(proj.approvingAuthority && proj.approvingAuthority !== "Unknown"
            ? { approvingAuthority: proj.approvingAuthority }
            : {}),
          ...(isNewerThanStored && resolvedStatus !== "Unknown"
            ? {
                status: resolvedStatus,
                latestDevelopment: headline,
                latestDevelopmentDate: doc.dateKey,
              }
            : {}),
          lastVerifiedAt: nowIso,
          verificationStatus: doc.verificationStatus ?? "Publisher Reported",
          masterVerificationLabel: resolveMasterVerificationLabel(
            doc,
            Boolean(ai?.contradictionDetected || conflict),
            existing?.masterVerificationLabel
          ),
          confidenceLevel: confidence,
          contradictionDetected: Boolean(ai?.contradictionDetected || conflict),
          contradictionNotes:
            ai?.contradictionNotes ||
            (conflict
              ? `Conflicting lifecycle signals across sources (${existing?.status} vs. ${resolvedStatus} on ${doc.dateKey}).`
              : null),
          requiresManualVerification: Boolean(conflict || confidence === "Low"),
          ...(shouldAttachArticleImage && usableArticleImage
            ? {
                imageUrl: usableArticleImage,
                imageSource: "linked_article" as const,
                imageAttribution: doc.imageAttribution ?? doc.publisher,
              }
            : {}),
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: {
          aliases: proj.projectName,
          sourceArticleIds: doc.slug,
          originalSourceUrls: doc.originalUrl,
          publishers: doc.publisher,
          matchedLocations: { $each: doc.matchedLocations ?? [proj.location] },
          ...(!alreadyLinked
            ? {
                history: {
                  ...histEntry,
                  status: resolvedStatus,
                  summary: (proj.evidenceNote || summary).slice(0, 260),
                },
              }
            : {}),
        },
        $setOnInsert: {
          projectKey,
          ...(cleanDev === "Unknown" ? { developer: "Unknown", builderKey: null } : {}),
          ...(!proj.parentCompany || proj.parentCompany === "Unknown"
            ? { parentCompany: "Unknown" }
            : {}),
          ...(sectorVal === "Unknown" ? { sectorOrLocality: "Unknown" } : {}),
          ...(proj.projectType === "Unknown"
            ? { projectType: "Unknown", segmentCategory: "Unknown" }
            : {}),
          ...(!proj.tierCategory || proj.tierCategory === "Unknown"
            ? { tierCategory: "Unknown" }
            : {}),
          ...(!proj.landArea || proj.landArea === "Unknown" ? { landArea: "Unknown" } : {}),
          ...(!proj.totalUnits || proj.totalUnits === "Unknown"
            ? { totalUnits: "Unknown" }
            : {}),
          ...(proj.estimatedInvestment === "Unknown"
            ? { estimatedInvestment: "Unknown" }
            : {}),
          ...(reraNum === "Unknown" ? { reraNumber: "Unknown" } : {}),
          ...(!proj.reraRegistrationDate || proj.reraRegistrationDate === "Unknown"
            ? { reraRegistrationDate: "Unknown" }
            : {}),
          ...(reraStatus === "Not Sourced / Unknown"
            ? { reraStatus: "Not Sourced / Unknown" }
            : {}),
          ...(!proj.launchDate || proj.launchDate === "Unknown"
            ? { launchDate: "Unknown" }
            : {}),
          ...(!proj.expectedCompletionDate || proj.expectedCompletionDate === "Unknown"
            ? { expectedCompletionDate: "Unknown" }
            : {}),
          ...(!proj.actualCompletionDate || proj.actualCompletionDate === "Unknown"
            ? { actualCompletionDate: "Unknown" }
            : {}),
          ...(!proj.approvingAuthority || proj.approvingAuthority === "Unknown"
            ? { approvingAuthority: "Unknown" }
            : {}),
          ...(!isNewerThanStored || resolvedStatus === "Unknown"
            ? {
                status: resolvedStatus,
                latestDevelopment: headline,
                latestDevelopmentDate: doc.dateKey,
              }
            : {}),
          firstSeenAtIso: doc.publishedAtIso || nowIso,
        },
      },
      { upsert: true }
    );
    projectsUpdated++;
  }

  // 2. AUTHORITIES (processed before builders so builder relationships link accurately)
  const authCol = db.collection<AuthorityIntelDocument>(COLLECTIONS.AUTHORITIES);
  const isOfficialSource =
    doc.sourceId?.includes("official") ||
    doc.sourceId?.includes("rbi") ||
    doc.sourceId?.includes("ncrtc");
  const gov =
    doc.governmentAnnouncement ??
    detectGovernmentAnnouncement(
      headline,
      summary,
      doc.publisher,
      isOfficialSource ? "official" : "publication",
      doc.dateKey,
      entities
    );

  const authNames = Array.from(
    new Set([
      ...(ai?.authorities ?? []),
      ...(entities.authorities ?? []),
      ...(gov?.issuingAuthority ? [gov.issuingAuthority] : []),
    ])
  ).filter(Boolean);

  for (const authName of authNames) {
    const authorityKey = makeKey("auth", authName);
    linkedAuthorityKeys.push(authorityKey);
    const existing = await authCol.findOne(
      { authorityKey },
      { projection: { sourceArticleIds: 1 } }
    );
    const alreadyLinked = existing?.sourceArticleIds?.includes(doc.slug) ?? false;
    const status = ai?.announcementStatus ?? gov?.implementationStatus ?? "Reported";

    await authCol.updateOne(
      { authorityKey },
      {
        $set: {
          authorityName: authName,
          latestStatus: status,
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: {
          jurisdictionLocations: { $each: doc.matchedLocations ?? [doc.location] },
          sourceArticleIds: doc.slug,
          ...(!alreadyLinked
            ? {
                announcementsHistory: {
                  title: headline,
                  dateKey: doc.dateKey,
                  status,
                  effectiveDate: ai?.effectiveDate ?? gov?.effectiveDate ?? null,
                  articleSlug: doc.slug,
                  originalUrl: doc.originalUrl,
                  publisher: doc.publisher,
                },
              }
            : {}),
        },
        ...(!alreadyLinked ? { $inc: { announcementsCount: 1 } } : {}),
        $setOnInsert: {
          authorityKey,
          ...(alreadyLinked ? { announcementsCount: 0 } : {}),
        },
      },
      { upsert: true }
    );
    authoritiesUpdated++;
  }

  // 3. LAND DEVELOPMENTS
  const landCol = db.collection<LandDevelopmentDocument>(COLLECTIONS.LAND_DEVELOPMENTS);
  const rawLand =
    !nonNcrArticle && ai?.extractedLand && ai.extractedLand.length > 0
      ? ai.extractedLand
      : !nonNcrArticle &&
        /\b(land acquisition|land allotment|auction|e-auction|zoning|master plan|far|group housing plots|land parcel|190 acres)\b/i.test(
          combinedText
        )
      ? [
          {
            title: headline,
            developmentType: /auction/i.test(headline)
              ? "Land Auction"
              : /acquisition|wins .* bid/i.test(headline)
              ? "Land Acquisition"
              : /allotment/i.test(headline)
              ? "Land Allotment"
              : /master plan|zoning|far/i.test(headline)
              ? "Zoning / Land-Use"
              : "Land & Urban Development",
            authority: authNames[0] || "Unknown",
            location: doc.location,
            areaOrPlots:
              combinedText.match(/\b[\d,]+(?:\.\d+)?\s?(?:acres?|plots?|sq\s?m)\b/i)?.[0] ||
              "Unknown",
            amountOrReservePrice: entities.importantAmounts?.[0] || "Unknown",
            status: gov?.implementationStatus || "Reported",
          },
        ]
      : [];

  for (const land of rawLand) {
    const landKey = makeKey("land", `${land.title.slice(0, 64)}:${land.location}`);
    linkedLandKeys.push(landKey);
    const existing = await landCol.findOne({ landKey }, { projection: { sourceArticleIds: 1 } });
    const alreadyLinked = existing?.sourceArticleIds?.includes(doc.slug) ?? false;

    await landCol.updateOne(
      { landKey },
      {
        $set: {
          title: land.title,
          developmentType: land.developmentType,
          authority: land.authority,
          location: land.location,
          ...(land.areaOrPlots !== "Unknown" ? { areaOrPlots: land.areaOrPlots } : {}),
          ...(land.amountOrReservePrice !== "Unknown"
            ? { amountOrReservePrice: land.amountOrReservePrice }
            : {}),
          status: land.status,
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: {
          sourceArticleIds: doc.slug,
          ...(!alreadyLinked ? { history: histEntry } : {}),
        },
        $setOnInsert: {
          landKey,
          ...(land.areaOrPlots === "Unknown" ? { areaOrPlots: "Unknown" } : {}),
          ...(land.amountOrReservePrice === "Unknown"
            ? { amountOrReservePrice: "Unknown" }
            : {}),
        },
      },
      { upsert: true }
    );
    landUpdated++;
  }

  // 4. INFRASTRUCTURE PROJECTS
  const infraCol = db.collection<InfrastructureProjectDocument>(
    COLLECTIONS.INFRASTRUCTURE_PROJECTS
  );
  const rawInfra =
    !nonNcrArticle && ai?.extractedInfrastructure && ai.extractedInfrastructure.length > 0
      ? ai.extractedInfrastructure
      : !nonNcrArticle &&
        (intelCat === "Infrastructure & Transport" ||
          /\b(metro|rrts|namo bharat|expressway|jewar airport|noida international airport|industrial park|logistics)\b/i.test(
            headline
          ))
      ? [
          {
            corridorName:
              entities.projects?.find((p) =>
                /expressway|airport|metro|rrts|namo bharat|aqua line/i.test(p)
              ) || headline.slice(0, 90),
            infraType: /metro/i.test(headline)
              ? "Metro"
              : /rrts|namo bharat/i.test(headline)
              ? "RRTS"
              : /airport|jewar/i.test(headline)
              ? "Airport"
              : /expressway|highway/i.test(headline)
              ? "Expressway"
              : "Connectivity",
            locations: doc.matchedLocations?.length ? doc.matchedLocations : [doc.location],
            status: gov?.implementationStatus || "Reported",
            estimatedCost: entities.importantAmounts?.[0] || "Unknown",
            authority: authNames[0] || "Unknown",
          },
        ]
      : [];

  for (const inf of rawInfra) {
    const infraKey = makeKey("infra", inf.corridorName);
    linkedInfraKeys.push(infraKey);
    const existing = await infraCol.findOne({ infraKey }, { projection: { sourceArticleIds: 1 } });
    const alreadyLinked = existing?.sourceArticleIds?.includes(doc.slug) ?? false;

    await infraCol.updateOne(
      { infraKey },
      {
        $set: {
          corridorName: inf.corridorName,
          infraType: inf.infraType,
          status: inf.status,
          ...(inf.estimatedCost !== "Unknown" ? { estimatedCost: inf.estimatedCost } : {}),
          ...(inf.authority !== "Unknown" ? { authority: inf.authority } : {}),
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: {
          locations: { $each: inf.locations.length ? inf.locations : [doc.location] },
          sourceArticleIds: doc.slug,
          ...(!alreadyLinked ? { milestonesHistory: histEntry } : {}),
        },
        $setOnInsert: {
          infraKey,
          ...(inf.estimatedCost === "Unknown" ? { estimatedCost: "Unknown" } : {}),
          ...(inf.authority === "Unknown" ? { authority: "Unknown" } : {}),
        },
      },
      { upsert: true }
    );
    infraUpdated++;
  }

  // 5. BUILDERS & DEVELOPERS (Builder Master Database + Relationship Mapping)
  const buildersCol = db.collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS);
  type ExtractedBuilderInput = NonNullable<NonNullable<CollectedNewsDocument["aiAnalysis"]>["extractedBuilders"]>[number];
  const rawBuilders: ExtractedBuilderInput[] = [];

  if (!nonNcrArticle) {
    if (ai?.extractedBuilders && ai.extractedBuilders.length > 0) {
      rawBuilders.push(...ai.extractedBuilders);
    } else {
      const devList = Array.from(
        new Set([
          ...(entities.developers ?? []),
          ...candidateProjects
            .map((p) => p.developer)
            .filter((d) => d && d !== "Unknown"),
        ])
      );
      for (const dev of devList) {
        rawBuilders.push({
          builderName: dev,
          parentCompany: "Unknown",
          headquarters: "Unknown",
          officialWebsite: "Unknown",
          actionType: /launch|debut/i.test(combinedText)
            ? "Project Launch"
            : /land|acquir|wins .* bid/i.test(combinedText)
            ? "Land Acquisition"
            : /nclt|court|protest|stalled|penalty|rera/i.test(combinedText)
            ? "Regulatory / Legal"
            : "Market Update",
          segmentFocus:
            /commercial/i.test(combinedText)
              ? "Commercial"
              : /industrial|warehousing/i.test(combinedText)
              ? "Industrial"
              : /luxury/i.test(combinedText)
              ? "Luxury"
              : /affordable/i.test(combinedText)
              ? "Affordable"
              : /residential|housing/i.test(combinedText)
              ? "Residential"
              : "Unknown",
          investmentAmount: entities.importantAmounts?.[0] || "Unknown",
          location: doc.location,
          summary: headline,
          isRegulatoryOrLegal: /nclt|supreme court|high court|rera|penalty|protest|seals/i.test(
            combinedText
          ),
        });
      }
    }
  }

  for (const b of rawBuilders) {
    const canonicalBuilderName = resolveCanonicalBuilderName(b.builderName);
    if (!canonicalBuilderName || canonicalBuilderName === "Unknown") continue;
    const builderKey = buildBuilderKey(canonicalBuilderName);
    const existing = await buildersCol.findOne(
      { builderKey },
      { projection: { sourceArticleIds: 1, latestNewsDate: 1, masterVerificationLabel: 1 } }
    );
    const alreadyLinked = existing?.sourceArticleIds?.includes(doc.slug) ?? false;
    const isLaunch = /launch|debut/i.test(b.actionType);
    const isLand = /land|acquir/i.test(b.actionType);
    const isNewEntrant = /\b(enters|debut|maiden)\b/i.test(combinedText);
    const isResidential = b.segmentFocus === "Residential" || /\bresidential|housing\b/i.test(combinedText);
    const isCommercial = b.segmentFocus === "Commercial" || /\bcommercial|office\b/i.test(combinedText);
    const isIndustrial = b.segmentFocus === "Industrial" || /\bindustrial|warehousing\b/i.test(combinedText);
    const isLuxury = b.segmentFocus === "Luxury" || /\bluxury\b/i.test(combinedText);
    const isAffordable = b.segmentFocus === "Affordable" || /\baffordable\b/i.test(combinedText);
    const isDelayed = /\bstalled|delayed|protest|revive\b/i.test(combinedText);
    const isCompleted = /\bcompleted|delivered\b/i.test(combinedText);
    const isOngoing = !isDelayed && !isCompleted && candidateProjects.length > 0;
    const isNewerNews = !existing?.latestNewsDate || doc.dateKey >= existing.latestNewsDate;

    await buildersCol.updateOne(
      { builderKey },
      {
        $set: {
          builderName: canonicalBuilderName,
          ...(b.parentCompany && b.parentCompany !== "Unknown"
            ? { parentCompany: b.parentCompany }
            : {}),
          ...(b.headquarters && b.headquarters !== "Unknown"
            ? { headquarters: b.headquarters }
            : {}),
          ...(b.officialWebsite && b.officialWebsite !== "Unknown"
            ? { officialWebsite: b.officialWebsite }
            : {}),
          ...(isNewEntrant ? { isNewNcrEntrant: true } : {}),
          ...(isNewerNews
            ? { latestNewsHeadline: headline, latestNewsDate: doc.dateKey }
            : {}),
          lastVerifiedAt: nowIso,
          masterVerificationLabel: resolveMasterVerificationLabel(
            doc,
            Boolean(ai?.contradictionDetected),
            existing?.masterVerificationLabel
          ),
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: {
          activeLocations: b.location,
          sourceArticleIds: doc.slug,
          originalSourceUrls: doc.originalUrl,
          ...(linkedProjectKeysForBuilders.length
            ? { knownProjectKeys: { $each: linkedProjectKeysForBuilders } }
            : {}),
          ...(candidateProjects.length
            ? { projectNames: { $each: candidateProjects.map((p) => p.projectName) } }
            : {}),
          ...(linkedAuthorityKeys.length
            ? { relatedAuthorityKeys: { $each: linkedAuthorityKeys } }
            : {}),
          ...(linkedLandKeys.length
            ? { relatedLandKeys: { $each: linkedLandKeys } }
            : {}),
          ...(linkedInfraKeys.length
            ? { relatedInfraKeys: { $each: linkedInfraKeys } }
            : {}),
          ...(!alreadyLinked && isLand
            ? {
                landAcquisitions: {
                  title: headline,
                  location: b.location,
                  areaOrAmount:
                    combinedText.match(/\b[\d,]+(?:\.\d+)?\s?acres?\b/i)?.[0] ||
                    b.investmentAmount,
                  dateKey: doc.dateKey,
                  articleSlug: doc.slug,
                  originalUrl: doc.originalUrl,
                },
              }
            : {}),
          ...(!alreadyLinked && b.investmentAmount !== "Unknown"
            ? {
                investments: {
                  amount: b.investmentAmount,
                  context: b.actionType,
                  location: b.location,
                  dateKey: doc.dateKey,
                  articleSlug: doc.slug,
                  originalUrl: doc.originalUrl,
                },
              }
            : {}),
          ...(!alreadyLinked && b.isRegulatoryOrLegal
            ? {
                regulatoryAndLegalUpdates: {
                  summary: headline,
                  authority: authNames[0] || "Court / Regulatory",
                  dateKey: doc.dateKey,
                  articleSlug: doc.slug,
                  originalUrl: doc.originalUrl,
                },
              }
            : {}),
          ...(!alreadyLinked
            ? {
                activityHistory: {
                  ...histEntry,
                  status: b.actionType,
                  summary: (b.summary || headline).slice(0, 260),
                },
              }
            : {}),
        },
        ...(!alreadyLinked
          ? {
              $inc: {
                launchesCount: isLaunch ? 1 : 0,
                landAcquisitionsCount: isLand ? 1 : 0,
                residentialProjectsCount: isResidential ? 1 : 0,
                commercialProjectsCount: isCommercial ? 1 : 0,
                industrialProjectsCount: isIndustrial ? 1 : 0,
                luxuryProjectsCount: isLuxury ? 1 : 0,
                affordableProjectsCount: isAffordable ? 1 : 0,
                completedProjectsCount: isCompleted ? 1 : 0,
                ongoingProjectsCount: isOngoing ? 1 : 0,
                delayedProjectsCount: isDelayed ? 1 : 0,
              },
            }
          : {}),
        $setOnInsert: {
          builderKey,
          ...(!b.parentCompany || b.parentCompany === "Unknown"
            ? { parentCompany: "Unknown" }
            : {}),
          ...(!b.headquarters || b.headquarters === "Unknown"
            ? { headquarters: "Unknown" }
            : {}),
          ...(!b.officialWebsite || b.officialWebsite === "Unknown"
            ? { officialWebsite: "Unknown" }
            : {}),
          ...(!isNewEntrant ? { isNewNcrEntrant: false } : {}),
          ...(!isNewerNews
            ? { latestNewsHeadline: headline, latestNewsDate: doc.dateKey }
            : {}),
          ...(alreadyLinked
            ? {
                launchesCount: 0,
                landAcquisitionsCount: 0,
                residentialProjectsCount: 0,
                commercialProjectsCount: 0,
                industrialProjectsCount: 0,
                luxuryProjectsCount: 0,
                affordableProjectsCount: 0,
                completedProjectsCount: 0,
                ongoingProjectsCount: 0,
                delayedProjectsCount: 0,
              }
            : {}),
        },
      },
      { upsert: true }
    );
    buildersUpdated++;
  }

  // 6. MARKET INTELLIGENCE (strictly no fabricated numbers)
  const marketCol = db.collection<MarketIntelligenceDocument>(
    COLLECTIONS.MARKET_INTELLIGENCE
  );
  const rawMarket =
    ai?.extractedMarketSignals && ai.extractedMarketSignals.length > 0
      ? ai.extractedMarketSignals
      : intelCat === "Property Market & Prices" || intelCat === "Finance & Economy"
      ? [
          {
            location: doc.location,
            segment: intelCat,
            metricSummary: summary.slice(0, 220),
            priceOrRateFigure: entities.importantAmounts?.[0] || "Unknown",
            trendDirection: ai?.impactDirection ?? ("Neutral" as const),
          },
        ]
      : [];

  for (const mkt of rawMarket) {
    const marketKey = makeKey("mkt", `${doc.slug}:${mkt.segment}`);
    await marketCol.updateOne(
      { marketKey },
      {
        $set: {
          marketKey,
          location: mkt.location,
          segment: mkt.segment,
          metricSummary: mkt.metricSummary,
          priceOrRateFigure: mkt.priceOrRateFigure,
          trendDirection: mkt.trendDirection,
          confidenceLevel: confidence,
          publisher: doc.publisher,
          originalUrl: doc.originalUrl,
          dateKey: doc.dateKey,
          lastUpdatedAtIso: nowIso,
        },
        $addToSet: { sourceArticleIds: doc.slug },
      },
      { upsert: true }
    );
    marketUpdated++;
  }

  // 7. INTELLIGENCE EVENTS
  const eventsCol = db.collection<IntelligenceEventDocument>(
    COLLECTIONS.INTELLIGENCE_EVENTS
  );
  const eventKey = doc.eventCluster?.eventClusterId
    ? `evt-${doc.eventCluster.eventClusterId}`
    : makeKey("evt", doc.slug);

  const verifiedFacts =
    ai?.verifiedFacts && ai.verifiedFacts.length > 0
      ? ai.verifiedFacts
      : ai?.keyFactsAndFigures && ai.keyFactsAndFigures.length > 0
      ? ai.keyFactsAndFigures
      : isOfficialSource
      ? [headline]
      : [];

  const reportedClaims =
    ai?.reportedClaims && ai.reportedClaims.length > 0
      ? ai.reportedClaims
      : !isOfficialSource
      ? [`Reported by ${doc.publisher}: ${headline}`]
      : [];

  await eventsCol.updateOne(
    { eventKey },
    {
      $set: {
        eventKey,
        eventTitle: doc.eventCluster?.eventTitle || headline,
        ncrClassification: ncrClass,
        intelligenceCategory: intelCat,
        aiAnalysisSummary:
          ai?.detailedImpactAnalysis ||
          ai?.relevanceRationale ||
          `Tracked under ${intelCat} (${ncrClass}). Open linked source report for full primary details.`,
        contradictionDetected: Boolean(ai?.contradictionDetected),
        contradictionNotes: ai?.contradictionNotes ?? null,
        confidenceLevel: confidence,
        dateKey: doc.dateKey,
        lastUpdatedAtIso: nowIso,
      },
      $addToSet: {
        locations: { $each: doc.matchedLocations ?? [doc.location] },
        verifiedFacts: { $each: verifiedFacts },
        reportedClaims: { $each: reportedClaims },
        sourceArticleIds: doc.slug,
        publishers: doc.publisher,
      },
    },
    { upsert: true }
  );
  eventsUpdated++;

  return {
    projectsUpdated,
    buildersUpdated,
    authoritiesUpdated,
    landUpdated,
    infraUpdated,
    marketUpdated,
    eventsUpdated,
  };
}

export async function runIntelligenceDatabaseAudit(db: Db): Promise<{
  existingProjectsCount: number;
  existingBuildersCount: number;
  invalidOrArtifactProjects: { projectKey: string; projectName: string; reason: string }[];
  missingEvidenceProjects: { projectKey: string; projectName: string }[];
  conflictingProjects: { projectKey: string; projectName: string; note: string | null }[];
  manualVerificationRequired: { projectKey: string; projectName: string; status: string }[];
  duplicateNameCandidates: { normalizedName: string; projectKeys: string[] }[];
}> {
  const projects = await db
    .collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS)
    .find({}, { projection: { _id: 0 } })
    .toArray();
  const builders = await db
    .collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS)
    .find({}, { projection: { _id: 0 } })
    .toArray();

  const invalidOrArtifactProjects = projects
    .filter((p) => isInvalidArtifactProjectName(p.projectName))
    .map((p) => ({
      projectKey: p.projectKey,
      projectName: p.projectName,
      reason: /heritage walk/i.test(p.projectName)
        ? "Non-realty civic walk artifact"
        : "Generic sector/corridor label rather than project name",
    }));

  const missingEvidenceProjects = projects
    .filter((p) => !p.sourceArticleIds || p.sourceArticleIds.length === 0 || !(p.originalSourceUrls?.length))
    .map((p) => ({ projectKey: p.projectKey, projectName: p.projectName }));

  const conflictingProjects = projects
    .filter((p) => p.contradictionDetected)
    .map((p) => ({
      projectKey: p.projectKey,
      projectName: p.projectName,
      note: p.contradictionNotes,
    }));

  const manualVerificationRequired = projects
    .filter((p) => p.requiresManualVerification || p.confidenceLevel === "Low")
    .map((p) => ({
      projectKey: p.projectKey,
      projectName: p.projectName,
      status: p.status,
    }));

  const byNorm = new Map<string, string[]>();
  for (const p of projects) {
    const n = normalizeCanonicalName(p.projectName);
    if (!n) continue;
    const list = byNorm.get(n) ?? [];
    list.push(p.projectKey);
    byNorm.set(n, list);
  }
  const duplicateNameCandidates = Array.from(byNorm.entries())
    .filter(([, keys]) => keys.length > 1)
    .map(([normalizedName, projectKeys]) => ({ normalizedName, projectKeys }));

  return {
    existingProjectsCount: projects.length,
    existingBuildersCount: builders.length,
    invalidOrArtifactProjects,
    missingEvidenceProjects,
    conflictingProjects,
    manualVerificationRequired,
    duplicateNameCandidates,
  };
}

export async function backfillAllIntelligenceCollections(
  db: Db,
  options?: { pruneInvalidArtifacts?: boolean }
): Promise<{
  articlesSynced: number;
  prunedInvalidProjectArtifacts: number;
  audit: Awaited<ReturnType<typeof runIntelligenceDatabaseAudit>>;
  totals: {
    projects: number;
    builders: number;
    authorities: number;
    land: number;
    infrastructure: number;
    market: number;
    events: number;
  };
}> {
  await ensureNewsIndexes(db);

  let prunedInvalidProjectArtifacts = 0;
  if (options?.pruneInvalidArtifacts) {
    // Re-build canonical Project Master and Builder Master registries cleanly from the preserved news_articles store
    const [existingProj, existingBuilders] = await Promise.all([
      db
        .collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS)
        .find({}, { projection: { projectKey: 1, projectName: 1, developer: 1, location: 1, originalSourceUrls: 1 } })
        .toArray(),
      db
        .collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS)
        .find({}, { projection: { builderKey: 1, builderName: 1, originalSourceUrls: 1 } })
        .toArray(),
    ]);

    for (const ep of existingProj) {
      const canonical = buildProjectKey(ep.projectName, ep.developer || "Unknown", ep.location);
      if (
        isInvalidArtifactProjectName(ep.projectName) ||
        ep.projectKey !== canonical ||
        !ep.originalSourceUrls ||
        ep.originalSourceUrls.length === 0
      ) {
        await db
          .collection(COLLECTIONS.REAL_ESTATE_PROJECTS)
          .deleteOne({ projectKey: ep.projectKey });
        prunedInvalidProjectArtifacts++;
      }
    }

    for (const eb of existingBuilders) {
      const canonical = buildBuilderKey(eb.builderName);
      if (
        eb.builderKey !== canonical ||
        !eb.originalSourceUrls ||
        eb.originalSourceUrls.length === 0
      ) {
        await db
          .collection(COLLECTIONS.BUILDERS)
          .deleteOne({ builderKey: eb.builderKey });
      }
    }
  }

  const articlesCol = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
  const docs = await articlesCol
    .find({})
    .sort({ publishedAt: -1, collectedAt: -1 })
    .limit(250)
    .toArray();

  for (const doc of docs) {
    await syncArticleIntelligenceToCollections(db, doc);
  }

  const [projects, builders, authorities, land, infrastructure, market, events, audit] =
    await Promise.all([
      db.collection(COLLECTIONS.REAL_ESTATE_PROJECTS).countDocuments(),
      db.collection(COLLECTIONS.BUILDERS).countDocuments(),
      db.collection(COLLECTIONS.AUTHORITIES).countDocuments(),
      db.collection(COLLECTIONS.LAND_DEVELOPMENTS).countDocuments(),
      db.collection(COLLECTIONS.INFRASTRUCTURE_PROJECTS).countDocuments(),
      db.collection(COLLECTIONS.MARKET_INTELLIGENCE).countDocuments(),
      db.collection(COLLECTIONS.INTELLIGENCE_EVENTS).countDocuments(),
      runIntelligenceDatabaseAudit(db),
    ]);

  return {
    articlesSynced: docs.length,
    prunedInvalidProjectArtifacts,
    audit,
    totals: {
      projects,
      builders,
      authorities,
      land,
      infrastructure,
      market,
      events,
    },
  };
}

/**
 * Audits every stored project record for source evidence, RERA authority alignment,
 * lifecycle claim substantiation, and missing/Unknown fields.
 */
export async function auditAllProjectsEvidence(
  db: Db
): Promise<ProjectEvidenceAuditSummary> {
  const projects = await db
    .collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS)
    .find({}, { projection: { _id: 0 } })
    .toArray();

  const byVerificationLabel: Record<MasterVerificationLabel, number> = {
    "Officially Verified": 0,
    "Publisher Reported": 0,
    "AI Extracted - Pending Verification": 0,
    "Conflicting Information": 0,
  };

  let withVerifiedReraIds = 0;
  let withUnknownOrMissingInfo = 0;
  let missingReraCount = 0;
  let unknownStatusCount = 0;
  let unknownSectorCount = 0;
  let unknownPropertyTypeCount = 0;
  let unknownInvestmentCount = 0;
  let missingSourceUrlCount = 0;
  let uncorroboratedLifecycleFlags = 0;

  const flaggedProjects: ProjectEvidenceAuditRecord[] = [];
  const activeClaimStatuses = new Set([
    "Approved",
    "RERA Registered",
    "Launched",
    "Under Construction",
    "Completed",
  ]);

  for (const p of projects) {
    const label: MasterVerificationLabel = p.masterVerificationLabel
      ? p.masterVerificationLabel
      : p.contradictionDetected
      ? "Conflicting Information"
      : p.verificationStatus === "Verified"
      ? "Officially Verified"
      : p.verificationStatus === "Publisher Reported"
      ? "Publisher Reported"
      : "AI Extracted - Pending Verification";

    byVerificationLabel[label] = (byVerificationLabel[label] ?? 0) + 1;

    const reraNum = p.reraNumber && p.reraNumber !== "Unknown" ? p.reraNumber : "Unknown";
    const reraAuthority =
      reraNum !== "Unknown"
        ? resolveReraAuthorityFromId(reraNum)
        : p.approvingAuthority && p.approvingAuthority !== "Unknown"
        ? p.approvingAuthority
        : "Unknown";

    const hasVerifiedRera = reraNum !== "Unknown";
    if (hasVerifiedRera) withVerifiedReraIds++;
    else missingReraCount++;

    const flags: string[] = [];
    if (!p.originalSourceUrls || p.originalSourceUrls.length === 0) {
      missingSourceUrlCount++;
      flags.push("Missing source URL");
    }
    if (p.status === "Unknown") unknownStatusCount++;
    if (!p.sectorOrLocality || p.sectorOrLocality === "Unknown") unknownSectorCount++;
    if (!p.projectType || p.projectType === "Unknown") unknownPropertyTypeCount++;
    if (!p.estimatedInvestment || p.estimatedInvestment === "Unknown") unknownInvestmentCount++;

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

    // Verify lifecycle claim is backed by RERA ID or explicit history/development evidence
    if (activeClaimStatuses.has(p.status)) {
      const evidenceBlob = `${p.latestDevelopment ?? ""} ${(p.history ?? []).map((h) => h.summary).join(" ")}`.trim();
      if (p.status === "RERA Registered" && !hasVerifiedRera) {
        uncorroboratedLifecycleFlags++;
        flags.push("Marked RERA Registered without RERA number");
      } else if (!evidenceBlob && (!p.originalSourceUrls || p.originalSourceUrls.length === 0)) {
        uncorroboratedLifecycleFlags++;
        flags.push("Lifecycle status lacks supporting evidence text");
      }
    }

    if (flags.length > 0 || isInvalidArtifactProjectName(p.projectName)) {
      if (isInvalidArtifactProjectName(p.projectName)) {
        flags.push("Artifact or non-project heading");
      }
      flaggedProjects.push({
        projectKey: p.projectKey,
        projectName: p.projectName,
        developer: p.developer,
        builderKey: p.builderKey ?? null,
        location: p.location,
        sectorOrLocality: p.sectorOrLocality ?? "Unknown",
        propertyType: p.projectType,
        reraNumber: reraNum,
        reraAuthority,
        status: p.status,
        verificationLabel: label,
        officialProjectPageUrl: p.originalSourceUrls?.[0] ?? null,
        evidenceUrlsCount: p.originalSourceUrls?.length ?? 0,
        sourceDates: Array.from(
          new Set([
            ...(p.latestDevelopmentDate ? [p.latestDevelopmentDate] : []),
            ...(p.history ?? []).map((h) => h.dateKey).filter(Boolean),
          ])
        ),
        lastVerifiedAt: p.lastVerifiedAt ?? null,
        flags,
      });
    }
  }

  return {
    totalAudited: projects.length,
    byVerificationLabel,
    withVerifiedReraIds,
    withUnknownOrMissingInfo,
    missingReraCount,
    unknownStatusCount,
    unknownSectorCount,
    unknownPropertyTypeCount,
    unknownInvestmentCount,
    missingSourceUrlCount,
    uncorroboratedLifecycleFlags,
    flaggedProjects,
  };
}

/**
 * Audits builder canonical identities, alias duplicates, and project-builder foreign relationships.
 * Optionally repairs missing builderKey/knownProjectKeys links non-destructively.
 */
export async function auditAllBuildersMaster(
  db: Db,
  options?: { repairMissingLinks?: boolean }
): Promise<BuilderRelationshipAuditSummary> {
  const buildersCol = db.collection<BuilderIntelDocument>(COLLECTIONS.BUILDERS);
  const projectsCol = db.collection<RealEstateProjectDocument>(COLLECTIONS.REAL_ESTATE_PROJECTS);

  const [builders, projects] = await Promise.all([
    buildersCol.find({}, { projection: { _id: 0 } }).toArray(),
    projectsCol.find({}, { projection: { _id: 0 } }).toArray(),
  ]);

  const builderByKey = new Map(builders.map((b) => [b.builderKey, b]));
  const projectKeySet = new Set(projects.map((p) => p.projectKey));

  const normGroups = new Map<string, string[]>();
  for (const b of builders) {
    const norm = normalizeCanonicalName(resolveCanonicalBuilderName(b.builderName));
    const arr = normGroups.get(norm) ?? [];
    arr.push(b.builderName);
    normGroups.set(norm, arr);
  }

  const duplicateBuilderCandidates = Array.from(normGroups.entries())
    .filter(([, names]) => names.length > 1)
    .map(([normalizedKey, builderNames]) => ({ normalizedKey, builderNames }));

  const orphanProjectKeysInBuilders = builders
    .map((b) => ({
      builderName: b.builderName,
      orphanProjectKeys: (b.knownProjectKeys ?? []).filter((pk) => !projectKeySet.has(pk)),
    }))
    .filter((entry) => entry.orphanProjectKeys.length > 0);

  const projectsWithMissingBuilderRecord: {
    projectKey: string;
    projectName: string;
    developer: string;
  }[] = [];
  let orphanBuilderLinksFixed = 0;

  for (const p of projects) {
    if (!p.developer || p.developer === "Unknown") continue;
    const expectedBuilderKey = p.builderKey || buildBuilderKey(p.developer);
    const linkedBuilder = builderByKey.get(expectedBuilderKey);
    if (!linkedBuilder) {
      if (options?.repairMissingLinks) {
        const canonicalDev = resolveCanonicalBuilderName(p.developer);
        const targetKey = buildBuilderKey(canonicalDev);
        const nowIso = new Date().toISOString();
        await projectsCol.updateOne(
          { projectKey: p.projectKey },
          { $set: { builderKey: targetKey } }
        );
        await buildersCol.updateOne(
          { builderKey: targetKey },
          {
            $set: {
              builderName: canonicalDev,
              lastUpdatedAtIso: nowIso,
            },
            $addToSet: {
              activeLocations: p.location,
              knownProjectKeys: p.projectKey,
              projectNames: p.projectName,
              ...(p.originalSourceUrls?.length
                ? { originalSourceUrls: { $each: p.originalSourceUrls } }
                : {}),
              ...(p.sourceArticleIds?.length
                ? { sourceArticleIds: { $each: p.sourceArticleIds } }
                : {}),
            },
            $setOnInsert: {
              builderKey: targetKey,
              parentCompany: p.parentCompany ?? "Unknown",
              headquarters: "Unknown",
              officialWebsite: "Unknown",
              isNewNcrEntrant: false,
              launchesCount: 0,
              landAcquisitionsCount: 0,
              investments: [],
              activityHistory: [],
              masterVerificationLabel:
                p.masterVerificationLabel ?? "Publisher Reported",
              lastVerifiedAt: nowIso,
            },
          },
          { upsert: true }
        );
        orphanBuilderLinksFixed++;
      } else {
        projectsWithMissingBuilderRecord.push({
          projectKey: p.projectKey,
          projectName: p.projectName,
          developer: p.developer,
        });
      }
    } else if (
      options?.repairMissingLinks &&
      !(linkedBuilder.knownProjectKeys ?? []).includes(p.projectKey)
    ) {
      await buildersCol.updateOne(
        { builderKey: linkedBuilder.builderKey },
        {
          $addToSet: {
            knownProjectKeys: p.projectKey,
            projectNames: p.projectName,
            activeLocations: p.location,
          },
        }
      );
      orphanBuilderLinksFixed++;
    }
  }

  return {
    totalBuilders: builders.length,
    buildersWithVerifiedWebsite: builders.filter(
      (b) => b.officialWebsite && b.officialWebsite !== "Unknown"
    ).length,
    buildersWithLinkedProjects: builders.filter(
      (b) => (b.knownProjectKeys?.length ?? 0) > 0 || (b.projectNames?.length ?? 0) > 0
    ).length,
    orphanBuilderLinksFixed,
    duplicateBuilderCandidates,
    orphanProjectKeysInBuilders,
    projectsWithMissingBuilderRecord,
  };
}
