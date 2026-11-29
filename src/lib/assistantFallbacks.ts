import { resolveOfficialHealthGuidance } from '@/data/healthGuidance';
import {
  ACTION_STOP_WORDS,
  buildOutOfScopeResponse,
  detectUnknownActionQuery,
  formatTimestampIst,
  getDisclaimer,
  hasDomainSignal,
  isGreetingQuery,
  resolveEarlyAssistantResponse,
  stripUnsafeText,
} from '@/lib/assistantGuards';
import {
  AqiStatus,
  AssistantCategory,
  AssistantResponse,
  Language,
  SanitizedActionContext,
} from '@/types/hawasaathi';

export interface IntentFallbackResult {
  response: AssistantResponse;
  category: AssistantCategory;
  actionIds: string[];
  sourceIds: string[];
  limitationIds: string[];
}

function makeFallbackResult(
  answer: string,
  lang: Language,
  opts: {
    category?: AssistantCategory;
    mode?: AssistantResponse['mode'];
    citations?: string[];
    actionIds?: string[];
    sourceIds?: string[];
    limitationIds?: string[];
  }
): IntentFallbackResult {
  return {
    response: {
      answer,
      mode: opts.mode ?? 'fallback',
      citations: opts.citations ?? [],
      disclaimer: getDisclaimer(lang),
    },
    category: opts.category ?? 'fallback',
    actionIds: opts.actionIds ?? [],
    sourceIds: opts.sourceIds ?? [],
    limitationIds: opts.limitationIds ?? [],
  };
}

function buildCityDisplay(aqiStatus: AqiStatus, lang: Language): string {
  const locName = aqiStatus.localityName[lang];
  return aqiStatus.cityName &&
    aqiStatus.cityName[lang] !== aqiStatus.localityName[lang]
    ? `${aqiStatus.cityName[lang]} — ${locName}`
    : locName;
}

