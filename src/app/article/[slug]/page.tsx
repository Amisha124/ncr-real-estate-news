import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { NEWS_ARTICLES } from "@/data/newsData";
import {
  getAdjacentArticlesFromDbOrDemo,
  getArticleBySlugFromDbOrDemo,
  getRelatedArticlesFromDbOrDemo,
} from "@/lib/news/queries";
import { ArticleReaderClient } from "@/components/news/ArticleReaderClient";

export function generateStaticParams() {
  return NEWS_ARTICLES.map((article) => ({
    slug: article.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const article = await getArticleBySlugFromDbOrDemo(slug);
  if (!article) {
    return {
      title: "Article Not Found",
    };
  }
  const en = article.translations.en;
  return {
    title: en.headline,
    description: en.shortDescription,
    openGraph: {
      title: en.headline,
      description: en.shortDescription,
      siteName: "NCR Realty News",
      type: "article",
      images: article.imageUrl ? [{ url: article.imageUrl, alt: article.imageAlt }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: en.headline,
      description: en.shortDescription,
      images: article.imageUrl ? [article.imageUrl] : undefined,
    },
  };
}

async function ArticleContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const article = await getArticleBySlugFromDbOrDemo(slug);

  if (!article) {
    notFound();
  }

  const [relatedArticles, adjacent] = await Promise.all([
    getRelatedArticlesFromDbOrDemo(article, 3),
    getAdjacentArticlesFromDbOrDemo(article),
  ]);

  return (
    <ArticleReaderClient
      article={article}
      relatedArticlesProp={relatedArticles}
      previousArticleProp={adjacent.previous}
      nextArticleProp={adjacent.next}
    />
  );
}

export default function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 text-sm text-[var(--text-secondary)]">
          Loading NCR intelligence article...
        </div>
      }
    >
      <ArticleContent params={params} />
    </Suspense>
  );
}
