import { NEWS_ARTICLES } from "@/data/newsData";
import {
  ImpactLabel,
  IntelligenceCategory,
  LanguageCode,
  LocalizedArticleText,
  NcrLocation,
  NewsArticle,
  NewsCategory,
} from "@/types/news";

export function getArticleText(
  article: NewsArticle,
  language: LanguageCode
): LocalizedArticleText {
  return article.translations[language] ?? article.translations.en;
}

export function formatPublishedDateTime(
  isoString: string | null | undefined,
  language: LanguageCode,
  timeAvailable = true,
  fallbackDateKey?: string
): string {
  const unavailableText =
    language === "hi" ? "समय उपलब्ध नहीं" : "Time unavailable";

  if (!isoString) {
    if (fallbackDateKey) {
      return `${formatDateHeading(fallbackDateKey, language)} • ${unavailableText}`;
    }
    return unavailableText;
  }

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return unavailableText;
  }

  const locale = language === "hi" ? "hi-IN" : "en-GB";
  const parts = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const dateStr = `${day} ${month} ${year}`.trim();

  if (!timeAvailable) {
    return `${dateStr} • ${unavailableText}`;
  }

  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const dayPeriod = (
    parts.find((p) => p.type === "dayPeriod")?.value ?? ""
  ).toLowerCase();

  if (language === "hi") {
    return `${dateStr}, ${hour}:${minute} ${dayPeriod} IST`.replace(/\s+/g, " ");
  }

  // Exact consistent English format: "12 Dec 2026, 10:15 am IST"
  return `${dateStr}, ${hour}:${minute} ${dayPeriod} IST`.replace(/\s+/g, " ");
}

export function formatDateHeading(
  dateKey: string,
  language: LanguageCode
): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1, 12, 0, 0));
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getImpactBadgeClasses(label: ImpactLabel): string {
  switch (label) {
    case "High Impact":
      return "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/60";
    case "Policy Shift":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800/60";
    case "Infrastructure Boost":
      return "bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-800/60";
    case "Positive Growth":
      return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/60";
    case "Market Watch":
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700";
  }
}

export function filterArticles(params: {
  articles?: NewsArticle[];
  location?: NcrLocation | "All";
  category?: NewsCategory | "All";
  intelligenceCategory?: IntelligenceCategory | "All";
  query?: string;
  startDate?: string;
  endDate?: string;
  onlyHighImpact?: boolean;
}): NewsArticle[] {
  const source = params.articles ?? NEWS_ARTICLES;
  const q = (params.query ?? "").trim().toLowerCase();

  return source
    .filter((article) => {
      if (
        params.location &&
        params.location !== "All" &&
        article.location !== params.location &&
        !article.matchedLocations?.includes(params.location)
      ) {
        return false;
      }
      if (
        params.category &&
        params.category !== "All" &&
        article.category !== params.category
      ) {
        return false;
      }
      if (
        params.intelligenceCategory &&
        params.intelligenceCategory !== "All" &&
        article.intelligenceCategory !== params.intelligenceCategory
      ) {
        return false;
      }
      if (
        params.onlyHighImpact &&
        !article.isHighImpact &&
        article.impactLabel !== "High Impact"
      ) {
        return false;
      }
      if (params.startDate && article.dateKey < params.startDate) {
        return false;
      }
      if (params.endDate && article.dateKey > params.endDate) {
        return false;
      }
      if (q) {
        const haystack = [
          article.location,
          ...(article.matchedLocations ?? []),
          article.category,
          article.publisher,
          article.impactLabel,
          ...article.tags,
          article.translations.en.headline,
          article.translations.en.shortDescription,
          article.translations.hi.headline,
          article.translations.hi.shortDescription,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const timeA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const timeB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return timeB - timeA;
    });
}

export function getRelatedArticles(
  current: NewsArticle,
  limit = 3
): NewsArticle[] {
  return NEWS_ARTICLES.filter((item) => item.id !== current.id)
    .sort((a, b) => {
      const aScore =
        (a.location === current.location ? 2 : 0) +
        (a.category === current.category ? 1 : 0);
      const bScore =
        (b.location === current.location ? 2 : 0) +
        (b.category === current.category ? 1 : 0);
      if (bScore !== aScore) return bScore - aScore;
      const timeA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const timeB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return timeB - timeA;
    })
    .slice(0, limit);
}

export function getAdjacentArticles(current: NewsArticle): {
  previous: NewsArticle | null;
  next: NewsArticle | null;
} {
  const ordered = filterArticles({});
  const index = ordered.findIndex((item) => item.id === current.id);
  if (index === -1) {
    return { previous: null, next: null };
  }
  return {
    previous: index > 0 ? ordered[index - 1] : null,
    next: index < ordered.length - 1 ? ordered[index + 1] : null,
  };
}
