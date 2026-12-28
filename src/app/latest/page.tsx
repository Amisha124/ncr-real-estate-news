import { Suspense } from "react";
import { connection } from "next/server";
import {
  computeFeedFreshness,
  queryNewsFromDbOrFallback,
} from "@/lib/news/queries";
import { LatestNewsClient } from "@/components/latest/LatestNewsClient";
import { LatestNewsSkeleton } from "@/components/ui/SectionSkeletons";

async function LatestFeedLoader({
  searchParams,
}: {
  searchParams: Promise<{ query?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const initialQuery = typeof params?.query === "string" ? params.query : "";
  const { articles, dataSource, dbConnected } = await queryNewsFromDbOrFallback({
    limit: 150,
    allowDemoFallback: false,
  });

  const { latestPublishedAtIso, isDataStale24h } = computeFeedFreshness(
    articles,
    dbConnected
  );

  return (
    <LatestNewsClient
      initialArticles={articles}
      initialDataSource={dataSource}
      initialDbConnected={dbConnected}
      initialIsStale24h={isDataStale24h}
      initialLatestPublishedAtIso={latestPublishedAtIso}
      initialQuery={initialQuery}
    />
  );
}

export default function LatestNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string }>;
}) {
  return (
    <Suspense fallback={<LatestNewsSkeleton />}>
      <LatestFeedLoader searchParams={searchParams} />
    </Suspense>
  );
}
