import { Suspense } from "react";
import { connection } from "next/server";
import {
  getArchiveCalendarCoverage,
  queryArchiveArticles,
} from "@/lib/news/queries";
import { ArchiveClient } from "@/components/archive/ArchiveClient";
import { CollectionOrigin } from "@/types/collector";
import {
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
  NcrLocation,
  NewsCategory,
} from "@/types/news";

function cleanDate(val: unknown): string | undefined {
  if (typeof val !== "string") return undefined;
  const t = val.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined;
}

async function ArchiveLoader({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const sp = await searchParams;
  const singleDate = cleanDate(sp.date);
  const startDate = singleDate ?? cleanDate(sp.startDate);
  const endDate = singleDate ?? cleanDate(sp.endDate);
  const query = typeof sp.query === "string" ? sp.query : undefined;

  const rawLoc = typeof sp.location === "string" ? sp.location : "";
  const location: NcrLocation | "All" = NCR_LOCATIONS.includes(
    rawLoc as NcrLocation
  )
    ? (rawLoc as NcrLocation)
    : "All";

  const rawCat = typeof sp.category === "string" ? sp.category : "";
  const category: NewsCategory | "All" = NEWS_CATEGORIES.includes(
    rawCat as NewsCategory
  )
    ? (rawCat as NewsCategory)
    : "All";

  const rawOrigin = typeof sp.origin === "string" ? sp.origin : "";
  const collectionOrigin: CollectionOrigin | "All" =
    rawOrigin === "live" || rawOrigin === "historical_backfill"
      ? rawOrigin
      : "All";

  const month = (startDate ?? endDate)?.slice(0, 7);

  const [archiveRes, coverage] = await Promise.all([
    queryArchiveArticles({
      startDate,
      endDate,
      location,
      category,
      collectionOrigin,
      query,
      page: 1,
      pageSize: 15,
    }),
    getArchiveCalendarCoverage({
      location,
      category,
      collectionOrigin,
      query,
      month,
    }),
  ]);

  return (
    <ArchiveClient
      initialArticles={archiveRes.articles}
      initialDataSource={archiveRes.dataSource}
      initialPagination={{
        page: archiveRes.page,
        pageSize: archiveRes.pageSize,
        totalMatching: archiveRes.totalMatching,
        totalPages: archiveRes.totalPages,
      }}
      initialCoverage={coverage}
    />
  );
}

export default function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading historical NCR archive...
        </div>
      }
    >
      <ArchiveLoader searchParams={searchParams} />
    </Suspense>
  );
}
