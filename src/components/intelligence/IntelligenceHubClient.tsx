"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  Building,
  Building2,
  CheckCircle2,
  Compass,
  FileCheck2,
  History,
  Landmark,
  Layers,
  MapPin,
  Route,
  TrendingUp,
} from "lucide-react";
import { fetchWithTimeout, isAbortLikeError } from "@/lib/fetchWithTimeout";
import {
  ApiErrorBanner,
  ProjectCardSkeleton,
} from "@/components/ui/SectionSkeletons";
import {
  AuthorityIntelDocument,
  BuilderIntelDocument,
  BuilderRelationshipAuditSummary,
  DiscoveryCheckpointDocument,
  InfrastructureProjectDocument,
  IntelligenceEventDocument,
  LandDevelopmentDocument,
  MarketIntelligenceDocument,
  MasterVerificationLabel,
  ProjectEvidenceAuditSummary,
  RealEstateProjectDocument,
} from "@/types/collector";
import type { MasterCoverageStats } from "@/lib/intelligence/queries";
import {
  NCR_LOCATIONS,
  NcrClassification,
  NcrLocation,
  NewsArticle,
  ProjectLifecycleStatus,
} from "@/types/news";
import { NewsThumbnail } from "@/components/news/NewsThumbnail";
import { getCategoryFallbackImage } from "@/lib/news/media";

type HubTab =
  | "projects"
  | "builders"
  | "location"
  | "authorities"
  | "infrastructure"
  | "land"
  | "market"
  | "impact";

type ProjectQuickView =
  | "All Projects"
  | "Upcoming Projects"
  | "Newly Announced"
  | "RERA Registered"
  | "Under Construction"
  | "Completed"
  | "Delayed"
  | "Cancelled"
  | "Unknown Status";

type BuilderQuickView =
  | "All Builders"
  | "Most Active Builders"
  | "New NCR Entrants"
  | "Builders with Upcoming Projects"
  | "Builders with Commercial Projects"
  | "Builders with Residential Projects"
  | "Builders with Industrial Projects";

interface IntelligenceHubClientProps {
  connected: boolean;
  projects: RealEstateProjectDocument[];
  builders: BuilderIntelDocument[];
  authorities: AuthorityIntelDocument[];
  landDevelopments: LandDevelopmentDocument[];
  infrastructure: InfrastructureProjectDocument[];
  marketIntelligence: MarketIntelligenceDocument[];
  events: IntelligenceEventDocument[];
  recentArticles?: NewsArticle[];
  coverage?: MasterCoverageStats;
  evidenceAudit?: ProjectEvidenceAuditSummary | null;
  builderAudit?: BuilderRelationshipAuditSummary | null;
  checkpoints?: DiscoveryCheckpointDocument[];
}

function getEffectiveVerificationLabel(p: RealEstateProjectDocument): MasterVerificationLabel {
  if (p.masterVerificationLabel) return p.masterVerificationLabel;
  if (p.contradictionDetected) return "Conflicting Information";
  if (p.verificationStatus === "Verified") return "Officially Verified";
  if (p.verificationStatus === "Publisher Reported") return "Publisher Reported";
  return "AI Extracted - Pending Verification";
}

