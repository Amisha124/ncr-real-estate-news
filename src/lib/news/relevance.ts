import {
  AnnouncementImplementationStatus,
  ExtractedEntitiesInfo,
  GovernmentAnnouncementInfo,
  ImpactLabel,
  IntelligenceCategory,
  NcrClassification,
  NcrLocation,
  NewsCategory,
} from "@/types/news";
import { NewsSourceConfig } from "@/types/collector";

const LOCATION_PATTERNS: { location: NcrLocation; terms: string[] }[] = [
  {
    location: "Jewar",
    terms: ["jewar", "noida international airport", "jewar airport", "nia jewar"],
  },
  {
    location: "Yamuna Expressway",
    terms: [
      "yamuna expressway",
      "yeida",
      "yamuna authority",
      "film city",
      "medical device park",
      "yamuna e-way",
    ],
  },
  {
    location: "Greater Noida",
    terms: [
      "greater noida",
      "noida extension",
      "greater noida west",
      "gnida",
      "knowledge park",
      "pari chowk",
      "bisrakh",
      "techzone",
    ],
  },
  {
    location: "Noida",
    terms: [
      "noida",
      "noida expressway",
      "noida authority",
      "aqua line",
      "sector 150",
      "sector 62",
      "sector 142",
      "sector 94",
    ],
  },
  {
    location: "Gurugram",
    terms: [
      "gurugram",
      "gurgaon",
      "dwarka expressway",
      "golf course extension",
      "southern peripheral road",
      "spr gurugram",
      "kherki daula",
      "cyber city",
      "dlf phase",
      "dlf cyber",
      "dlf gurugram",
      "dlf gurgaon",
      "dlf camellias",
      "dlf arbour",
      "gmda",
      "hrera",
    ],
  },
  {
    location: "Sohna",
    terms: ["sohna", "south of gurugram", "ddjay", "damdama", "sohna elevated"],
  },
  {
    location: "Manesar",
    terms: ["manesar", "imt manesar", "global city gurugram", "kmp expressway", "pachgaon", "bilaspur"],
  },
  {
    location: "Ghaziabad",
    terms: [
      "ghaziabad",
      "indirapuram",
      "vaishali",
      "vasundhara",
      "raj nagar extension",
      "sahibabad",
      "siddharth vihar",
      "crossings republik",
      "gda",
      "ghaziabad development authority",
      "hindon",
    ],
  },
  {
    location: "Faridabad",
    terms: [
      "faridabad",
      "greater faridabad",
      "neharpar",
      "ballabhgarh",
      "surajkund",
      "fng",
      "bata chowk",
    ],
  },
  {
    location: "Bhiwadi",
    terms: ["bhiwadi", "neemrana", "tapukara", "khushkhera"],
  },
  {
    location: "Dharuhera",
    terms: ["dharuhera", "rewari-dharuhera", "rewari nh-48", "bawal", "delhi-snb", "delhi-alwar rrts"],
  },
  {
    location: "Delhi",
    terms: [
      "delhi",
      "new delhi",
      "dda",
      "dwarka",
      "rohini",
      "karkardooma",
      "south delhi",
      "narela",
      "najafgarh",
      "dmrc",
      "delhi metro",
      "delhi-ncr",
      "delhi ncr",
      "ncr",
      "aerocity",
      "lutyens",
    ],
  },
];

const DIRECT_REAL_ESTATE_KEYWORDS = [
  "real estate",
  "realty",
  "property",
  "housing",
  "residential",
  "apartment",
  "apartments",
  "flat",
  "flats",
  "villa",
  "villas",
  "plot",
  "plots",
  "plotted",
  "township",
  "builder",
  "builders",
  "developer",
  "developers",
  "rera",
  "up rera",
  "up-rera",
  "hrera",
  "haryana rera",
  "delhi rera",
  "circle rate",
  "stamp duty",
  "registry",
  "registries",
  "floor area ratio",
  "far",
  "tod",
  "transit-oriented",
  "land acquisition",
  "land parcel",
  "land bank",
  "land auction",
  "e-auction",
  "allotment",
  "commercial",
  "office space",
  "shopping mall",
  "grade-a",
  "it park",
  "sez",
  "data center",
  "data centre",
  "warehousing",
  "logistics park",
  "reit",
  "rental",
  "rentals",
  "rent",
  "lease",
  "leasing",
  "homebuyer",
  "homebuyers",
  "occupancy certificate",
  "completion certificate",
  "master plan",
  "mpd",
  "zoning",
  "bylaws",
  "bye-laws",
  "redevelopment",
  "affordable housing",
  "luxury homes",
  "group housing",
  "unsold inventory",
  "housing demand",
];

