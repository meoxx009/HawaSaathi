import { ActionItem } from '@/types/hawasaathi';

/**
 * Curated, safety-reviewed daily action catalogue.
 * All copy avoids medical claims, avoids certainty words ("safe", "risk-free",
 * "guaranteed"), and explicitly notes indoor/outdoor measurement boundaries.
 */
export const ACTION_CATALOGUE: ActionItem[] = [
  {
    id: 'forecast-outdoor-window',
    category: 'outdoor_timing',
    impactType: 'exposure_conscious',
    costCue: 'free',
    requiresForecast: true,
    minSeverityRank: 2,
    title: {
      en: 'Shift outdoor errands to a comparatively lower-reading window',
      hi: 'बाहरी काम अपेक्षाकृत कम प्रदूषण वाले समय में करने की कोशिश करें',
    },
    summary: {
      en: 'When a valid hourly forecast shows a lower-reading midday window, batching short errands then can help reduce time in peak-hour outdoor air.',
      hi: 'यदि वैध प्रति-घंटा पूर्वानुमान में दोपहर का समय अपेक्षाकृत कम स्तर दिखाता है, तो जरूरी बाहरी काम उस समय करने से पीक समय में बाहर रहने का समय कम हो सकता है।',
    },
    reason: {
      en: 'Early morning and late evening boundary-layer inversions across Indian cities often trap pollutants near ground level.',
      hi: 'भारतीय शहरों में सुबह और देर शाम के समय हवा के ठहराव से प्रदूषक ज़मीन के पास जमा हो सकते हैं।',
    },
    assumptions: {
      en: 'Assumes your schedule allows moving non-urgent errands to the forecast window shown above.',
      hi: 'यह मानता है कि आपकी दिनचर्या जरूरी न होने वाले कामों को ऊपर दिखाए गए समय पर टालने की अनुमति देती है।',
    },
    limitations: {
      en: 'Hourly model forecasts are estimates, not guarantees. Conditions can shift with local traffic or wind.',
      hi: 'प्रति-घंटा पूर्वानुमान केवल अनुमान हैं, गारंटी नहीं। स्थानीय ट्रैफिक या हवा से स्थिति बदल सकती है।',
    },
    sourceBasis: {
      en: 'CPCB / IMD general winter dispersion guidance & Open-Meteo hourly forecast',
      hi: 'CPCB / IMD सामान्य शीतकालीन फैलाव मार्गदर्शन और Open-Meteo प्रति-घंटा पूर्वानुमान',
    },
    claimIds: ['CLM-DATA-003', 'CLM-EXPOSURE-001'],
    sourceIds: ['SRC-CPCB-AQI-PORTAL', 'SRC-OPEN-METEO-AQ'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'reduce-indoor-smoke-sources',
    category: 'indoor_sources',
    impactType: 'exposure_conscious',
    costCue: 'free',
    minSeverityRank: 0,
    title: {
      en: 'Pause indoor smoke sources (incense, dhoop, mosquito coils)',
      hi: 'घर के अंदर धुएं के स्रोत (अगरबत्ती, धूप, कॉइल) फिलहाल बंद रखें',
    },
    summary: {
      en: 'Skipping indoor burning and using kitchen exhaust while cooking helps avoid adding extra indoor particulates.',
      hi: 'घर के अंदर धूप-अगरबत्ती न जलाने और खाना बनाते समय एग्जॉस्ट चलाने से घर के अंदर अतिरिक्त धुआं व कण कम रखने में मदद मिलती है।',
    },
    reason: {
      en: 'Controllable indoor smoke sources can significantly add to fine particles inside closed rooms.',
      hi: 'बंद कमरों के अंदर जलने वाले स्रोत बारीक कणों को काफी बढ़ा सकते हैं।',
    },
    assumptions: {
      en: 'Applies if incense, coils, candles, or indoor biomass/unvented cooking are used at home.',
      hi: 'लागू होता है यदि घर में धूप, कॉइल, मोमबत्ती या बिना निकासी के खाना पकाने का उपयोग होता है।',
    },
    limitations: {
      en: 'Outdoor AQI does not measure your indoor air quality; without an indoor sensor, indoor levels remain unmeasured.',
      hi: 'बाहरी AQI आपके घर के अंदर की हवा को नहीं मापता; इनडोर सेंसर के बिना अंदर का स्तर अज्ञात रहता है।',
    },
    sourceBasis: {
      en: 'WHO / MoHFW indoor air source-reduction guidance',
      hi: 'WHO / MoHFW इनडोर वायु स्रोत-नियंत्रण मार्गदर्शन',
    },
    claimIds: ['CLM-INDOOR-001', 'CLM-EXPOSURE-001'],
    sourceIds: ['SRC-WHO-GAQG-2021', 'SRC-MOHFW'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'wet-mop-dust',
    category: 'indoor_sources',
    impactType: 'exposure_conscious',
    costCue: 'free',
    minSeverityRank: 2,
    title: {
      en: 'Prefer wet mopping over dry sweeping indoors',
      hi: 'घर में सूखी झाड़ू के बजाय गीले पोंछे का उपयोग करें',
    },
    summary: {
      en: 'Damp wiping and wet mopping settle settled dust without kicking fine particles back into breathing height.',
      hi: 'गीले कपड़े या पोंछे से सफाई करने पर जमी हुई धूल हवा में दोबारा नहीं उड़ती।',
    },
    reason: {
      en: 'Dry sweeping resuspends settled road and construction dust inside living spaces.',
      hi: 'सूखी झाड़ू लगाने से कमरे में जमी धूल फिर से हवा में फैल सकती है।',
    },
    assumptions: {
      en: 'Zero extra cost; assumes water and a standard mop or cloth are available.',
      hi: 'कोई अतिरिक्त खर्च नहीं; मानता है कि पानी और साधारण पोंछा/कपड़ा उपलब्ध है।',
    },
    limitations: {
      en: 'This reduces dust resuspension only and does not filter fine outdoor PM2.5 entering through gaps.',
      hi: 'यह केवल जमी धूल को उड़ने से रोकता है, बाहर से आने वाले बारीक PM2.5 को फ़िल्टर नहीं करता।',
    },
    sourceBasis: {
      en: 'General environmental hygiene & dust-control guidance',
      hi: 'सामान्य पर्यावरणीय स्वच्छता एवं धूल नियंत्रण मार्गदर्शन',
    },
    claimIds: ['CLM-INDOOR-001', 'CLM-EXPOSURE-001'],
    sourceIds: ['SRC-WHO-GAQG-2021'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'commute-metro-bus',
    category: 'commute',
    impactType: 'estimated_travel_emissions',
    costCue: 'low_cost',
    minSeverityRank: 0,
    profiles: ['commuter', 'general'],
    title: {
      en: 'Consider Metro or bus for today’s commute if route-feasible',
      hi: 'यदि मार्ग अनुकूल हो तो आज के सफर के लिए मेट्रो या बस चुनें',
    },
    summary: {
      en: 'Shifting a solo car or two-wheeler trip to Metro or bus can reduce estimated per-trip tailpipe CO2e emissions.',
      hi: 'अकेले कार या दोपहिया के बजाय मेट्रो या बस से सफर करने पर प्रति-यात्रा अनुमानित CO2e उत्सर्जन कम हो सकता है।',
    },
    reason: {
      en: 'Shared transit carries more passengers per vehicle-km, lowering estimated per-passenger travel emissions.',
      hi: 'साझा परिवहन प्रति किलोमीटर अधिक यात्रियों को ले जाता है, जिससे प्रति-यात्री अनुमानित उत्सर्जन कम होता है।',
    },
    assumptions: {
      en: 'Assumes Metro/bus connectivity exists near your origin and destination; emissions are calculated using standard per-km factors.',
      hi: 'मानता है कि आपके रास्ते में मेट्रो/बस उपलब्ध है; उत्सर्जन की गणना मानक प्रति-किमी कारकों से की जाती है।',
    },
    limitations: {
      en: 'This is an assumption-based travel emissions estimate—not a measurement of neighborhood AQI change or personal health benefit.',
      hi: 'यह केवल अनुमानित यात्रा उत्सर्जन है—स्थानीय AQI में बदलाव या व्यक्तिगत स्वास्थ्य लाभ का माप नहीं है।',
    },
    sourceBasis: {
      en: 'India transport emission-factor reference (deterministic estimate)',
      hi: 'भारत परिवहन उत्सर्जन-कारक संदर्भ (निश्चित गणितीय अनुमान)',
    },
    claimIds: ['CLM-EMISSIONS-001', 'CLM-CITY-001'],
    sourceIds: ['SRC-TRANSPORT-EF-IN'],
    safetyReviewVersion: '1.0',
    conditionalNote: {
      en: 'If transit is unavailable or unsafe for your schedule, combining errands into one trip also helps.',
      hi: 'यदि समय या रूट के कारण सार्वजनिक परिवहन संभव न हो, तो कई काम एक ही ट्रिप में निपटाने की कोशिश करें।',
    },
  },
  {
    id: 'commute-exposure-mask',
    category: 'commute',
    impactType: 'exposure_conscious',
    costCue: 'low_cost',
    minSeverityRank: 3,
    profiles: ['commuter', 'general', 'respiratory_sensitive'],
    title: {
      en: 'Use a well-fitted N95/FFP2 mask during unavoidable outdoor transit',
      hi: 'बाहर निकलना जरूरी होने पर अच्छी फिटिंग वाला N95/FFP2 मास्क पहनें',
    },
    summary: {
      en: 'During Poor to Severe readings, a snug N95/FFP2 mask (without a loose gap) helps reduce inhaled particulate matter on open roads.',
      hi: 'खराब से गंभीर स्तर के दौरान नाक-मुंह पर ठीक से फिट होने वाला N95/FFP2 मास्क सड़क के कणों से सांस में जाने वाले धूल-कण कम करने में मदद कर सकता है।',
    },
    reason: {
      en: 'Cloth or loose surgical masks let fine PM2.5 particles bypass around the edges.',
      hi: 'कपड़े या ढीले सर्जिकल मास्क के किनारों से बारीक PM2.5 कण अंदर जा सकते हैं।',
    },
    assumptions: {
      en: 'Assumes a clean, properly sealed N95/FFP2 mask is available and comfortable to breathe through.',
      hi: 'मानता है कि साफ और सही फिटिंग वाला N95/FFP2 मास्क उपलब्ध है और सांस लेने में असुविधा नहीं है।',
    },
    limitations: {
      en: 'Guidance only—not guaranteed protection. If you feel breathlessness or discomfort, remove it in an indoor space and consult a clinician.',
      hi: 'यह केवल मार्गदर्शन है, पूर्ण सुरक्षा की गारंटी नहीं। सांस लेने में तकलीफ हो तो अंदर जाकर मास्क हटाएं और चिकित्सक से सलाह लें।',
    },
    sourceBasis: {
      en: 'CPCB / MoHFW particulate exposure guidance',
      hi: 'CPCB / MoHFW कण-प्रदूषण बचाव मार्गदर्शन',
    },
    claimIds: ['CLM-EXPOSURE-001', 'CLM-HEALTH-001'],
    sourceIds: ['SRC-CPCB-AQI-PORTAL', 'SRC-MOHFW'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'family-child-play-shift',
    category: 'outdoor_timing',
    impactType: 'exposure_conscious',
    costCue: 'free',
    minSeverityRank: 2,
    profiles: ['family_child'],
    title: {
      en: 'Move children’s vigorous outdoor play indoors during high readings',
      hi: 'उच्च प्रदूषण स्तर में बच्चों का तेज दौड़-भाग वाला खेल घर के अंदर रखें',
    },
    summary: {
      en: 'Swap intense outdoor sports for indoor games or calm activities when readings are Poor or worse.',
      hi: 'खराब या उससे अधिक स्तर पर बच्चों के भारी आउटडोर खेल की जगह घर के अंदर के खेल चुनें।',
    },
    reason: {
      en: 'Vigorous activity increases breathing rate and volume, drawing in more ambient particles.',
      hi: 'तेज शारीरिक गतिविधि से सांस की गति बढ़ती है, जिससे हवा के अधिक कण अंदर जा सकते हैं।',
    },
    assumptions: {
      en: 'Assumes an indoor space is available for quiet play or homework.',
      hi: 'मानता है कि घर के अंदर खेलने या पढ़ाई के लिए स्थान उपलब्ध है।',
    },
    limitations: {
      en: 'Non-medical guidance. Check school advisories and consult a pediatrician for any persistent symptoms.',
      hi: 'यह गैर-चिकित्सीय मार्गदर्शन है। स्कूल की सूचना देखें और किसी भी लक्षण पर बाल रोग विशेषज्ञ से सलाह लें।',
    },
    sourceBasis: {
      en: 'NCPCR / CPCB school & child air-quality advisory principles',
      hi: 'NCPCR / CPCB स्कूल एवं बाल वायु-गुणवत्ता परामर्श सिद्धांत',
    },
    claimIds: ['CLM-EXPOSURE-001', 'CLM-HEALTH-001'],
    sourceIds: ['SRC-CPCB-AQI-PORTAL', 'SRC-CAQM'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'senior-calm-routine',
    category: 'planning',
    impactType: 'exposure_conscious',
    costCue: 'free',
    minSeverityRank: 2,
    profiles: ['senior'],
    title: {
      en: 'Keep morning walks indoors or reschedule until visibility clears',
      hi: 'सुबह की सैर घर के अंदर करें या धुंध छंटने तक टालें',
    },
    summary: {
      en: 'On hazy mornings, light indoor stretching or corridor walking avoids cold, stagnant early-morning smog.',
      hi: 'धुंध वाली सुबह में बाहर जाने के बजाय घर के अंदर हल्की स्ट्रेचिंग या टहलना बेहतर विकल्प हो सकता है।',
    },
    reason: {
      en: 'Cold early-morning air often holds higher ground-level particulate concentrations.',
      hi: 'ठंडी सुबह की हवा में ज़मीन के स्तर पर प्रदूषक अधिक समय तक टिके रह सकते हैं।',
    },
    assumptions: {
      en: 'Assumes light indoor movement is comfortable and safe for your mobility.',
      hi: 'मानता है कि घर के अंदर हल्की चहलकदमी आपकी सुविधा के अनुसार सुरक्षित है।',
    },
    limitations: {
      en: 'General planning guidance only; do not alter prescribed routines or medications without your doctor’s advice.',
      hi: 'केवल सामान्य योजना मार्गदर्शन; डॉक्टर की सलाह के बिना अपनी नियमित दवा या दिनचर्या न बदलें।',
    },
    sourceBasis: {
      en: 'MoHFW elderly winter air-quality advisory',
      hi: 'MoHFW वरिष्ठ नागरिक शीतकालीन वायु-गुणवत्ता परामर्श',
    },
    claimIds: ['CLM-EXPOSURE-001', 'CLM-HEALTH-001'],
    sourceIds: ['SRC-MOHFW'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'respiratory-cautious-guidance',
    category: 'planning',
    impactType: 'general_practical_step',
    costCue: 'free',
    minSeverityRank: 1,
    profiles: ['respiratory_sensitive'],
    title: {
      en: 'Follow your clinician’s action plan and official health advisories',
      hi: 'अपने चिकित्सक की कार्य-योजना और आधिकारिक स्वास्थ्य परामर्श का पालन करें',
    },
    summary: {
      en: 'Keep prescribed relievers/plans accessible as directed by your doctor, limit strenuous outdoor exertion, and monitor official CPCB/IMD updates.',
      hi: 'अपने डॉक्टर के निर्देशानुसार निर्धारित योजना का पालन करें, बाहर कठिन परिश्रम से बचें और CPCB/IMD के आधिकारिक अपडेट देखते रहें।',
    },
    reason: {
      en: 'Higher particulate levels can irritate airways; HawaSaathi provides general planning cues, not medical care.',
      hi: 'अधिक धूल-कण श्वसन मार्ग को प्रभावित कर सकते हैं; हवासाथी केवल सामान्य योजना सहायता देता है, चिकित्सा सलाह नहीं।',
    },
    assumptions: {
      en: 'No medical diagnosis is collected or stored by HawaSaathi.',
      hi: 'हवासाथी कोई भी चिकित्सकीय निदान एकत्र या संग्रहीत नहीं करता है।',
    },
    limitations: {
      en: 'This app cannot diagnose, treat, or advise on medication. Seek prompt medical care if breathing symptoms worsen.',
      hi: 'यह ऐप रोग की पहचान, इलाज या दवा की सलाह नहीं दे सकता। सांस संबंधी परेशानी बढ़ने पर तुरंत चिकित्सक से संपर्क करें।',
    },
    sourceBasis: {
      en: 'Official MoHFW / CPCB public-health disclaimer standards',
      hi: 'आधिकारिक MoHFW / CPCB जन-स्वास्थ्य मानक',
    },
    claimIds: ['CLM-HEALTH-001'],
    sourceIds: ['SRC-MOHFW', 'SRC-CPCB-AQI-PORTAL'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'batch-errands-low-emission',
    category: 'commute',
    impactType: 'estimated_travel_emissions',
    costCue: 'free',
    minSeverityRank: 0,
    profiles: ['general', 'family_child', 'senior', 'commuter'],
    title: {
      en: 'Combine local errands into one trip or walk short safe distances',
      hi: 'पास के काम एक ही चक्कर में निपटाएं या संभव हो तो पैदल जाएं',
    },
    summary: {
      en: 'Grouping grocery, pharmacy, and school-run stops avoids extra cold-start vehicle trips.',
      hi: 'राशन, दवा और अन्य छोटे काम एक ही ट्रिप में जोड़ने से बार-बार वाहन निकालने की जरूरत कम होती है।',
    },
    reason: {
      en: 'Fewer short vehicle trips reduce fuel use and estimated tailpipe emissions.',
      hi: 'कम छोटी वाहन यात्राओं से ईंधन की खपत और अनुमानित उत्सर्जन कम होता है।',
    },
    assumptions: {
      en: 'Applies when multiple errands are near each other and can be grouped.',
      hi: 'लागू होता है जब कई काम आसपास हों और उन्हें एक साथ किया जा सके।',
    },
    limitations: {
      en: 'An individual trip change does not measurably alter city-wide AQI.',
      hi: 'किसी एक व्यक्ति की यात्रा बदलने से पूरे शहर के AQI में मापने योग्य बदलाव नहीं आता।',
    },
    sourceBasis: {
      en: 'Practical low-emission urban mobility guidance',
      hi: 'व्यावहारिक कम-उत्सर्जन शहरी यात्रा मार्गदर्शन',
    },
    claimIds: ['CLM-EMISSIONS-001', 'CLM-CITY-001'],
    sourceIds: ['SRC-TRANSPORT-EF-IN'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'cross-ventilation-check',
    category: 'indoor_sources',
    impactType: 'general_practical_step',
    costCue: 'free',
    minSeverityRank: 0,
    title: {
      en: 'Keep windows closed during smoky hours; ventilate briefly if air clears',
      hi: 'धुंध/धुएं के समय खिड़कियां बंद रखें; हवा साफ लगे तो थोड़ी देर वेंटिलेशन करें',
    },
    summary: {
      en: 'Sealing obvious window/door gaps during high-smog hours helps slow outdoor smoke entry, while brief midday airing helps clear indoor cooking fumes.',
      hi: 'तेज स्मॉग के समय दरवाजे-खिड़की बंद रखने से बाहरी धुआं कम आता है, और दोपहर में थोड़ी देर खिड़की खोलने से घर के अंदर का धुआं निकल सकता है।',
    },
    reason: {
      en: 'Balancing outdoor infiltration against indoor pollutant buildup depends on current outdoor conditions.',
      hi: 'बाहरी धुएं को रोकने और घर के अंदर की हवा ताजा रखने के बीच संतुलन बाहरी स्थिति पर निर्भर करता है।',
    },
    assumptions: {
      en: 'Assumes windows and doors can be opened or closed safely.',
      hi: 'मानता है कि खिड़कियां और दरवाजे आसानी से खोले-बंद किए जा सकते हैं।',
    },
    limitations: {
      en: 'Without an indoor air sensor, indoor air quality cannot be confirmed directly.',
      hi: 'इनडोर एयर सेंसर के बिना घर के अंदर की हवा की सटीक गुणवत्ता की पुष्टि नहीं की जा सकती।',
    },
    sourceBasis: {
      en: 'EPA / CPCB household ventilation guidance',
      hi: 'EPA / CPCB घरेलू वेंटिलेशन मार्गदर्शन',
    },
    claimIds: ['CLM-INDOOR-001'],
    sourceIds: ['SRC-EPA-AQI', 'SRC-CPCB-AQI-PORTAL'],
    safetyReviewVersion: '1.0',
  },
  {
    id: 'check-local-aqi-before-plans',
    category: 'planning',
    impactType: 'general_practical_step',
    costCue: 'free',
    minSeverityRank: 0,
    title: {
      en: 'Check your locality’s current reading before long outdoor exertion',
      hi: 'लंबे समय तक बाहर कसरत या काम से पहले अपने क्षेत्र की ताज़ा रीडिंग देखें',
    },
    summary: {
      en: 'Air quality across Indian cities can vary by time of day and wind; checking the current reading and freshness helps plan outdoor routines calmly.',
      hi: 'भारतीय शहरों में दिन के समय और हवा के अनुसार वायु गुणवत्ता बदल सकती है; ताज़ा रीडिंग और उसकी ताज़गी देखकर बाहरी योजना बनाना आसान होता है।',
    },
    reason: {
      en: 'Checking observed readings and source freshness avoids relying on outdated assumptions.',
      hi: 'ताज़ा रीडिंग और स्रोत का समय देखने से पुरानी धारणाओं पर निर्भर रहने से बचा जा सकता है।',
    },
    assumptions: {
      en: 'General practical guidance; works without a profile or connected indoor sensor.',
      hi: 'सामान्य व्यावहारिक मार्गदर्शन; किसी प्रोफ़ाइल या इनडोर सेंसर के बिना उपयोगी।',
    },
    limitations: {
      en: 'Regional grid models (~45 km) reflect broad locality trends, not hyperlocal roadside spikes or indoor air.',
      hi: 'क्षेत्रीय मॉडल (~45 किमी) व्यापक क्षेत्र का रुझान दिखाते हैं, सड़क के ठीक किनारे या घर के अंदर की हवा को नहीं।',
    },
    sourceBasis: {
      en: 'CPCB / Open-Meteo general air-quality awareness guidance (reviewed practical step)',
      hi: 'CPCB / Open-Meteo सामान्य वायु-गुणवत्ता जागरूकता मार्गदर्शन (समीक्षित व्यावहारिक कदम)',
    },
    claimIds: ['CLM-DATA-001', 'CLM-INDOOR-001'],
    sourceIds: ['SRC-CPCB-AQI-PORTAL', 'SRC-OPEN-METEO-AQ'],
    safetyReviewVersion: '1.0',
  },
];
