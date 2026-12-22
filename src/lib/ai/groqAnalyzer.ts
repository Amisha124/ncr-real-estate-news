import {
  assertNormalizedAnalysisComplete,
  buildArticleAnalysisPrompt,
  getAiRequestTimeoutMs,
  validateAndNormalizeAnalysis,
} from "@/lib/ai/geminiAnalyzer";
import { CollectedNewsDocument, GeminiArticleAnalysis } from "@/types/collector";
import {
  INTELLIGENCE_CATEGORIES,
  NCR_LOCATIONS,
  NEWS_CATEGORIES,
} from "@/types/news";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";

export function getGroqModelName(): string {
  return (process.env.GROQ_MODEL || "openai/gpt-oss-120b").trim();
}

export function isGroqConfigured(): boolean {
  return Boolean(
    process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0
  );
}

function stripJsonCodeFence(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

function buildGroqSystemPrompt(): string {
  return [
    "Return ONLY a valid single JSON object matching the exact NCR Realty News intelligence schema below.",
    "Do not include markdown, prose, or extra keys outside JSON.",
    "Required keys and rules:",
    '- "englishHeadline": string (clear factual English headline)',
    '- "hindiHeadline": string (natural Hindi Devanagari translation of the headline)',
    '- "englishSummary": string (3 to 5 factual sentences in English)',
    '- "hindiSummary": string (3 to 5 factual sentences in Hindi Devanagari)',
    `- "category": one of ${JSON.stringify(NEWS_CATEGORIES)}`,
    `- "intelligenceCategory": one of ${JSON.stringify(INTELLIGENCE_CATEGORIES)}`,
    '- "realEstateRelevance": one of ["Direct","Indirect","Macro-Economic"]',
    '- "relevanceRationale": string',
    `- "affectedLocations": array of values from ${JSON.stringify(NCR_LOCATIONS)}`,
    '- "relatedEntities": string[]',
    '- "authorities": string[]',
    '- "developers": string[]',
    '- "projects": string[]',
    '- "importantDates": string[]',
    '- "importantAmounts": string[]',
    '- "isGovernmentAnnouncement": boolean',
    '- "issuingAuthority": string (empty string if none)',
    '- "announcementStatus": one of ["Officially Announced","Approved","Proposed","Under Consideration","Implementation Underway","Completed","Reported"]',
    '- "affectedWho": string',
    '- "whatChanges": string',
    '- "effectiveDate": string (empty string unless explicitly stated)',
    '- "verificationAssessment": one of ["Confirmed Primary Source","Corroborated News Report","Single Publisher Report","Unverified Claim"]',
    '- "impactExplanation": string',
    '- "keywords": string[] (4 to 8 keywords)',
    '- "marketImpact": one of ["High","Medium","Low"]',
    '- "impactScore": number (1.0 to 10.0)',
    '- "impactDirection": one of ["Positive","Negative","Neutral","Mixed"]',
    '- "detailedImpactAnalysis": string',
    '- "shortTermImpact": string',
    '- "longTermImpact": string',
    '- "confidenceLevel": one of ["High","Medium","Low"]',
    '- "keyFactsAndFigures": string[]',
    '- "ncrClassification": one of ["Direct NCR News","NCR Impact News"]',
    '- "verifiedFacts": string[]',
    '- "reportedClaims": string[]',
    '- "contradictionDetected": boolean',
    '- "contradictionNotes": string',
    '- "extractedProjects": array of { projectName, developer, parentCompany, location, sectorOrLocality, district, projectType, tierCategory, status, description, landArea, totalUnits, estimatedInvestment, reraNumber, reraRegistrationDate, launchDate, expectedCompletionDate, actualCompletionDate, approvingAuthority, evidenceNote }',
    '- "extractedBuilders": array of { builderName, parentCompany, headquarters, officialWebsite, actionType, segmentFocus, investmentAmount, location, summary, isRegulatoryOrLegal }',
    '- "extractedLand": array of { title, developmentType, authority, location, areaOrPlots, amountOrReservePrice, status }',
    '- "extractedInfrastructure": array of { corridorName, infraType, locations, status, estimatedCost, authority }',
    '- "extractedMarketSignals": array of { location, segment, metricSummary, priceOrRateFigure, trendDirection }',
  ].join("\n");
}

export async function analyzeArticleWithGroq(
  doc: CollectedNewsDocument
): Promise<{ model: string; analysis: GeminiArticleAnalysis }> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }

  const model = getGroqModelName();
  const timeoutMs = getAiRequestTimeoutMs();
  const prompt = buildArticleAnalysisPrompt(doc);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: buildGroqSystemPrompt() },
          { role: "user", content: prompt },
        ],
      }),
      cache: "no-store",
    });
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
    if (isAbort) {
      throw new Error(`Groq API request timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let providerMessage = `HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string };
      };
      if (errBody?.error?.message) {
        providerMessage = `${response.status} ${errBody.error.message}`;
      }
    } catch {
      // Ignore unparseable error body
    }
    const err = new Error(`Groq API error (${providerMessage})`);
    (err as Error & { status?: number }).status = response.status;
    throw err;
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string;
      };
    }>;
  };

  const rawContent = payload.choices?.[0]?.message?.content;
  if (!rawContent || !rawContent.trim()) {
    throw new Error("Empty response received from Groq model.");
  }

  const parsed = JSON.parse(stripJsonCodeFence(rawContent)) as Record<
    string,
    unknown
  >;
  const analysis = validateAndNormalizeAnalysis(parsed, doc, "Groq");
  assertNormalizedAnalysisComplete(analysis, "Groq");

  return {
    model: `groq:${model}`,
    analysis,
  };
}
