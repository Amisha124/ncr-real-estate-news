import {
  AnnouncementImplementationStatus,
  EventClusterInfo,
  ExtractedEntitiesInfo,
  GovernmentAnnouncementInfo,
  ImpactLabel,
  IntelligenceCategory,
  LanguageCode,
  NcrClassification,
  NcrLocation,
  NewsCategory,
  ProjectAssetType,
  ProjectLifecycleStatus,
} from "@/types/news";

export type NewsSourceType = "rss" | "api" | "official" | "publication";
export type CollectionMethod = "rss" | "html_notices" | "api" | "sitemap";

export interface SourceReliabilityMetadata {
  tier:
    | "Tier-1 Official"
    | "Tier-1 National"
    | "Industry Specialist"
    | "API Aggregator";
  score: number; // 1 to 10
  notes: string;
}

export interface NewsSourceConfig {
  sourceId: string;
  name: string;
  url: string;
  type: NewsSourceType;
  publisher: string;
  enabled: boolean;
  geographicCoverage: (NcrLocation | "All NCR" | "National Macro")[];
  defaultCategory: NewsCategory;
  categoriesCovered?: IntelligenceCategory[];
  collectionMethod?: CollectionMethod;
  reliability: SourceReliabilityMetadata;
  rateLimitMs: number;
  respectRobotsTxt: boolean;
  requiresEnvKey?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface NewsSourceDocument extends NewsSourceConfig {
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastFailedAt?: string | null;
  lastHttpStatus?: number | null;
  lastDurationMs?: number | null;
  lastParsedCount?: number;
  lastRelevantCount?: number;
  lastError: string | null;
  lastFetchedCount: number;
  totalCollectedCount: number;
  consecutiveFailures: number;
  createdAt: string;
  updatedAt: string;
}

export type AiProcessingStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed";

export type MarketImpactLevel = "High" | "Medium" | "Low";
export type ImpactDirection = "Positive" | "Negative" | "Neutral" | "Mixed";
export type ConfidenceLevel = "High" | "Medium" | "Low";
export type RealEstateRelevanceType = "Direct" | "Indirect" | "Macro-Economic";

export interface GeminiArticleAnalysis {
  englishHeadline: string;
  hindiHeadline: string;
  englishSummary: string;
  hindiSummary: string;
  category: NewsCategory;
  intelligenceCategory?: IntelligenceCategory;
  realEstateRelevance: RealEstateRelevanceType;
  relevanceRationale: string;
  affectedLocations: NcrLocation[];
  relatedEntities: string[];
  authorities?: string[];
  developers?: string[];
  projects?: string[];
  importantDates?: string[];
  importantAmounts?: string[];
  isGovernmentAnnouncement?: boolean;
  issuingAuthority?: string | null;
  announcementStatus?: AnnouncementImplementationStatus;
  affectedWho?: string | null;
  whatChanges?: string | null;
  effectiveDate?: string | null;
  verificationAssessment?:
    | "Confirmed Primary Source"
    | "Corroborated News Report"
    | "Single Publisher Report"
    | "Unverified Claim";
  impactExplanation?: string;
  ncrClassification?: NcrClassification;
  verifiedFacts?: string[];
  reportedClaims?: string[];
  contradictionDetected?: boolean;
  contradictionNotes?: string | null;
  extractedProjects?: {
    projectName: string;
    developer: string;
    parentCompany?: string;
    location: NcrLocation;
    sectorOrLocality?: string;
    district?: string;
    projectType: ProjectAssetType;
    tierCategory?: "Luxury" | "Premium" | "Affordable" | "Unknown";
    status: ProjectLifecycleStatus;
    description?: string;
    landArea?: string;
    totalUnits?: string;
    estimatedInvestment: string;
    reraNumber?: string;
    reraRegistrationDate?: string;
    launchDate?: string;
    expectedCompletionDate?: string;
    actualCompletionDate?: string;
    approvingAuthority?: string;
    evidenceNote: string;
  }[];
  extractedBuilders?: {
    builderName: string;
    parentCompany?: string;
    headquarters?: string;
    officialWebsite?: string;
    actionType: string;
    segmentFocus?: "Residential" | "Commercial" | "Industrial" | "Luxury" | "Affordable" | "Unknown";
    investmentAmount: string;
    location: NcrLocation;
    summary: string;
    isRegulatoryOrLegal?: boolean;
  }[];
  extractedLand?: {
    title: string;
    developmentType: string;
    authority: string;
    location: NcrLocation;
    areaOrPlots: string;
    amountOrReservePrice: string;
    status: string;
  }[];
  extractedInfrastructure?: {
    corridorName: string;
    infraType: string;
    locations: NcrLocation[];
    status: string;
    estimatedCost: string;
    authority: string;
  }[];
  extractedMarketSignals?: {
    location: NcrLocation;
    segment: string;
    metricSummary: string;
    priceOrRateFigure: string;
    trendDirection: ImpactDirection;
  }[];
  keywords: string[];
  marketImpact: MarketImpactLevel;
  impactScore: number; // 1.0 to 10.0
  impactDirection: ImpactDirection;
  detailedImpactAnalysis: string;
  shortTermImpact: string;
  longTermImpact: string;
  confidenceLevel: ConfidenceLevel;
  keyFactsAndFigures: string[];
}

export type CollectionOrigin = "live" | "historical_backfill";

export type VerificationStatus =
  | "Verified"
  | "Publisher Reported"
  | "Unverified"
  | "Source Unavailable";

export type ImageSourceType =
  | "rss_media"
  | "og_image"
  | "publisher_image"
  | "category_fallback";

export interface CollectedNewsDocument {
  slug: string;
  originalHeadline: string;
  originalUrl: string;
  canonicalUrl: string;
  contentHash: string;
  publisher: string;
  originalPublishedRaw: string | null;
  publishedAt: Date | null;
  publishedAtIso: string | null;
  publishedTimeAvailable: boolean;
  dateKey: string; // YYYY-MM-DD in Asia/Kolkata
  collectedAt: Date;
  collectedAtIso: string;
  collectionLagHours?: number | null;
  isBreaking?: boolean;
  location: NcrLocation;
  matchedLocations: NcrLocation[];
  category: NewsCategory;
  intelligenceCategory?: IntelligenceCategory;
  ncrClassification?: NcrClassification;
  verifiedFacts?: string[];
  reportedClaims?: string[];
  contradictionDetected?: boolean;
  contradictionNotes?: string | null;
  keywords: string[];
  originalDescription: string;
  governmentAnnouncement?: GovernmentAnnouncementInfo | null;
  entities?: ExtractedEntitiesInfo | null;
  eventCluster?: EventClusterInfo | null;
  imageUrl: string | null;
  imageSource: ImageSourceType;
  imageAttribution: string | null;
  verificationStatus: VerificationStatus;
  verificationNotes: string;
  urlHttpStatus: number | null;
  urlVerifiedAt: string | null;
  language: LanguageCode;
  sourceId: string;
  sourceName: string;
  isNcrRelevant?: boolean;
  collectionOrigin?: CollectionOrigin;
  historicalMethod?: string | null;
  backfillRange?: { startDate: string; endDate: string } | null;
  impactLabel: ImpactLabel;
  relevanceScore: number;
  aiStatus: AiProcessingStatus;
  aiModel: string | null;
  aiProcessedAt: Date | null;
  aiProcessedAtIso: string | null;
  aiAttempts: number;
  aiLastError: string | null;
  aiProcessingLockAt: Date | null;
  aiAnalysis: GeminiArticleAnalysis | null;
}

export interface SourceRunSummary {
  sourceId: string;
  sourceName: string;
  type: NewsSourceType;
  status: "success" | "skipped" | "failed";
  parsed: number;
  relevant: number;
  inserted: number;
  duplicates: number;
  durationMs: number;
  error: string | null;
}

export interface CollectionRunDocument {
  runId: string;
  triggeredBy: "manual" | "api";
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  status: "completed" | "partial" | "failed";
  sourcesAttempted: number;
  sourcesSucceeded: number;
  sourcesFailed: number;
  itemsParsed: number;
  itemsRelevant: number;
  itemsInserted: number;
  duplicatesSkipped: number;
  sourceResults: SourceRunSummary[];
}

export interface BackfillSourceSummary {
  sourceId: string;
  sourceName: string;
  method: string;
  status: "success" | "no_data" | "skipped_robots" | "skipped_unconfigured" | "failed";
  candidatesInspected: number;
  relevant: number;
  inserted: number;
  duplicates: number;
  durationMs: number;
  note: string | null;
}

export interface HistoricalBackfillRunDocument {
  runId: string;
  triggeredBy: "manual" | "api";
  startDate: string;
  endDate: string;
  keywords: string | null;
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  status: "completed" | "partial" | "no_data" | "failed";
  sourcesAttempted: number;
  sourcesWithResults: number;
  candidatesInspected: number;
  itemsRelevant: number;
  itemsInserted: number;
  duplicatesSkipped: number;
  sourceResults: BackfillSourceSummary[];
}

export interface AiProcessingRunDocument {
  runId: string;
  model: string;
  triggeredBy: "manual" | "api";
  startedAt: Date;
  completedAt: Date;
  durationMs: number;
  dateKey: string; // IST date for daily cap tracking
  status: "completed" | "partial" | "quota_stopped" | "failed";
  attempted: number;
  succeeded: number;
  failed: number;
  skippedDueToQuota: boolean;
  processedSlugs: string[];
  errors: { slug: string; message: string }[];
}

export type TelegramNotificationType =
  | "ncr_news_alert"
  | "high_impact_alert"
  | "manual_digest"
  | "daily_digest";

export type ReportPeriodType = "daily" | "weekly" | "monthly";

export interface ReportSectionItem {
  headline: string;
  hindiHeadline: string;
  location: NcrLocation;
  publisher: string;
  dateKey: string;
  slug: string;
  originalUrl: string;
  statusBadge?: string;
  detail: string;
  hindiDetail: string;
}

export interface IntelligenceReportDocument {
  reportId: string;
  period: ReportPeriodType;
  dateKey: string; // Anchor dateKey (e.g. latest IST date)
  windowStartDate: string;
  windowEndDate: string;
  titleEn: string;
  titleHi: string;
  executiveSummaryEn: string;
  executiveSummaryHi: string;
  totalArticlesAnalyzed: number;
  aiCompletedCount: number;
  govAnnouncementsCount: number;
  locationBreakdown: { location: NcrLocation; count: number }[];
  categoryBreakdown: { category: IntelligenceCategory; count: number }[];
  sections: {
    governmentAnnouncements: ReportSectionItem[];
    newProjects: ReportSectionItem[];
    infrastructure: ReportSectionItem[];
    policyAndRera: ReportSectionItem[];
    marketDevelopments: ReportSectionItem[];
  };
  risksAndOpportunitiesEn: string[];
  risksAndOpportunitiesHi: string[];
  caveatEn: string;
  caveatHi: string;
  generatedAtIso: string;
}
export type TelegramNotificationStatus =
  | "pending"
  | "sent"
  | "failed"
  | "skipped_unconfigured";

export type TelegramSubscriberStatus = "active" | "unsubscribed" | "blocked";

export interface TelegramSubscriberDocument {
  chatId: string;
  chatType: string;
  status: TelegramSubscriberStatus;
  subscribedAt: Date;
  subscribedAtIso: string;
  unsubscribedAt: Date | null;
  unsubscribedAtIso: string | null;
  lastDeliveryAt: Date | null;
  lastDeliveryAtIso: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  deliveryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TelegramNotificationDocument {
  notificationId: string;
  chatId: string;
  articleSlug: string;
  contentHash: string;
  canonicalUrl: string;
  headline: string;
  location: NcrLocation;
  category: NewsCategory;
  impactScore: number;
  marketImpact: MarketImpactLevel;
  impactDirection: ImpactDirection;
  originalUrl: string;
  notificationType: TelegramNotificationType;
  status: TelegramNotificationStatus;
  attempts?: number;
  maxAttempts?: number;
  nextRetryAt?: Date | null;
  lockedAt?: Date | null;
  aiEnriched?: boolean;
  telegramMessageId: number | null;
  error: string | null;
  createdAt: Date;
  createdAtIso: string;
  updatedAt?: Date;
}

export interface IntelligenceHistoryEntry {
  dateKey: string;
  status: string;
  summary: string;
  sourceArticleSlug: string;
  publisher: string;
  originalUrl: string;
  recordedAtIso: string;
}

export type MasterVerificationLabel =
  | "Officially Verified"
  | "Publisher Reported"
  | "AI Extracted - Pending Verification"
  | "Conflicting Information";

export interface RealEstateProjectDocument {
  projectKey: string;
  projectName: string;
  aliases?: string[];
  developer: string;
  builderKey?: string | null;
  parentCompany?: string;
  location: NcrLocation;
  city?: NcrLocation;
  sectorOrLocality?: string;
  district?: string;
  matchedLocations: NcrLocation[];
  projectType: ProjectAssetType;
  segmentCategory?: "Residential" | "Commercial" | "Industrial" | "Mixed-Use" | "Unknown";
  tierCategory?: "Luxury" | "Premium" | "Affordable" | "Unknown";
  description?: string;
  landArea?: string;
  totalUnits?: string;
  estimatedInvestment: string;
  reraNumber?: string;
  reraRegistrationDate?: string;
  reraStatus?: "Registered" | "Pending" | "Not Sourced / Unknown";
  launchDate?: string;
  expectedCompletionDate?: string;
  actualCompletionDate?: string;
  status: ProjectLifecycleStatus;
  approvingAuthority?: string;
  latestDevelopment?: string;
  latestDevelopmentDate?: string;
  lastVerifiedAt?: string;
  verificationStatus?: VerificationStatus | "Requires Verification";
  masterVerificationLabel?: MasterVerificationLabel;
  confidenceLevel: ConfidenceLevel;
  contradictionDetected: boolean;
  contradictionNotes: string | null;
  requiresManualVerification?: boolean;
  auditFlagReason?: string | null;
  originalSourceUrls?: string[];
  publishers?: string[];
  sourceArticleIds: string[];
  imageUrl?: string | null;
  imageSource?: "official_builder" | "linked_article" | "category_fallback";
  imageAttribution?: string | null;
  fallbackImageUrl?: string;
  history: IntelligenceHistoryEntry[];
  firstSeenAtIso: string;
  lastUpdatedAtIso: string;
}

export interface BuilderIntelDocument {
  builderKey: string;
  builderName: string;
  parentCompany?: string;
  headquarters?: string;
  officialWebsite?: string;
  activeLocations: NcrLocation[];
  knownProjectKeys?: string[];
  projectNames: string[];
  residentialProjectsCount?: number;
  commercialProjectsCount?: number;
  industrialProjectsCount?: number;
  luxuryProjectsCount?: number;
  affordableProjectsCount?: number;
  completedProjectsCount?: number;
  ongoingProjectsCount?: number;
  delayedProjectsCount?: number;
  isNewNcrEntrant?: boolean;
  landAcquisitions?: {
    title: string;
    location: string;
    areaOrAmount: string;
    dateKey: string;
    articleSlug: string;
    originalUrl: string;
  }[];
  investments: {
    amount: string;
    context: string;
    location?: string;
    dateKey: string;
    articleSlug: string;
    originalUrl?: string;
  }[];
  regulatoryAndLegalUpdates?: {
    summary: string;
    authority: string;
    dateKey: string;
    articleSlug: string;
    originalUrl: string;
  }[];
  relatedAuthorityKeys?: string[];
  relatedLandKeys?: string[];
  relatedInfraKeys?: string[];
  latestNewsHeadline?: string;
  latestNewsDate?: string;
  originalSourceUrls?: string[];
  launchesCount: number;
  landAcquisitionsCount: number;
  sourceArticleIds: string[];
  activityHistory: IntelligenceHistoryEntry[];
  masterVerificationLabel?: MasterVerificationLabel;
  lastVerifiedAt?: string;
  lastUpdatedAtIso: string;
}

export interface AuthorityIntelDocument {
  authorityKey: string;
  authorityName: string;
  jurisdictionLocations: NcrLocation[];
  announcementsCount: number;
  latestStatus: AnnouncementImplementationStatus;
  sourceArticleIds: string[];
  announcementsHistory: {
    title: string;
    dateKey: string;
    status: AnnouncementImplementationStatus;
    effectiveDate: string | null;
    articleSlug: string;
    originalUrl: string;
    publisher: string;
  }[];
  lastUpdatedAtIso: string;
}

export interface LandDevelopmentDocument {
  landKey: string;
  title: string;
  developmentType: string;
  authority: string;
  location: NcrLocation;
  areaOrPlots: string;
  amountOrReservePrice: string;
  status: string;
  sourceArticleIds: string[];
  history: IntelligenceHistoryEntry[];
  lastUpdatedAtIso: string;
}

export interface InfrastructureProjectDocument {
  infraKey: string;
  corridorName: string;
  infraType: string;
  locations: NcrLocation[];
  status: string;
  estimatedCost: string;
  authority: string;
  sourceArticleIds: string[];
  milestonesHistory: IntelligenceHistoryEntry[];
  lastUpdatedAtIso: string;
}

export interface MarketIntelligenceDocument {
  marketKey: string;
  location: NcrLocation;
  segment: string;
  metricSummary: string;
  priceOrRateFigure: string;
  trendDirection: ImpactDirection;
  confidenceLevel: ConfidenceLevel;
  sourceArticleIds: string[];
  publisher: string;
  originalUrl: string;
  dateKey: string;
  lastUpdatedAtIso: string;
}

export interface IntelligenceEventDocument {
  eventKey: string;
  eventTitle: string;
  ncrClassification: NcrClassification;
  intelligenceCategory: IntelligenceCategory;
  locations: NcrLocation[];
  verifiedFacts: string[];
  reportedClaims: string[];
  aiAnalysisSummary: string;
  contradictionDetected: boolean;
  contradictionNotes: string | null;
  confidenceLevel: ConfidenceLevel;
  sourceArticleIds: string[];
  publishers: string[];
  dateKey: string;
  lastUpdatedAtIso: string;
}

export interface PipelineLockDocument {
  lockId: string;
  ownerRunId: string;
  lockedAt: Date;
  lockedUntil: Date;
}

export interface PipelineRunDocument {
  runId: string;
  triggeredBy: "manual" | "api";
  startedAt: Date;
  completedAt: Date | null;
  durationMs: number;
  status: "running" | "completed" | "partial" | "failed";
  currentStage?: string;
  errorMessage?: string | null;
  collection: {
    status: string;
    sourcesSucceeded: number;
    sourcesFailed: number;
    itemsInserted: number;
    duplicatesSkipped: number;
  };
  ai: {
    status: string;
    model: string;
    attempted: number;
    succeeded: number;
    failed: number;
    skippedDueToQuota: boolean;
  };
  telegram: {
    configured: boolean;
    activeSubscribers?: number;
    eligible: number;
    queued?: number;
    sent: number;
    pending?: number;
    failed: number;
    duplicatesSkipped: number;
  };
}

export interface TelegramStatusSummary {
  botConfigured: boolean;
  chatConfigured: boolean;
  channelConfigured?: boolean;
  webhookSecretConfigured: boolean;
  connected: boolean;
  botUsername: string | null;
  stats: {
    totalSubscribers: number;
    activeSubscribers: number;
    totalSent: number;
    totalPending: number;
    totalFailed: number;
    totalSkipped: number;
    totalDuplicateSkipped: number;
    eligibleHighImpact: number;
    pendingHighImpact: number;
  };
  recentNotifications: {
    notificationId: string;
    articleSlug: string;
    headline: string;
    location: NcrLocation;
    category: NewsCategory;
    impactScore: number;
    impactDirection: ImpactDirection;
    status: TelegramNotificationStatus;
    createdAtIso: string;
  }[];
}

export interface DiscoveryCheckpointDocument {
  checkpointKey: string;
  mode: "builder_sitemap" | "publication_rss" | "all";
  totalCandidates: number;
  pageSize: number;
  lastCompletedPage: number;
  completedPages: number[];
  hasMore: boolean;
  status: "in_progress" | "completed";
  cumulativeStats: {
    processed: number;
    inserted: number;
    updated: number;
    duplicates: number;
    rejected: number;
    failed: number;
  };
  startedAtIso: string;
  updatedAtIso: string;
}

export interface ProjectEvidenceAuditRecord {
  projectKey: string;
  projectName: string;
  developer: string;
  builderKey: string | null;
  location: NcrLocation;
  sectorOrLocality: string;
  propertyType: ProjectAssetType;
  reraNumber: string;
  reraAuthority: string;
  status: ProjectLifecycleStatus;
  verificationLabel: MasterVerificationLabel;
  officialProjectPageUrl: string | null;
  evidenceUrlsCount: number;
  sourceDates: string[];
  lastVerifiedAt: string | null;
  flags: string[];
}

export interface ProjectEvidenceAuditSummary {
  totalAudited: number;
  byVerificationLabel: Record<MasterVerificationLabel, number>;
  withVerifiedReraIds: number;
  withUnknownOrMissingInfo: number;
  missingReraCount: number;
  unknownStatusCount: number;
  unknownSectorCount: number;
  unknownPropertyTypeCount: number;
  unknownInvestmentCount: number;
  missingSourceUrlCount: number;
  uncorroboratedLifecycleFlags: number;
  flaggedProjects: ProjectEvidenceAuditRecord[];
}

export interface BuilderRelationshipAuditSummary {
  totalBuilders: number;
  buildersWithVerifiedWebsite: number;
  buildersWithLinkedProjects: number;
  orphanBuilderLinksFixed: number;
  duplicateBuilderCandidates: { normalizedKey: string; builderNames: string[] }[];
  orphanProjectKeysInBuilders: { builderName: string; orphanProjectKeys: string[] }[];
  projectsWithMissingBuilderRecord: { projectKey: string; projectName: string; developer: string }[];
}

export interface TelegramDigestRunDocument {
  digestId: string;
  digestDateKey: string; // YYYY-MM-DD in Asia/Kolkata
  timezone: "Asia/Kolkata";
  scheduledIstTime: "21:00";
  windowStartIso: string;
  windowEndIso: string;
  status:
    | "sent"
    | "skipped_already_sent"
    | "skipped_outside_window"
    | "skipped_disabled"
    | "failed"
    | "dry_run";
  articlesConsidered: number;
  articlesIncluded: number;
  alreadyCoveredExcluded: number;
  noNewNewsFallback: boolean;
  includedContentHashes: string[];
  categoriesIncluded: string[];
  locationsIncluded: string[];
  recipients: number;
  sentCount: number;
  failedCount: number;
  error: string | null;
  executedAt: Date;
  executedAtIso: string;
}



