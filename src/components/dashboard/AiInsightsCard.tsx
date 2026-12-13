"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { getArticleText } from "@/lib/newsHelpers";
import { NewsArticle } from "@/types/news";

interface AiInsightsCardProps {
  aiArticles: NewsArticle[];
  aiCounts: {
    completed: number;
    pending: number;
    failed: number;
    model: string;
  } | null;
}

export function AiInsightsCard({ aiArticles, aiCounts }: AiInsightsCardProps) {
  const { preferences } = usePreferences();

  const topAi = aiArticles
    .filter((a) => a.aiStatus === "completed")
    .slice(0, 3);

  return (
    <section className="rounded-2xl border border-[#E5AD45]/35 bg-gradient-to-b from-[#003B3B] to-[#002828] text-[#F8F5EC] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#E5AD45]" />
          <h2 className="text-base font-bold text-[#FFFDF7]">
            AI Insights{" "}
            <span className="text-xs font-semibold text-[#F4D58D]">
              ({aiCounts?.model ?? "Gemini"})
            </span>
          </h2>
        </div>
        {aiCounts && (
          <span className="px-2 py-0.5 rounded-full bg-[#E5AD45]/20 text-[#F4D58D] text-[10px] font-bold">
            {aiCounts.completed} Analyzed
          </span>
        )}
      </div>

      {topAi.length === 0 ? (
        <div className="rounded-xl bg-[#002B2B]/80 border border-[#E5AD45]/20 p-3.5 text-xs text-[#D6E3E1] leading-relaxed">
          No Gemini AI-processed articles found yet. Run AI batch processing to
          generate English/Hindi summaries, impact signals, and short/long-term
          NCR outlooks.
        </div>
      ) : (
        <div className="space-y-3">
          {topAi.map((article) => {
            const text = getArticleText(article, preferences.language);
            const outlook =
              text.aiAnalysis.shortTermImpact ||
              text.aiAnalysis.executiveTakeaway;
            return (
              <div
                key={article.id}
                className="flex items-start gap-2.5 text-xs leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#F4D58D]">
                    <span>{article.location}</span>
                    {article.impactDirection && (
                      <span>• {article.impactDirection}</span>
                    )}
                    <span>• {article.impactScore.toFixed(1)}/10</span>
                  </div>
                  <Link
                    href={`/article/${article.slug}`}
                    className="block font-medium text-[#F8F5EC] hover:text-[#F4D58D] transition-colors line-clamp-2"
                  >
                    {outlook}
                  </Link>
                </div>
              </div>
            );
          })}

          <div className="pt-1 text-[10px] text-[#B7C7C4] border-t border-[#E5AD45]/20">
            AI Interpretation • Distinct from verified primary source facts
          </div>
        </div>
      )}

      <Link
        href="/ai-reports"
        className="inline-flex items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-full border border-[#E5AD45]/45 bg-[#064949] hover:bg-[#085A5A] text-[#F4D58D] text-xs font-bold transition-colors"
      >
        <span>View Detailed Analysis</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </section>
  );
}