const INDIRECT_REALTY_AND_INFRA_KEYWORDS = [
  "metro",
  "rrts",
  "namo bharat",
  "rapid rail",
  "expressway",
  "highway",
  "flyover",
  "airport",
  "industrial corridor",
  "freight corridor",
  "infrastructure",
  "smart city",
  "rbi",
  "repo rate",
  "nhb",
  "national housing bank",
  "prime lending rate",
  "plr",
  "monetary policy",
  "interest rate",
  "home loan",
  "home loans",
  "housing finance",
  "hfc",
  "mortgage",
  "emi",
  "construction cost",
  "cement",
  "steel",
  "dda",
  "yeida",
  "gnida",
  "noida authority",
  "gda",
  "gmda",
  "hsvp",
  "huda",
  "mcg",
  "hsiidc",
  "riico",
  "dtcp",
  "tdr",
  "clu",
  "nhai",
  "dmrc",
  "ncrtc",
  "ncrpb",
  "mohua",
];

const GOV_POLICY_TERMS = [
  "rera",
  "dda",
  "policy",
  "cabinet",
  "government",
  "govt",
  "ministry",
  "mohua",
  "authority",
  "circle rate",
  "stamp duty",
  "rbi",
  "repo rate",
  "regulation",
  "master plan",
  "notice",
  "notification",
  "circular",
  "guidelines",
  "bylaws",
  "bye-laws",
  "zoning",
  "supreme court",
  "high court",
  "ngt",
  "dtcp",
  "extension notice",
];

const INFRA_TERMS = [
  "metro",
  "expressway",
  "airport",
  "jewar",
  "rrts",
  "namo bharat",
  "rapid rail",
  "flyover",
  "corridor",
  "highway",
  "bridge",
  "rail",
  "infrastructure",
  "nhai",
  "dmrc",
  "ncrtc",
];

const HIGH_IMPACT_TERMS = [
  "rbi",
  "repo rate",
  "rera",
  "jewar",
  "dwarka expressway",
  "master plan",
  "circle rate",
  "stamp duty",
  "registry",
  "land acquisition",
  "supreme court",
  "cabinet",
  "billion",
  "crore",
  "surge",
  "record",
];

const KNOWN_AUTHORITIES: { label: string; patterns: string[] }[] = [
  { label: "Reserve Bank of India (RBI)", patterns: ["rbi", "reserve bank of india"] },
  { label: "National Housing Bank (NHB)", patterns: ["nhb", "national housing bank"] },
  { label: "MoHUA", patterns: ["mohua", "housing and urban affairs"] },
  { label: "DDA", patterns: ["dda", "delhi development authority"] },
  { label: "YEIDA", patterns: ["yeida", "yamuna expressway authority", "yamuna expressway industrial development authority"] },
  { label: "Noida Authority", patterns: ["noida authority"] },
  { label: "Greater Noida Authority (GNIDA)", patterns: ["gnida", "greater noida authority"] },
  { label: "Ghaziabad Development Authority (GDA)", patterns: ["gda", "ghaziabad development authority"] },
  { label: "GMDA", patterns: ["gmda", "gurugram metropolitan development authority"] },
  { label: "HSVP Haryana", patterns: ["hsvp", "huda", "haryana shehri vikas pradhikaran"] },
  { label: "HSIIDC", patterns: ["hsiidc"] },
  { label: "RIICO", patterns: ["riico"] },
  { label: "MCG Gurugram", patterns: ["mcg", "municipal corporation of gurugram"] },
  { label: "Haryana RERA", patterns: ["hrera", "haryana rera"] },
  { label: "UP RERA", patterns: ["up rera", "up-rera", "uttar pradesh real estate regulatory"] },
  { label: "Delhi RERA", patterns: ["delhi rera"] },
  { label: "DMRC", patterns: ["dmrc", "delhi metro rail"] },
  { label: "NCRTC", patterns: ["ncrtc", "namo bharat"] },
  { label: "NHAI", patterns: ["nhai", "national highways authority"] },
  { label: "NCR Planning Board", patterns: ["ncrpb", "ncr planning board"] },
  { label: "DTCP Haryana", patterns: ["dtcp", "town and country planning"] },
  { label: "Delhi Government", patterns: ["delhi govt", "delhi government", "gnctd"] },
  { label: "Haryana Government", patterns: ["haryana govt", "haryana government", "haryana cabinet"] },
  { label: "UP Government", patterns: ["up govt", "uttar pradesh government", "up cabinet"] },
  { label: "Supreme Court / High Court", patterns: ["supreme court", "delhi high court", "high court", "ngt"] },
];

