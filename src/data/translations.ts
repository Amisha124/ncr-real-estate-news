import {
  IntelligenceCategory,
  LanguageCode,
  NcrLocation,
  NewsCategory,
} from "@/types/news";

export interface UiDictionary {
  brandName: string;
  brandSubtitle: string;
  demoNotice: string;
  nav: {
    home: string;
    latest: string;
    categories: string;
    govAnnouncements: string;
    intelligenceHub: string;
    archive: string;
    aiReports: string;
    bookmarks: string;
    settings: string;
  };
  breakingBadge: string;
  breakingPause: string;
  breakingPlay: string;
  searchPlaceholder: string;
  searchButton: string;
  sections: {
    featuredNews: string;
    highImpactWire: string;
    locationIntelligence: string;
    topDevelopments: string;
    highImpactNews: string;
    governmentAnnouncements: string;
    infrastructureUpdates: string;
    marketDevelopments: string;
    latestFeed: string;
    corridorPulse: string;
    quickArchive: string;
    savedStories: string;
  };
  actions: {
    readMore: string;
    bookmark: string;
    bookmarked: string;
    viewAll: string;
    resetFilters: string;
    openOriginal: string;
    showOriginal: string;
    hideOriginal: string;
    enterReadingMode: string;
    exitReadingMode: string;
    previousArticle: string;
    nextArticle: string;
  };
  labels: {
    allLocations: string;
    allCategories: string;
    originalHeadline: string;
    originalArticleNote: string;
    aiAnalysisTitle: string;
    aiPhaseNotice: string;
    relatedNews: string;
    summary: string;
    source: string;
    published: string;
    impactScore: string;
    readingLanguage: string;
    minRead: string;
    noResults: string;
    readingModeLabel: string;
    fontSizeLabel: string;
    lineSpacingLabel: string;
    translatedFromEnToHi: string;
    translatedFromHiToEn: string;
  };
  locations: Record<NcrLocation, string>;
  categories: Record<NewsCategory, string>;
  intelligenceCategories: Record<IntelligenceCategory, string>;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UiDictionary> = {
  en: {
    brandName: "NCR Realty News",
    brandSubtitle: "Delhi NCR Real Estate • Breaking News • Market Updates",
    demoNotice: "Delhi NCR Real Estate Intelligence Desk",
    nav: {
      home: "Home",
      latest: "Latest News",
      categories: "Categories",
      govAnnouncements: "Gov Announcements",
      intelligenceHub: "Intelligence Hub",
      archive: "Historical Archive",
      aiReports: "AI Reports",
      bookmarks: "Bookmarks",
      settings: "Settings",
    },
    breakingBadge: "BREAKING INTEL",
    breakingPause: "Pause ticker",
    breakingPlay: "Resume ticker",
    searchPlaceholder: "Search NCR corridors, RERA orders, projects, keywords...",
    searchButton: "Search",
    sections: {
      featuredNews: "Featured Lead Intelligence",
      highImpactWire: "High-Impact NCR Wire",
      locationIntelligence: "NCR Micro-Market Coverage",
      topDevelopments: "Top Real Estate Developments",
      highImpactNews: "High-Impact News",
      governmentAnnouncements: "Important Government Announcements",
      infrastructureUpdates: "Infrastructure Updates",
      marketDevelopments: "Market Developments",
      latestFeed: "Latest NCR News Feed",
      corridorPulse: "Corridor Signal Summary",
      quickArchive: "Archive Calendar",
      savedStories: "Saved Stories",
    },
    actions: {
      readMore: "Read More",
      bookmark: "Bookmark",
      bookmarked: "Saved",
      viewAll: "View All",
      resetFilters: "Reset Filters",
      openOriginal: "Original Article Reference",
      showOriginal: "View Original Headline & Text",
      hideOriginal: "Hide Original Text",
      enterReadingMode: "Distraction-Free Reading Mode",
      exitReadingMode: "Exit Reading Mode",
      previousArticle: "Previous Article",
      nextArticle: "Next Article",
    },
    labels: {
      allLocations: "All NCR Locations",
      allCategories: "All Categories",
      originalHeadline: "Original Headline",
      originalArticleNote:
        "Original source headline, publisher link, and text are preserved below for verification alongside the translated edition.",
      aiAnalysisTitle: "AI Intelligence Analysis",
      aiPhaseNotice:
        "Automated Google Gemini real-estate impact analysis separated from source facts.",
      relatedNews: "Related NCR Intelligence",
      summary: "Executive Summary",
      source: "Original Source",
      published: "Published",
      impactScore: "AI Impact Score",
      readingLanguage: "Reading Language",
      minRead: "min read",
      noResults: "No matching NCR real estate intelligence stories found.",
      readingModeLabel: "Distraction-Free Reading Mode",
      fontSizeLabel: "Font Size",
      lineSpacingLabel: "Line Spacing",
      translatedFromEnToHi: "English → Hindi Edition",
      translatedFromHiToEn: "Translated from Hindi Source → English",
    },
    locations: {
      Delhi: "Delhi",
      Gurugram: "Gurugram",
      Noida: "Noida",
      "Greater Noida": "Greater Noida",
      Ghaziabad: "Ghaziabad",
      Faridabad: "Faridabad",
      Sohna: "Sohna",
      Manesar: "Manesar",
      Jewar: "Jewar",
      "Yamuna Expressway": "Yamuna Expressway",
      Bhiwadi: "Bhiwadi",
      Dharuhera: "Dharuhera",
    },
    categories: {
      "Top Developments": "Top Developments",
      "High-Impact News": "High-Impact News",
      "Government Announcements": "Government Announcements",
      "Infrastructure Updates": "Infrastructure Updates",
      "Market Developments": "Market Developments",
    },
    intelligenceCategories: {
      "Government & Policy": "Government & Policy",
      "RERA & Legal": "RERA & Legal",
      "Infrastructure & Transport": "Infrastructure & Transport",
      "New Projects & Launches": "New Projects & Launches",
      "Land & Urban Development": "Land & Urban Development",
      "Builders & Developers": "Builders & Developers",
      "Property Market & Prices": "Property Market & Prices",
      "Finance & Economy": "Finance & Economy",
      "Industrial & Logistics": "Industrial & Logistics",
      "Authority & Civic Updates": "Authority & Civic Updates",
    },
  },
  hi: {
    brandName: "NCR Realty News",
    brandSubtitle: "दिल्ली एनसीआर रियल एस्टेट • ब्रेकिंग न्यूज़ • मार्केट अपडेट्स",
    demoNotice: "दिल्ली एनसीआर रियल एस्टेट इंटेलिजेंस डेस्क",
    nav: {
      home: "होम",
      latest: "ताज़ा खबरें",
      categories: "श्रेणियाँ",
      govAnnouncements: "सरकारी घोषणाएँ",
      intelligenceHub: "इंटेलिजेंस हब",
      archive: "ऐतिहासिक अभिलेखागार",
      aiReports: "AI रिपोर्ट्स",
      bookmarks: "बुकमार्क्स",
      settings: "सेटिंग्स",
    },
    breakingBadge: "ब्रेकिंग इंटेल",
    breakingPause: "टिकर रोकें",
    breakingPlay: "टिकर चलाएं",
    searchPlaceholder: "एनसीआर कॉरिडोर, रेरा आदेश, प्रोजेक्ट या कीवर्ड खोजें...",
    searchButton: "खोजें",
    sections: {
      featuredNews: "प्रमुख विशेष समाचार",
      highImpactWire: "हाई-इम्पैक्ट एनसीआर वायर",
      locationIntelligence: "एनसीआर माइक्रो-मार्केट कवरेज",
      topDevelopments: "शीर्ष रियल एस्टेट डेवलपमेंट्स",
      highImpactNews: "उच्च-प्रभाव समाचार",
      governmentAnnouncements: "महत्वपूर्ण सरकारी घोषणाएँ",
      infrastructureUpdates: "बुनियादी ढांचा अपडेट्स",
      marketDevelopments: "बाजार गतिविधियाँ",
      latestFeed: "ताज़ा एनसीआर न्यूज़ फीड",
      corridorPulse: "कॉरिडोर संकेत सारांश",
      quickArchive: "अभिलेखागार कैलेंडर",
      savedStories: "सहेजे गए लेख",
    },
    actions: {
      readMore: "पूरा पढ़ें",
      bookmark: "बुकमार्क करें",
      bookmarked: "सहेजा गया",
      viewAll: "सभी देखें",
      resetFilters: "फ़िल्टर रीसेट करें",
      openOriginal: "मूल लेख संदर्भ",
      showOriginal: "मूल शीर्षक और लेख देखें",
      hideOriginal: "मूल पाठ छिपाएं",
      enterReadingMode: "ध्यान-मुक्त पठन मोड",
      exitReadingMode: "पठन मोड से बाहर निकलें",
      previousArticle: "पिछला लेख",
      nextArticle: "अगला लेख",
    },
    labels: {
      allLocations: "सभी एनसीआर क्षेत्र",
      allCategories: "सभी श्रेणियाँ",
      originalHeadline: "मूल शीर्षक",
      originalArticleNote:
        "अनुवादित संस्करण के साथ सत्यापन के लिए मूल स्रोत का शीर्षक, लिंक और पाठ नीचे सुरक्षित रखा गया है।",
      aiAnalysisTitle: "AI इंटेलिजेंस विश्लेषण",
      aiPhaseNotice:
        "स्वचालित Google Gemini बाजार प्रभाव विश्लेषण (स्रोत तथ्यों से पृथक)।",
      relatedNews: "संबंधित एनसीआर समाचार",
      summary: "मुख्य सारांश",
      source: "मूल स्रोत",
      published: "प्रकाशन",
      impactScore: "AI प्रभाव स्कोर",
      readingLanguage: "पढ़ने की भाषा",
      minRead: "मिनट पठन",
      noResults: "चयनित फ़िल्टर के लिए कोई एनसीआर समाचार नहीं मिला।",
      readingModeLabel: "ध्यान-मुक्त पठन मोड",
      fontSizeLabel: "फ़ॉन्ट आकार",
      lineSpacingLabel: "पंक्ति अंतराल",
      translatedFromEnToHi: "अंग्रेज़ी स्रोत से हिन्दी अनुवाद",
      translatedFromHiToEn: "हिन्दी → अंग्रेज़ी संस्करण",
    },
    locations: {
      Delhi: "दिल्ली",
      Gurugram: "गुरुग्राम",
      Noida: "नोएडा",
      "Greater Noida": "ग्रेटर नोएडा",
      Ghaziabad: "गाजियाबाद",
      Faridabad: "फरीदाबाद",
      Sohna: "सोहना",
      Manesar: "मानेसर",
      Jewar: "जेवर",
      "Yamuna Expressway": "यमुना एक्सप्रेसवे",
      Bhiwadi: "भिवाड़ी",
      Dharuhera: "धारूहेड़ा",
    },
    categories: {
      "Top Developments": "शीर्ष डेवलपमेंट्स",
      "High-Impact News": "उच्च-प्रभाव समाचार",
      "Government Announcements": "सरकारी घोषणाएँ",
      "Infrastructure Updates": "बुनियादी ढांचा अपडेट्स",
      "Market Developments": "बाजार गतिविधियाँ",
    },
    intelligenceCategories: {
      "Government & Policy": "सरकार और नीतियाँ",
      "RERA & Legal": "रेरा और कानूनी आदेश",
      "Infrastructure & Transport": "बुनियादी ढांचा और परिवहन",
      "New Projects & Launches": "नई परियोजनाएँ और लॉन्च",
      "Land & Urban Development": "भूमि और शहरी विकास",
      "Builders & Developers": "बिल्डर्स और डेवलपर्स",
      "Property Market & Prices": "प्रॉपर्टी बाजार और कीमतें",
      "Finance & Economy": "वित्त, होम लोन और अर्थव्यवस्था",
      "Industrial & Logistics": "औद्योगिक, वेयरहाउसिंग और डेटा सेंटर",
      "Authority & Civic Updates": "प्राधिकरण और नागरिक अपडेट्स",
    },
  },
};
