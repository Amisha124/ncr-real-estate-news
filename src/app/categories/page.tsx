import { Suspense } from "react";
import { connection } from "next/server";
import { queryNewsFromDbOrFallback } from "@/lib/news/queries";
import { CategoriesClient } from "@/components/categories/CategoriesClient";
import { CategoriesSkeleton } from "@/components/ui/SectionSkeletons";

async function CategoriesLoader() {
  await connection();
  const { articles, dataSource, dbConnected } = await queryNewsFromDbOrFallback({
    limit: 200,
    allowDemoFallback: false,
  });

  return (
    <CategoriesClient
      initialArticles={articles}
      initialDataSource={dataSource}
      initialDbConnected={dbConnected}
    />
  );
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <CategoriesLoader />
    </Suspense>
  );
}