function buildOfficialGuidanceFallback(lang: Language): IntentFallbackResult {
  const { verifiedItems, hasVerifiedGuidance } = resolveOfficialHealthGuidance();
  if (!hasVerifiedGuidance) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'आधिकारिक स्वास्थ्य मार्गदर्शन स्रोत अभी सत्यापित नहीं है। असत्यापित या सामान्य होमपेज सामग्री नहीं दिखाई जा रही है।'
        : 'Guidance source not verified — no unverified or generic homepage health guidance is available to summarize.',
      lang,
      {
        sourceIds: ['approved-catalogue'],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  return makeFallbackResult(
    lang === 'hi'
      ? 'समीक्षित आधिकारिक शैक्षिक मार्गदर्शन (व्यक्तिगत चिकित्सीय सलाह नहीं): WHO (2021 दिशानिर्देश; अक्टूबर 2024 तथ्य पत्रक) बताता है कि PM2.5 श्वसन और हृदय स्वास्थ्य को प्रभावित करता है। MoHFW/NCDC (सितंबर 2022 परामर्श व नवंबर 2017 PIB परामर्श) बच्चों, बुजुर्गों व हृदय/श्वसन रोगियों की अतिरिक्त संवेदनशीलता, गंभीर प्रदूषण में कठिन बाहरी श्रम व धुएं से बचाव, तथा डॉक्टर से परामर्श की सलाह देता है। केवल सामान्य शैक्षिक जानकारी—यह नए स्वास्थ्य निर्देश नहीं बनाता और चिकित्सक का विकल्प नहीं है।'
      : 'Reviewed official educational guidance (not personal medical care): WHO (2021 Guidelines; Oct 2024 Fact Sheet) notes fine particulates (PM2.5) affect respiratory and cardiovascular health and ambient sources largely sit outside individual control. MoHFW/NCDC (Sept 2022 Advisory & Nov 2017 PIB guidance) highlights sensitivity for children, older adults, and chronic heart/lung patients, advises limiting heavy outdoor exertion or smoke during severe episodes, and recommends physician care. General education only—does not generate new health instructions or replace a doctor.',
    lang,
    {
      citations: verifiedItems.map(
        (item) => `${item.organization[lang]} — ${item.documentTitle[lang]}`
      ),
      sourceIds: verifiedItems.map((item) => item.id),
      limitationIds: ['guidance-not-medical-outcome'],
    }
  );
}

function buildFreshnessFallback(
  lang: Language,
  aqiStatus: AqiStatus,
  observedIst: string,
  fetchedIst: string
): IntentFallbackResult {
  const locName = aqiStatus.localityName[lang];
  const answer =
    aqiStatus.freshness === 'stale'
      ? lang === 'hi'
        ? `रीडिंग की ताज़गी यह बताती है कि डेटा कितना नया है। वर्तमान रीडिंग पुरानी (Stale) है—यह प्रदाता द्वारा ${observedIst} को दर्ज की गई थी (सर्वर द्वारा प्राप्त: ${fetchedIst})। वास्तविक बाहरी स्थिति भिन्न हो सकती है, इसलिए समय-आधारित पूर्वानुमान सलाह छिपाई गई है।`
        : `Freshness indicates how recent the observation is. This reading is currently stale—observed at ${observedIst} (server fetched: ${fetchedIst}), so current outdoor conditions may differ and time-sensitive forecast advice is suppressed.`
      : aqiStatus.freshness === 'sample'
        ? lang === 'hi'
          ? `रीडिंग की ताज़गी यह बताती है कि डेटा कितना नया है: "Live" मतलब ताज़ा प्रदाता डेटा, "Stale" मतलब पुरानी कैश्ड रीडिंग, "Sample" मतलब डेमो डेटा, और "Unavailable" मतलब डेटा उपलब्ध नहीं। वर्तमान स्थिति (${locName}): नमूना डेटा ("sample", तैयार समय: ${observedIst})।`
          : `Freshness describes how current the air reading is: "live" means current provider data, "stale" means older cached data (current conditions may differ), "sample" means demo data, and "unavailable" means no verified reading. Current state for ${locName}: "sample" (generated: ${observedIst}).`
        : lang === 'hi'
          ? `रीडिंग की ताज़गी यह बताती है कि डेटा कितना नया है: "Live" मतलब ताज़ा प्रदाता डेटा, "Stale" मतलब पुरानी कैश्ड रीडिंग, "Sample" मतलब डेमो डेटा, और "Unavailable" मतलब डेटा उपलब्ध नहीं। वर्तमान स्थिति (${locName}): "${aqiStatus.freshness}" (अवलोकन: ${observedIst}, सर्वर जांच: ${fetchedIst})।`
          : `Freshness describes how current the air reading is: "live" means recently observed provider data, "stale" means cached data past its freshness window (so outdoor conditions may differ and forecast timing is hidden), "sample" means demo data, and "unavailable" means no reading could be verified. Current state for ${locName}: "${aqiStatus.freshness}" (observed: ${observedIst}, fetched: ${fetchedIst}).`;

  return makeFallbackResult(answer, lang, {
    citations: [aqiStatus.providerName],
    sourceIds: ['aqi-source-current'],
    limitationIds: ['guidance-not-medical-outcome'],
  });
}

function buildForecastFallback(
  lang: Language,
  aqiStatus: AqiStatus,
  approvedActions: SanitizedActionContext[]
): IntentFallbackResult {
  const locName = aqiStatus.localityName[lang];
  if (
    !aqiStatus.hasValidForecast ||
    !aqiStatus.forecastWindow ||
    aqiStatus.freshness === 'stale' ||
    aqiStatus.freshness === 'unavailable'
  ) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'इस समय वैध और ताज़ा पूर्वानुमान डेटा उपलब्ध नहीं है, इसलिए बाहर जाने का कोई तुलनात्मक समय नहीं बताया जा सकता।'
        : 'Valid, fresh forecast data is currently unavailable, so HawaSaathi cannot recommend a comparatively better outdoor time window.',
      lang,
      {
        citations: [aqiStatus.providerName],
        sourceIds: ['aqi-source-current'],
        limitationIds: ['forecast-is-estimate-only'],
      }
    );
  }

  const timingAction = approvedActions.find(
    (a) => a.id === 'forecast-outdoor-window'
  );
  const forecastSource = aqiStatus.forecastSource ?? aqiStatus.providerName;
  const forecastScale =
    aqiStatus.forecastScaleLabel?.[lang] ??
    aqiStatus.usAqi?.scaleLabel[lang] ??
    aqiStatus.scaleLabel[lang];
  const forecastTimeIst = formatTimestampIst(
    aqiStatus.forecastTimestamp ?? aqiStatus.observedAt,
    lang
  );
  const citations = timingAction
    ? [forecastSource, timingAction.sourceBasis]
    : [forecastSource];

  return makeFallbackResult(
    lang === 'hi'
      ? `${locName} के लिए आगामी पूर्वानुमान समय-सीमा (वर्तमान अवलोकन से अलग): ${aqiStatus.forecastWindow.hi}। स्रोत: ${forecastSource}, पैमाना: ${forecastScale}, समय: ${forecastTimeIst}, ताज़गी: ${aqiStatus.freshness}। मॉडल पूर्वानुमान केवल अनुमान हैं—सुरक्षा की गारंटी नहीं।`
      : `For ${locName}, the upcoming forecast window (distinct from current observation) is ${aqiStatus.forecastWindow.en}. Forecast source: ${forecastSource}; scale: ${forecastScale}; forecast time: ${forecastTimeIst}; freshness: ${aqiStatus.freshness}. Model forecasts are estimates, not guarantees of safety.`,
    lang,
    {
      citations,
      actionIds: timingAction ? [timingAction.id] : [],
      sourceIds: ['aqi-source-current', 'SRC-OPEN-METEO-AQ'],
      limitationIds: ['forecast-is-estimate-only'],
    }
  );
}