function VerificationBadge({ label }: { label: MasterVerificationLabel }) {
  const styles: Record<MasterVerificationLabel, string> = {
    "Officially Verified":
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/60",
    "Publisher Reported":
      "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-700/60",
    "AI Extracted - Pending Verification":
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/60",
    "Conflicting Information":
      "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-700/60",
  };
  return (
    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${styles[label]}`}>
      {label}
    </span>
  );
}

export function IntelligenceHubClient({
  connected: initialConnected,
  projects: initialProjects,
  builders: initialBuilders,
  authorities: initialAuthorities,
  landDevelopments: initialLandDevelopments,
  infrastructure: initialInfrastructure,
  marketIntelligence: initialMarketIntelligence,
  events: initialEvents,
  recentArticles: initialRecentArticles = [],
  coverage: initialCoverage,
  evidenceAudit,
  builderAudit,
  checkpoints = [],
}: IntelligenceHubClientProps) {
  const [connected, setConnected] = useState(initialConnected);
  const [projects, setProjects] = useState(initialProjects);
  const [builders, setBuilders] = useState(initialBuilders);
  const [authorities, setAuthorities] = useState(initialAuthorities);
  const [landDevelopments, setLandDevelopments] = useState(initialLandDevelopments);
  const [infrastructure, setInfrastructure] = useState(initialInfrastructure);
  const [marketIntelligence, setMarketIntelligence] = useState(initialMarketIntelligence);
  const [events, setEvents] = useState(initialEvents);
  const [recentArticles, setRecentArticles] = useState(initialRecentArticles);
  const [coverage, setCoverage] = useState(initialCoverage);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const refreshHub = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetchWithTimeout("/api/intelligence", {
        cache: "no-store",
        timeoutMs: 12000,
        signal: controller.signal,
      });
      const json = (await res.json()) as IntelligenceHubClientProps;
      setConnected(Boolean(json.connected));
      if (Array.isArray(json.projects)) setProjects(json.projects);
      if (Array.isArray(json.builders)) setBuilders(json.builders);
      if (Array.isArray(json.authorities)) setAuthorities(json.authorities);
      if (Array.isArray(json.landDevelopments)) setLandDevelopments(json.landDevelopments);
      if (Array.isArray(json.infrastructure)) setInfrastructure(json.infrastructure);
      if (Array.isArray(json.marketIntelligence)) setMarketIntelligence(json.marketIntelligence);
      if (Array.isArray(json.events)) setEvents(json.events);
      if (Array.isArray(json.recentArticles)) setRecentArticles(json.recentArticles);
      if (json.coverage) setCoverage(json.coverage);
    } catch (err) {
      if (isAbortLikeError(err)) return;
      setRefreshError(
        err instanceof Error
          ? err.message
          : "Unable to load Intelligence Hub records right now."
      );
    } finally {
      if (abortRef.current === controller) {
        setIsRefreshing(false);
      }
    }
  }, []);

  const [activeTab, setActiveTab] = useState<HubTab>("projects");
  const [impactFilter, setImpactFilter] = useState<"All" | NcrClassification>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Project Master Filters
  const [projectView, setProjectView] = useState<ProjectQuickView>("All Projects");
  const [cityFilter, setCityFilter] = useState<string>("All");
  const [sectorFilter, setSectorFilter] = useState("");
  const [builderFilter, setBuilderFilter] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [reraFilter, setReraFilter] = useState<string>("All");
  const [verificationFilter, setVerificationFilter] = useState<string>("All");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [visibleProjectsCount, setVisibleProjectsCount] = useState(40);

  // Builder Master Filters
  const [builderView, setBuilderView] = useState<BuilderQuickView>("All Builders");

  // Location Intelligence Focus
  const [selectedLocCity, setSelectedLocCity] = useState<NcrLocation>("Gurugram");

  const q = searchQuery.trim().toLowerCase();

  const tabs: { id: HubTab; label: string; count: number; icon: typeof Building2 }[] = [
    { id: "projects", label: "Projects Tracker", count: projects.length, icon: Building2 },
    { id: "builders", label: "Builder Tracker", count: builders.length, icon: Building },
    { id: "location", label: "Location Intelligence", count: NCR_LOCATIONS.length, icon: MapPin },
    { id: "authorities", label: "Authority Tracker", count: authorities.length, icon: Landmark },
    { id: "infrastructure", label: "Infrastructure Tracker", count: infrastructure.length, icon: Route },
    { id: "land", label: "Land Intelligence", count: landDevelopments.length, icon: Layers },
    { id: "market", label: "Market Intelligence", count: marketIntelligence.length, icon: TrendingUp },
    { id: "impact", label: "NCR Impact Analysis", count: events.length, icon: Compass },
  ];

  const filteredProjects = useMemo(() => {
    const upcomingStatuses = new Set<ProjectLifecycleStatus>([
      "Proposed",
      "Land Acquired",
      "Approval Pending",
      "Approved",
    ]);

    return projects.filter((p) => {
      if (projectView === "Upcoming Projects" && !upcomingStatuses.has(p.status)) {
        return false;
      }
      if (
        projectView === "Newly Announced" &&
        p.status !== "Proposed" &&
        p.status !== "Launched"
      ) {
        return false;
      }
      if (
        projectView === "RERA Registered" &&
        p.status !== "RERA Registered" &&
        p.reraStatus !== "Registered"
      ) {
        return false;
      }
      if (
        projectView === "Under Construction" &&
        p.status !== "Under Construction"
      ) {
        return false;
      }
      if (projectView === "Completed" && p.status !== "Completed") return false;
      if (projectView === "Delayed" && p.status !== "Delayed") return false;
      if (projectView === "Cancelled" && p.status !== "Cancelled") return false;
      if (projectView === "Unknown Status" && p.status !== "Unknown") return false;

      if (
        cityFilter !== "All" &&
        p.location !== cityFilter &&
        !(p.matchedLocations ?? []).includes(cityFilter as NcrLocation)
      ) {
        return false;
      }
      if (
        sectorFilter.trim() &&
        !(p.sectorOrLocality ?? "").toLowerCase().includes(sectorFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        builderFilter.trim() &&
        !p.developer.toLowerCase().includes(builderFilter.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        propertyTypeFilter !== "All" &&
        p.projectType !== propertyTypeFilter &&
        p.segmentCategory !== propertyTypeFilter
      ) {
        return false;
      }
      if (statusFilter !== "All" && p.status !== statusFilter) return false;
      if (
        reraFilter !== "All" &&
        (p.reraStatus ?? "Not Sourced / Unknown") !== reraFilter
      ) {
        return false;
      }
      if (
        verificationFilter !== "All" &&
        getEffectiveVerificationLabel(p) !== verificationFilter
      ) {
        return false;
      }
      if (startDate && (p.latestDevelopmentDate ?? "") < startDate) return false;
      if (endDate && (p.latestDevelopmentDate ?? "9999-12-31") > endDate) {
        return false;
      }
      if (q) {
        const hay = `${p.projectName} ${p.developer} ${p.location} ${p.sectorOrLocality ?? ""} ${p.latestDevelopment ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    projects,
    projectView,
    cityFilter,
    sectorFilter,
    builderFilter,
    propertyTypeFilter,
    statusFilter,
    reraFilter,
    verificationFilter,
    startDate,
    endDate,
    q,
  ]);

  const filteredBuilders = useMemo(() => {
    const list = builders.filter((b) => {
      if (cityFilter !== "All" && !b.activeLocations.includes(cityFilter as NcrLocation)) {
        return false;
      }
      if (builderView === "New NCR Entrants" && !b.isNewNcrEntrant) {
        return false;
      }
      if (builderView === "Builders with Upcoming Projects") {
        const hasUpcoming = projects.some(
          (p) =>
            (p.builderKey === b.builderKey || p.developer === b.builderName) &&
            ["Proposed", "Land Acquired", "Approval Pending", "Approved"].includes(p.status)
        );
        if (!hasUpcoming) return false;
      }
      if (
        builderView === "Builders with Commercial Projects" &&
        (b.commercialProjectsCount ?? 0) === 0
      ) {
        return false;
      }
      if (
        builderView === "Builders with Residential Projects" &&
        (b.residentialProjectsCount ?? 0) === 0
      ) {
        return false;
      }
      if (
        builderView === "Builders with Industrial Projects" &&
        (b.industrialProjectsCount ?? 0) === 0
      ) {
        return false;
      }
      if (q) {
        const hay = `${b.builderName} ${b.parentCompany ?? ""} ${b.projectNames.join(" ")} ${b.activeLocations.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (builderView === "Most Active Builders") {
      return [...list].sort(
        (a, b) => b.sourceArticleIds.length - a.sourceArticleIds.length
      );
    }
    return list;
  }, [builders, builderView, cityFilter, projects, q]);

  const locationBundle = useMemo(() => {
    const locProjects = projects.filter(
      (p) =>
        p.location === selectedLocCity ||
        (p.matchedLocations ?? []).includes(selectedLocCity)
    );
    const locBuilders = builders.filter((b) =>
      b.activeLocations.includes(selectedLocCity)
    );
    const locLand = landDevelopments.filter((l) => l.location === selectedLocCity);
    const locInfra = infrastructure.filter((i) =>
      i.locations.includes(selectedLocCity)
    );
    const locAuth = authorities.filter((a) =>
      a.jurisdictionLocations.includes(selectedLocCity)
    );
    const locMarket = marketIntelligence.filter(
      (m) => m.location === selectedLocCity
    );
    const locNews = recentArticles.filter(
      (a) =>
        a.location === selectedLocCity ||
        (a.matchedLocations ?? []).includes(selectedLocCity)
    );
    return {
      locProjects,
      locBuilders,
      locLand,
      locInfra,
      locAuth,
      locMarket,
      locNews,
    };
  }, [
    selectedLocCity,
    projects,
    builders,
    landDevelopments,
    infrastructure,
    authorities,
    marketIntelligence,
    recentArticles,
  ]);

  const directCount = events.filter((e) => e.ncrClassification === "Direct NCR News").length;
  const macroImpactCount = events.filter((e) => e.ncrClassification === "NCR Impact News").length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Unified Market Insights Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-4 py-2 rounded-xl bg-[#003B3B] text-[#F4D58D] text-xs font-bold">
          Market Trackers (Projects, Builders, Land &amp; Infra)
        </span>
        <Link
          href="/ai-reports"
          className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[#E5AD45] transition-colors"
        >
          AI Briefings &amp; Reports
        </Link>
      </div>

      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E5AD45]/35 bg-gradient-to-r from-[#003B3B] to-[#002828] text-[#FFFDF7] p-5 sm:p-7 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E5AD45]/20 text-[#F4D58D] text-xs font-bold">
              <BrainCircuit className="w-3.5 h-3.5" />
              <span>Project Master &amp; Builder Master Registry • Delhi NCR</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              NCR Market Insights &amp; Intelligence Hub
            </h1>
            <p className="text-xs sm:text-sm text-[#DDE8E6] leading-relaxed">
              Canonical tracking of NCR projects, builders, regulatory authorities, land
              deals, infrastructure corridors, market movements, and Direct vs. Macro
              NCR Impact analysis. Missing values remain explicitly Unknown.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search project, builder, city, locality..."
              className="px-3.5 py-2 rounded-xl bg-[#002222]/90 border border-[#E5AD45]/35 text-xs text-[#FFFDF7] placeholder:text-[#9CB8B4] focus:outline-none focus:ring-2 focus:ring-[#E5AD45]"
            />
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#F4D58D]">
              <span>Direct NCR: {directCount}</span>
              <span>•</span>
              <span>Macro Impact: {macroImpactCount}</span>
            </div>
          </div>
        </div>

        {/* 8 Intelligence Hub Tabs */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E5AD45]/25">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "bg-[#E5AD45] text-[#002B2B]"
                    : "bg-[#002B2B]/80 text-[#E4ECEA] border border-[#E5AD45]/20 hover:border-[#E5AD45]/60"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                    active ? "bg-[#002B2B] text-[#F4D58D]" : "bg-white/10 text-[#F4D58D]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {(!connected || refreshError) && (
        <ApiErrorBanner
          title={connected ? "Intelligence refresh failed" : "Database connection unavailable"}
          message={
            refreshError ??
            "Unable to load live master project and builder records. Check database connectivity and retry."
          }
          retrying={isRefreshing}
          onRetry={() => void refreshHub()}
        />
      )}

      {isRefreshing && (
        <div
          aria-busy="true"
          aria-label="Loading Intelligence Hub project cards"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <ProjectCardSkeleton key={idx} />
          ))}
        </div>
      )}

      {coverage && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-primary)]">
              NCR Registry Coverage &amp; Source Verification Breakdown
            </h2>
            <span className="text-[11px] font-semibold text-[var(--text-muted)]">
              {coverage.totalProjects} Projects • {coverage.totalBuilders} Builders •{" "}
              {coverage.reraRegisteredProjects} Verified RERA IDs •{" "}
              {coverage.withUnknownOrMissingInfo} With Unknown/Partial Fields
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {(
              [
                "Officially Verified",
                "Publisher Reported",
                "AI Extracted - Pending Verification",
                "Conflicting Information",
              ] as MasterVerificationLabel[]
            ).map((label) => (
              <div
                key={label}
                className="rounded-lg bg-[var(--bg-surface-alt)] px-3 py-2 flex items-center justify-between gap-2"
              >
                <VerificationBadge label={label} />
                <span className="font-bold text-[var(--text-primary)]">
                  {coverage.byVerificationLabel[label] ?? 0}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[11px]">
            <div className="rounded-lg bg-[var(--bg-page)]/60 p-2.5 border border-[var(--border-subtle)] space-y-1.5">
              <div className="font-bold text-[var(--text-secondary)] uppercase">
                City Coverage (12 NCR Zones)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {coverage.byCity.map((c) => (
                  <button
                    key={c.city}
                    type="button"
                    onClick={() => {
                      setActiveTab("projects");
                      setCityFilter(c.city);
                    }}
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors ${
                      c.projects > 0
                        ? "bg-[#E6F0EE] text-[#003B3B] border-[#003B3B]/20 dark:bg-[#064949] dark:text-[#F4D58D]"
                        : "bg-transparent text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {c.city}: {c.projects}P / {c.builders}B
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                {coverage.honestGapNote}
              </p>
            </div>

            <div className="rounded-lg bg-[var(--bg-page)]/60 p-2.5 border border-[var(--border-subtle)] space-y-1.5">
              <div className="font-bold text-[var(--text-secondary)] uppercase">
                Property Types &amp; Top Builders
              </div>
              <div className="flex flex-wrap gap-1.5">
                {coverage.byPropertyType.map((pt) => (
                  <span
                    key={pt.propertyType}
                    className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-semibold"
                  >
                    {pt.propertyType}: {pt.count}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {coverage.byBuilder.slice(0, 10).map((b) => (
                  <span
                    key={b.builderName}
                    className="px-2 py-0.5 rounded bg-[#003B3B]/10 dark:bg-[#E5AD45]/15 text-[var(--text-primary)] font-semibold"
                  >
                    {b.builderName}: {b.projects}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {(evidenceAudit || builderAudit || checkpoints.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 text-[11px]">
              {evidenceAudit && (
                <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2.5 space-y-1">
                  <div className="font-bold text-[var(--text-primary)] uppercase text-[10px]">
                    Project Evidence Quality
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Verified RERA IDs: <strong>{evidenceAudit.withVerifiedReraIds}</strong> •
                    Missing RERA: <strong>{evidenceAudit.missingReraCount}</strong> •
                    Unknown Status: <strong>{evidenceAudit.unknownStatusCount}</strong> •
                    Unknown Sector: <strong>{evidenceAudit.unknownSectorCount}</strong>
                  </div>
                </div>
              )}

              {builderAudit && (
                <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2.5 space-y-1">
                  <div className="font-bold text-[var(--text-primary)] uppercase text-[10px]">
                    Builder Relationship Integrity
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Linked Builders: <strong>{builderAudit.buildersWithLinkedProjects}</strong>/{builderAudit.totalBuilders} •
                    Official Sites: <strong>{builderAudit.buildersWithVerifiedWebsite}</strong> •
                    Alias Duplicates: <strong>{builderAudit.duplicateBuilderCandidates.length}</strong>
                  </div>
                </div>
              )}

              {checkpoints.length > 0 && (
                <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2.5 space-y-1">
                  <div className="font-bold text-[var(--text-primary)] uppercase text-[10px]">
                    Paginated Discovery Checkpoints ({checkpoints.length})
                  </div>
                  <div className="text-[var(--text-secondary)] truncate">
                    {checkpoints.slice(0, 2).map((cp) => (
                      <span key={cp.checkpointKey} className="mr-2">
                        {cp.mode}: p{cp.completedPages.length}/
                        {cp.totalCandidates > 0
                          ? Math.ceil(cp.totalCandidates / (cp.pageSize || 12))
                          : 0}{" "}
                        ({cp.cumulativeStats.inserted} ins, {cp.cumulativeStats.duplicates} dup)
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 1. PROJECT MASTER TRACKER */}
      {activeTab === "projects" && (
        <section className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "All Projects",
                  "Upcoming Projects",
                  "Newly Announced",
                  "RERA Registered",
                  "Under Construction",
                  "Completed",
                  "Delayed",
                  "Cancelled",
                  "Unknown Status",
                ] as ProjectQuickView[]
              ).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setProjectView(view)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    projectView === view
                      ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                      : "bg-[var(--bg-page)]/60 text-[var(--text-secondary)] border-[var(--border-subtle)]"
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-9 gap-2 text-xs">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter projects by city"
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="All">All Cities</option>
                {NCR_LOCATIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Sector / Locality"
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />

              <input
                type="text"
                placeholder="Builder name"
                value={builderFilter}
                onChange={(e) => setBuilderFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />

              <select
                value={propertyTypeFilter}
                onChange={(e) => setPropertyTypeFilter(e.target.value)}
                aria-label="Filter projects by property type"
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="All">All Types</option>
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Industrial">Industrial</option>
                <option value="Luxury">Luxury</option>
                <option value="Affordable">Affordable</option>
                <option value="Township">Township</option>
                <option value="Mixed-Use">Mixed-Use</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter projects by lifecycle status"
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="All">All Statuses</option>
                <option value="Proposed">Proposed</option>
                <option value="Land Acquired">Land Acquired</option>
                <option value="Approval Pending">Approval Pending</option>
                <option value="Approved">Approved</option>
                <option value="RERA Registered">RERA Registered</option>
                <option value="Launched">Launched</option>
                <option value="Under Construction">Under Construction</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Unknown">Unknown</option>
              </select>

              <select
                value={reraFilter}
                onChange={(e) => setReraFilter(e.target.value)}
                aria-label="Filter by RERA status"
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="All">All RERA Status</option>
                <option value="Registered">RERA Registered</option>
                <option value="Pending">Pending</option>
                <option value="Not Sourced / Unknown">Not Sourced / Unknown</option>
              </select>

              <select
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
                aria-label="Filter by verification label"
                className="px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              >
                <option value="All">All Verification Labels</option>
                <option value="Officially Verified">Officially Verified</option>
                <option value="Publisher Reported">Publisher Reported</option>
                <option value="AI Extracted - Pending Verification">AI Extracted - Pending Verification</option>
                <option value="Conflicting Information">Conflicting Information</option>
              </select>

              <input
                type="date"
                aria-label="Project start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
              <input
                type="date"
                aria-label="Project end date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
              />
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <EmptyTrackerNotice label="No real estate projects match the selected filters." />
          ) : (
            <div className="space-y-4">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                Showing {Math.min(visibleProjectsCount, filteredProjects.length)} of{" "}
                {filteredProjects.length} matching projects
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredProjects.slice(0, visibleProjectsCount).map((proj) => {
                  const fallbackImg =
                    proj.fallbackImageUrl ??
                    getCategoryFallbackImage(
                      proj.city || proj.location,
                      proj.segmentCategory === "Commercial" ||
                        proj.segmentCategory === "Industrial"
                        ? "Market Developments"
                        : "Top Developments",
                      `${proj.projectName} ${proj.projectType} ${proj.sectorOrLocality ?? ""} residential housing`
                    );
                  const activeImg = proj.imageUrl || fallbackImg;
                  const thumbSource =
                    proj.imageSource && proj.imageSource !== "category_fallback"
                      ? proj.imageSource === "official_builder"
                        ? "publisher_image"
                        : "og_image"
                      : "category_fallback";

                  return (
                <article
                  key={proj.projectKey}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
                >
                  <div className="relative w-full aspect-[16/9] bg-[#002B2B] overflow-hidden">
                    <NewsThumbnail
                      src={activeImg}
                      fallbackSrc={fallbackImg}
                      imageSource={thumbSource}
                      alt={`${proj.projectName} — ${proj.developer} (${proj.city || proj.location})`}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/75 to-transparent pointer-events-none" />
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 text-slate-100 text-[11px] font-semibold">
                        <MapPin className="w-3 h-3 text-[#E5AD45]" />
                        {proj.city || proj.location}
                      </span>
                    </div>
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full border border-[#E5AD45]/50 bg-[#003B3B]/95 text-[#F4D58D] text-[11px] font-bold">
                      {proj.status}
                    </span>
                    {proj.imageAttribution && thumbSource !== "category_fallback" && (
                      <span className="absolute bottom-2 left-2.5 text-[10px] font-medium text-slate-200 truncate max-w-[72%]">
                        {proj.imageAttribution}
                      </span>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E6F0EE] text-[#003B3B] dark:bg-[#064949] dark:text-[#F4D58D] text-[11px] font-bold">
                        <MapPin className="w-3 h-3" />
                        {proj.city || proj.location}
                        {proj.sectorOrLocality && proj.sectorOrLocality !== "Unknown"
                          ? ` • ${proj.sectorOrLocality}`
                          : ""}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-[var(--border-subtle)] text-[10px] font-semibold text-[var(--text-secondary)]">
                        {proj.projectType}
                        {proj.tierCategory && proj.tierCategory !== "Unknown"
                          ? ` (${proj.tierCategory})`
                          : ""}
                      </span>
                      <VerificationBadge label={getEffectiveVerificationLabel(proj)} />
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {proj.projectName}
                    </h2>
                    <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-[var(--text-secondary)]">
                      <div>
                        <strong>Developer:</strong> {proj.developer}
                      </div>
                      <div>
                        <strong>Parent:</strong> {proj.parentCompany ?? "Unknown"}
                      </div>
                      <div>
                        <strong>District:</strong> {proj.district ?? "Unknown"}
                      </div>
                      <div>
                        <strong>Est. Investment:</strong> {proj.estimatedInvestment}
                      </div>
                      <div>
                        <strong>Land Area:</strong> {proj.landArea ?? "Unknown"}
                      </div>
                      <div>
                        <strong>Total Units:</strong> {proj.totalUnits ?? "Unknown"}
                      </div>
                      <div>
                        <strong>RERA No.:</strong> {proj.reraNumber ?? "Unknown"} (
                        {proj.reraStatus ?? "Not Sourced / Unknown"})
                      </div>
                      <div>
                        <strong>Authority:</strong> {proj.approvingAuthority ?? "Unknown"}
                      </div>
                    </div>
                  </div>

                  {proj.latestDevelopment && (
                    <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-page)]/60 rounded-lg p-2.5 border border-[var(--border-subtle)]">
                      <strong>Latest ({proj.latestDevelopmentDate || "Dated"}):</strong>{" "}
                      {proj.latestDevelopment}
                    </p>
                  )}

                  {proj.contradictionDetected && proj.contradictionNotes && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{proj.contradictionNotes}</span>
                    </div>
                  )}

                  {proj.history && proj.history.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--text-muted)]">
                        <History className="w-3 h-3" />
                        <span>Timeline ({proj.history.length} events)</span>
                      </div>
                      {proj.history.slice(-3).reverse().map((h, idx) => (
                        <div key={idx} className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between gap-2">
                          {h.sourceArticleSlug.startsWith("official-sitemap-") ? (
                            <a
                              href={h.originalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline truncate"
                            >
                              {h.dateKey} [{h.status}] • {h.summary}
                            </a>
                          ) : (
                            <Link
                              href={`/article/${h.sourceArticleSlug}`}
                              className="hover:underline truncate"
                            >
                              {h.dateKey} [{h.status}] • {h.summary}
                            </Link>
                          )}
                          <a
                            href={h.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#003B3B] dark:text-[#E5AD45] font-semibold shrink-0"
                          >
                            {h.publisher} ↗
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <FileCheck2 className="w-3 h-3" />
                      {getEffectiveVerificationLabel(proj)} • Conf: {proj.confidenceLevel}
                    </span>
                    {proj.sourceArticleIds[0]?.startsWith("official-sitemap-") &&
                    proj.originalSourceUrls?.[0] ? (
                      <a
                        href={proj.originalSourceUrls[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                      >
                        <span>Official Builder Page</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    ) : proj.sourceArticleIds[0] ? (
                      <Link
                        href={`/article/${proj.sourceArticleIds[0]}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                      >
                        <span>Full Article &amp; Sources ({proj.sourceArticleIds.length})</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    ) : null}
                  </div>
                  </div>
                </article>
                  );
                })}
              </div>
              {visibleProjectsCount < filteredProjects.length && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleProjectsCount((prev) => prev + 40)}
                    className="px-4 py-2 rounded-xl border border-[#003B3B] bg-[#003B3B] text-[#F4D58D] text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    Show 40 more projects ({filteredProjects.length - visibleProjectsCount} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 2. BUILDER MASTER TRACKER */}
      {activeTab === "builders" && (
        <section className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "All Builders",
                  "Most Active Builders",
                  "New NCR Entrants",
                  "Builders with Upcoming Projects",
                  "Builders with Commercial Projects",
                  "Builders with Residential Projects",
                  "Builders with Industrial Projects",
                ] as BuilderQuickView[]
              ).map((view) => (
                <button
                  key={view}
                  type="button"
                  onClick={() => setBuilderView(view)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                    builderView === view
                      ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                      : "bg-[var(--bg-page)]/60 text-[var(--text-secondary)] border-[var(--border-subtle)]"
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter builders by city"
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              <option value="All">All NCR Cities</option>
              {NCR_LOCATIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {filteredBuilders.length === 0 ? (
            <EmptyTrackerNotice label="No NCR builders match the selected filter." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBuilders.map((b) => (
                <article
                  key={b.builderKey}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {b.builderName}
                      </h2>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Parent: {b.parentCompany ?? "Unknown"} • HQ:{" "}
                        {b.headquarters ?? "Unknown"}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {b.masterVerificationLabel && (
                        <VerificationBadge label={b.masterVerificationLabel} />
                      )}
                      {b.isNewNcrEntrant && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 text-[10px] font-bold">
                          New NCR Entrant
                        </span>
                      )}
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#003B3B] text-[#F4D58D]">
                        {b.sourceArticleIds.length} Sources
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Residential</div>
                      <div className="font-bold text-[var(--text-primary)]">{b.residentialProjectsCount ?? 0}</div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Commercial</div>
                      <div className="font-bold text-[var(--text-primary)]">{b.commercialProjectsCount ?? 0}</div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Land Deals</div>
                      <div className="font-bold text-[var(--text-primary)]">{b.landAcquisitionsCount}</div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface-alt)] p-2">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Delayed</div>
                      <div className="font-bold text-rose-700 dark:text-rose-300">{b.delayedProjectsCount ?? 0}</div>
                    </div>
                  </div>

                  <div className="text-xs text-[var(--text-secondary)] space-y-1">
                    <div>
                      <strong>Active Locations:</strong> {b.activeLocations.join(", ")}
                    </div>
                    <div>
                      <strong>Tracked Projects:</strong>{" "}
                      {b.projectNames.length > 0 ? b.projectNames.join(", ") : "Unknown"}
                    </div>
                    {b.investments.length > 0 && (
                      <div>
                        <strong>Announced Investments:</strong>{" "}
                        {b.investments.map((inv) => `${inv.amount} (${inv.context})`).join("; ")}
                      </div>
                    )}
                    {b.regulatoryAndLegalUpdates && b.regulatoryAndLegalUpdates.length > 0 && (
                      <div className="text-amber-800 dark:text-amber-300">
                        <strong>Regulatory / Legal:</strong>{" "}
                        {b.regulatoryAndLegalUpdates[b.regulatoryAndLegalUpdates.length - 1].summary}
                      </div>
                    )}
                  </div>

                  {b.activityHistory.length > 0 && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 text-[11px]">
                      {b.activityHistory.slice(-3).reverse().map((h, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                          {h.sourceArticleSlug.startsWith("official-sitemap-") ? (
                            <a
                              href={h.originalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:underline truncate"
                            >
                              {h.dateKey} [{h.status}] • {h.summary}
                            </a>
                          ) : (
                            <Link
                              href={`/article/${h.sourceArticleSlug}`}
                              className="hover:underline truncate"
                            >
                              {h.dateKey} [{h.status}] • {h.summary}
                            </Link>
                          )}
                          <a
                            href={h.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#003B3B] dark:text-[#E5AD45] font-semibold shrink-0"
                          >
                            {h.publisher} ↗
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. LOCATION INTELLIGENCE VIEW */}
      {activeTab === "location" && (
        <section className="space-y-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-wrap gap-1.5">
            {NCR_LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setSelectedLocCity(loc)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  selectedLocCity === loc
                    ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                    : "bg-[var(--bg-page)]/60 text-[var(--text-secondary)] border-[var(--border-subtle)]"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
            {[
              { label: "Projects", val: locationBundle.locProjects.length },
              { label: "Builders", val: locationBundle.locBuilders.length },
              { label: "Land Deals", val: locationBundle.locLand.length },
              { label: "Infrastructure", val: locationBundle.locInfra.length },
              { label: "Authorities", val: locationBundle.locAuth.length },
              { label: "Market Intel", val: locationBundle.locMarket.length },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
              >
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  {s.label}
                </div>
                <div className="text-lg font-bold text-[#003B3B] dark:text-[#F4D58D]">
                  {s.val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Projects &amp; Builders in {selectedLocCity}
              </h3>
              {locationBundle.locProjects.length === 0 &&
              locationBundle.locBuilders.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No projects or builders mapped to {selectedLocCity} yet.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {locationBundle.locProjects.map((p) => (
                    <li key={p.projectKey} className="border-b border-[var(--border-subtle)]/60 pb-1.5">
                      <span className="font-bold">{p.projectName}</span> • {p.developer} ({p.status})
                    </li>
                  ))}
                  {locationBundle.locBuilders.map((b) => (
                    <li key={b.builderKey} className="text-[var(--text-secondary)]">
                      Developer: <strong>{b.builderName}</strong> ({b.sourceArticleIds.length} updates)
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Infra, Land, &amp; Authorities in {selectedLocCity}
              </h3>
              {locationBundle.locInfra.length === 0 &&
              locationBundle.locLand.length === 0 &&
              locationBundle.locAuth.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No corridor/authority updates tracked for {selectedLocCity} yet.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {locationBundle.locInfra.slice(0, 4).map((inf) => (
                    <li key={inf.infraKey}>
                      <span className="font-semibold">[{inf.infraType}]</span> {inf.corridorName}
                    </li>
                  ))}
                  {locationBundle.locLand.slice(0, 3).map((l) => (
                    <li key={l.landKey}>
                      <span className="font-semibold">[Land]</span> {l.title}
                    </li>
                  ))}
                  {locationBundle.locAuth.slice(0, 3).map((a) => (
                    <li key={a.authorityKey} className="text-[var(--text-secondary)]">
                      Authority: <strong>{a.authorityName}</strong> ({a.announcementsCount} updates)
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Latest Supporting News — {selectedLocCity}
            </h3>
            {locationBundle.locNews.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No recent articles stored for {selectedLocCity}.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {locationBundle.locNews.slice(0, 6).map((a) => (
                  <li key={a.slug} className="flex items-center justify-between gap-2">
                    <Link href={`/article/${a.slug}`} className="font-medium hover:underline truncate">
                      {a.dateKey} • {a.translations.en.headline}
                    </Link>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {a.publisher}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* 4. AUTHORITY TRACKER */}
      {activeTab === "authorities" && (
        <section className="space-y-4">
          {authorities.filter((a) => !q || `${a.authorityName} ${a.jurisdictionLocations.join(" ")}`.toLowerCase().includes(q)).length === 0 ? (
            <EmptyTrackerNotice label="No regulatory/authority announcements recorded yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {authorities
                .filter((a) => !q || `${a.authorityName} ${a.jurisdictionLocations.join(" ")}`.toLowerCase().includes(q))
                .map((auth) => (
                  <article
                    key={auth.authorityKey}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {auth.authorityName}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#003B3B] text-[#F4D58D]">
                        {auth.announcementsCount} Announcements
                      </span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      <strong>Jurisdiction:</strong>{" "}
                      {auth.jurisdictionLocations.join(", ")} |{" "}
                      <strong>Latest Status:</strong> {auth.latestStatus}
                    </div>
                    <ul className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)] text-xs">
                      {auth.announcementsHistory.slice(-3).reverse().map((item, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-2">
                          <Link
                            href={`/article/${item.articleSlug}`}
                            className="font-medium text-[var(--text-primary)] hover:underline line-clamp-1"
                          >
                            {item.dateKey} • {item.title}
                          </Link>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-alt)] text-[var(--text-secondary)] shrink-0">
                            {item.status}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {/* 5. INFRASTRUCTURE TRACKER */}
      {activeTab === "infrastructure" && (
        <section className="space-y-4">
          {infrastructure.filter((i) => !q || `${i.corridorName} ${i.locations.join(" ")} ${i.infraType}`.toLowerCase().includes(q)).length === 0 ? (
            <EmptyTrackerNotice label="No metro, expressway, airport, or corridor updates extracted yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {infrastructure
                .filter((i) => !q || `${i.corridorName} ${i.locations.join(" ")} ${i.infraType}`.toLowerCase().includes(q))
                .map((inf) => (
                  <article
                    key={inf.infraKey}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200 font-bold">
                        {inf.infraType}
                      </span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Status: {inf.status}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {inf.corridorName}
                    </h2>
                    <div className="text-xs text-[var(--text-secondary)]">
                      <strong>Corridors:</strong> {inf.locations.join(", ")} |{" "}
                      <strong>Est. Cost:</strong> {inf.estimatedCost} |{" "}
                      <strong>Authority:</strong> {inf.authority}
                    </div>
                    {inf.sourceArticleIds[0] && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
                        <span className="text-[var(--text-muted)]">
                          {inf.sourceArticleIds.length} report(s)
                        </span>
                        <Link
                          href={`/article/${inf.sourceArticleIds[0]}`}
                          className="font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline inline-flex items-center gap-1"
                        >
                          <span>View Corridor Update</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    )}
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {/* 6. LAND INTELLIGENCE */}
      {activeTab === "land" && (
        <section className="space-y-4">
          {landDevelopments.filter((l) => !q || `${l.title} ${l.location} ${l.authority}`.toLowerCase().includes(q)).length === 0 ? (
            <EmptyTrackerNotice label="No land acquisition, auction, allotment, or zoning records extracted yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {landDevelopments
                .filter((l) => !q || `${l.title} ${l.location} ${l.authority}`.toLowerCase().includes(q))
                .map((land) => (
                  <article
                    key={land.landKey}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 font-bold">
                        {land.developmentType}
                      </span>
                      <span className="text-[var(--text-secondary)] font-semibold">
                        {land.location}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-[var(--text-primary)] leading-snug">
                      {land.title}
                    </h2>
                    <div className="text-xs text-[var(--text-secondary)]">
                      <strong>Authority:</strong> {land.authority} |{" "}
                      <strong>Area/Plots:</strong> {land.areaOrPlots} |{" "}
                      <strong>Price/Reserve:</strong> {land.amountOrReservePrice}
                    </div>
                    {land.sourceArticleIds[0] && (
                      <Link
                        href={`/article/${land.sourceArticleIds[0]}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                      >
                        <span>Read Source Notice</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {/* 7. MARKET INTELLIGENCE */}
      {activeTab === "market" && (
        <section className="space-y-4">
          {marketIntelligence.filter((m) => !q || `${m.location} ${m.segment} ${m.metricSummary}`.toLowerCase().includes(q)).length === 0 ? (
            <EmptyTrackerNotice label="No verified numeric pricing, rental, or finance metrics recorded yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {marketIntelligence
                .filter((m) => !q || `${m.location} ${m.segment} ${m.metricSummary}`.toLowerCase().includes(q))
                .map((mkt) => (
                  <article
                    key={mkt.marketKey}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#003B3B] dark:text-[#F4D58D]">
                        {mkt.location} • {mkt.segment}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-alt)] font-semibold text-[var(--text-primary)]">
                        {mkt.trendDirection} • {mkt.confidenceLevel} Conf.
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                      {mkt.metricSummary}
                    </p>
                    <div className="text-xs text-[var(--text-secondary)]">
                      <strong>Stated Figure:</strong> {mkt.priceOrRateFigure}
                    </div>
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>
                        {mkt.publisher} • {mkt.dateKey}
                      </span>
                      {mkt.sourceArticleIds[0] && (
                        <Link
                          href={`/article/${mkt.sourceArticleIds[0]}`}
                          className="font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                        >
                          Source Brief →
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {/* 8. NCR IMPACT ANALYSIS */}
      {activeTab === "impact" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["All", "Direct NCR News", "NCR Impact News"] as const).map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setImpactFilter(cls)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  impactFilter === cls
                    ? "bg-[#003B3B] text-[#F4D58D] border-[#003B3B]"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {events
              .filter(
                (e) =>
                  (impactFilter === "All" || e.ncrClassification === impactFilter) &&
                  (!q || `${e.eventTitle} ${e.locations.join(" ")}`.toLowerCase().includes(q))
              )
              .map((ev) => (
                <article
                  key={ev.eventKey}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold ${
                          ev.ncrClassification === "Direct NCR News"
                            ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                            : "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200"
                        }`}
                      >
                        {ev.ncrClassification}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface-alt)] font-semibold text-[var(--text-primary)]">
                        {ev.intelligenceCategory}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {ev.locations.join(", ")}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Confidence: {ev.confidenceLevel} • {ev.publishers.join(", ")}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {ev.eventTitle}
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/40 p-3 space-y-1">
                      <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified / Source Facts</span>
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        {ev.verifiedFacts[0] || "Pending primary verification — see cited publisher."}
                      </p>
                    </div>
                    <div className="rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 p-3 space-y-1">
                      <div className="font-bold text-amber-900 dark:text-amber-200">
                        Reported Claims
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        {ev.reportedClaims[0] || "Primary source notification — no third-party claim separated."}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface-alt)] border border-[var(--border-subtle)] p-3 space-y-1">
                      <div className="font-bold text-[var(--text-primary)]">
                        AI Inferred Market Impact
                      </div>
                      <p className="text-[var(--text-secondary)] leading-relaxed">
                        {ev.aiAnalysisSummary}
                      </p>
                    </div>
                  </div>

                  {ev.sourceArticleIds[0] && (
                    <Link
                      href={`/article/${ev.sourceArticleIds[0]}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#003B3B] dark:text-[#E5AD45] hover:underline"
                    >
                      <span>Open Full Linked Article ({ev.dateKey})</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </article>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}

function EmptyTrackerNotice({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-xs text-[var(--text-secondary)]">
      {label}
    </div>
  );
}
