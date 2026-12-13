import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { CategoriesClient } from "@/components/categories/CategoriesClient";

async function CategoriesLoader() {
  await connection();
  const { articles, dataSource } = await queryNewsFromDbOrFallback({
    limit: 200,
  });

  return (
    <CategoriesClient
      initialArticles={articles}
      initialDataSource={dataSource}
    />
  );
}

export default function CategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 text-sm text-[var(--text-secondary)]">
          Loading NCR categories and micro-markets...
        </div>
      }
    >
      <CategoriesLoader />
    </Suspense>
  );
}
