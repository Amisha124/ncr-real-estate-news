import { NextRequest, NextResponse, connection } from "next/server";
import {
  computeFeedFreshness,
  queryNewsFromDbOrFallback,
} from "@/lib/news/queries";
import {
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsCategory,
} from "@/types/news";

export async function GET(req: NextRequest) {
  await connection();

  const { searchParams } = new URL(req.url);
  const rawLocation = searchParams.get("location");
  const rawCategory = searchParams.get("category");
  const query = searchParams.get("query") ?? undefined;
  const startDate = searchParams.get("startDate") ?? undefined;
  const endDate = searchParams.get("endDate") ?? undefined;
  const rawIds = searchParams.get("ids");
  const ids = rawIds
    ? rawIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 100)
    : undefined;
  const onlyHighImpact = searchParams.get("highImpact") === "true";
  const rawLimit = Number(searchParams.get("limit") ?? "100");
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), 200)
      : 100;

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

  const result = await queryNewsFromDbOrFallback({
    location,
    category,
    query,
    ids,
    startDate,
    endDate,
    onlyHighImpact,
    limit,
    allowDemoFallback: false,
  });

  const { latestPublishedAtIso, isDataStale24h } = computeFeedFreshness(
    result.articles,
    result.dbConnected
  );

  return NextResponse.json(
    {
      status: "ok",
      dbConnected: result.dbConnected,
      dataSource: result.dataSource,
      totalInDb: result.totalInDb,
      latestPublishedAtIso,
      isDataStale24h,
      count: result.articles.length,
      articles: result.articles,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
