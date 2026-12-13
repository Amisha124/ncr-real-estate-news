import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { mapCollectedDocToNewsArticle } from "@/lib/news/mapper";
import {
  CollectedNewsDocument,
  IntelligenceReportDocument,
  ReportPeriodType,
  ReportSectionItem,
} from "@/types/collector";
import {
  INTELLIGENCE_CATEGORIES,
  IntelligenceCategory,
  NCR_LOCATIONS,
  NcrLocation,
  NewsArticle,
} from "@/types/news";

function shiftDateKey(anchorDateKey: string, daysBack: number): string {
  const ms = Date.parse(`${anchorDateKey}T12:00:00Z`);
  if (!Number.isFinite(ms)) return anchorDateKey;
  return new Date(ms - daysBack * 86400000).toISOString().slice(0, 10);
}

function toSectionItem(article: NewsArticle): ReportSectionItem {
  const en = article.translations.en;
  const hi = article.translations.hi;
  const gov = article.governmentAnnouncement;
  const statusBadge = gov?.isGovernmentAnnouncement
    ? gov.implementationStatus
    : article.aiStatus === "completed"
    ? `${article.impactScore.toFixed(1)}/10`
    : undefined;

  return {
    headline: en.headline,
    hindiHeadline: hi.headline,
    location: article.location,
    publisher: article.publisher,
    dateKey: article.dateKey,
    slug: article.slug,
    originalUrl: article.originalUrl,
    statusBadge,
    detail: (en.aiAnalysis?.shortTermImpact || en.summary || "").slice(0, 220),
    hindiDetail: (hi.aiAnalysis?.executiveTakeaway || hi.summary || "").slice(0, 220),
  };
}

function buildRisksAndOpportunities(articles: NewsArticle[]): {
  en: string[];
  hi: string[];
} {
  const enPoints: string[] = [];
  const hiPoints: string[] = [];

  const positiveInfra = articles.filter(
    (a) =>
      a.intelligenceCategory === "Infrastructure & Transport" ||
      a.impactDirection === "Positive"
  );
  if (positiveInfra.length > 0) {
    const sample = positiveInfra[0];
    enPoints.push(
      `Corridor Opportunity (${sample.location}): ${positiveInfra.length} tracked development update(s) led by "${sample.translations.en.headline}" — could support long-term connectivity and micro-market demand, subject to execution timelines.`
    );
    hiPoints.push(
      `कॉरिडोर अवसर (${sample.location}): ${positiveInfra.length} प्रमुख विकास समाचार, विशेष रूप से "${sample.translations.hi.headline}" — क्रियान्वयन समयसीमा के अधीन दीर्घकालिक कनेक्टिविटी को समर्थन दे सकता है।`
    );
  }

  const proposals = articles.filter(
    (a) =>
      a.governmentAnnouncement?.implementationStatus === "Proposed" ||
      a.governmentAnnouncement?.implementationStatus === "Under Consideration"
  );
  if (proposals.length > 0) {
    const sample = proposals[0];
    enPoints.push(
      `Policy Watch / Proposal Caveat: ${proposals.length} reported policy item(s) including "${sample.translations.en.headline}" remain proposed or under consideration and await formal notification before pricing certainty.`
    );
    hiPoints.push(
      `नीतिगत सावधानी: ${proposals.length} रिपोर्ट किए गए नीतिगत विषय (जैसे "${sample.translations.hi.headline}") अभी प्रस्तावित या विचाराधीन हैं और औपचारिक अधिसूचना के बाद ही प्रभावी होंगे।`
    );
  }

  const regulatory = articles.filter(
    (a) =>
      a.intelligenceCategory === "RERA & Legal" ||
      a.impactDirection === "Negative" ||
      a.impactDirection === "Mixed"
  );
  if (regulatory.length > 0) {
    const sample = regulatory[0];
    enPoints.push(
      `Regulatory & Execution Risk: ${regulatory.length} RERA/legal or mixed-signal item(s) tracked (e.g., "${sample.translations.en.headline}"). Buyers and investors should verify project RERA compliance and developer track records via official portals.`
    );
    hiPoints.push(
      `रेरा व अनुपालन जोखिम: ${regulatory.length} कानूनी/रेरा या मिश्रित संकेत वाले अपडेट्स (जैसे "${sample.translations.hi.headline}") दर्ज किए गए हैं। खरीदारों को आधिकारिक पोर्टल से परियोजना की पुष्टि करनी चाहिए।`
    );
  }

  if (enPoints.length === 0) {
    enPoints.push(
      "Evidence Note: Tracked reports in this window show standard market activity without extraordinary regulatory shifts; verify project-level specifics directly from issuing authorities."
    );
    hiPoints.push(
      "तथ्य नोट: इस अवधि में दर्ज समाचार सामान्य बाजार गतिविधि दर्शाते हैं; किसी भी परियोजना निर्णय से पहले संबंधित प्राधिकरण से पुष्टि करें।"
    );
  }

  return { en: enPoints, hi: hiPoints };
}

