export const NCR_LOCATIONS = [
  "Delhi",
  "Gurugram",
  "Noida",
  "Greater Noida",
  "Ghaziabad",
  "Faridabad",
  "Sohna",
  "Manesar",
  "Jewar",
  "Yamuna Expressway",
  "Bhiwadi",
  "Dharuhera",
] as const;

export type NcrLocation = (typeof NCR_LOCATIONS)[number];

export type NcrClassification = "Direct NCR News" | "NCR Impact News";

export type ProjectLifecycleStatus =
  | "Proposed"
  | "Land Acquired"
  | "Approval Pending"
  | "Approved"
  | "RERA Registered"
  | "Launched"
  | "Under Construction"
  | "Completed"
  | "Delayed"
  | "Cancelled"
  | "Unknown";

export type ProjectAssetType =
  | "Residential"
  | "Commercial"
  | "Industrial"
  | "Luxury"
  | "Affordable"
  | "Mixed-Use"
  | "Township"
  | "Unknown";

export const NEWS_CATEGORIES = [
  "Top Developments",
  "High-Impact News",
  "Government Announcements",
  "Infrastructure Updates",
  "Market Developments",
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export const INTELLIGENCE_CATEGORIES = [
  "Government & Policy",
  "RERA & Legal",
  "Infrastructure & Transport",
  "New Projects & Launches",
  "Land & Urban Development",
  "Builders & Developers",
  "Property Market & Prices",
  "Finance & Economy",
  "Industrial & Logistics",
  "Authority & Civic Updates",
] as const;

export type IntelligenceCategory = (typeof INTELLIGENCE_CATEGORIES)[number];

export type AnnouncementImplementationStatus =
  | "Officially Announced"
  | "Approved"
  | "Proposed"
  | "Under Consideration"
  | "Implementation Underway"
  | "Completed"
  | "Reported";

export interface GovernmentAnnouncementInfo {
  isGovernmentAnnouncement: boolean;
  issuingAuthority: string | null;
  announcementTitle: string | null;
  actualAnnouncementDate: string | null;
  affectedWho: string | null;
  whatChanges: string | null;
  effectiveDate: string | null;
  implementationStatus: AnnouncementImplementationStatus;
}

export interface ExtractedEntitiesInfo {
  authorities: string[];
  developers: string[];
  projects: string[];
  importantDates: string[];
  importantAmounts: string[];
}

export interface EventClusterInfo {
  eventClusterId: string | null;
  eventTitle: string | null;
  relatedArticleSlugs: string[];
  relatedPublishersCount: number;
  canonicalArticleSlug?: string | null;
  canonicalPublisher?: string | null;
  isSyndicatedSecondary?: boolean;
  matchConfidence?: "Exact" | "Syndicated" | "Related" | null;
  similarityScore?: number | null;
  clusterImageUrl?: string | null;
  clusterImagePublisher?: string | null;
}

export type ImpactLabel =
  | "High Impact"
  | "Policy Shift"
  | "Infrastructure Boost"
  | "Positive Growth"
  | "Market Watch";

export type LanguageCode = "en" | "hi";

export type ThemeMode = "light" | "dark";

export type FontSizeOption = "sm" | "md" | "lg" | "xl";

export type FontFamilyOption =
  | "inter"
  | "roboto"
  | "noto-sans"
  | "noto-sans-devanagari";

export type LineSpacingOption = "standard" | "comfortable" | "relaxed";

export type ReadingModeOption = "compact" | "comfortable";

export interface LocalizedArticleText {
  headline: string;
  shortDescription: string;
  summary: string;
  body: string[];
  aiAnalysis: {
    executiveTakeaway: string;
    priceImpactOutlook: string;
    affectedSegments: string[];
    actionableInsight: string;
    shortTermImpact?: string;
    longTermImpact?: string;
    keyFactsAndFigures?: string[];
    relatedEntities?: string[];
  };
}

export interface NewsArticle {
  id: string;
  slug: string;
  publisher: string;
  originalSourceDomain: string;
  originalUrl: string;
  originalLanguage: LanguageCode;
  publishedAt: string | null; // ISO string or null if missing
  publishedTimeAvailable?: boolean;
  collectedAt?: string | null;
  collectionLagHours?: number | null;
  displayTimeIst?: string;
  dateKey: string; // YYYY-MM-DD
  location: NcrLocation;
  matchedLocations?: NcrLocation[];
  category: NewsCategory;
  intelligenceCategory?: IntelligenceCategory;
  impactLabel: ImpactLabel;
  impactScore: number; // e.g., 9.1
  readTimeMinutes: number;
  imageUrl: string;
  fallbackImageUrl?: string;
  imageAttribution?: string | null;
  imageSource?: "rss_media" | "og_image" | "publisher_image" | "category_fallback";
  imageAlt: string;
  verificationStatus?:
    | "Verified"
    | "Publisher Reported"
    | "Unverified"
    | "Source Unavailable";
  verificationNotes?: string;
  isBreaking?: boolean;
  isFeatured?: boolean;
  isHighImpact?: boolean;
  isLiveCollected?: boolean;
  collectionOrigin?: "live" | "historical_backfill";
  historicalMethod?: string | null;
  isAiPending?: boolean;
  aiStatus?: "pending" | "processing" | "completed" | "failed" | "demo";
  aiModel?: string | null;
  aiProcessedAt?: string | null;
  marketImpact?: "High" | "Medium" | "Low";
  impactDirection?: "Positive" | "Negative" | "Neutral" | "Mixed";
  confidenceLevel?: "High" | "Medium" | "Low";
  realEstateRelevance?: "Direct" | "Indirect" | "Macro-Economic";
  ncrClassification?: NcrClassification;
  verifiedFacts?: string[];
  reportedClaims?: string[];
  contradictionDetected?: boolean;
  contradictionNotes?: string | null;
  impactExplanation?: string | null;
  governmentAnnouncement?: GovernmentAnnouncementInfo | null;
  entities?: ExtractedEntitiesInfo | null;
  eventCluster?: EventClusterInfo | null;
  sourceId?: string;
  tags: string[];
  translations: Record<LanguageCode, LocalizedArticleText>;
}

export interface ReadingPreferences {
  theme: ThemeMode;
  language: LanguageCode;
  fontSize: FontSizeOption;
  fontFamily: FontFamilyOption;
  lineSpacing: LineSpacingOption;
  readingMode: ReadingModeOption;
  preferDistractionFree: boolean;
}

export interface AiReportDigest {
  id: string;
  title: string;
  corridor: string;
  location: NcrLocation;
  impactRating: "High" | "Moderate-High" | "Transformative";
  horizon: string;
  confidence: string;
  summary: string;
  keySignals: string[];
  updatedDate: string;
}
