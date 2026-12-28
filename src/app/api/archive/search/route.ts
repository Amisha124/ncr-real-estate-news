import { NextRequest, NextResponse, connection } from "next/server";
import {
  getArchiveCalendarCoverage,
  queryArchiveArticles,
} from "@/lib/news/queries";
import { CollectionOrigin, VerificationStatus } from "@/types/collector";
import {
  AnnouncementImplementationStatus,
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsCategory,
} from "@/types/news";

function cleanDateParam(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : undefined;
}

export async function GET(req: NextRequest) {
  await connection();

  const { searchParams } = new URL(req.url);
  const rawLocation = searchParams.get("location");
  const rawCategory = searchParams.get("category");
  const rawIntelCategory = searchParams.get("intelligenceCategory");
  const rawOrigin = searchParams.get("origin");
  const rawVerification = searchParams.get("verificationStatus");
  const rawAnnouncementStatus = searchParams.get("announcementStatus");
  const publisher = searchParams.get("publisher") ?? undefined;
  const authority = searchParams.get("authority") ?? undefined;
  const developer = searchParams.get("developer") ?? undefined;
  const project = searchParams.get("project") ?? undefined;
  const query = searchParams.get("query") ?? undefined;
  const startDate = cleanDateParam(searchParams.get("startDate"));
  const endDate = cleanDateParam(searchParams.get("endDate"));
  const month = searchParams.get("month") ?? undefined;
  const rawPage = Number(searchParams.get("page") ?? "1");
  const rawPageSize = Number(searchParams.get("pageSize") ?? "15");

  const location: NcrLocation | "All" = NCR_LOCATIONS.includes(
    rawLocation as NcrLocation
  )
    ? (rawLocation as NcrLocation)
    : "All";

  const category: NewsCategory | "All" = NEWS_CATEGORIES.includes(
    rawCategory as NewsCategory
  )
    ? (rawCategory as NewsCategory)
    : "All";

  const intelligenceCategory: IntelligenceCategory | "All" =
    INTELLIGENCE_CATEGORIES.includes(rawIntelCategory as IntelligenceCategory)
      ? (rawIntelCategory as IntelligenceCategory)
      : "All";

  const validVerifications: VerificationStatus[] = [
    "Verified",
    "Publisher Reported",
    "Unverified",
    "Source Unavailable",
  ];
  const verificationStatus: VerificationStatus | "All" =
    validVerifications.includes(rawVerification as VerificationStatus)
      ? (rawVerification as VerificationStatus)
      : "All";

  const validAnnouncementStatuses: AnnouncementImplementationStatus[] = [
    "Officially Announced",
    "Approved",
    "Proposed",
    "Under Consideration",
    "Implementation Underway",
    "Completed",
    "Reported",
  ];
  const announcementStatus: AnnouncementImplementationStatus | "All" =
    validAnnouncementStatuses.includes(
      rawAnnouncementStatus as AnnouncementImplementationStatus
    )
      ? (rawAnnouncementStatus as AnnouncementImplementationStatus)
      : "All";

  const collectionOrigin: CollectionOrigin | "All" =
    rawOrigin === "live" || rawOrigin === "historical_backfill"
      ? rawOrigin
      : "All";

  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0
      ? Math.min(Math.floor(rawPageSize), 50)
      : 15;

  const [results, coverage] = await Promise.all([
    queryArchiveArticles({
      location,
      category,
      intelligenceCategory,
      publisher,
      authority,
      developer,
      project,
      announcementStatus,
      verificationStatus,
      collectionOrigin,
      query,
      startDate,
      endDate,
      page,
      pageSize,
      allowDemoFallback: false,
    }),
    getArchiveCalendarCoverage({
      location,
      category,
      intelligenceCategory,
      publisher,
      authority,
      developer,
      project,
      announcementStatus,
      verificationStatus,
      collectionOrigin,
      query,
      month: month && /^\d{4}-\d{2}$/.test(month) ? month : undefined,
      allowDemoFallback: false,
    }),
  ]);

  return NextResponse.json(
    {
      status: "ok",
      dataSource: results.dataSource,
      pagination: {
        page: results.page,
        pageSize: results.pageSize,
        totalMatching: results.totalMatching,
        totalPages: results.totalPages,
      },
      articles: results.articles,
      coverage,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
