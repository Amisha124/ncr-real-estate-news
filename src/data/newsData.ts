import { AiReportDigest, NewsArticle } from "@/types/news";

export const NEWS_ARTICLES: NewsArticle[] = [
  {
    id: "ncr-001",
    slug: "jewar-noida-international-airport-commercial-zone-masterplan",
    publisher: "NCR Realty Wire (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/jewar-terminal-cargo",
    originalUrl: "https://example.com/demo/jewar-airport-commercial-zone",
    originalLanguage: "en",
    publishedAt: "2026-12-12T10:15:00+05:30",
    dateKey: "2026-12-12",
    location: "Jewar",
    category: "Top Developments",
    impactLabel: "High Impact",
    impactScore: 9.4,
    readTimeMinutes: 4,
    imageUrl: "/images/news/jewar-airport.svg",
    imageAlt: "Jewar Noida International Airport terminal and aviation corridor illustration",
    isBreaking: true,
    isFeatured: true,
    isHighImpact: true,
    tags: ["Aviation Hub", "YEIDA", "Commercial Plots", "Cargo Park"],
    translations: {
      en: {
        headline:
          "Jewar Airport Phase-1 Commercial & Logistics Zone Opens Fresh Institutional Land Parcels Ahead of Cargo Operations",
        shortDescription:
          "YEIDA clears 240 hectares for aviation-linked hospitality, MRO facilities, and Grade-A warehousing around Noida International Airport.",
        summary:
          "The Yamuna Expressway Industrial Development Authority has notified a fresh tranche of mixed-use commercial and logistics land parcels adjacent to Noida International Airport in Jewar, triggering heightened institutional investor interest across southern NCR.",
        body: [
          "In a major milestone for Delhi NCR's eastern aviation corridor, authorities overseeing the Jewar airport ecosystem have approved phased allotment guidelines for 240 hectares earmarked for airport-linked hospitality, multi-modal logistics, and aircraft maintenance facilities.",
          "Real estate advisory desks report that institutional warehousing developers and hospitality chains have accelerated feasibility evaluations along Sector 22D, Sector 28, and the proposed Rapid Rail alignment connecting Jewar to Ghaziabad and IGI Airport.",
          "With road interchanges connecting the Yamuna Expressway to the Delhi-Mumbai Expressway Spur nearing operational readiness, residential plot benchmarks within a 12-kilometre radius have seen disciplined institutional re-rating over the past two quarters.",
          "Urban planners caution homebuyers to verify YEIDA layout approvals and RERA registration numbers prior to committing capital to private plotted colonies outside notified sector boundaries."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Institutional demand around Jewar is shifting from speculative plot buying toward structured logistics, hospitality, and Grade-A mixed-use development.",
          priceImpactOutlook:
            "Medium-term appreciation bias (+11% to +16% over 18–24 months) in notified YEIDA residential and commercial sectors.",
          affectedSegments: [
            "Grade-A Warehousing & Cold Chain",
            "Airport Hospitality & Retail",
            "Notified Plotted Townships",
          ],
          actionableInsight:
            "Prioritize YEIDA-notified sectors with confirmed trunk water, power, and expressway interchange frontage over unapproved peripheral plots.",
        },
      },
      hi: {
        headline:
          "जेवर एयरपोर्ट फेज-1 के कमर्शियल और लॉजिस्टिक्स ज़ोन में कार्गो संचालन से पहले नए संस्थागत भूखंड खुले",
        shortDescription:
          "यीडा ने नोएडा इंटरनेशनल एयरपोर्ट के पास हॉस्पिटैलिटी, एमआरओ और ग्रेड-ए वेयरहाउसिंग के लिए 240 हेक्टेयर भूमि को मंजूरी दी।",
        summary:
          "यमुना एक्सप्रेसवे औद्योगिक विकास प्राधिकरण (YEIDA) ने जेवर स्थित नोएडा इंटरनेशनल एयरपोर्ट के निकट मिश्रित उपयोग वाले वाणिज्यिक और लॉजिस्टिक्स भूखंडों की नई श्रृंखला अधिसूचित की है, जिससे दक्षिणी एनसीआर में संस्थागत निवेशकों की रुचि बढ़ी है।",
        body: [
          "दिल्ली एनसीआर के पूर्वी एविएशन कॉरिडोर के लिए एक महत्वपूर्ण कदम के रूप में, जेवर एयरपोर्ट से जुड़े इकोसिस्टम के लिए 240 हेक्टेयर क्षेत्र के चरणबद्ध आवंटन दिशानिर्देशों को मंजूरी दे दी गई है।",
          "रियल एस्टेट सलाहकारों के अनुसार सेक्टर 22D, सेक्टर 28 और प्रस्तावित रैपिड रेल कॉरिडोर के आसपास वेयरहाउसिंग डेवलपर्स और होटल समूहों की सक्रियता तेजी से बढ़ी है।",
          "यमुना एक्सप्रेसवे को दिल्ली-मुंबई एक्सप्रेसवे स्पर से जोड़ने वाले इंटरचेंज के तैयार होने से 12 किमी दायरे में आवासीय भूखंडों के मूल्यांकन में स्थिर सुधार देखा गया है।",
          "शहरी नियोजकों ने खरीदारों को सलाह दी है कि निजी कॉलोनियों में निवेश से पहले यीडा लेआउट स्वीकृति और यूपी रेरा पंजीकरण की पुष्टि अवश्य करें।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "जेवर क्षेत्र में मांग अब सट्टा आधारित प्लॉट खरीद से हटकर संगठित लॉजिस्टिक्स और संस्थागत वाणिज्यिक परियोजनाओं की ओर बढ़ रही है।",
          priceImpactOutlook:
            "अधिसूचित यीडा सेक्टरों में अगले 18-24 महीनों में 11% से 16% तक मध्यम अवधि की मूल्य वृद्धि का अनुमान।",
          affectedSegments: [
            "ग्रेड-ए वेयरहाउसिंग",
            "एयरपोर्ट हॉस्पिटैलिटी एवं रिटेल",
            "अधिसूचित आवासीय प्लॉट सेक्टर",
          ],
          actionableInsight:
            "बिना स्वीकृत बाहरी कॉलोनियों के बजाय यीडा द्वारा अनुमोदित सेक्टरों को प्राथमिकता दें जहाँ बुनियादी ढांचा सुनिश्चित है।",
        },
      },
    },
  },
  {
    id: "ncr-002",
    slug: "dwarka-expressway-gurugram-sector-102-113-transit-oriented-far",
    publisher: "Haryana Urban Desk (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/dwarka-expressway-tod",
    originalUrl: "https://example.com/demo/dwarka-expressway-tod-policy",
    originalLanguage: "en",
    publishedAt: "2026-12-12T08:45:00+05:30",
    dateKey: "2026-12-12",
    location: "Gurugram",
    category: "High-Impact News",
    impactLabel: "Policy Shift",
    impactScore: 9.1,
    readTimeMinutes: 5,
    imageUrl: "/images/news/gurugram-skyline.svg",
    imageAlt: "Gurugram high-rise residential towers along Dwarka Expressway",
    isBreaking: true,
    isFeatured: true,
    isHighImpact: true,
    tags: ["Dwarka Expressway", "TOD Policy", "FAR Norms", "Luxury Housing"],
    translations: {
      en: {
        headline:
          "Gurugram Metro & Dwarka Expressway TOD Corridor Guidelines Updated to Streamline Mixed-Use High-Rise Approvals",
        shortDescription:
          "Revised Transit-Oriented Development norms clarify purchasable FAR caps and green mobility integration across Sectors 102–113.",
        summary:
          "Town planning authorities in Haryana have issued updated operational clarifications for Transit-Oriented Development (TOD) zones bordering the Dwarka Expressway and the sanctioned Millennium City Centre–Cyber City metro loop.",
        body: [
          "Developers operating along Sectors 102 to 113 on the Dwarka Expressway received clarity this week on Floor Area Ratio (FAR) calculation, public plaza obligations, and multi-level parking integration under Haryana's TOD framework.",
          "With the full signal-free stretch linking Shiv Murti in Delhi to Kherki Daula driving brisk end-user handovers, residential absorption in Gurugram's New Sectors has shifted firmly toward larger 3BHK and 4BHK configurations.",
          "Analysts point out that the new guidelines mandate dedicated pedestrian skywalk provisions and stormwater recharge pits before occupancy certificates are cleared for high-density towers.",
          "Market watchers expect steady launch velocity in Q1 2027, though buyers remain sensitive to maintenance corpus transparency and timely RERA compliance."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Clearer TOD rules reduce approval bottlenecks for integrated high-rise projects along Dwarka Expressway while enforcing stricter civic infrastructure rules.",
          priceImpactOutlook:
            "Sustained upward stability (+8% to +12% YoY) in completed and near-possession luxury developments.",
          affectedSegments: [
            "Upper-Mid & Luxury Apartments",
            "High-Street Retail Plazas",
            "Mixed-Use TOD Parcels",
          ],
          actionableInsight:
            "Evaluate projects with completed approach roads and verified Haryana RERA quarterly progress filings.",
        },
      },
      hi: {
        headline:
          "द्वारका एक्सप्रेसवे और गुरुग्राम मेट्रो टीओडी कॉरिडोर के नियमों में संशोधन, मिश्रित हाई-राइज मंजूरियां होंगी सरल",
        shortDescription:
          "संशोधित ट्रांजिट-ओरिएंटेड डेवलपमेंट दिशानिर्देशों में सेक्टर 102-113 के लिए एफएआर सीमा और ग्रीन मोबिलिटी प्रावधान स्पष्ट किए गए।",
        summary:
          "हरियाणा के नगर नियोजन विभाग ने द्वारका एक्सप्रेसवे और स्वीकृत गुरुग्राम मेट्रो लूप से सटे ट्रांजिट-ओरिएंटेड डेवलपमेंट (TOD) क्षेत्रों के लिए अद्यतन परिचालन दिशानिर्देश जारी किए हैं।",
        body: [
          "द्वारका एक्सप्रेसवे के सेक्टर 102 से 113 में सक्रिय डेवलपर्स को इस सप्ताह हरियाणा की टीओडी नीति के तहत एफएआर गणना, सार्वजनिक प्लाजा और मल्टी-लेवल पार्किंग नियमों पर स्पष्टता मिली है।",
          "दिल्ली के शिव मूर्ति से खेड़की दौला तक सिग्नल-फ्री कनेक्टिविटी के बाद गुरुग्राम के नए सेक्टरों में 3BHK और 4BHK घरों की एंड-यूज़र मांग मजबूत बनी हुई है।",
          "नए नियमों के तहत हाई-डेंसिटी टावरों को ऑक्यूपेंसी सर्टिफिकेट मिलने से पहले पैदल स्काईवॉक और वर्षा जल संचयन व्यवस्था अनिवार्य होगी।",
          "बाजार विश्लेषकों का मानना है कि आगामी तिमाही में नए लॉन्च संतुलित रहेंगे और खरीदार रेरा अनुपालन पर विशेष ध्यान दे रहे हैं।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "स्पष्ट टीओडी नियमों से द्वारका एक्सप्रेसवे पर परियोजनाओं की मंजूरी प्रक्रिया तेज होगी और नागरिक बुनियादी ढांचा मजबूत होगा।",
          priceImpactOutlook:
            "तैयार और शीघ्र पजेशन वाले लक्ज़री प्रोजेक्ट्स में सालाना 8% से 12% की स्थिर बढ़त संभव।",
          affectedSegments: [
            "लक्ज़री एवं अपर-मिड अपार्टमेंट",
            "हाई-स्ट्रीट रिटेल",
            "टीओडी मिश्रित प्रोजेक्ट्स",
          ],
          actionableInsight:
            "खरीदारी से पहले हरियाणा रेरा की त्रैमासिक प्रगति रिपोर्ट और अप्रोच रोड की स्थिति जांचें।",
        },
      },
    },
  },
  {
    id: "ncr-003",
    slug: "delhi-dda-tod-transit-hub-karkardooma-dwarka-redevelopment",
    publisher: "Capital Policy Gazette (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/delhi-dda-redev",
    originalUrl: "https://example.com/demo/delhi-dda-redevelopment-policy",
    originalLanguage: "en",
    publishedAt: "2026-12-11T17:30:00+05:30",
    dateKey: "2026-12-11",
    location: "Delhi",
    category: "Government Announcements",
    impactLabel: "Policy Shift",
    impactScore: 8.9,
    readTimeMinutes: 4,
    imageUrl: "/images/news/delhi-policy.svg",
    imageAlt: "Delhi civic governance building and urban redevelopment illustration",
    isBreaking: true,
    isFeatured: true,
    isHighImpact: true,
    tags: ["DDA", "MPD 2041", "Karkardooma", "Urban Renewal"],
    translations: {
      en: {
        headline:
          "DDA Announces Fast-Track Window for East Delhi & Dwarka Transit-Oriented Redevelopment Parcels Under MPD-2041 Framework",
        shortDescription:
          "Single-window digital clearance aims to unlock vertical housing supply and modern commercial plazas near metro interchanges.",
        summary:
          "The Delhi Development Authority has unveiled a streamlined digital approval window for integrated redevelopment hubs in Karkardooma, Dwarka Sub-City, and Rohini, aligning urban density norms with multi-modal metro corridors.",
        body: [
          "Addressing longstanding supply constraints within NCT Delhi, the DDA announced an automated scrutiny portal for Transit-Oriented Development (TOD) parcels and cooperative group housing society redevelopment proposals.",
          "Under the framework aligned with Master Plan for Delhi (MPD-2041) principles, eligible plots within 500 metres of major metro interchanges can unlock higher composite density subject to 20% green open space retention.",
          "Property consultants note that East Delhi's Karkardooma hub and West Delhi's Dwarka Sectors 19–23 stand to benefit first from modern mixed-use inventory that matches suburban NCR amenities.",
          "Industry associations welcomed the move, emphasizing that predictable timeline commitments for fire, airport height, and municipal NOCs will determine actual private participation."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Digital single-window clearances could revive stalled intra-Delhi redevelopment supply, offering an alternative to suburban NCR migration.",
          priceImpactOutlook:
            "Positive sentiment (+6% to +9%) for compliant redevelopment societies near Blue and Pink Line interchanges.",
          affectedSegments: [
            "CGHS Redevelopment",
            "Intra-Delhi High-Rise Housing",
            "Metro-Linked Retail",
          ],
          actionableInsight:
            "Track DDA portal notifications for society-level FAR uplift eligibility in Dwarka and East Delhi.",
        },
      },
      hi: {
        headline:
          "डीडीए ने एमपीडी-2041 ढांचे के तहत पूर्वी दिल्ली और द्वारका टीओडी पुनर्विकास के लिए फास्ट-ट्रैक विंडो की घोषणा की",
        shortDescription:
          "मेट्रो इंटरचेंज के पास आधुनिक आवास और कमर्शियल प्लाजा के लिए सिंगल-विंडो डिजिटल मंजूरी प्रणाली शुरू।",
        summary:
          "दिल्ली विकास प्राधिकरण (DDA) ने कड़कड़डूमा, द्वारका उप-नगरी और रोहिणी में एकीकृत पुनर्विकास केंद्रों के लिए डिजिटल स्वीकृति प्रक्रिया को सरल बनाने की घोषणा की है।",
        body: [
          "राष्ट्रीय राजधानी क्षेत्र दिल्ली में नए आवास की कमी को दूर करने के लिए डीडीए ने टीओडी भूखंडों और सहकारी समूह आवास समितियों के पुनर्विकास प्रस्तावों हेतु स्वचालित जांच पोर्टल लॉन्च किया है।",
          "मास्टर प्लान दिल्ली (MPD-2041) के सिद्धांतों के अनुरूप, प्रमुख मेट्रो इंटरचेंज के 500 मीटर दायरे वाले भूखंडों को 20% हरित क्षेत्र की शर्त के साथ अतिरिक्त घनत्व मिल सकेगा।",
          "विशेषज्ञों के अनुसार पूर्वी दिल्ली का कड़कड़डूमा हब और द्वारका के सेक्टर 19-23 आधुनिक मिश्रित-उपयोग परियोजनाओं से सबसे पहले लाभान्वित होंगे।",
          "उद्योग संगठनों ने इस पहल का स्वागत करते हुए अग्निशमन और नगर निगम एनओसी की समयबद्ध सीमा तय करने पर जोर दिया है।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "डिजिटल सिंगल-विंडो मंजूरी से दिल्ली के भीतर रुकी हुई पुनर्विकास आपूर्ति को गति मिल सकती है।",
          priceImpactOutlook:
            "मेट्रो इंटरचेंज से सटे वैध पुनर्विकास क्षेत्रों में +6% से +9% तक सकारात्मक मूल्य रुझान।",
          affectedSegments: [
            "सीजीएचएस पुनर्विकास",
            "दिल्ली शहरी हाई-राइज",
            "मेट्रो रिटेल हब",
          ],
          actionableInsight:
            "द्वारका और पूर्वी दिल्ली की सोसाइटियों के लिए डीडीए की टीओडी अधिसूचना पर नजर रखें।",
        },
      },
    },
  },
  {
    id: "ncr-004",
    slug: "noida-expressway-grade-a-office-ai-data-center-leasing-surge",
    publisher: "NCR Commercial Monitor (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/noida-office-data",
    originalUrl: "https://example.com/demo/noida-grade-a-office-leasing",
    originalLanguage: "en",
    publishedAt: "2026-12-11T14:20:00+05:30",
    dateKey: "2026-12-11",
    location: "Noida",
    category: "Market Developments",
    impactLabel: "Positive Growth",
    impactScore: 8.7,
    readTimeMinutes: 4,
    imageUrl: "/images/news/noida-commercial.svg",
    imageAlt: "Noida Expressway glass IT towers and commercial office hub",
    isFeatured: false,
    isHighImpact: true,
    tags: ["Noida Expressway", "GCC Leasing", "Data Centers", "Commercial"],
    translations: {
      en: {
        headline:
          "Noida Expressway Captures 42% of NCR's New Grade-A Office & Data Center Commitments in Q4",
        shortDescription:
          "Global Capability Centres and hyperscale cloud operators expand along Sectors 126–144, boosting adjacent residential rental yields.",
        summary:
          "Leasing volumes along the Noida–Greater Noida Expressway hit a multi-year high in Q4 2026, led by technology GCCs, semiconductor design firms, and AI-ready data center campuses.",
        body: [
          "Fresh quarterly commercial real estate tracking reveals that Noida Expressway Sectors 126, 132, 135, and 142 accounted for 42% of total net office absorption across Delhi NCR during the October–December cycle.",
          "Competitive rentals—averaging 35% lower than prime Gurugram Cyber Hub benchmarks—paired with dual-grid power reliability for data centers have drawn multinational expansions.",
          "Residential brokers operating in Sectors 128, 137, and 150 report that corporate tenant demand has lifted 2BHK and 3BHK rental yields by 140 basis points year-on-year.",
          "Consultants highlight that completion of the FNG connectivity link and Aqua Line extension will further compress commute times for Noida's growing workforce."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Strong GCC and data center absorption anchors Noida's commercial fundamentals and cushions adjacent residential rental yields.",
          priceImpactOutlook:
            "Rental yield expansion (+100–150 bps) and steady capital appreciation (+7% to +10%) along Sectors 128–150.",
          affectedSegments: [
            "Grade-A IT/GCC Offices",
            "Hyperscale Data Centers",
            "Rental-Focused Residential",
          ],
          actionableInsight:
            "Monitor ready-to-move apartments along Sector 137–143 where corporate leasing spillover is strongest.",
        },
      },
      hi: {
        headline:
          "चौथी तिमाही में एनसीआर के 42% नए ग्रेड-ए ऑफिस और डेटा सेंटर सौदे नोएडा एक्सप्रेसवे पर दर्ज",
        shortDescription:
          "सेक्टर 126-144 में ग्लोबल कैपेबिलिटी सेंटर्स और क्लाउड कंपनियों के विस्तार से आवासीय किराया आय में उछाल।",
        summary:
          "नोएडा-ग्रेटर नोएडा एक्सप्रेसवे पर 2026 की चौथी तिमाही में ऑफिस लीजिंग ने बहु-वर्षीय रिकॉर्ड बनाया है, जिसमें टेक जीसीसी और एआई डेटा सेंटर परिसरों की प्रमुख हिस्सेदारी रही।",
        body: [
          "ताजा वाणिज्यिक रियल एस्टेट आंकड़ों के अनुसार सेक्टर 126, 132, 135 और 142 ने अक्टूबर-दिसंबर चक्र में दिल्ली एनसीआर के कुल नेट ऑफिस अवशोषण का 42% हिस्सा हासिल किया।",
          "गुरुग्राम साइबर हब की तुलना में किफायती किराये और डेटा केंद्रों के लिए मजबूत बिजली ढांचे ने बहुराष्ट्रीय कंपनियों को आकर्षित किया है।",
          "सेक्टर 128, 137 और 150 में कॉरपोरेट किरायेदारों की मांग से आवासीय किराया प्रतिफल में सालाना 140 बेसिस पॉइंट की बढ़त दर्ज हुई है।",
          "विश्लेषकों के अनुसार एफएनजी लिंक और एक्वा लाइन विस्तार से नोएडा के कार्यबल का आवागमन और सुगम होगा।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "जीसीसी और डेटा सेंटर निवेश से नोएडा का कमर्शियल आधार मजबूत हुआ है, जिससे आसपास के आवासीय किराये को सहारा मिला है।",
          priceImpactOutlook:
            "सेक्टर 128-150 में रेंटल यील्ड में +100-150 बीपीएस सुधार और 7-10% स्थिर मूल्य वृद्धि।",
          affectedSegments: [
            "ग्रेड-ए आईटी/जीसीसी ऑफिस",
            "हाइपरस्केल डेटा सेंटर",
            "किराया-केंद्रित आवास",
          ],
          actionableInsight:
            "सेक्टर 137-143 में रेडी-टू-मूव अपार्टमेंट में कॉरपोरेट किराये की मांग सबसे मजबूत है।",
        },
      },
    },
  },
  {
    id: "ncr-005",
    slug: "ghaziabad-rrts-namo-bharat-transit-corridor-property-repricing",
    publisher: "Infra & Mobility Times (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/ghaziabad-rrts",
    originalUrl: "https://example.com/demo/ghaziabad-rrts-corridor-impact",
    originalLanguage: "hi",
    publishedAt: "2026-12-10T18:10:00+05:30",
    dateKey: "2026-12-10",
    location: "Ghaziabad",
    category: "Infrastructure Updates",
    impactLabel: "Infrastructure Boost",
    impactScore: 8.8,
    readTimeMinutes: 4,
    imageUrl: "/images/news/metro-rrts.svg",
    imageAlt: "Namo Bharat RRTS rapid transit train passing Ghaziabad urban corridor",
    isHighImpact: true,
    tags: ["RRTS Namo Bharat", "Indirapuram", "Raj Nagar Extension", "Transit"],
    translations: {
      en: {
        headline:
          "Ghaziabad RRTS & Metro Interchange Ridership Surge Sparks Fresh Redevelopment Interest Across Sahibabad–Raj Nagar Extension",
        shortDescription:
          "Commute time reductions under 25 minutes to Central Delhi drive mid-income housing upgrades near Sahibabad and Duhai stations.",
        summary:
          "Growing commuter adoption on the Delhi–Ghaziabad–Meerut Namo Bharat RRTS corridor is reshaping residential preferences across Ghaziabad, lifting demand in Vasundhara, Indirapuram, and Raj Nagar Extension.",
        body: [
          "With seamless integration between the Namo Bharat Rapid Rail stations and Delhi Metro Blue/Red lines, Ghaziabad's transit-adjacent micro-markets have recorded a noticeable uptick in end-user buyer enquiries.",
          "Data compiled by NCR housing portals indicates that 3BHK mid-segment resale and new launch transactions within 2 kilometres of Sahibabad, Ghaziabad, and Guldhar RRTS stations rose 19% over the previous six-month baseline.",
          "Municipal planners are also upgrading feeder e-bus loops and last-mile footpaths along GT Road and NH-9 to alleviate peak-hour bottlenecks.",
          "Industry experts note that Ghaziabad continues to offer strong affordability relative to Noida and Gurugram for salaried families seeking larger floor plates."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "High-speed RRTS connectivity is converting Ghaziabad from a budget overflow market into a well-connected mid-income commuter hub.",
          priceImpactOutlook:
            "Steady 7%–11% appreciation in station-adjacent compliant societies with modern club amenities.",
          affectedSegments: [
            "Mid-Income 3BHK Housing",
            "Transit-Adjacent Retail",
            "Plotted Redevelopment",
          ],
          actionableInsight:
            "Focus on projects within 10 minutes of Sahibabad, Ghaziabad, or Guldhar RRTS stations with clear GDA completion certificates.",
        },
      },
      hi: {
        headline:
          "गाजियाबाद आरआरटीएस और मेट्रो इंटरचेंज की बढ़ती यात्रियों की संख्या से साहिबाबाद-राज नगर एक्सटेंशन में प्रॉपर्टी मांग बढ़ी",
        shortDescription:
          "मध्य दिल्ली तक 25 मिनट से कम के सफर ने वसुंधरा, इंदिरापुरम और दुहाई स्टेशनों के पास मिड-इनकम घरों की मांग को गति दी।",
        summary:
          "दिल्ली-गाजियाबाद-मेरठ नमो भारत आरआरटीएस कॉरिडोर पर यात्रियों की बढ़ती संख्या गाजियाबाद के आवासीय बाजार को नई दिशा दे रही है।",
        body: [
          "नमो भारत रैपिड रेल स्टेशनों और दिल्ली मेट्रो की ब्लू व रेड लाइनों के सहज जुड़ाव से गाजियाबाद के ट्रांजिट-आधारित क्षेत्रों में खरीदारों की पूछताछ में उल्लेखनीय वृद्धि हुई है।",
          "प्रॉपर्टी पोर्टल्स के आंकड़ों के अनुसार साहिबाबाद, गाजियाबाद और गुलधर आरआरटीएस स्टेशनों के 2 किमी दायरे में 3BHK लेनदेन पिछले छह महीनों में 19% बढ़े हैं।",
          "नगर निगम जीटी रोड और एनएच-9 पर फीडर ई-बस और पैदल मार्गों को बेहतर बना रहा है ताकि पीक आवर्स में जाम कम हो।",
          "विशेषज्ञों के अनुसार नोएडा और गुरुग्राम की तुलना में गाजियाबाद अभी भी बड़े फ्लैट चाहने वाले परिवारों के लिए किफायती विकल्प बना हुआ है।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "तेज आरआरटीएस कनेक्टिविटी गाजियाबाद को एक मजबूत मिड-इनकम कम्यूटर हब में बदल रही है।",
          priceImpactOutlook:
            "स्टेशन के नजदीक वैध सोसाइटियों में 7% से 11% की स्थिर वृद्धि संभावित।",
          affectedSegments: [
            "मिड-इनकम 3BHK आवास",
            "स्टेशन-आधारित रिटेल",
            "पुनर्विकास कॉलोनियाँ",
          ],
          actionableInsight:
            "जीडीए पूर्णता प्रमाणपत्र वाली सोसाइटियों को चुनें जो आरआरटीएस स्टेशन से 10 मिनट की दूरी पर हों।",
        },
      },
    },
  },
  {
    id: "ncr-006",
    slug: "greater-noida-west-aqua-line-extension-stalled-projects-resolution",
    publisher: "UP Realty & RERA Desk (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/greater-noida-aqua-line",
    originalUrl: "https://example.com/demo/greater-noida-west-metro-update",
    originalLanguage: "hi",
    publishedAt: "2026-12-10T11:40:00+05:30",
    dateKey: "2026-12-10",
    location: "Greater Noida",
    category: "Top Developments",
    impactLabel: "High Impact",
    impactScore: 9.0,
    readTimeMinutes: 5,
    imageUrl: "/images/news/greater-noida-township.svg",
    imageAlt: "Greater Noida West residential towers and green boulevard",
    isFeatured: false,
    isHighImpact: true,
    tags: ["Greater Noida West", "Aqua Line Metro", "Registry Drive", "RERA"],
    translations: {
      en: {
        headline:
          "Greater Noida West Registry Drive Crosses New Milestone as Aqua Line Metro Extension Tenders Enter Execution Stage",
        shortDescription:
          "Co-developer packages under UP's Amitabh Kant committee recommendations accelerate flat registries across Noida Extension sectors.",
        summary:
          "Homebuyers in Greater Noida West received dual relief this week as the authority's legacy dues restructuring unlocked thousands of pending sub-lease registries alongside visible civil progress on the Sector 51–Knowledge Park V metro corridor.",
        body: [
          "Following the state government's zero-period waiver and structured co-developer framework, Greater Noida Industrial Development Authority (GNIDA) confirmed that more than 14,500 flat registries have been executed in stalled and semi-finished societies this year.",
          "Simultaneously, utility shifting and geotechnical piling along the Greater Noida West Aqua Line extension via Ek Murti Chowk have lifted buyer confidence in Sectors 1, 2, 3, and 16B.",
          "Legal observers note that transparent escrow monitoring by UP RERA has reduced project abandonment risk while encouraging national developers to enter Noida Extension via joint development.",
          "With land reserve rates revised earlier this year, new launches in Greater Noida West are targeting lower-density club townships rather than ultra-dense clusters."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Registry resolution combined with confirmed metro execution removes the primary risk overhang that held back Greater Noida West for years.",
          priceImpactOutlook:
            "Strong re-rating potential (+10% to +14%) in completed societies with clear OC/CC and active metro frontage.",
          affectedSegments: [
            "Mid-Segment Family Apartments",
            "Completed Resale Inventory",
            "Joint-Development Townships",
          ],
          actionableInsight:
            "Verify whether a society has opted into the GNIDA dues settlement scheme before buying resale units.",
        },
      },
      hi: {
        headline:
          "ग्रेटर नोएडा वेस्ट में फ्लैट रजिस्ट्री अभियान ने नया मुकाम छुआ, एक्वा लाइन मेट्रो विस्तार का कार्य जमीनी स्तर पर तेज",
        shortDescription:
          "यूपी सरकार के बकाया समाधान पैकेज से नोएडा एक्सटेंशन के हजारों घर खरीदारों को रजिस्ट्री में मिली बड़ी राहत।",
        summary:
          "ग्रेटर नोएडा वेस्ट के निवासियों को इस सप्ताह दोहरी सकारात्मक खबर मिली—एक ओर बकाया पुनर्गठन से हजारों सब-लीज रजिस्ट्रियां पूरी हुईं, वहीं सेक्टर 51-नॉलेज पार्क V मेट्रो कॉरिडोर का कार्य भी गति पकड़ रहा है।",
        body: [
          "राज्य सरकार के ज़ीरो-पीरियड लाभ और सह-डेवलपर नीति के तहत ग्रेटर नोएडा प्राधिकरण (GNIDA) ने पुष्टि की है कि इस वर्ष रुकी हुई सोसाइटियों में 14,500 से अधिक फ्लैटों की रजिस्ट्री पूरी हो चुकी है।",
          "साथ ही एक मूर्ति चौक होते हुए एक्वा लाइन मेट्रो विस्तार के लिए यूटिलिटी शिफ्टिंग और पाइलिंग कार्य से सेक्टर 1, 2, 3 और 16B में खरीदारों का भरोसा बढ़ा है।",
          "यूपी रेरा द्वारा एस्क्रो खातों की सख्त निगरानी से नए प्रोजेक्ट्स में देरी का जोखिम कम हुआ है और बड़े राष्ट्रीय डेवलपर्स संयुक्त विकास की ओर बढ़ रहे हैं।",
          "नए प्रोजेक्ट्स अब अत्यधिक भीड़ वाले क्लस्टर के बजाय कम-घनत्व वाली टाउनशिप पर ध्यान केंद्रित कर रहे हैं।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "रजिस्ट्री समाधान और मेट्रो निर्माण की शुरुआत ने ग्रेटर नोएडा वेस्ट की सबसे बड़ी बाधा को दूर किया है।",
          priceImpactOutlook:
            "ओसी/सीसी प्राप्त तैयार सोसाइटियों और मेट्रो मार्ग के पास 10% से 14% तक री-रेटिंग की संभावना।",
          affectedSegments: [
            "मिड-सेगमेंट पारिवारिक फ्लैट",
            "तैयार रीसेल प्रॉपर्टी",
            "जॉइंट-डेवलपमेंट टाउनशिप",
          ],
          actionableInsight:
            "रीसेल फ्लैट खरीदने से पहले जांचें कि सोसाइटी ने प्राधिकरण की बकाया निपटान योजना अपनाई है या नहीं।",
        },
      },
    },
  },
  {
    id: "ncr-007",
    slug: "yamuna-expressway-semiconductor-film-city-mixed-use-demand",
    publisher: "UP Infra & Industrial Desk (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/yeida-film-city",
    originalUrl: "https://example.com/demo/yamuna-expressway-industrial-clusters",
    originalLanguage: "en",
    publishedAt: "2026-12-09T16:00:00+05:30",
    dateKey: "2026-12-09",
    location: "Yamuna Expressway",
    category: "Market Developments",
    impactLabel: "Positive Growth",
    impactScore: 8.6,
    readTimeMinutes: 4,
    imageUrl: "/images/news/expressway-infra.svg",
    imageAlt: "Yamuna Expressway smart industrial and real estate corridor",
    tags: ["YEIDA", "Medical Device Park", "Film City", "Industrial Plots"],
    translations: {
      en: {
        headline:
          "Yamuna Expressway Industrial Clusters Draw ₹18,000 Cr Proposals Across Medical Devices, EV Ancillaries & Film City Phase-1",
        shortDescription:
          "Employment-generating clusters in Sectors 21, 28, and 29 strengthen long-term housing fundamentals along the 165-km corridor.",
        summary:
          "Industrial land allotments along the Yamuna Expressway are shifting from speculative holdings to active factory construction, laying a multi-year employment base for nearby residential sectors.",
        body: [
          "YEIDA officials confirmed that over 60 industrial and institutional plots across the Medical Device Park (Sector 28), Apparel Park, and MSME clusters have moved from allotment to building-plan sanction stage.",
          "Meanwhile, site mobilization for Phase-1 of the International Film City in Sector 21 has stimulated interest in studio apartments, serviced suites, and hospitality-zoned land along the expressway.",
          "Real estate researchers emphasize that actual job creation—not land announcements alone—will govern sustainable residential absorption between Pari Chowk and Jewar over 2027–2030.",
          "Water treatment augmentation and 220 kV substation upgrades are currently tracking alongside industrial plot handovers."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Industrial execution in YEIDA sectors creates genuine white- and blue-collar housing demand rather than purely investor-driven cycles.",
          priceImpactOutlook:
            "Long-term structural appreciation (+9% to +13% annualized) anchored to industrial commissioning.",
          affectedSegments: [
            "Industrial & Logistics Plots",
            "Studio & Serviced Residences",
            "Sector 18 & 20 Residential Plots",
          ],
          actionableInsight:
            "Align investment horizons to 3–5 years as industrial units transition to active operations.",
        },
      },
      hi: {
        headline:
          "यमुना एक्सप्रेसवे औद्योगिक क्लस्टरों में मेडिकल डिवाइस, ईवी और फिल्म सिटी फेज-1 के तहत ₹18,000 करोड़ के प्रस्ताव",
        shortDescription:
          "सेक्टर 21, 28 और 29 में रोजगार-आधारित परियोजनाओं से 165 किमी कॉरिडोर पर दीर्घकालिक आवास मांग को मजबूती।",
        summary:
          "यमुना एक्सप्रेसवे के साथ औद्योगिक भूखंड आवंटन अब कागजों से निकलकर वास्तविक फैक्ट्री निर्माण की ओर बढ़ रहा है, जिससे आवासीय सेक्टरों को स्थायी रोजगार आधार मिल रहा है।",
        body: [
          "यीडा अधिकारियों ने बताया कि मेडिकल डिवाइस पार्क (सेक्टर 28), अपैरल पार्क और एमएसएमई क्लस्टर में 60 से अधिक औद्योगिक भूखंड भवन मानचित्र स्वीकृति चरण में पहुँच चुके हैं।",
          "उधर सेक्टर 21 में अंतरराष्ट्रीय फिल्म सिटी के पहले चरण के जमीनी कार्य से स्टूडियो अपार्टमेंट और सर्विस्ड सूट्स में रुचि बढ़ी है।",
          "विशेषज्ञों का कहना है कि केवल घोषणाओं के बजाय वास्तविक रोजगार सृजन ही 2027-2030 के बीच परी चौक से जेवर तक आवास मांग को टिकाऊ बनाएगा।",
          "औद्योगिक भूखंडों के साथ जल शोधन और 220 केवी बिजली सब-स्टेशन का विस्तार भी समानांतर चल रहा है।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "यीडा सेक्टरों में औद्योगिक निर्माण शुरू होने से वास्तविक आवासीय मांग तैयार हो रही है।",
          priceImpactOutlook:
            "औद्योगिक इकाइयों के चालू होने पर सालाना 9% से 13% तक दीर्घकालिक संरचनात्मक वृद्धि।",
          affectedSegments: [
            "औद्योगिक एवं लॉजिस्टिक्स प्लॉट",
            "स्टूडियो एवं सर्विस्ड आवास",
            "सेक्टर 18 व 20 आवासीय प्लॉट",
          ],
          actionableInsight:
            "औद्योगिक इकाइयों के परिचालन को देखते हुए 3 से 5 वर्ष का निवेश दृष्टिकोण रखें।",
        },
      },
    },
  },
  {
    id: "ncr-008",
    slug: "sohna-elevated-corridor-low-rise-ddjay-independent-floors",
    publisher: "South Gurugram Realty Review (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/sohna-ddjay-floors",
    originalUrl: "https://example.com/demo/sohna-aravalli-low-rise-growth",
    originalLanguage: "en",
    publishedAt: "2026-12-08T13:15:00+05:30",
    dateKey: "2026-12-08",
    location: "Sohna",
    category: "Market Developments",
    impactLabel: "Positive Growth",
    impactScore: 8.3,
    readTimeMinutes: 4,
    imageUrl: "/images/news/sohna-aravalli.svg",
    imageAlt: "Sohna Aravalli foothills low-rise gated community illustration",
    tags: ["Sohna", "DDJAY Floors", "Delhi-Mumbai Expressway", "Low-Rise"],
    translations: {
      en: {
        headline:
          "Sohna's Low-Rise DDJAY & Villa Clusters Outperform High-Density Micro-Markets on End-User Possession Velocity",
        shortDescription:
          "Seamless 20-minute connectivity to Golf Course Extension Road via the Sohna Elevated Road cements South Gurugram's appeal.",
        summary:
          "Independent stilt-plus-four floors and low-rise gated townships along the Sohna corridor have registered robust handover numbers in 2026, buoyed by families upgrading from older Gurugram apartments.",
        body: [
          "Driven by the fully operational Badshahpur–Sohna Elevated Corridor and direct access to the Delhi–Mumbai Expressway (NE-4) interchange near Alipur, Sohna Sectors 2, 4, 33, and 36 have transitioned into active residential neighborhoods.",
          "Under Haryana's Deen Dayal Jan Awas Yojana (DDJAY), gated low-rise independent floor developments with dedicated clubhouse facilities have captured nearly 58% of fresh end-user absorption in the micro-market.",
          "Buyers cite lower density, Aravalli green views, and 30–40% price advantage compared to Golf Course Extension Road as key decision drivers.",
          "Civic groups, however, continue to urge faster completion of sector dividing roads and dedicated water supply lines to match rapid occupancy."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Sohna has matured from an affordability spillover into an established low-rise lifestyle alternative to central Gurugram.",
          priceImpactOutlook:
            "Healthy +8% to +11% annual growth for gated DDJAY developments with clear occupancy certificates.",
          affectedSegments: [
            "DDJAY Independent Floors",
            "Low-Rise Plotted Townships",
            "K-12 School & Retail Anchors",
          ],
          actionableInsight:
            "Check operational water/sewerage connections and sector road status before finalizing possession-stage units.",
        },
      },
      hi: {
        headline:
          "एंड-यूज़र पजेशन के मामले में सोहना के लो-राइज डीडीजेएवाई और विला क्लस्टर ने घने इलाकों को पीछे छोड़ा",
        shortDescription:
          "सोहना एलिवेटेड रोड से गोल्फ कोर्स एक्सटेंशन रोड तक 20 मिनट की सीधी कनेक्टिविटी ने दक्षिण गुरुग्राम की मांग बढ़ाई।",
        summary:
          "सोहना कॉरिडोर पर स्वतंत्र स्टिल्ट-प्लस-फोर फ्लोर और लो-राइज गेटेड टाउनशिप्स में 2026 के दौरान तेज़ी से पजेशन और परिवारों का स्थानांतरण देखा गया है।",
        body: [
          "बादशाहपुर-सोहना एलिवेटेड कॉरिडोर और अलीपुर के पास दिल्ली-मुंबई एक्सप्रेसवे इंटरचेंज से सीधी कनेक्टिविटी के कारण सोहना के सेक्टर 2, 4, 33 और 36 सक्रिय आवासीय क्षेत्रों में बदल गए हैं।",
          "हरियाणा की दीन दयाल जन आवास योजना (DDJAY) के तहत गेटेड लो-राइज फ्लोर्स ने इस बाजार की लगभग 58% नई एंड-यूज़र मांग हासिल की है।",
          "खरीदारों के अनुसार कम भीड़, अरावली की हरियाली और गोल्फ कोर्स एक्सटेंशन की तुलना में 30-40% कम कीमत मुख्य आकर्षण हैं।",
          "निवासी संघों ने बढ़ती आबादी के अनुरूप सेक्टर डिवाइडिंग सड़कों और नियमित पेयजल लाइनों को शीघ्र पूरा करने की मांग की है।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "सोहना अब केवल किफायती विकल्प नहीं, बल्कि मध्य गुरुग्राम के समक्ष एक स्थापित लो-राइज लाइफस्टाइल विकल्प बन चुका है।",
          priceImpactOutlook:
            "ओसी प्राप्त गेटेड डीडीजेएवाई फ्लोर्स में 8% से 11% सालाना वृद्धि का अनुमान।",
          affectedSegments: [
            "डीडीजेएवाई इंडिपेंडेंट फ्लोर्स",
            "लो-राइज गेटेड टाउनशिप",
            "स्थानीय रिटेल व स्कूल",
          ],
          actionableInsight:
            "पजेशन लेते समय सेक्टर रोड और जलापूर्ति कनेक्शन की वास्तविक स्थिति अवश्य जांचें।",
        },
      },
    },
  },
  {
    id: "ncr-009",
    slug: "manesar-global-city-imt-ev-logistics-housing-demand",
    publisher: "Industrial NCR Brief (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/manesar-global-city",
    originalUrl: "https://example.com/demo/manesar-global-city-industrial",
    originalLanguage: "en",
    publishedAt: "2026-12-07T15:45:00+05:30",
    dateKey: "2026-12-07",
    location: "Manesar",
    category: "Top Developments",
    impactLabel: "Infrastructure Boost",
    impactScore: 8.5,
    readTimeMinutes: 4,
    imageUrl: "/images/news/manesar-industrial.svg",
    imageAlt: "IMT Manesar industrial logistics and commercial park illustration",
    tags: ["IMT Manesar", "Global City", "NH-48", "Logistics"],
    translations: {
      en: {
        headline:
          "Manesar–Global City Corridor Sees Surge in EV Component Parks & Mixed-Income Housing Launches Near NH-48",
        shortDescription:
          "Trunk infrastructure progress in Global City Gurugram and IMT Manesar expansion drive steady absorption in Sectors M1–M15.",
        summary:
          "Strategic industrial expansion around IMT Manesar—paired with early civil works at Haryana's 1,000-acre Global City project—is catalyzing fresh residential and commercial real estate activity along NH-48 and KMP Expressway.",
        body: [
          "Auto-component and electric vehicle battery suppliers expanding in IMT Manesar have pushed industrial warehousing vacancy below 4% across the NH-48 belt, prompting institutional logistics funds to lock in adjacent land parcels.",
          "Meanwhile, phase-wise utility corridor development in the nearby Global City mixed-use township is strengthening long-term sentiment across Manesar's residential Sectors M1, M9, and New Gurugram sectors bordering Kherki Daula.",
          "Analysts observe that Manesar's dual advantage of strong industrial employment and access to the Southern Peripheral Road (SPR) makes it a resilient rental market for mid-income housing.",
          "Local civic bodies have also initiated elevated flyover and drainage upgrades at key Manesar chowks to ease heavy freight movement."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Sub-4% logistics vacancy and Global City utility rollout anchor Manesar's dual industrial-residential growth thesis.",
          priceImpactOutlook:
            "Consistent +7% to +10% appreciation in compliant residential sectors and Grade-A warehousing.",
          affectedSegments: [
            "EV & Auto Ancillary Parks",
            "Built-to-Suit Warehousing",
            "Mid-Income Rental Apartments",
          ],
          actionableInsight:
            "Track Global City Phase-1 auction milestones as a leading indicator for Manesar land re-pricing.",
        },
      },
      hi: {
        headline:
          "मानेसर-ग्लोबल सिटी कॉरिडोर में ईवी कंपोनेंट पार्क और एनएच-48 के पास मिड-इनकम आवास लॉन्च में तेजी",
        shortDescription:
          "ग्लोबल सिटी गुरुग्राम के बुनियादी ढांचे और आईएमटी मानेसर विस्तार से सेक्टर M1-M15 में प्रॉपर्टी मांग मजबूत।",
        summary:
          "आईएमटी मानेसर के औद्योगिक विस्तार और हरियाणा की 1,000 एकड़ की ग्लोबल सिटी परियोजना के शुरुआती कार्यों ने एनएच-48 और केएमपी एक्सप्रेसवे पर नई रियल एस्टेट गतिविधि को जन्म दिया है।",
        body: [
          "ऑटो और ईवी बैटरी आपूर्तिकर्ताओं के विस्तार से एनएच-48 बेल्ट में औद्योगिक वेयरहाउसिंग रिक्ति दर 4% से नीचे आ गई है, जिससे लॉजिस्टिक्स फंडों की रुचि बढ़ी है।",
          "पास की ग्लोबल सिटी मिश्रित टाउनशिप में यूटिलिटी कॉरिडोर निर्माण से मानेसर के सेक्टर M1, M9 और न्यू गुरुग्राम में सकारात्मक माहौल बना है।",
          "विश्लेषकों के अनुसार मजबूत औद्योगिक रोजगार और एसपीआर से जुड़ाव मानेसर को किराये के आवास के लिए टिकाऊ बाजार बनाता है।",
          "भारी मालवाहक यातायात को सुगम बनाने के लिए प्रमुख चौराहों पर फ्लाईओवर और जल निकासी सुधार कार्य भी शुरू किए गए हैं।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "4% से कम वेयरहाउसिंग रिक्ति और ग्लोबल सिटी विकास मानेसर की दोहरी वृद्धि को मजबूत करते हैं।",
          priceImpactOutlook:
            "आवासीय सेक्टरों और ग्रेड-ए वेयरहाउसिंग में सालाना 7% से 10% की स्थिर बढ़त।",
          affectedSegments: [
            "ईवी एवं ऑटो पार्क",
            "बिल्ट-टू-सूट वेयरहाउसिंग",
            "मिड-इनकम किराया आवास",
          ],
          actionableInsight:
            "मानेसर के भूमि मूल्यांकन के लिए ग्लोबल सिटी फेज-1 नीलामी की प्रगति पर नजर रखें।",
        },
      },
    },
  },
  {
    id: "ncr-010",
    slug: "faridabad-greater-faridabad-fng-jewar-greenfield-expressway",
    publisher: "NCR South Metro Herald (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/faridabad-greenfield",
    originalUrl: "https://example.com/demo/faridabad-jewar-expressway-link",
    originalLanguage: "en",
    publishedAt: "2026-12-06T12:10:00+05:30",
    dateKey: "2026-12-06",
    location: "Faridabad",
    category: "Infrastructure Updates",
    impactLabel: "Infrastructure Boost",
    impactScore: 8.4,
    readTimeMinutes: 4,
    imageUrl: "/images/news/faridabad-urban.svg",
    imageAlt: "Greater Faridabad planned sectors and bypass expressway",
    tags: ["Greater Faridabad", "Jewar Link", "Neharpar", "FNG"],
    translations: {
      en: {
        headline:
          "Faridabad–Jewar Greenfield Expressway & Sector 75–89 Bypass Upgrades Reignite Greater Faridabad Housing Interest",
        shortDescription:
          "Direct 31-km greenfield link connecting Ballabhgarh/DND-KMP spur to Jewar Airport cuts travel times to under 25 minutes.",
        summary:
          "Greater Faridabad (Neharpar) is witnessing renewed developer and end-user momentum as construction advances on the Faridabad–Jewar Greenfield Expressway and parallel FNG bridge connectors.",
        body: [
          "Infrastructure progress on the 31.4-km six-lane greenfield expressway linking Sector 65 in Faridabad to the Jewar International Airport periphery has dramatically altered connectivity projections for Neharpar's Sectors 75 to 89.",
          "Paired with the DND–Faridabad–KMP Expressway corridor already easing daily commutes into South Delhi, plotted developments and low-rise builder floors in Greater Faridabad have recorded brisk secondary demand.",
          "Urban analysts note that Faridabad's comparatively reasonable per-square-foot pricing offers a compelling alternative for South Delhi and Noida professionals seeking 4BHK floor layouts.",
          "Authorities are simultaneously expanding Sector 79–88 civic utilities and healthcare infrastructure to support growing family occupancy."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Dual connectivity to South Delhi (via DND-KMP) and Jewar Airport (via Greenfield link) repositions Greater Faridabad as a central NCR node.",
          priceImpactOutlook:
            "Moderate-to-strong appreciation (+8% to +12%) across Sectors 75–89 plotted and builder-floor micro-markets.",
          affectedSegments: [
            "Greater Faridabad Builder Floors",
            "Plotted Townships",
            "Logistics Near Sikri–Ballabhgarh",
          ],
          actionableInsight:
            "Prioritize HSVP/licensed sectors in Neharpar with completed approach roads to the bypass expressway.",
        },
      },
      hi: {
        headline:
          "फरीदाबाद-जेवर ग्रीनफील्ड एक्सप्रेसवे और सेक्टर 75-89 बाईपास सुधार से ग्रेटर फरीदाबाद में आवास मांग में नई जान",
        shortDescription:
          "बल्लभगढ़/डीएनडी-केएमपी स्पर को जेवर एयरपोर्ट से जोड़ने वाले 31 किमी ग्रीनफील्ड लिंक से सफर 25 मिनट से कम होगा।",
        summary:
          "फरीदाबाद-जेवर ग्रीनफील्ड एक्सप्रेसवे और एफएनजी पुल परियोजनाओं में प्रगति से ग्रेटर फरीदाबाद (नहरपार) के आवासीय बाजार में नई ऊर्जा देखी जा रही है।",
        body: [
          "फरीदाबाद के सेक्टर 65 को जेवर एयरपोर्ट परिधि से जोड़ने वाले 31.4 किमी लंबे छह-लेन ग्रीनफील्ड एक्सप्रेसवे ने सेक्टर 75 से 89 की कनेक्टिविटी तस्वीर बदल दी है।",
          "दक्षिण दिल्ली तक आसान पहुँच देने वाले डीएनडी-फरीदाबाद-केएमपी कॉरिडोर के साथ मिलकर इस नए मार्ग ने ग्रेटर फरीदाबाद में प्लॉट्स और बिल्डर फ्लोर्स की मांग को बढ़ाया है।",
          "विशेषज्ञों के मुताबिक दक्षिण दिल्ली और नोएडा में कार्यरत पेशेवरों के लिए फरीदाबाद अभी भी बड़े घरों का किफायती विकल्प है।",
          "प्रशासन सेक्टर 79-88 में नागरिक सुविधाओं और स्वास्थ्य ढांचे का समानांतर विस्तार कर रहा है।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "दक्षिण दिल्ली और जेवर एयरपोर्ट दोनों से सीधी कनेक्टिविटी ग्रेटर फरीदाबाद को एनसीआर के प्रमुख केंद्र के रूप में स्थापित कर रही है।",
          priceImpactOutlook:
            "सेक्टर 75-89 के प्लॉट और बिल्डर फ्लोर बाजार में 8% से 12% वृद्धि की संभावना।",
          affectedSegments: [
            "ग्रेटर फरीदाबाद बिल्डर फ्लोर",
            "प्लॉटेड टाउनशिप",
            "सीकरी-बल्लभगढ़ लॉजिस्टिक्स",
          ],
          actionableInsight:
            "नहरपार में बाईपास एक्सप्रेसवे से जुड़े लाइसेंस प्राप्त सेक्टरों को प्राथमिकता दें।",
        },
      },
    },
  },
  {
    id: "ncr-011",
    slug: "haryana-rera-up-rera-joint-escrow-audit-rules-2026",
    publisher: "NCR Legal & Regulatory Watch (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/rera-escrow-audit",
    originalUrl: "https://example.com/demo/ncr-rera-escrow-compliance",
    originalLanguage: "en",
    publishedAt: "2026-12-05T10:30:00+05:30",
    dateKey: "2026-12-05",
    location: "Gurugram",
    category: "Government Announcements",
    impactLabel: "High Impact",
    impactScore: 9.0,
    readTimeMinutes: 4,
    imageUrl: "/images/news/delhi-policy.svg",
    imageAlt: "Regulatory compliance and RERA governance illustration",
    isHighImpact: true,
    tags: ["RERA Compliance", "Escrow Audit", "Buyer Protection", "Haryana"],
    translations: {
      en: {
        headline:
          "NCR RERA Authorities Tighten 70% Escrow Withdrawal Verification & Quarterly Engineering Audits for New Launches",
        shortDescription:
          "Mandatory bank-linked milestone certificates aim to prevent fund diversion across Gurugram, Noida, and Faridabad housing projects.",
        summary:
          "Real estate regulatory benches across Haryana and Uttar Pradesh have rolled out stricter digital verification protocols for the mandatory 70% project escrow account, reinforcing homebuyer protection across Delhi NCR.",
        body: [
          "Under the updated regulatory compliance framework, chartered accountants, structural engineers, and architects must co-upload geo-tagged site progress proof before escrow banks release construction tranches.",
          "Authorities noted that proactive bank-level scrutiny has sharply reduced instances of unauthorized fund diversion in newly launched projects across Gurugram, Sohna, and Noida.",
          "Homebuyer associations welcomed the transparent public dashboard fields, which now display exact percentage completion against promised possession timelines.",
          "Established Tier-1 developers stated that standardized digital audits level the playing field and improve institutional lender confidence."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Tighter escrow telemetry lowers execution risk in under-construction NCR launches and strengthens buyer confidence.",
          priceImpactOutlook:
            "Supports formal Tier-1 developer market share consolidation over under-capitalized builders.",
          affectedSegments: [
            "Under-Construction Housing",
            "Project Finance & NBFCs",
            "Homebuyer Protection",
          ],
          actionableInsight:
            "Always cross-check quarterly engineering audit filings on the state RERA portal before booking under-construction units.",
        },
      },
      hi: {
        headline:
          "एनसीआर रेरा प्राधिकरणों ने नए प्रोजेक्ट्स के 70% एस्क्रो निकासी सत्यापन और त्रैमासिक इंजीनियरिंग ऑडिट को सख्त किया",
        shortDescription:
          "गुरुग्राम, नोएडा और फरीदाबाद में फंड डायवर्जन रोकने के लिए बैंक-लिंक्ड माइलस्टोन प्रमाणपत्र अनिवार्य।",
        summary:
          "हरियाणा और उत्तर प्रदेश के रियल एस्टेट नियामकों ने अनिवार्य 70% प्रोजेक्ट एस्क्रो खाते की निकासी के लिए कड़े डिजिटल सत्यापन नियम लागू किए हैं।",
        body: [
          "संशोधित नियमों के तहत एस्क्रो बैंक से निर्माण राशि जारी होने से पहले सीए, स्ट्रक्चरल इंजीनियर और आर्किटेक्ट को जियो-टैग की गई साइट प्रगति रिपोर्ट अपलोड करनी होगी।",
          "प्राधिकरणों के अनुसार बैंक स्तर पर इस सख्ती से गुरुग्राम, सोहना और नोएडा के नए प्रोजेक्ट्स में अनियमित फंड उपयोग पर प्रभावी रोक लगी है।",
          "खरीदार संगठनों ने सार्वजनिक डैशबोर्ड पर निर्माण प्रगति प्रतिशत दिखाए जाने का स्वागत किया है।",
          "प्रतिष्ठित डेवलपर्स ने कहा कि मानकीकृत ऑडिट से बैंकों और ग्राहकों का भरोसा और मजबूत होगा।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "सख्त एस्क्रो निगरानी से निर्माणाधीन प्रोजेक्ट्स में देरी का जोखिम कम होगा।",
          priceImpactOutlook:
            "संगठित टियर-1 डेवलपर्स की बाजार हिस्सेदारी और मजबूत होने की उम्मीद।",
          affectedSegments: [
            "निर्माणाधीन आवास",
            "प्रोजेक्ट फाइनेंस",
            "खरीदार सुरक्षा",
          ],
          actionableInsight:
            "बुकिंग से पहले राज्य रेरा पोर्टल पर त्रैमासिक इंजीनियरिंग ऑडिट अवश्य जांचें।",
        },
      },
    },
  },
  {
    id: "ncr-012",
    slug: "delhi-circle-rate-rationalization-panel-south-central-zones",
    publisher: "Capital Tax & Realty Desk (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/delhi-circle-rates",
    originalUrl: "https://example.com/demo/delhi-circle-rate-review",
    originalLanguage: "en",
    publishedAt: "2026-12-03T11:20:00+05:30",
    dateKey: "2026-12-03",
    location: "Delhi",
    category: "Government Announcements",
    impactLabel: "Market Watch",
    impactScore: 8.2,
    readTimeMinutes: 3,
    imageUrl: "/images/news/delhi-policy.svg",
    imageAlt: "Delhi property registration and circle rate review illustration",
    tags: ["Circle Rates", "Stamp Duty", "South Delhi", "Registry"],
    translations: {
      en: {
        headline:
          "Delhi Revenue Department Reviews Category-Wise Circle Rate Rationalization Across South & West Delhi Colonies",
        shortDescription:
          "Proposed alignment seeks to bridge valuation gaps between notified circle rates and actual secondary builder-floor transactions.",
        summary:
          "A technical committee under the Delhi Revenue Department is evaluating category-wise adjustments to property circle rates to reflect current infrastructure upgrades and reduce valuation disputes during deed registration.",
        body: [
          "Property registrars and market analysts have long noted wide divergence between Delhi's statutory circle rates (Categories A–H) and prevailing market values for newly built independent floors in South, West, and North Delhi.",
          "The review panel is examining micro-locality parameters including metro proximity, parking availability, and colony categorization before submitting recommendations.",
          "Real estate consultants emphasize that balanced circle rates paired with targeted stamp-duty rebates for women buyers could boost formal registry volumes.",
          "Builders operating in Vasant Vihar, GK, Punjabi Bagh, and Janakpuri are closely tracking the consultation timeline."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Circle rate alignment reduces black-white valuation friction in Delhi builder-floor deals while lifting municipal stamp revenue.",
          priceImpactOutlook:
            "Neutral-to-positive for transparent institutional transactions; slight uptick in registration outgo if upper slabs rise.",
          affectedSegments: [
            "South & West Delhi Builder Floors",
            "Luxury Bungalow Plots",
            "Property Registration",
          ],
          actionableInsight:
            "Buyers in advanced negotiation stages should factor potential stamp-duty valuation updates into closing budgets.",
        },
      },
      hi: {
        headline:
          "दिल्ली राजस्व विभाग दक्षिण और पश्चिम दिल्ली की कॉलोनियों में श्रेणी-वार सर्कल रेट तर्कसंगत बनाने की समीक्षा में जुटा",
        shortDescription:
          "प्रस्तावित सुधार का उद्देश्य सरकारी सर्कल रेट और वास्तविक बिल्डर-फ्लोर बाजार कीमतों के अंतर को कम करना है।",
        summary:
          "दिल्ली राजस्व विभाग की एक तकनीकी समिति संपत्ति पंजीकरण के दौरान मूल्यांकन विवाद कम करने के लिए श्रेणी-वार सर्कल रेट संशोधन का अध्ययन कर रही है।",
        body: [
          "बाजार विशेषज्ञों के अनुसार दक्षिण, पश्चिम और उत्तरी दिल्ली में नए बिल्डर फ्लोर के वास्तविक मूल्य और सरकारी सर्कल रेट (श्रेणी A-H) के बीच बड़ा अंतर देखा जाता है।",
          "समीक्षा पैनल सिफारिशें देने से पहले मेट्रो दूरी, पार्किंग और कॉलोनी श्रेणी जैसे मानकों की जांच कर रहा है।",
          "सलाहकारों का मानना है कि संतुलित सर्कल रेट और महिला खरीदारों के लिए स्टाम्प ड्यूटी छूट से वैध रजिस्ट्री की संख्या बढ़ सकती है।",
          "वसंत विहार, जीके, पंजाबी बाग और जनकपुरी में सक्रिय डेवलपर्स इस प्रक्रिया पर करीबी नजर रखे हुए हैं।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "सर्कल रेट के संतुलन से दिल्ली के बिल्डर-फ्लोर सौदों में पारदर्शिता बढ़ेगी।",
          priceImpactOutlook:
            "पारदर्शी लेनदेन के लिए सकारात्मक; उच्च श्रेणियों में पंजीकरण लागत में मामूली बदलाव संभव।",
          affectedSegments: [
            "दक्षिण व पश्चिम दिल्ली बिल्डर फ्लोर",
            "लक्ज़री बंगला प्लॉट",
            "संपत्ति पंजीकरण",
          ],
          actionableInsight:
            "डील फाइनल करते समय संभावित स्टाम्प ड्यूटी बदलाव को बजट में शामिल रखें।",
        },
      },
    },
  },
  {
    id: "ncr-013",
    slug: "noida-airport-rapid-rail-ghaziabad-link-dpr-alignment",
    publisher: "NCR Transit & Policy Bureau (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/noida-jewar-rrts",
    originalUrl: "https://example.com/demo/ghaziabad-jewar-rapid-rail-dpr",
    originalLanguage: "en",
    publishedAt: "2026-12-01T09:50:00+05:30",
    dateKey: "2026-12-01",
    location: "Noida",
    category: "Infrastructure Updates",
    impactLabel: "High Impact",
    impactScore: 9.2,
    readTimeMinutes: 4,
    imageUrl: "/images/news/metro-rrts.svg",
    imageAlt: "Ghaziabad to Jewar Airport rapid rail corridor illustration",
    isHighImpact: true,
    tags: ["Rapid Rail", "Ghaziabad-Jewar", "Noida Techzone", "Transit"],
    translations: {
      en: {
        headline:
          "72-km Ghaziabad–Noida Extension–Jewar Airport Rapid Rail Alignment Finalized With 22 Stations & Metro Integration",
        shortDescription:
          "High-speed corridor links Siddharth Vihar, Greater Noida West, Knowledge Park V, and YEIDA sectors directly to Noida International Airport.",
        summary:
          "Urban transport planners have cleared the station alignment blueprint for the 72.4-km Rapid Rail-cum-Metro corridor connecting Ghaziabad RRTS station to Jewar Airport via Greater Noida West.",
        body: [
          "Designed to run both high-speed Namo Bharat trains and intra-city metro services on shared track infrastructure, the corridor will feature 22 stations spanning Ghaziabad, Greater Noida West, Pari Chowk, and YEIDA residential sectors.",
          "Real estate economists call the link a structural game-changer because it unifies three historically separate residential zones—Ghaziabad, Noida Extension, and Yamuna Expressway—into a single 45-minute airport transit spine.",
          "Commercial developers around Char Murti Chowk and Knowledge Park V are already recalibrating retail podium plans to capitalize on high-footfall station plazas.",
          "Phased civil tender schedules are expected to be announced following final central cabinet expenditure clearance."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Shared RRTS + Metro track design maximizes station catchment value across Ghaziabad, Greater Noida, and Jewar.",
          priceImpactOutlook:
            "Strong multi-year positive catalyst (+10% to +15%) for projects within 1.5 km of proposed interchange stations.",
          affectedSegments: [
            "Greater Noida West Housing",
            "YEIDA Commercial Hubs",
            "Siddharth Vihar & NH-24",
          ],
          actionableInsight:
            "Map proposed station nodes around Char Murti and Knowledge Park V when evaluating medium-term residential holds.",
        },
      },
      hi: {
        headline:
          "गाजियाबाद-नोएडा एक्सटेंशन-जेवर एयरपोर्ट 72 किमी रैपिड रेल रूट को 22 स्टेशनों के साथ अंतिम मंजूरी",
        shortDescription:
          "हाई-स्पीड कॉरिडोर सिद्धार्थ विहार, ग्रेटर नोएडा वेस्ट और नॉलेज पार्क V को सीधे जेवर एयरपोर्ट से जोड़ेगा।",
        summary:
          "शहरी परिवहन योजनाकारों ने गाजियाबाद आरआरटीएस स्टेशन को ग्रेटर नोएडा वेस्ट होते हुए जेवर एयरपोर्ट से जोड़ने वाले 72.4 किमी रैपिड रेल-कम-मेट्रो कॉरिडोर के स्टेशन रूट को मंजूरी दे दी है।",
        body: [
          "साझा ट्रैक पर नमो भारत और स्थानीय मेट्रो दोनों चलाने के लिए डिज़ाइन किए गए इस कॉरिडोर में गाजियाबाद, ग्रेटर नोएडा वेस्ट, परी चौक और यीडा सेक्टरों में कुल 22 स्टेशन होंगे।",
          "रियल एस्टेट अर्थशास्त्रियों के अनुसार यह लिंक गाजियाबाद, नोएडा एक्सटेंशन और यमुना एक्सप्रेसवे को एक 45-मिनट एयरपोर्ट ट्रांजिट धुरी में जोड़ देगा।",
          "चार मूर्ति चौक और नॉलेज पार्क V के आसपास कमर्शियल डेवलपर्स स्टेशन प्लाजा के अनुसार अपनी योजनाएं अपडेट कर रहे हैं।",
          "केंद्रीय कैबिनेट की अंतिम वित्तीय स्वीकृति के बाद चरणबद्ध सिविल टेंडर जारी किए जाएंगे।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "साझा आरआरटीएस और मेट्रो ट्रैक तीन प्रमुख एनसीआर आवासीय बाजारों को एक साथ जोड़ता है।",
          priceImpactOutlook:
            "प्रस्तावित इंटरचेंज स्टेशनों के 1.5 किमी दायरे में 10% से 15% बहु-वर्षीय सकारात्मक प्रभाव।",
          affectedSegments: [
            "ग्रेटर नोएडा वेस्ट आवास",
            "यीडा कमर्शियल हब",
            "सिद्धार्थ विहार व एनएच-24",
          ],
          actionableInsight:
            "मध्यम अवधि के निवेश में चार मूर्ति और नॉलेज पार्क V स्टेशन बिंदुओं को ध्यान में रखें।",
        },
      },
    },
  },
  {
    id: "ncr-014",
    slug: "ncr-luxury-housing-price-index-q4-2026-inventory-report",
    publisher: "NCR Capital Analytics (Demo)",
    originalSourceDomain: "demo-archive.ncrrealty.ai/ncr-q4-index",
    originalUrl: "https://example.com/demo/ncr-q4-luxury-inventory-report",
    originalLanguage: "en",
    publishedAt: "2026-11-28T16:40:00+05:30",
    dateKey: "2026-11-28",
    location: "Gurugram",
    category: "Market Developments",
    impactLabel: "Market Watch",
    impactScore: 8.1,
    readTimeMinutes: 4,
    imageUrl: "/images/news/gurugram-skyline.svg",
    imageAlt: "Gurugram and NCR luxury housing skyline analytics",
    tags: ["Price Index", "Inventory Overhang", "Luxury Segment", "Q4 Report"],
    translations: {
      en: {
        headline:
          "NCR Unsold Housing Overhang Drops to 14 Months as Luxury & Upper-Mid End-User Demand Stabilizes",
        shortDescription:
          "Golf Course Extension, Noida Sector 150, and Dwarka Expressway lead disciplined absorption while speculator share moderates.",
        summary:
          "Quarter-end market data across Delhi NCR shows unsold residential inventory tightening to a healthy 14 months of sales velocity, led by end-user upgrades and measured launch discipline from listed developers.",
        body: [
          "Across Gurugram, Noida, Greater Noida, and Ghaziabad, total active inventory declined 6% year-on-year even as new project launches stayed selective in higher ticket sizes.",
          "Market analysts note a clear structural shift: end-users and corporate executives now represent over 68% of bookings in ₹2.5 crore-plus projects, replacing short-term speculative flipping seen in earlier cycles.",
          "Interest rate stability and transparent RERA delivery track records have concentrated demand among top 10 institutional builders.",
          "Research desks advise monitoring upcoming Q1 2027 launches along SPR Gurugram and Noida Sector 146–150 for fresh supply-demand balance."
        ],
        aiAnalysis: {
          executiveTakeaway:
            "Healthy 14-month inventory overhang indicates balanced NCR pricing power without acute oversupply risk.",
          priceImpactOutlook:
            "Moderation from sharp spikes to sustainable 6%–9% annual appreciation across core corridors.",
          affectedSegments: [
            "Luxury End-User Residences",
            "Listed Developer Projects",
            "SPR & Sector 150 Corridors",
          ],
          actionableInsight:
            "Focus on projects with strong end-user occupancy ratios rather than investor-heavy pre-launch schemes.",
        },
      },
      hi: {
        headline:
          "लक्ज़री और अपर-मिड एंड-यूज़र मांग स्थिर होने से एनसीआर में बिना बिके आवासों का स्टॉक घटकर 14 माह के स्तर पर",
        shortDescription:
          "गोल्फ कोर्स एक्सटेंशन, नोएडा सेक्टर 150 और द्वारका एक्सप्रेसवे में संतुलित बिक्री, सट्टेबाजी घटी।",
        summary:
          "तिमाही बाजार आंकड़ों के अनुसार दिल्ली एनसीआर में बिना बिके घरों की इन्वेंट्री घटकर 14 महीने के संतुलित स्तर पर आ गई है।",
        body: [
          "गुरुग्राम, नोएडा, ग्रेटर नोएडा और गाजियाबाद में कुल सक्रिय इन्वेंट्री सालाना आधार पर 6% कम हुई है।",
          "बाजार विश्लेषकों के अनुसार ₹2.5 करोड़ से अधिक के प्रोजेक्ट्स में अब 68% से अधिक बुकिंग वास्तविक निवासियों और कॉरपोरेट अधिकारियों द्वारा की जा रही है।",
          "ब्याज दरों की स्थिरता और रेरा समयपालन से शीर्ष 10 सूचीबद्ध डेवलपर्स के प्रति भरोसा बढ़ा है।",
          "आगामी तिमाही में एसपीआर गुरुग्राम और नोएडा सेक्टर 146-150 में नए लॉन्च पर बाजार की नजर रहेगी।"
        ],
        aiAnalysis: {
          executiveTakeaway:
            "14 महीने की संतुलित इन्वेंट्री एनसीआर बाजार की स्वस्थ स्थिति को दर्शाती है।",
          priceImpactOutlook:
            "प्रमुख कॉरिडोर में सालाना 6% से 9% की टिकाऊ मूल्य वृद्धि की उम्मीद।",
          affectedSegments: [
            "लक्ज़री एंड-यूज़र आवास",
            "सूचीबद्ध डेवलपर प्रोजेक्ट्स",
            "एसपीआर व सेक्टर 150",
          ],
          actionableInsight:
            "प्री-लॉन्च सट्टेबाजी के बजाय वास्तविक निवासियों की उच्च भागीदारी वाले प्रोजेक्ट चुनें।",
        },
      },
    },
  },
];