export async function generateIntelligenceReport(
  period: ReportPeriodType,
  options: { forceRefresh?: boolean } = {}
): Promise<IntelligenceReportDocument | null> {
  const db = await getDatabase();
  await ensureNewsIndexes(db);

  const articlesCol = db.collection<CollectedNewsDocument>(COLLECTIONS.NEWS_ARTICLES);
  const reportsCol = db.collection<IntelligenceReportDocument>(
    COLLECTIONS.INTELLIGENCE_REPORTS
  );

  // Anchor to the newest article dateKey in MongoDB so reports always reflect actual DB records
  const latestDoc = await articlesCol
    .find({}, { projection: { dateKey: 1 } })
    .sort({ dateKey: -1, publishedAt: -1 })
    .limit(1)
    .toArray();

  if (latestDoc.length === 0 || !latestDoc[0]?.dateKey) {
    return null;
  }

  const anchorDateKey = latestDoc[0].dateKey;
  const daysSpan = period === "daily" ? 2 : period === "weekly" ? 7 : 30;
  const windowStartDate = shiftDateKey(anchorDateKey, daysSpan);
  const windowEndDate = anchorDateKey;
  const reportId = `rpt-${period}-${anchorDateKey}`;

  if (!options.forceRefresh) {
    const existing = await reportsCol.findOne(
      { reportId },
      { projection: { _id: 0 } }
    );
    if (existing) {
      const ageMs = Date.now() - Date.parse(existing.generatedAtIso);
      const currentCount = await articlesCol.countDocuments({
        dateKey: { $gte: windowStartDate, $lte: windowEndDate },
      });
      if (
        Number.isFinite(ageMs) &&
        ageMs < 30 * 60 * 1000 &&
        existing.totalArticlesAnalyzed === currentCount
      ) {
        return existing;
      }
    }
  }

  const rawDocs = await articlesCol
    .find({ dateKey: { $gte: windowStartDate, $lte: windowEndDate } })
    .sort({ publishedAt: -1, collectedAt: -1 })
    .limit(200)
    .toArray();

  const articles = rawDocs.map(mapCollectedDocToNewsArticle);
  const aiCompletedCount = articles.filter((a) => a.aiStatus === "completed").length;

  const govAnnouncements = articles.filter(
    (a) =>
      Boolean(a.governmentAnnouncement?.isGovernmentAnnouncement) ||
      a.intelligenceCategory === "Government & Policy" ||
      a.category === "Government Announcements"
  );
  const newProjects = articles.filter(
    (a) =>
      a.intelligenceCategory === "New Projects & Launches" ||
      a.intelligenceCategory === "Builders & Developers"
  );
  const infrastructure = articles.filter(
    (a) =>
      a.intelligenceCategory === "Infrastructure & Transport" ||
      a.category === "Infrastructure Updates"
  );
  const policyAndRera = articles.filter(
    (a) =>
      a.intelligenceCategory === "RERA & Legal" ||
      a.intelligenceCategory === "Government & Policy" ||
      a.intelligenceCategory === "Authority & Civic Updates"
  );
  const marketDevelopments = articles.filter(
    (a) =>
      a.intelligenceCategory === "Property Market & Prices" ||
      a.intelligenceCategory === "Finance & Economy" ||
      a.intelligenceCategory === "Industrial & Logistics" ||
      a.intelligenceCategory === "Land & Urban Development"
  );

  const locMap = new Map<NcrLocation, number>();
  for (const loc of NCR_LOCATIONS) locMap.set(loc, 0);
  for (const a of articles) {
    const locs = a.matchedLocations?.length ? a.matchedLocations : [a.location];
    for (const loc of locs) {
      locMap.set(loc, (locMap.get(loc) ?? 0) + 1);
    }
  }
  const locationBreakdown = Array.from(locMap.entries())
    .map(([location, count]) => ({ location, count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const catMap = new Map<IntelligenceCategory, number>();
  for (const cat of INTELLIGENCE_CATEGORIES) catMap.set(cat, 0);
  for (const a of articles) {
    const ic = a.intelligenceCategory ?? "Property Market & Prices";
    catMap.set(ic, (catMap.get(ic) ?? 0) + 1);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const periodLabelEn =
    period === "daily"
      ? "Daily NCR Real Estate Briefing"
      : period === "weekly"
      ? "Weekly NCR Market Intelligence Report"
      : "Monthly NCR Development & Policy Report";

  const periodLabelHi =
    period === "daily"
      ? "दैनिक एनसीआर रियल एस्टेट ब्रीफिंग"
      : period === "weekly"
      ? "साप्ताहिक एनसीआर मार्केट इंटेलिजेंस रिपोर्ट"
      : "मासिक एनसीआर विकास और नीति रिपोर्ट";

  const topLocsText = locationBreakdown
    .slice(0, 3)
    .map((l) => `${l.location} (${l.count})`)
    .join(", ");

  const executiveSummaryEn = `Covers ${articles.length} verified & publisher-reported NCR articles (${windowStartDate} to ${windowEndDate}), including ${govAnnouncements.length} government/authority updates, ${infrastructure.length} infrastructure developments, and ${newProjects.length} project/builder stories. ${aiCompletedCount} items include full Gemini AI synthesis.${topLocsText ? ` Most active micro-markets: ${topLocsText}.` : ""}`;

  const executiveSummaryHi = `${windowStartDate} से ${windowEndDate} के बीच संकलित ${articles.length} दिल्ली एनसीआर समाचारों का विश्लेषण, जिसमें ${govAnnouncements.length} सरकारी/प्राधिकरण अपडेट्स, ${infrastructure.length} बुनियादी ढांचा विकास, और ${newProjects.length} परियोजना/बिल्डर समाचार शामिल हैं। ${aiCompletedCount} लेखों का Gemini AI विश्लेषण पूर्ण है।${topLocsText ? ` प्रमुख सक्रिय क्षेत्र: ${topLocsText}।` : ""}`;

  const rAndO = buildRisksAndOpportunities(articles);

  const reportDoc: IntelligenceReportDocument = {
    reportId,
    period,
    dateKey: anchorDateKey,
    windowStartDate,
    windowEndDate,
    titleEn: periodLabelEn,
    titleHi: periodLabelHi,
    executiveSummaryEn,
    executiveSummaryHi,
    totalArticlesAnalyzed: articles.length,
    aiCompletedCount,
    govAnnouncementsCount: govAnnouncements.length,
    locationBreakdown,
    categoryBreakdown,
    sections: {
      governmentAnnouncements: govAnnouncements.slice(0, 6).map(toSectionItem),
      newProjects: newProjects.slice(0, 6).map(toSectionItem),
      infrastructure: infrastructure.slice(0, 6).map(toSectionItem),
      policyAndRera: policyAndRera.slice(0, 6).map(toSectionItem),
      marketDevelopments: marketDevelopments.slice(0, 6).map(toSectionItem),
    },
    risksAndOpportunitiesEn: rAndO.en,
    risksAndOpportunitiesHi: rAndO.hi,
    caveatEn:
      "Source Integrity Caveat: All facts, dates, and monetary figures trace strictly to cited publishers or official notices. AI commentary reflects cautious scenario analysis and must not be read as guaranteed appreciation or official policy confirmation unless verified by the issuing authority.",
    caveatHi:
      "स्रोत प्रमाणिकता नोट: सभी तथ्य, तिथियाँ और आंकड़े केवल उद्धृत प्रकाशकों या आधिकारिक सूचनाओं पर आधारित हैं। AI विश्लेषण सावधानीपूर्वक आकलन है और किसी भी नीति या मूल्य वृद्धि की गारंटी नहीं है।",
    generatedAtIso: new Date().toISOString(),
  };

  await reportsCol.updateOne(
    { reportId },
    { $set: reportDoc },
    { upsert: true }
  );

  return reportDoc;
}