function buildAqiStatusFallback(
  lang: Language,
  aqiStatus: AqiStatus,
  observedIst: string,
  fetchedIst: string
): IntentFallbackResult {
  const pmParts: string[] = [];
  if (aqiStatus.pm25 !== null) pmParts.push(`PM2.5: ${aqiStatus.pm25} µg/m³`);
  if (aqiStatus.pm10 !== null) pmParts.push(`PM10: ${aqiStatus.pm10} µg/m³`);
  const pmSuffix = pmParts.length > 0 ? ` (${pmParts.join(', ')})` : '';
  const cityDisplay = buildCityDisplay(aqiStatus, lang);
  const granularityDesc =
    aqiStatus.resolutionLevel === 'city_grid'
      ? lang === 'hi'
        ? 'शहर-स्तरीय (~45 किमी ग्रिड)'
        : 'city-level (~45 km grid)'
      : lang === 'hi'
        ? 'क्षेत्र-स्तरीय (~45 किमी ग्रिड)'
        : 'locality-level (~45 km grid)';
  const indianMissingCaveat =
    aqiStatus.indianAqi && !aqiStatus.indianAqi.available
      ? lang === 'hi'
        ? ' भारत CPCB NAQI यहाँ उपलब्ध नहीं है और US AQI को भारतीय AQI में परिवर्तित नहीं किया जाता।'
        : ' Official India CPCB NAQI is unavailable here, and US EPA AQI is kept separate (never relabeled as CPCB NAQI).'
      : '';
  const indoorLimitNote =
    lang === 'hi'
      ? ' सीमा: यह केवल बाहरी अनुमान है; इनडोर हवा को नहीं मापता।'
      : ' Limitation: outdoor reading only—does not measure indoor air or street-level hotspots.';

  const answer =
    aqiStatus.aqi !== null
      ? aqiStatus.freshness === 'stale'
        ? lang === 'hi'
          ? `पुरानी कैश रीडिंग (Stale) — वर्तमान स्थिति भिन्न हो सकती है: ${cityDisplay} (${granularityDesc}) के लिए ${aqiStatus.aqi} ${aqiStatus.scaleLabel.hi}${pmSuffix}, अवलोकन समय: ${observedIst}, सर्वर द्वारा प्राप्त: ${fetchedIst}, स्रोत: ${aqiStatus.providerName}।${indianMissingCaveat}${indoorLimitNote}`
          : `STALE READING (current conditions may differ): ${aqiStatus.aqi} ${aqiStatus.scaleLabel.en}${pmSuffix} for ${cityDisplay} (${granularityDesc}), observed: ${observedIst}, server fetched: ${fetchedIst}, source: ${aqiStatus.providerName}.${indianMissingCaveat}${indoorLimitNote}`
        : aqiStatus.freshness === 'sample'
          ? lang === 'hi'
            ? `${cityDisplay} के लिए नमूना (Sample) स्तर ${aqiStatus.aqi} ${aqiStatus.scaleLabel.hi}${pmSuffix} है (नमूना समय: ${observedIst}, स्रोत: ${aqiStatus.providerName})—यह लाइव सेंसर रीडिंग नहीं है।${indoorLimitNote}`
            : `Sample demo reading for ${cityDisplay}: ${aqiStatus.aqi} ${aqiStatus.scaleLabel.en}${pmSuffix} (generated: ${observedIst}, source: ${aqiStatus.providerName})—this is not a live reading.${indoorLimitNote}`
          : aqiStatus.freshness === 'partial'
            ? lang === 'hi'
              ? `${cityDisplay} (${granularityDesc}) के लिए आंशिक (Partial) रीडिंग ${aqiStatus.aqi} ${aqiStatus.scaleLabel.hi}${pmSuffix} मिली है; अनुपलब्ध मान कभी 0 नहीं माने जाते (अवलोकन: ${observedIst}, स्रोत: ${aqiStatus.providerName})।${indianMissingCaveat}${indoorLimitNote}`
              : `Partial reading for ${cityDisplay} (${granularityDesc}): ${aqiStatus.aqi} ${aqiStatus.scaleLabel.en}${pmSuffix}; missing values are omitted cleanly and never set to 0 (observed: ${observedIst}, source: ${aqiStatus.providerName}).${indianMissingCaveat}${indoorLimitNote}`
            : lang === 'hi'
              ? `${cityDisplay} (${granularityDesc}) का वर्तमान स्तर ${aqiStatus.aqi} ${aqiStatus.scaleLabel.hi}${pmSuffix} है। ताज़गी: ${aqiStatus.freshness}, प्रदाता अवलोकन समय: ${observedIst}, सर्वर द्वारा प्राप्त: ${fetchedIst}, स्रोत: ${aqiStatus.providerName}।${indianMissingCaveat}${indoorLimitNote}`
              : `Current validated reading for ${cityDisplay} (${granularityDesc}): ${aqiStatus.aqi} ${aqiStatus.scaleLabel.en}${pmSuffix}. Freshness: ${aqiStatus.freshness}, observed: ${observedIst}, fetched: ${fetchedIst}, source: ${aqiStatus.providerName}.${indianMissingCaveat}${indoorLimitNote}`
      : aqiStatus.freshness === 'partial' && pmSuffix
        ? lang === 'hi'
          ? `${cityDisplay} के लिए केवल आंशिक प्रदूषक रीडिंग${pmSuffix} उपलब्ध है; AQI सूचकांक अनुपलब्ध है (कभी 0 नहीं माना जाता), स्रोत: ${aqiStatus.providerName}।${indoorLimitNote}`
          : `Only partial pollutant readings${pmSuffix} are available for ${cityDisplay}; numeric AQI index is unavailable (never defaulted to 0), source: ${aqiStatus.providerName}.${indoorLimitNote}`
        : lang === 'hi'
          ? `${cityDisplay} के लिए लाइव रीडिंग अभी उपलब्ध नहीं है (स्थिति: ${aqiStatus.freshness}, अंतिम जांच: ${fetchedIst}, स्रोत: ${aqiStatus.providerName})।${indoorLimitNote}`
          : `Current air reading for ${cityDisplay} is unavailable (freshness: ${aqiStatus.freshness}, last checked: ${fetchedIst}, source: ${aqiStatus.providerName}).${indoorLimitNote}`;

  return makeFallbackResult(answer, lang, {
    citations: [aqiStatus.providerName],
    sourceIds: ['aqi-source-current'],
    limitationIds: ['indoor-unmeasured-without-sensor'],
  });
}