export const AI_REPORT_DIGESTS: AiReportDigest[] = [
  {
    id: "rep-01",
    title: "Jewar Aviation & YEIDA Logistics Intelligence Brief",
    corridor: "Jewar – Yamuna Expressway (Sectors 18, 20, 21, 22D, 28)",
    location: "Jewar",
    impactRating: "Transformative",
    horizon: "18–36 Months",
    confidence: "High (Demo Model)",
    summary:
      "Cargo operations readiness and industrial plot commissioning are transitioning YEIDA from speculative land banking into structured institutional absorption.",
    keySignals: [
      "240-hectare commercial & MRO tranche notified adjacent to terminal perimeter",
      "72-km Ghaziabad–Jewar Rapid Rail alignment connects three NCR sub-markets",
      "High divergence between YEIDA-notified plots and unapproved peripheral colonies",
    ],
    updatedDate: "2026-12-12",
  },
  {
    id: "rep-02",
    title: "Dwarka Expressway & Gurugram TOD Policy Outlook",
    corridor: "Dwarka Expressway (Sectors 102–113) & SPR",
    location: "Gurugram",
    impactRating: "High",
    horizon: "12–24 Months",
    confidence: "High (Demo Model)",
    summary:
      "Updated TOD FAR clarifications and tighter 70% escrow engineering audits favor Tier-1 high-rise developers along Gurugram's expressway spine.",
    keySignals: [
      "Signal-free Delhi–Gurugram link boosts end-user handovers",
      "Pedestrian skywalk and stormwater rules added to OC checklist",
      "Unsold inventory tightened to ~14 months across core Gurugram sectors",
    ],
    updatedDate: "2026-12-12",
  },
  {
    id: "rep-03",
    title: "Noida–Greater Noida Commercial & Registry Recovery Matrix",
    corridor: "Noida Expressway (Sec 126–150) & Greater Noida West",
    location: "Noida",
    impactRating: "High",
    horizon: "12–18 Months",
    confidence: "Moderate-High (Demo Model)",
    summary:
      "GCC & hyperscale data center leasing anchors Noida yields while 14,500+ flat registries and Aqua Line execution unlock Greater Noida West resale liquidity.",
    keySignals: [
      "42% of Q4 NCR Grade-A office commitments captured along Noida Expressway",
      "Rental yields up ~140 bps YoY in Sectors 128–150",
      "UP RERA escrow tracking reduces stalled-project risk in Noida Extension",
    ],
    updatedDate: "2026-12-11",
  },
  {
    id: "rep-04",
    title: "South & East NCR Transit Convergence Watch",
    corridor: "Ghaziabad RRTS • Greater Faridabad • Sohna • Manesar",
    location: "Ghaziabad",
    impactRating: "Moderate-High",
    horizon: "12–30 Months",
    confidence: "High (Demo Model)",
    summary:
      "Commuter-rail integration in Ghaziabad, the Faridabad–Jewar Greenfield Expressway, Sohna DDJAY floors, and IMT Manesar EV parks provide balanced mid-income growth.",
    keySignals: [
      "19% jump in 3BHK demand within 2 km of Ghaziabad RRTS stations",
      "Sub-4% logistics vacancy in IMT Manesar supporting Global City sentiment",
      "31.4-km Faridabad–Jewar link cutting airport access under 25 minutes",
    ],
    updatedDate: "2026-12-10",
  },
];
