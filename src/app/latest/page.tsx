import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { LatestNewsClient } from "@/components/latest/LatestNewsClient";

async function LatestFeedLoader({
  searchParams,
}: {
  searchParams: Promise<{ query?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const initialQuery = typeof params?.query === "string" ? params.query : "";
  const { articles, dataSource } = await queryNewsFromDbOrFallback({
    limit: 150,
  });

  return (
    <LatestNewsClient
      initialArticles={articles}
      initialDataSource={dataSource}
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
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading latest NCR real estate news...
        </div>
      }
    >
      <LatestFeedLoader searchParams={searchParams} />
    </Suspense>
  );
}