const KNOWN_DEVELOPERS = [
  "DLF",
  "Godrej Properties",
  "Signature Global",
  "M3M",
  "Max Estates",
  "Eldeco",
  "Gaurs Group",
  "ATS",
  "Emaar India",
  "Trevoc",
  "Birla Estates",
  "Sobha",
  "Whiteland",
  "Experion",
  "Smartworld",
  "Bhutani",
  "County Group",
  "BPTP",
  "Omaxe",
  "Vatika",
  "Paras Buildtech",
  "Krisumi",
  "Trehan",
  "L&T Realty",
  "HDFC Capital",
  "Prestige",
  "Adani Realty",
  "Tata Housing",
  "Central Park",
  "Elan Group",
  "Landmark Group",
  "Supertech",
  "Lotus Greens",
  "Mahagun",
  "Amrapali",
  "Unitech",
  "Tarc",
  "Hero Realty",
  "Conscient",
  "ACE Group",
  "Gulshan",
  "Wave Group",
  "Venetian LDF",
];

const NON_REALTY_NOISE_TERMS = [
  "arrested",
  "seized",
  "murder",
  "robbery",
  "theft",
  "snatching",
  "accident",
  "outage",
  "power cut",
  "cricket",
  "ipl",
  "body",
  "dead",
  "killed",
  "injured",
  "suicide",
  "raped",
  "assault",
  "fir",
  "gangster",
  "narcotics",
  "drugs",
  "smuggling",
  "sweeping",
  "waterlogging",
  "heritage walk",
  "cultural walk",
  "flower show",
  "marathon",
  "video conference",
  "gem bidding",
  "silver rate",
  "gold rate",
  "pre-bid",
  "bid number",
  "content design",
  "empanelment of broker",
  "assistant director",
  "recruitment",
  "vacancy",
  "vacancies",
  "deputation",
  "retired personnel",
  "polls",
  "election",
  "seat-sharing",
  "lok sabha",
  "assembly polls",
  "madhya pradesh",
  "rooftop solar",
  "solar plant",
  "credit card",
  "mutual fund",
  "gold price",
  "silver price",
  "jewellery",
  "jabalpur",
  "kochi",
  "punjab land",
  "bike",
  "motorcycle",
  "scooter",
  "kawasaki",
  "synthetic drugs",
  "mdma",
  "school dropouts",
  "nios",
  "robotic dentistry",
  "hospital",
  "weapons seized",
  "murder plot",
  "conspiracy plot",
  "terror plot",
  "cursed fort",
  "lost city",
  "monument",
  "tourism",
  "sightseeing",
  "museum",
  "concert",
  "festival",
  "traffic advisory",
  "traffic jam",
  "aqi",
  "air quality",
  "smog",
  "cold wave",
  "heatwave",
  "dense fog",
  "passport",
  "visa",
  "neet",
  "jee",
  "exam",
  "paper leak",
  "stray dog",
  "bollywood",
  "film shooting",
  "stalked",
  "harassed",
  "threatens to kill",
  "technical glitch",
  "baggage",
  "co-operative bank",
  "cooperative bank",
  "co-op bank",
  "urban co-operative",
  "gramin bank",
  "nidhi",
  "chit fund",
  "forex reserves",
  "treasury bill",
  "t-bill",
  "sovereign gold bond",
  "payment aggregator",
  "kisan credit",
  "flights delayed",
  "flight delayed",
  "flights cancelled",
  "flight cancelled",
  "flight diverted",
  "indigo",
  "air india",
  "spicejet",
  "customs seized",
  "smuggled",
  "stray cattle",
  "dog bite",
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(haystack: string, term: string): boolean {
  const pattern = new RegExp(`\\b${escapeRegex(term.toLowerCase())}\\b`, "i");
  return pattern.test(haystack);
}

export function classifyIntelligenceCategory(
  headline: string,
  description: string,
  sourceType?: string
): IntelligenceCategory {
  const combined = `${headline} ${description}`.toLowerCase();

  if (
    /\b(rera|hrera|up rera|up-rera|delhi rera|supreme court|high court|nclt|nclat|ibbi|insolvency|bankruptcy|cirp|resolution plan|tribunal|penalty|fine|refund|defaulting builder|consumer commission|ngt|litigation)\b/i.test(
      combined
    )
  ) {
    return "RERA & Legal";
  }

  if (
    /\b(metro|rrts|namo bharat|rapid rail|expressway|airport|jewar|nhai|flyover|highway|corridor|bridge|rail link)\b/i.test(
      combined
    )
  ) {
    return "Infrastructure & Transport";
  }

  if (
    /\b(rbi|nhb|national housing bank|prime lending rate|plr|repo rate|home loan|housing finance|hfc|mortgage|emi|reit|reits|cement price|steel price|construction cost|interest rate)\b/i.test(
      combined
    )
  ) {
    return "Finance & Economy";
  }

  if (
    /\b(industrial park|warehousing|warehouse|logistics park|data center|data centre|it park|sez|imt manesar|hsiidc|riico|manufacturing cluster|medical device park|industrial estate)\b/i.test(
      combined
    )
  ) {
    return "Industrial & Logistics";
  }

  if (
    /\b(land acquisition|land auction|e-auction|allotment|master plan|mpd|zoning|land use|land parcel|land bank|sector development|group housing plots)\b/i.test(
      combined
    )
  ) {
    return "Land & Urban Development";
  }

  if (
    /\b(mcg|mcd|ndmc|gmda|yeida|gnida|noida authority|gda|dda|hsvp|civic|municipal|civic development)\b/i.test(
      combined
    ) &&
    /\b(civic|municipal|bus shelter|street|water|sewer|road|sanitation|drainage|parks|redevelopment|approves \d+ projects|e-auction|allotment|notice)\b/i.test(
      combined
    )
  ) {
    return "Authority & Civic Updates";
  }

  if (
    /\b(circle rate|stamp duty|policy|cabinet|bylaws|bye-laws|government|ministry|mohua|notification|far|transit-oriented|affordable housing policy|regulatory)\b/i.test(
      combined
    ) ||
    sourceType === "official"
  ) {
    return "Government & Policy";
  }

  if (
    /\b(launch|launches|launched|new project|township|plotted development|luxury homes|shopping mall|office space|commercial tower|mixed-use)\b/i.test(
      combined
    )
  ) {
    return "New Projects & Launches";
  }

  if (
    KNOWN_DEVELOPERS.some((d) => containsTerm(combined, d)) ||
    /\b(builder|developer|quarterly result|q1|q2|q3|q4|acquisition|joint venture|stake|pre-sales)\b/i.test(
      combined
    )
  ) {
    return "Builders & Developers";
  }

  if (
    /\b(yeida|gnida|noida authority|dda|gmda|hsvp|mcg|civic|municipal|authority)\b/i.test(
      combined
    )
  ) {
    return "Authority & Civic Updates";
  }

  return "Property Market & Prices";
}

export function extractBasicEntities(
  headline: string,
  description: string
): ExtractedEntitiesInfo {
  const text = `${headline}. ${description}`;
  const lower = text.toLowerCase();

  const authorities = KNOWN_AUTHORITIES.filter((auth) =>
    auth.patterns.some((p) => containsTerm(lower, p))
  ).map((a) => a.label);

  const developers = KNOWN_DEVELOPERS.filter((dev) => containsTerm(lower, dev));

  const projectMatches = text.match(
    /\b(?:Aravista|Noida Sports City|Singapore City|DLF Camellias|DLF Arbour|DLF Privana|Global City Gurugram|Dwarka Expressway|Noida International Airport|Jewar Airport|Film City|Southern Peripheral Road|Golf Course Extension|Delhi-Mumbai Expressway|Delhi-Dehradun Expressway|Aqua Line|Namo Bharat)\b/gi
  );
  const projects = Array.from(new Set((projectMatches ?? []).map((s) => s.trim()))).slice(0, 6);

  const amountMatches = text.match(
    /(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d+)?(?:\s?(?:-|–|to)\s?[\d,]+(?:\.\d+)?)?\s?(?:crore|cr|lakh|lakhs|million|billion|sq\s?ft|acre|acres)?/gi
  );
  const importantAmounts = Array.from(
    new Set((amountMatches ?? []).map((s) => s.trim()))
  ).slice(0, 5);

  const dateMatches = text.match(
    /\b(?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+202\d|(?:FY|Q[1-4]\s?FY)\d{2,4}|202[5-9])\b/gi
  );
  const importantDates = Array.from(
    new Set((dateMatches ?? []).map((s) => s.trim()))
  ).slice(0, 5);

  return {
    authorities: authorities.slice(0, 6),
    developers: developers.slice(0, 6),
    projects,
    importantDates,
    importantAmounts,
  };
}

export function detectGovernmentAnnouncement(
  headline: string,
  description: string,
  publisher: string,
  sourceType: string,
  dateKey: string,
  entities: ExtractedEntitiesInfo
): GovernmentAnnouncementInfo | null {
  const combined = `${headline} ${description}`.toLowerCase();

  const hasGovSignals =
    sourceType === "official" ||
    entities.authorities.length > 0 ||
    GOV_POLICY_TERMS.some((term) => containsTerm(combined, term));

  if (!hasGovSignals) return null;

  // Distinguish proposal vs confirmed approval strictly
  let implementationStatus: AnnouncementImplementationStatus = "Reported";
  if (
    /\b(proposed|proposal|draft|mooted|mulls|considering|under consideration|planned|to examine|panel formed|seeks feedback|public comments)\b/i.test(
      combined
    )
  ) {
    implementationStatus = /\b(considering|under consideration|mulls|seeks feedback)\b/i.test(
      combined
    )
      ? "Under Consideration"
      : "Proposed";
  } else if (/\b(completed|inaugurated|operational|opened to public|commissioned)\b/i.test(combined)) {
    implementationStatus = "Completed";
  } else if (
    /\b(underway|work starts|construction begins|rolling out|enforced|implementation)\b/i.test(
      combined
    )
  ) {
    implementationStatus = "Implementation Underway";
  } else if (/\b(approved|cleared|greenlit|nod|cabinet approves|sanctioned)\b/i.test(combined)) {
    implementationStatus = "Approved";
  } else if (
    sourceType === "official" ||
    /\b(notified|notification|circular|issued order|extension notice|revised|announced)\b/i.test(
      combined
    )
  ) {
    implementationStatus = "Officially Announced";
  }

  const effectiveMatch = `${headline} ${description}`.match(
    /(?:effective|from|w\.?e\.?f\.?)\s+((?:\d{1,2}\s+)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)/i
  );

  const issuingAuthority =
    entities.authorities[0] ?? (sourceType === "official" ? publisher : null);

  let affectedWho: string | null = null;
  if (/\b(homebuyer|allottee|flat buyer|resident|buyer)\b/i.test(combined)) {
    affectedWho = "Homebuyers, allottees & residential stakeholders";
  } else if (/\b(builder|developer|promoter)\b/i.test(combined)) {
    affectedWho = "Real estate developers & project promoters";
  } else if (/\b(farmer|landowner)\b/i.test(combined)) {
    affectedWho = "Landowners & urban development stakeholders";
  } else if (/\b(commuter|passenger|metro|expressway)\b/i.test(combined)) {
    affectedWho = "NCR commuters, corridor property owners & developers";
  }

  return {
    isGovernmentAnnouncement: true,
    issuingAuthority,
    announcementTitle: headline,
    actualAnnouncementDate: dateKey || null,
    affectedWho,
    whatChanges:
      description && description.length > 24
        ? description.slice(0, 260)
        : headline,
    effectiveDate: effectiveMatch?.[1]?.trim() ?? null,
    implementationStatus,
  };
}

export interface RelevanceResult {
  isRelevant: boolean;
  primaryLocation: NcrLocation;
  matchedLocations: NcrLocation[];
  category: NewsCategory;
  intelligenceCategory: IntelligenceCategory;
  ncrClassification: NcrClassification;
  impactLabel: ImpactLabel;
  keywords: string[];
  relevanceScore: number;
  entities: ExtractedEntitiesInfo;
  governmentAnnouncement: GovernmentAnnouncementInfo | null;
}

export function evaluateNcrRealtyRelevance(
  headline: string,
  description: string,
  source: Pick<NewsSourceConfig, "type" | "geographicCoverage" | "defaultCategory" | "publisher"> & {
    publisher?: string;
    sourceId?: string;
  },
  dateKey = ""
): RelevanceResult {
  const combined = `${headline} ${description}`.toLowerCase();
  const headlineLower = headline.toLowerCase();

  const matchedLocations: NcrLocation[] = [];
  const headlineMatchedLocations: NcrLocation[] = [];
  for (const entry of LOCATION_PATTERNS) {
    if (entry.terms.some((term) => containsTerm(combined, term))) {
      matchedLocations.push(entry.location);
    }
    if (entry.terms.some((term) => containsTerm(headlineLower, term))) {
      headlineMatchedLocations.push(entry.location);
    }
  }

  const matchedDirect = DIRECT_REAL_ESTATE_KEYWORDS.filter((kw) =>
    containsTerm(combined, kw)
  );
  const matchedIndirect = INDIRECT_REALTY_AND_INFRA_KEYWORDS.filter((kw) =>
    containsTerm(combined, kw)
  );
  const allKeywords = Array.from(
    new Set([...matchedDirect, ...matchedIndirect])
  ).slice(0, 8);

  const hasCrimePlotTrap =
    /\b(murder|terror|assassination|kidnap|conspiracy|revenge|attack)\s+plot\b/i.test(
      headlineLower
    );
  const hasNoiseInHeadline = NON_REALTY_NOISE_TERMS.some((term) =>
    containsTerm(headlineLower, term)
  );
  const hasDirectInHeadline =
    !hasCrimePlotTrap &&
    DIRECT_REAL_ESTATE_KEYWORDS.some((kw) => containsTerm(headlineLower, kw));

  // Exclude articles focused on non-NCR cities/states unless NCR geography is explicitly affected in the headline
  const OTHER_METRO_OR_NON_NCR_TERMS = [
    "mumbai",
    "navi mumbai",
    "maharera",
    "bengaluru",
    "bangalore",
    "hyderabad",
    "chennai",
    "pune",
    "kolkata",
    "ahmedabad",
    "nagpur",
    "mysuru",
    "prayagraj",
    "bhubaneswar",
    "odisha",
    "guruvayur",
    "indore",
    "surat",
    "karnataka hc",
    "karnataka high court",
    "bombay hc",
    "safidon",
    "kaithal",
    "panchkula",
    "hisar",
    "karnal",
    "rohtak",
    "sonepat",
    "sonipat",
    "ambala",
    "kurukshetra",
    "panipat",
    "lucknow",
    "kanpur",
    "varanasi",
    "jaipur",
    "chandigarh",
    "mohali",
    "thane",
    "kalyan",
    "nashik",
    "kochi",
    "coimbatore",
    "madurai",
    "visakhapatnam",
    "vizag",
    "vijayawada",
    "bhopal",
    "patna",
    "ranchi",
    "guwahati",
    "dehradun",
    "haridwar",
    "udaipur",
    "jodhpur",
    "ludhiana",
    "amritsar",
    "jalandhar",
    "jammu",
    "srinagar",
    "shimla",
    "thiruvananthapuram",
    "tirupati",
    "goa",
    "telangana",
    "maharashtra",
    "tamil nadu",
    "karnataka",
    "kerala",
    "gujarat",
    "west bengal",
  ];
  const mentionsOtherMetro = OTHER_METRO_OR_NON_NCR_TERMS.some((term) =>
    containsTerm(headlineLower, term)
  );
  // Strict guard: if a headline centers on Mumbai/MahaRERA/Kaithal/Panchkula/etc. without naming an NCR city
  // in the headline, reject it even if the description mentions a developer's Gurugram/Delhi headquarters.
  if (mentionsOtherMetro && headlineMatchedLocations.length === 0) {
    const emptyEntities: ExtractedEntitiesInfo = {
      authorities: [],
      developers: [],
      projects: [],
      importantDates: [],
      importantAmounts: [],
    };
    return {
      isRelevant: false,
      primaryLocation: "Delhi",
      matchedLocations: ["Delhi"],
      category: source.defaultCategory,
      intelligenceCategory: "Property Market & Prices",
      ncrClassification: "NCR Impact News",
      impactLabel: "Market Watch",
      keywords: [],
      relevanceScore: 0,
      entities: emptyEntities,
      governmentAnnouncement: null,
    };
  }

  // Exclude unrelated crime/outage stories unless direct real-estate terms appear in headline
  if (hasNoiseInHeadline && !hasDirectInHeadline) {
    const emptyEntities: ExtractedEntitiesInfo = {
      authorities: [],
      developers: [],
      projects: [],
      importantDates: [],
      importantAmounts: [],
    };
    return {
      isRelevant: false,
      primaryLocation: matchedLocations[0] ?? "Delhi",
      matchedLocations: matchedLocations.length > 0 ? matchedLocations : ["Delhi"],
      category: source.defaultCategory,
      intelligenceCategory: "Property Market & Prices",
      ncrClassification: "NCR Impact News",
      impactLabel: "Market Watch",
      keywords: [],
      relevanceScore: 0,
      entities: emptyEntities,
      governmentAnnouncement: null,
    };
  }

  const hasNcrGeography = matchedLocations.length > 0;
  const coreInfraOrMacroTerms = [
    "metro",
    "rrts",
    "namo bharat",
    "rapid rail",
    "expressway",
    "airport",
    "nhai",
    "dda",
    "yeida",
    "gnida",
    "noida authority",
    "master plan",
    "home loan",
    "home loans",
    "housing finance",
    "repo rate",
    "industrial corridor",
    "freight corridor",
  ];
  const hasCoreInfraOrMacro = matchedIndirect.some((kw) =>
    coreInfraOrMacroTerms.includes(kw)
  );
  const hasStrongRealtySignal =
    matchedDirect.length > 0 || hasCoreInfraOrMacro;

  const isMacroSource = source.geographicCoverage.includes("National Macro");
  const isOfficialMacroRealty =
    source.type === "official" &&
    (containsTerm(combined, "housing") ||
      containsTerm(combined, "home loan") ||
      containsTerm(combined, "real estate") ||
      containsTerm(combined, "repo rate") ||
      containsTerm(combined, "prime lending rate") ||
      containsTerm(combined, "plr") ||
      containsTerm(combined, "housing finance") ||
      containsTerm(combined, "urban development") ||
      containsTerm(combined, "urban housing") ||
      containsTerm(combined, "urban planning") ||
      containsTerm(combined, "urban affairs") ||
      containsTerm(combined, "urban transport") ||
      containsTerm(combined, "infrastructure") ||
      containsTerm(combined, "rera") ||
      containsTerm(combined, "rrts") ||
      containsTerm(combined, "master plan") ||
      containsTerm(combined, "zonal plan") ||
      containsTerm(combined, "building code") ||
      containsTerm(combined, "tdr") ||
      containsTerm(combined, "completion certificate") ||
      containsTerm(combined, "group housing") ||
      containsTerm(combined, "plot"));

  const isMacroRealtyPublication =
    isMacroSource &&
    !hasNoiseInHeadline &&
    !mentionsOtherMetro &&
    (containsTerm(headlineLower, "home loan") ||
      containsTerm(headlineLower, "home loans") ||
      containsTerm(headlineLower, "housing finance") ||
      containsTerm(headlineLower, "repo rate") ||
      containsTerm(headlineLower, "mpc") ||
      containsTerm(headlineLower, "rbi") ||
      containsTerm(headlineLower, "real estate") ||
      containsTerm(headlineLower, "housing") ||
      containsTerm(headlineLower, "rera") ||
      containsTerm(headlineLower, "insolvency") ||
      containsTerm(headlineLower, "reit") ||
      containsTerm(headlineLower, "stamp duty") ||
      containsTerm(headlineLower, "nhai") ||
      containsTerm(headlineLower, "residex")) &&
    (matchedDirect.length > 0 ||
      containsTerm(headlineLower, "repo rate") ||
      containsTerm(headlineLower, "mpc") ||
      containsTerm(headlineLower, "housing finance") ||
      containsTerm(headlineLower, "home loan"));

  // Regional NCR feeds only inherit default NCR location when non-NCR cities aren't named
  // Aggregated wire feeds (gnews-*) must explicitly match an NCR location in text
  const isWireAggregator =
    Boolean(source.sourceId?.startsWith("gnews-")) ||
    /\bwire\b/i.test(source.publisher ?? "");
  const isStrictlyNcrRegionalFeed =
    !isWireAggregator &&
    !source.geographicCoverage.includes("All NCR") &&
    !isMacroSource;

  const sourceDefaultLocation = isStrictlyNcrRegionalFeed
    ? source.geographicCoverage.find(
        (g): g is NcrLocation => g !== "All NCR" && g !== "National Macro"
      )
    : undefined;

  const isRegionalFeedWithRealtyTopic =
    Boolean(sourceDefaultLocation) && hasStrongRealtySignal && !mentionsOtherMetro;

  const isRelevant =
    (hasNcrGeography && hasStrongRealtySignal) ||
    (isOfficialMacroRealty && !mentionsOtherMetro) ||
    isMacroRealtyPublication ||
    isRegionalFeedWithRealtyTopic;

  const primaryLocation: NcrLocation =
    headlineMatchedLocations[0] ??
    (isMacroSource
      ? matchedLocations.includes("Delhi")
        ? "Delhi"
        : matchedLocations[0] ?? "Delhi"
      : matchedLocations[0] ?? sourceDefaultLocation ?? "Delhi");

  const finalLocations: NcrLocation[] =
    headlineMatchedLocations.length > 0
      ? Array.from(new Set([...headlineMatchedLocations, ...matchedLocations]))
      : matchedLocations.length > 0
      ? matchedLocations
      : [primaryLocation];

  let category: NewsCategory = source.defaultCategory;
  if (GOV_POLICY_TERMS.some((term) => containsTerm(combined, term))) {
    category = "Government Announcements";
  } else if (INFRA_TERMS.some((term) => containsTerm(combined, term))) {
    category = "Infrastructure Updates";
  } else if (
    matchedDirect.some((kw) =>
      ["price", "rental", "lease", "leasing", "reit", "commercial", "office space"].includes(kw)
    )
  ) {
    category = "Market Developments";
  } else if (HIGH_IMPACT_TERMS.filter((t) => containsTerm(combined, t)).length >= 2) {
    category = "High-Impact News";
  }

  const intelligenceCategory = classifyIntelligenceCategory(
    headline,
    description,
    source.type
  );

  let impactLabel: ImpactLabel = "Market Watch";
  if (category === "Government Announcements") {
    impactLabel = "Policy Shift";
  } else if (category === "Infrastructure Updates") {
    impactLabel = "Infrastructure Boost";
  } else if (HIGH_IMPACT_TERMS.some((term) => containsTerm(combined, term))) {
    impactLabel = "High Impact";
  } else if (
    containsTerm(combined, "growth") ||
    containsTerm(combined, "surge") ||
    containsTerm(combined, "demand")
  ) {
    impactLabel = "Positive Growth";
  }

  const relevanceScore = Math.min(
    10,
    Number(
      (
        4 +
        matchedLocations.length * 1.4 +
        matchedDirect.length * 1.1 +
        matchedIndirect.length * 0.8
      ).toFixed(1)
    )
  );

  const entities = extractBasicEntities(headline, description);
  const governmentAnnouncement = detectGovernmentAnnouncement(
    headline,
    description,
    source.publisher ?? "Official Source",
    source.type,
    dateKey,
    entities
  );

  const isDirectNcr =
    hasNcrGeography ||
    entities.authorities.some((a) =>
      ["DDA", "YEIDA", "Noida Authority", "Greater Noida Authority (GNIDA)", "GMDA", "HSVP Haryana", "MCG Gurugram", "Haryana RERA", "UP RERA", "Delhi RERA", "DMRC", "NCRTC", "DTCP Haryana", "Delhi Government", "Haryana Government", "UP Government"].includes(a)
    );
  const ncrClassification: NcrClassification = isDirectNcr
    ? "Direct NCR News"
    : "NCR Impact News";

  return {
    isRelevant,
    primaryLocation,
    matchedLocations: finalLocations,
    category,
    intelligenceCategory,
    ncrClassification,
    impactLabel,
    keywords: allKeywords,
    relevanceScore,
    entities,
    governmentAnnouncement,
  };
}