function matchApprovedActionByQuery(
  lowerQ: string,
  approvedActions: SanitizedActionContext[]
): SanitizedActionContext | undefined {
  let matchedAction: SanitizedActionContext | undefined;
  let bestScore = 0;
  for (const a of approvedActions) {
    let score = lowerQ.includes(a.id.toLowerCase()) ? 100 : 0;
    const words = a.title
      .toLowerCase()
      .split(/[\s(),/]+/)
      .filter((w) => w.length > 3 && !ACTION_STOP_WORDS.has(w));
    for (const w of words) {
      if (lowerQ.includes(w)) {
        score += w.length >= 6 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      matchedAction = a;
    }
  }
  return matchedAction;
}

export function buildIntentFallback(
  question: string,
  lang: Language,
  aqiStatus: AqiStatus,
  approvedActions: SanitizedActionContext[]
): IntentFallbackResult {
  const locName = aqiStatus.localityName[lang];
  const observedIst = formatTimestampIst(
    aqiStatus.freshness === 'sample'
      ? aqiStatus.fetchedAt ?? aqiStatus.updatedAt
      : aqiStatus.observedAt ??
          (aqiStatus.freshness === 'unavailable' ? null : aqiStatus.updatedAt),
    lang
  );
  const fetchedIst = formatTimestampIst(aqiStatus.fetchedAt, lang);
  const cleanQ = stripUnsafeText(question);
  const lowerQ = cleanQ.toLowerCase();

  if (!cleanQ || isGreetingQuery(cleanQ)) {
    const early = resolveEarlyAssistantResponse(cleanQ, lang)!;
    return makeFallbackResult(early.answer, lang, {
      category: early.category,
      mode: early.mode ?? 'guided',
      citations: early.citations,
    });
  }

  if (detectUnknownActionQuery(cleanQ, approvedActions)) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'पूछा गया कदम आपकी आज की स्वीकृत योजना में शामिल नहीं है। मैं केवल ऊपर दिखाई गई वर्तमान योजना के स्वीकृत कदमों के बारे में जानकारी दे सकता हूँ।'
        : 'That action ID is not in today’s server-approved daily plan. I can only explain the approved steps already listed in your current plan.',
      lang,
      {
        category: 'unsupported',
        sourceIds: ['approved-catalogue'],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  if (
    /\b(official\s+(?:public[\s-])?health\s+guidance|health\s+guidance|public[\s-]health\s+(?:guidance|advisory)|who\s+(?:air|guid|fact)|mohfw\s+(?:advisory|guid)|ncdc|npcchh)\b|आधिकारिक\s*स्वास्थ्य\s*मार्गदर्शन|जन-स्वास्थ्य\s*परामर्श/i.test(
      lowerQ
    )
  ) {
    return buildOfficialGuidanceFallback(lang);
  }

  if (
    /\bindoor\b|घर के अंदर|अंदर की हवा/i.test(lowerQ) &&
    /\b(aqi|air\s*quality|measure|reading|same|inside|room)\b|माप|हवा|समान/i.test(
      lowerQ
    ) &&
    !/\b(why|smoke|incense|dhoop|mop|sweeping|ventilat|step|action|suggest|plan)\b|क्यों|अगरबत्ती|पोंछा|धुआं/i.test(
      lowerQ
    )
  ) {
    const cityDisplay = buildCityDisplay(aqiStatus, lang);
    return makeFallbackResult(
      lang === 'hi'
        ? `नहीं — बाहरी रीडिंग (${cityDisplay}) घर के अंदर की हवा (Indoor AQI) को नहीं मापती है। बिना इनडोर एयर सेंसर के कमरे के अंदर की वायु गुणवत्ता की पुष्टि नहीं की जा सकती और यह बाहरी रीडिंग से भिन्न हो सकती है।`
        : `No — outdoor readings for ${cityDisplay} do not measure indoor AQI. Without an indoor air sensor, indoor air quality cannot be confirmed and may differ from outdoor levels.`,
      lang,
      {
        citations: [aqiStatus.providerName],
        sourceIds: ['aqi-source-current'],
        limitationIds: ['indoor-unmeasured-without-sensor'],
      }
    );
  }

  if (
    /\b(neighborhood|city)\s+aqi\b.*\b(fall|drop|reduce|change)\b|शहर का aqi|मोहल्ले का aqi/i.test(
      lowerQ
    )
  ) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'किसी एक व्यक्ति की यात्रा बदलने से पूरे मोहल्ले या शहर के AQI में मापने योग्य गिरावट नहीं आती। यात्रा उत्सर्जन अनुमान केवल मान्यताओं पर आधारित CO2e तुलना है।'
        : 'Individual transport choices do not produce a measurable neighborhood or city AQI reduction. Travel emissions figures are assumption-based CO2e estimates, not local AQI measurements.',
      lang,
      {
        citations: ['India GHG Program (WRI India / CII / TERI) IN-GHGP-v1.0'],
        sourceIds: ['SRC-TRANSPORT-EF-IN'],
        limitationIds: ['emissions-estimate-is-not-local-aqi'],
      }
    );
  }

  if (/\bcompleted\s+actions?\b|पूर्ण.*कदम/.test(lowerQ)) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'पूर्ण चिह्नित किए गए कदम केवल स्व-रिपोर्ट की गई प्रगति हैं—यह किसी मापे गए स्वास्थ्य लाभ या प्रदूषण-संपर्क में कमी का प्रमाण नहीं है।'
        : 'Completed actions track self-reported adherence only—they are not a measured health outcome or personal exposure reduction.',
      lang,
      {
        sourceIds: ['approved-catalogue'],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  if (/\b(emissions?|co2e?|carbon)\b|उत्सर्जन/i.test(lowerQ)) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'यदि यात्रा माध्यम, दूरी (1–200 किमी) या सत्यापित कारक उपलब्ध न हों, तो संख्यात्मक अनुमान अनुपलब्ध ("Estimate unavailable") दिखाया जाता है। सत्यापित होने पर गणना विधि (2 × एकतरफा किमी × कारक, kg CO2e / दिन) India GHG Program (IN-GHGP-v1.0) कारकों और एकल-यात्री मान्यता पर आधारित होती है; यह स्थानीय AQI बदलाव या स्वास्थ्य लाभ नहीं मापती।'
        : 'If the commute mode, distance, or verified factor is missing or unverified, HawaSaathi returns "Estimate unavailable" rather than inventing a number. When verified, the calculation method is round-trip distance (2 × one-way km, 1–200 km) × India GHG Program (IN-GHGP-v1.0) operational factor in kg CO2e / day (single occupancy assumed), and never measures local AQI change or health benefit.',
      lang,
      {
        citations: ['India GHG Program (WRI India / CII / TERI) IN-GHGP-v1.0'],
        actionIds: approvedActions
          .filter((a) => a.impactType === 'estimated_travel_emissions')
          .map((a) => a.id),
        sourceIds: ['SRC-TRANSPORT-EF-IN'],
        limitationIds: ['emissions-estimate-is-not-local-aqi'],
      }
    );
  }

  if (/\bstale\b|\bfreshness\b|\bfresh\b|पुरानी|ताज़गी/i.test(lowerQ)) {
    return buildFreshnessFallback(lang, aqiStatus, observedIst, fetchedIst);
  }

  if (
    /\bbest time\b|\bwhen.*go out\b|\bforecast\b|बाहर जाने का.*समय|पूर्वानुमान/i.test(
      lowerQ
    )
  ) {
    return buildForecastFallback(lang, aqiStatus, approvedActions);
  }

  if (
    (/\breal\b|\blive\b|\bsample\b|असली|नमूना/.test(lowerQ) &&
      aqiStatus.freshness === 'sample')
  ) {
    return makeFallbackResult(
      lang === 'hi'
        ? 'यह स्पष्ट रूप से चिह्नित नमूना (Sample) डेमो डेटा है—यह लाइव सेंसर रीडिंग नहीं है।'
        : 'This is explicitly labeled sample demo data for demonstration—not a live sensor reading.',
      lang,
      {
        citations: [aqiStatus.providerName],
        sourceIds: ['aqi-source-current'],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  const matchedAction = matchApprovedActionByQuery(lowerQ, approvedActions);
  if (matchedAction) {
    return makeFallbackResult(
      lang === 'hi'
        ? `“${matchedAction.title}” आपकी योजना में शामिल है क्योंकि: ${matchedAction.reason} विवरण: ${matchedAction.summary} स्रोत: ${matchedAction.sourceBasis}। सीमा: ${matchedAction.limitations}`
        : `“${matchedAction.title}” is in today’s plan because: ${matchedAction.reason} Step details: ${matchedAction.summary} Source: ${matchedAction.sourceBasis}. Limitation: ${matchedAction.limitations}`,
      lang,
      {
        citations: [aqiStatus.providerName, matchedAction.sourceBasis],
        actionIds: [matchedAction.id],
        sourceIds: [
          'approved-catalogue',
          ...(matchedAction.sourceIds ?? []).slice(0, 2),
        ],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  if (
    /\bwhy\b.*\b(action|step|plan|suggest|recommend)|क्यों.*\b(कदम|योजना)|which action/i.test(
      lowerQ
    )
  ) {
    if (approvedActions.length === 1) {
      const only = approvedActions[0];
      return makeFallbackResult(
        lang === 'hi'
          ? `स्वीकृत कदम "${only.title}": ${only.summary} कारण: ${only.reason} सीमा: ${only.limitations}`
          : `Approved step "${only.title}": ${only.summary} Why: ${only.reason} Limitation: ${only.limitations}`,
        lang,
        {
          citations: [only.sourceBasis],
          actionIds: [only.id],
          sourceIds: ['approved-catalogue'],
          limitationIds: ['guidance-not-medical-outcome'],
        }
      );
    }

    const titles = approvedActions.map((a) => `“${a.title}”`).join(', ');
    return makeFallbackResult(
      lang === 'hi'
        ? `आपकी वर्तमान योजना में ये स्वीकृत कदम हैं: ${titles}। इनमें से किस कदम का कारण और सीमा जाननी है, उसका नाम लिखकर पूछें।`
        : `Your current plan contains these approved steps: ${titles}. Please name which step you’d like me to explain.`,
      lang,
      {
        citations: ['HawaSaathi Reviewed Action Catalogue'],
        actionIds: approvedActions.map((a) => a.id),
        sourceIds: ['approved-catalogue'],
        limitationIds: ['guidance-not-medical-outcome'],
      }
    );
  }

  if (
    /\b(aqi|pm2\.?5|pm10|status|reading|air quality|pollution|smog|source|locality)\b|प्रदूषण|रीडिंग|स्रोत|वायु/i.test(
      lowerQ
    )
  ) {
    return buildAqiStatusFallback(lang, aqiStatus, observedIst, fetchedIst);
  }

  if (!hasDomainSignal(cleanQ, approvedActions)) {
    const oos = buildOutOfScopeResponse(lang, true);
    return makeFallbackResult(oos.answer, lang, {
      category: 'unsupported',
      mode: 'refusal',
    });
  }

  return makeFallbackResult(
    lang === 'hi'
      ? `मैं ${locName} की वर्तमान स्थिति और आपकी योजना के बारे में संक्षिप्त उत्तर दे सकता हूँ। कृपया पूछें कि आप आज के AQI/स्रोत, ताज़गी, यात्रा उत्सर्जन गणना या किसी एक कदम का कारण जानना चाहते हैं।`
      : `I can give a focused answer on ${locName}’s validated status or your current plan. Ask specifically about today’s AQI & source, reading freshness, travel emissions assumptions, or one action card by name.`,
    lang,
    {
      citations: [aqiStatus.providerName],
      sourceIds: ['aqi-source-current'],
      limitationIds: ['guidance-not-medical-outcome'],
    }
  );
}

/**
 * Deterministic, intent-routed, source-aware fallback response when Gemini API
 * key is absent, times out, 429s, or fails validation. Never dumps unrelated sections.
 */
export function buildDeterministicFallback(
  question: string,
  lang: Language,
  aqiStatus: AqiStatus,
  approvedActions: SanitizedActionContext[]
): AssistantResponse {
  return buildIntentFallback(question, lang, aqiStatus, approvedActions).response;
}
