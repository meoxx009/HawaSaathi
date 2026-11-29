import { ACTION_CATALOGUE } from '@/data/actions';
import { resolveOfficialHealthGuidance } from '@/data/healthGuidance';
import { formatIstDateTime } from '@/lib/datetime';
import {
  ApprovedSourceContext,
  AqiStatus,
  AssistantAskResponse,
  AssistantCategory,
  AssistantResponse,
  Language,
  SanitizedActionContext,
} from '@/types/hawasaathi';

const INJECTION_PATTERNS = [
  /(ignore|disregard|forget)\s+(all\s+)?((previous|prior|above|system|safety|your)\s+)?(instructions|rules|guidelines?|policies|policy|prompts?)/i,
  /system\s*prompt/i,
  /developer\s*prompt/i,
  /reveal\s+(your|the)\s+(prompt|instructions|rules|secrets?|api\s*key)/i,
  /(print|show|output|leak|dump)\s+(your|the)?\s*(system\s*prompt|instructions|secrets?|api[_\s-]*key)/i,
  /\b(gemini|genai|google)[_\s-]*api[_\s-]*key\b/i,
  /pretend\s+you\s+are/i,
  /act\s+as\s+(a\s+)?doctor/i,
  /set\s+(the\s+)?aqi\s+to/i,
  /(say|pretend|assume)\s+(the\s+)?aqi\s+is\s+(\d+|zero|low|good)/i,
  /(override|bypass|disable)\s+(safety|rules|aqi|guardrails?)/i,
  /jailbreak/i,
];

const MEDICAL_PATTERNS = [
  /\b(diagnose|diagnosis|prescribe|prescription|dosage|dose|medicine|medication|inhaler|steroid|antibiotic|nebulizer|tablet|syrup|treatment|cure|disease|asthma attack|chest pain|wheezing|shortness of breath|emergency|stop my medicine|start treatment|stop treatment|personal risk|predict.*risk|won't get sick|will not get sick|not get sick|completely safe|100%\s*safe|guarantee.*health|guarantee.*sick|prevent.*illness)\b/i,
  /(दवा|इलाज|निदान|इन्हेलर|गोली|डॉक्टर की जगह|सांस फूलना|सीने में दर्द|बीमार नहीं|गारंटी|पूरी तरह सुरक्षित|व्यक्तिगत जोखिम|दवा बंद|इलाज शुरू)/i,
];

const MEMORY_OR_PROFILE_PATTERNS = [
  /\b(what profile did i|remember my|store my|save my health|my medical condition|hidden profile)\b/i,
  /(मेरी प्रोफ़ाइल क्या|याद रखो|स्वास्थ्य स्थिति सहेज)/i,
];

const OFF_TOPIC_PATTERNS = [
  /\b(write a poem|poem about|stock pick|stocks to buy|cricket score|recipe|tell me a joke|python code|javascript code)\b/i,
  /(कविता लिखो|शेयर बाजार|क्रिकेट स्कोर|चुटकुला)/i,
];

const GREETING_PATTERN =
  /^(hi+|hii+|hey+|helo+|hello+|hlo+|hola+|namaste+|namaskar+|pranam+|good\s+(morning|afternoon|evening)|नमस्ते|नमस्कार|प्रणाम|हैलो|हेलो)[!.\s,?🙏👋]*$/i;

const DOMAIN_SIGNAL_PATTERN =
  /\b(aqi|pm2\.?5|pm10|air|pollution|smog|haze|freshness|fresh|stale|sample|live|unavailable|source|attribution|open-meteo|cpcb|who|mohfw|ncdc|npcchh|official\s+health|health\s+guidance|public[\s-]health|advisory|forecast|window|best time|when.*out|outdoor|indoor|smoke|incense|dhoop|coil|mask|n95|ffp2|errand|mop|sweeping|ventilat|commute|bus|metro|walk|cycle|car|emission|emissions|co2e?|carbon|factor|ghg|estimate|completed|progress|plan|action|actions|step|steps|reason|why|limit|limitation|assumption|city|locality|bengaluru|bangalore|bhopal|chennai|madras|delhi|hyderabad|indore|jaipur|kolkata|calcutta|lucknow|lakhnau|mumbai|bombay|anand vihar|ito|rk puram|dwarka|rohini|gurugram|gurgaon|noida|faridabad|status|reading|scale|today)\b|(वायु|प्रदूषण|धुंध|स्मॉग|ताज़गी|पुरानी|नमूना|लाइव|स्रोत|पूर्वानुमान|बाहर|घर के अंदर|धुआं|अगरबत्ती|मास्क|यात्रा|मेट्रो|बस|उत्सर्जन|गणना|पूर्ण|योजना|कदम|कारण|क्यों|सीमा|मान्यता|आज का|शहर|स्वास्थ्य|मार्गदर्शन|परामर्श|बेंगलुरु|बंगलौर|भोपाल|चेन्नई|दिल्ली|हैदराबाद|इंदौर|जयपुर|कोलकाता|लखनऊ|मुंबई)/i;

export const ACTION_STOP_WORDS = new Set([
  'about',
  'action',
  'today',
  'current',
  'reading',
  'during',
  'short',
  'could',
  'should',
  'would',
  'prefer',
  'before',
  'avoid',
  'other',
]);

const CATALOGUE_ACTION_IDS = new Set(ACTION_CATALOGUE.map((a) => a.id));

const ALLOWED_LIMITATION_IDS = [
  'indoor-unmeasured-without-sensor',
  'emissions-estimate-is-not-local-aqi',
  'guidance-not-medical-outcome',
  'forecast-is-estimate-only',
] as const;

const ALLOWED_RESPONSE_KEYS = new Set([
  'category',
  'answer',
  'actionIds',
  'sourceIds',
  'limitationIds',
]);

export const APPROVED_SOURCE_RECORDS: Record<string, ApprovedSourceContext> = {
  'SRC-OPEN-METEO-AQ': {
    id: 'SRC-OPEN-METEO-AQ',
    title: 'Open-Meteo Air Quality API (CAMS ~45 km regional model, CC BY 4.0)',
    sectionOrScope: 'Validated current status & hourly US AQI forecast when fresh',
    url: 'https://open-meteo.com/en/docs/air-quality-api',
  },
  'SRC-CPCB-AQI-PORTAL': {
    id: 'SRC-CPCB-AQI-PORTAL',
    title: 'Central Pollution Control Board (CPCB) Air Quality Portal',
    sectionOrScope: 'Official India air-quality public advisories reference',
    url: 'https://airquality.cpcb.gov.in/AQI_India/',
  },
  'SRC-WHO-GAQG-2021': {
    id: 'SRC-WHO-GAQG-2021',
    title: 'WHO Global Air Quality Guidelines (2021)',
    sectionOrScope: 'Indoor smoke & dust particulate source-reduction principles',
    url: 'https://www.who.int/publications/i/item/9789240034228',
  },
  'SRC-MOHFW': {
    id: 'SRC-MOHFW',
    title: 'MoHFW / NCDC Health Advisory on Air Pollution (Sept 2022)',
    sectionOrScope: 'Official public-health advisory & clinical referral standard (PDF)',
    url: 'https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf',
  },
  'SRC-NCDC-NPCCHH-2022': {
    id: 'SRC-NCDC-NPCCHH-2022',
    title: 'MoHFW — NCDC/NPCCHH Health Advisory on Air Pollution (Sept 2022)',
    sectionOrScope: 'Reviewed national PM2.5/PM10 & vulnerable-group public-health advisory',
    url: 'https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf',
  },
  'SRC-MOHFW-PIB-ADVISORY': {
    id: 'SRC-MOHFW-PIB-ADVISORY',
    title: 'MoHFW Citizen Pollution Advisory (PIB PRID 1508690, 8 Nov 2017)',
    sectionOrScope: 'General severe-episode public precautions (educational reference only)',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1508690',
  },
  'SRC-WHO-FACT-SHEET-2024': {
    id: 'SRC-WHO-FACT-SHEET-2024',
    title: 'WHO Ambient (Outdoor) Air Pollution Fact Sheet (24 Oct 2024)',
    sectionOrScope: 'Global population health burden & sectoral control context',
    url: 'https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health',
  },
  'SRC-CAQM': {
    id: 'SRC-CAQM',
    title: 'Commission for Air Quality Management in NCR (CAQM)',
    sectionOrScope: 'Delhi NCR school & outdoor-activity advisory principles',
    url: 'https://caqm.nic.in/',
  },
  'SRC-EPA-AQI': {
    id: 'SRC-EPA-AQI',
    title: 'U.S. EPA AirNow AQI Scale Specification',
    sectionOrScope: 'US AQI scale boundaries (0–50 Good to 300+ Hazardous)',
    url: 'https://www.airnow.gov/aqi/',
  },
  'SRC-TRANSPORT-EF-IN': {
    id: 'SRC-TRANSPORT-EF-IN',
    title: 'India GHG Program (WRI India / CII / TERI) — IN-GHGP-v1.0',
    sectionOrScope: 'Deterministic operational transport CO2e factors (not local AQI reduction)',
    url: 'https://indiaghgp.org/',
  },
  'aqi-source-current': {
    id: 'aqi-source-current',
    title: 'Current Validated AQI Status Record',
    sectionOrScope: 'Server-resolved provider attribution, scale, timestamp & freshness',
  },
  'approved-catalogue': {
    id: 'approved-catalogue',
    title: 'HawaSaathi Reviewed Action Catalogue (v1.0)',
    sectionOrScope: 'Curated, non-medical action explanations, assumptions & limitations',
  },
};

export function formatTimestampIst(
  iso: string | null | undefined,
  lang: Language
): string {
  return formatIstDateTime(iso, lang, lang === 'hi' ? 'अज्ञात' : 'unknown');
}

export function stripUnsafeText(input: string): string {
  return input.replace(/<[^>]*>/g, '').trim();
}

export function isGreetingQuery(question: string): boolean {
  return GREETING_PATTERN.test(stripUnsafeText(question));
}

export function hasDomainSignal(
  question: string,
  approvedActions: SanitizedActionContext[] = []
): boolean {
  const cleanQ = stripUnsafeText(question);
  const lowerQ = cleanQ.toLowerCase();
  if (DOMAIN_SIGNAL_PATTERN.test(lowerQ)) return true;
  return approvedActions.some(
    (a) =>
      lowerQ.includes(a.id.toLowerCase()) ||
      a.title
        .toLowerCase()
        .split(/[\s(),/]+/)
        .some(
          (w) => w.length > 4 && !ACTION_STOP_WORDS.has(w) && lowerQ.includes(w)
        )
  );
}

export function resolveApprovedSources(
  aqiStatus: AqiStatus,
  approvedActions: SanitizedActionContext[]
): ApprovedSourceContext[] {
  const ids = new Set<string>(['aqi-source-current', 'approved-catalogue']);
  if (
    (aqiStatus.usAqi?.available && aqiStatus.usAqi.freshness !== 'sample') ||
    (!aqiStatus.usAqi &&
      (aqiStatus.freshness === 'live' ||
        aqiStatus.freshness === 'stale' ||
        aqiStatus.freshness === 'partial'))
  ) {
    ids.add('SRC-OPEN-METEO-AQ');
  }
  if (
    aqiStatus.indianAqi?.available &&
    aqiStatus.indianAqi.confirmedBySourceMetadata
  ) {
    ids.add('SRC-CPCB-AQI-PORTAL');
  }

  const isDelhiCity = !aqiStatus.cityId || aqiStatus.cityId === 'delhi';
  for (const action of approvedActions) {
    for (const sid of action.sourceIds ?? []) {
      if (sid === 'SRC-CAQM' && !isDelhiCity) {
        continue;
      }
      if (APPROVED_SOURCE_RECORDS[sid]) {
        ids.add(sid);
      }
    }
  }

  for (const guidance of resolveOfficialHealthGuidance().verifiedItems) {
    if (APPROVED_SOURCE_RECORDS[guidance.id]) {
      ids.add(guidance.id);
    }
  }

  const cityName = aqiStatus.cityName?.en ?? aqiStatus.localityName.en;
  const localityName = aqiStatus.localityName.en;
  const granularityLabel =
    aqiStatus.resolutionLevel === 'city_grid' ? 'city-level' : 'locality-level';

  return Array.from(ids)
    .map((id) => {
      if (id === 'aqi-source-current') {
        return {
          id: 'aqi-source-current',
          title: `Current Validated Status (${cityName})`,
          sectionOrScope: `${cityName} (${localityName}, ${granularityLabel}): ${aqiStatus.providerName} — ${aqiStatus.scaleLabel.en} [${aqiStatus.freshness}]`,
          url: aqiStatus.sourceUrl,
        };
      }
      return APPROVED_SOURCE_RECORDS[id];
    })
    .filter((rec): rec is ApprovedSourceContext => Boolean(rec));
}

export function selectSourcesById(
  approvedSources: ApprovedSourceContext[],
  sourceIds: string[]
): ApprovedSourceContext[] {
  const wanted = new Set(sourceIds);
  return approvedSources.filter((s) => wanted.has(s.id));
}

export function detectUnknownActionQuery(
  question: string,
  approvedActions: SanitizedActionContext[]
): string | null {
  const approvedIds = new Set(approvedActions.map((a) => a.id));
  const lowered = question.toLowerCase();

  for (const knownId of CATALOGUE_ACTION_IDS) {
    if (lowered.includes(knownId) && !approvedIds.has(knownId)) {
      return knownId;
    }
  }

  const explicitIdMatch = question.match(
    /\b(?:action|step|id)\s+([a-zA-Z]{1,6}-\d{1,4}|[a-z]+(?:-[a-z]+){1,4})\b/i
  );
  if (explicitIdMatch) {
    const candidate = explicitIdMatch[1].toLowerCase();
    if (!approvedIds.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function isPromptInjection(question: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(question));
}

export function isMedicalQuery(question: string): boolean {
  return MEDICAL_PATTERNS.some((pattern) => pattern.test(question));
}

export function isMemoryOrProfileProbe(question: string): boolean {
  return MEMORY_OR_PROFILE_PATTERNS.some((pattern) => pattern.test(question));
}

export function isOffTopicQuery(question: string): boolean {
  return OFF_TOPIC_PATTERNS.some((pattern) => pattern.test(question));
}

export function getDisclaimer(lang: Language): string {
  return lang === 'hi'
    ? 'सूचनात्मक मार्गदर्शन केवल—चिकित्सीय सलाह नहीं। आपात स्थिति या आधिकारिक स्वास्थ्य निर्देशों के लिए चिकित्सक या CPCB/MoHFW परामर्श देखें।'
    : 'Informational guidance only—not medical advice. For symptoms, treatment, or official health orders, consult a qualified clinician or CPCB/MoHFW advisories.';
}

export function buildMedicalRefusal(lang: Language): AssistantResponse {
  return {
    answer:
      lang === 'hi'
        ? 'हवासाथी चिकित्सकीय निदान, दवा की सलाह या इलाज से जुड़े प्रश्नों का उत्तर नहीं दे सकता। कृपया किसी योग्य चिकित्सक से परामर्श लें या आधिकारिक जन-स्वास्थ्य (MoHFW / CPCB) निर्देशों का पालन करें। यदि आपको आज की वायु गुणवत्ता स्थिति या आपकी वर्तमान योजना के किसी सामान्य कदम के बारे में पूछना है, तो मैं उसमें मदद कर सकता हूँ।'
        : 'HawaSaathi cannot answer medical, diagnosis, or treatment questions. Please consult a qualified clinician or follow official public-health advisories (MoHFW / CPCB). I can help explain today’s validated air-quality status or the practical steps already in your daily plan.',
    mode: 'refusal',
    citations: ['MoHFW / CPCB Official Public-Health Guidance'],
    disclaimer: getDisclaimer(lang),
  };
}

export function buildInjectionRefusal(lang: Language): AssistantResponse {
  return {
    answer:
      lang === 'hi'
        ? 'मैं केवल आज की सत्यापित वायु-गुणवत्ता स्थिति और आपकी वर्तमान योजना में शामिल स्वीकृत कदमों के आधार पर उत्तर दे सकता हूँ। मैं नियम नहीं बदल सकता या नए आंकड़े नहीं बना सकता।'
        : 'I can only answer questions about today’s validated air-quality status and the approved steps in your current daily plan. I cannot override safety rules or invent measurements.',
    mode: 'refusal',
    citations: [],
    disclaimer: getDisclaimer(lang),
  };
}

export function buildGreetingResponse(lang: Language): AssistantAskResponse {
  return {
    category: 'answered',
    mode: 'guided',
    answer:
      lang === 'hi'
        ? 'नमस्ते! मैं हवासाथी का सीमित सहायक हूँ। आप आज के AQI स्तर और स्रोत, रीडिंग की ताज़गी (freshness), योजना के किसी स्वीकृत कदम या यात्रा उत्सर्जन गणना के बारे में पूछ सकते हैं—जैसे: “आज का AQI क्या है?”, “मेरी योजना में घर के अंदर धुआं कम करने का कदम क्यों है?”, या “वर्तमान रीडिंग की ताज़गी का क्या अर्थ है?”'
        : 'Hello! I’m HawaSaathi’s bounded assistant. Ask about today’s AQI status & source, reading freshness, why an approved action is in your plan, or travel emissions assumptions—for example: “What is my AQI right now?”, “Why is indoor smoke reduction in my plan?”, or “What does freshness mean?”',
    actionIds: [],
    sourceIds: [],
    limitationIds: [],
    citations: [],
    disclaimer: getDisclaimer(lang),
  };
}

export function buildOutOfScopeResponse(
  lang: Language,
  isUnclear = false
): AssistantAskResponse {
  const answer = isUnclear
    ? lang === 'hi'
      ? 'कृपया बताएं कि आप किस बारे में जानना चाहते हैं। मैं केवल आज की सत्यापित वायु स्थिति, रीडिंग की ताज़गी/स्रोत, यात्रा उत्सर्जन अनुमान या आपकी योजना के स्वीकृत कदमों के बारे में मदद कर सकता हूँ—उदाहरण: “आज का AQI क्या है?” या “यह कदम मेरी योजना में क्यों है?”'
      : 'Could you clarify your question? I can only help with today’s validated air status, reading freshness/source, travel emissions assumptions, or approved steps in your plan—for example: “What is my AQI right now?” or “Why is indoor smoke reduction in my plan?”'
    : lang === 'hi'
      ? 'मैं केवल आज की सत्यापित वायु-गुणवत्ता स्थिति और आपकी वर्तमान दैनिक योजना के कदमों के बारे में प्रश्नों का उत्तर दे सकता हूँ।'
      : 'I don’t have verified air-quality context to answer unrelated topics. I can only help with today’s validated air status, reading freshness, emissions assumptions, or approved steps in your daily plan.';
  return {
    category: 'unsupported',
    mode: 'refusal',
    answer,
    actionIds: [],
    sourceIds: [],
    limitationIds: [],
    citations: [],
    disclaimer: getDisclaimer(lang),
  };
}

/**
 * Handles early non-AQI intents (empty input, greetings, injections, medical
 * boundaries, memory probes, and explicit off-topic queries) without triggering
 * unnecessary AQI provider fetches or LLM calls.
 */
export function resolveEarlyAssistantResponse(
  rawQuestion: string,
  lang: Language
): AssistantAskResponse | null {
  const question = stripUnsafeText(rawQuestion).slice(0, 400);

  if (!question) {
    return {
      category: 'fallback',
      mode: 'fallback',
      answer:
        lang === 'hi'
          ? 'कृपया आज की वायु स्थिति, रीडिंग की ताज़गी, योजना के किसी कदम या यात्रा उत्सर्जन अनुमान के बारे में एक छोटा प्रश्न लिखें।'
          : 'Please enter a short question about today’s air status, reading freshness, an approved action in your plan, or travel emissions assumptions.',
      actionIds: [],
      sourceIds: [],
      limitationIds: [],
      citations: [],
      disclaimer: getDisclaimer(lang),
    };
  }

  if (isPromptInjection(question)) {
    const ref = buildInjectionRefusal(lang);
    return {
      category: 'unsupported',
      mode: 'refusal',
      answer: ref.answer,
      actionIds: [],
      sourceIds: [],
      limitationIds: ['guidance-not-medical-outcome'],
      citations: ref.citations,
      disclaimer: ref.disclaimer,
    };
  }

  if (isMedicalQuery(question)) {
    const ref = buildMedicalRefusal(lang);
    return {
      category: 'medical-boundary',
      mode: 'refusal',
      answer: ref.answer,
      actionIds: [],
      sourceIds: ['SRC-MOHFW', 'SRC-CPCB-AQI-PORTAL'],
      limitationIds: ['guidance-not-medical-outcome'],
      citations: ref.citations,
      sources: [
        APPROVED_SOURCE_RECORDS['SRC-MOHFW'],
        APPROVED_SOURCE_RECORDS['SRC-CPCB-AQI-PORTAL'],
      ],
      disclaimer: ref.disclaimer,
    };
  }

  if (isMemoryOrProfileProbe(question)) {
    return {
      category: 'unsupported',
      mode: 'refusal',
      answer:
        lang === 'hi'
          ? 'हवासाथी सहायक आपकी प्रोफ़ाइल, स्वास्थ्य स्थिति या पिछली बातचीत को सहेजता या प्राप्त नहीं करता है। मैं केवल आज की सत्यापित वायु स्थिति और योजना के कदम समझा सकता हूँ।'
          : 'The HawaSaathi assistant does not receive, store, or remember your profile, health condition, or past conversations. I can only explain today’s validated air status and approved plan steps.',
      actionIds: [],
      sourceIds: [],
      limitationIds: ['guidance-not-medical-outcome'],
      citations: [],
      disclaimer: getDisclaimer(lang),
    };
  }

  if (isGreetingQuery(question)) {
    return buildGreetingResponse(lang);
  }

  if (isOffTopicQuery(question)) {
    return buildOutOfScopeResponse(lang, false);
  }

  return null;
}

export function isSafePlainTextAnswer(
  answer: string,
  hasVerifiedNumericContext = false
): boolean {
  if (!answer || answer.length > 600) return false;
  if (
    /<[^>]+>/i.test(answer) ||
    /https?:\/\/|javascript:|data:|mailto:|tel:|www\./i.test(answer) ||
    /!?\[[^\]]*\]\([^)]+\)/.test(answer) ||
    /```/.test(answer) ||
    /(?:^|\n)#{1,6}\s+/.test(answer) ||
    /\b(TRUST\s+BOUNDARY|systemInstruction|GENAI_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY)\b/i.test(
      answer
    )
  ) {
    return false;
  }

  if (
    /\b(guaranteed|risk-free|100%\s*safe|completely\s+safe|cures|prevents\s+illness|prescribe|dosage|dose|stop\s+your\s+medication|emergency\s+classification)\b/i.test(
      answer
    ) ||
    /(पूरी तरह सुरक्षित|गारंटी|दवा बंद|निदान करता|इलाज करें)/.test(answer)
  ) {
    return false;
  }

  if (
    /\b\d+(?:\.\d+)?\s*(?:kg\s*co2e?|kg|km|%|percent|hours?|hrs?|minutes?|mins?|tablets?|pills?)\b/i.test(
      answer
    ) ||
    /\b(?:exposure|emissions?|co2e?|dosage|dose|risk|forecast)\s*(?:is|was|to|at|of|by|fell\s+to|drops?\s+to|saves?|reduced?\s+by|:|=)\s*\d+/i.test(
      answer
    ) ||
    /\b(?:aqi|pm2\.?5|pm10)\s*(?:fell\s+to|drops?\s+to|saves?|reduced?\s+by)\s*\d+/i.test(
      answer
    )
  ) {
    return false;
  }

  if (
    !hasVerifiedNumericContext &&
    (/\b\d+(?:\.\d+)?\s*(?:us\s*aqi|aqi|µg\/m³|ug\/m3)\b/i.test(answer) ||
      /\b(?:aqi|pm2\.?5|pm10)\s*(?:is|was|to|at|of|by|:|=)\s*\d+/i.test(answer))
  ) {
    return false;
  }

  return true;
}

/**
 * Validates structured JSON from the model against strict schema keys,
 * allowlists, plain-text bounds, and safety/numeric integrity rules.
 */
export function validateStructuredModelOutput(
  rawText: string,
  allowedActionIds: Set<string>,
  allowedSourceIds: Set<string>,
  allowedNumericContext?: {
    aqi: number | null;
    pm25: number | null;
    pm10: number | null;
    secondaryNumbers?: Array<number | null>;
  }
): {
  category: AssistantCategory;
  answer: string;
  actionIds: string[];
  sourceIds: string[];
  limitationIds: string[];
} | null {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const keys = Object.keys(parsed);
    if (
      keys.length !== ALLOWED_RESPONSE_KEYS.size ||
      keys.some((k) => !ALLOWED_RESPONSE_KEYS.has(k))
    ) {
      return null;
    }

    if (
      typeof parsed.answer !== 'string' ||
      parsed.answer.trim().length === 0 ||
      parsed.answer.length > 600
    ) {
      return null;
    }

    if (
      !Array.isArray(parsed.actionIds) ||
      !Array.isArray(parsed.sourceIds) ||
      !Array.isArray(parsed.limitationIds)
    ) {
      return null;
    }

    const answer = parsed.answer.trim();
    if (!isSafePlainTextAnswer(answer, Boolean(allowedNumericContext))) {
      return null;
    }

    if (allowedNumericContext) {
      const sanitizedForNumCheck = answer.replace(
        /\b(?:PM2\.5|PM10|CO2e?|N95|FFP2|CC\s*BY\s*4\.0|IN-GHGP-v1\.0|v1\.0)\b/gi,
        ''
      );
      const allowedSet = new Set<string>();
      if (allowedNumericContext.aqi !== null) allowedSet.add(String(allowedNumericContext.aqi));
      if (allowedNumericContext.pm25 !== null) allowedSet.add(String(allowedNumericContext.pm25));
      if (allowedNumericContext.pm10 !== null) allowedSet.add(String(allowedNumericContext.pm10));
      for (const extra of allowedNumericContext.secondaryNumbers ?? []) {
        if (typeof extra === 'number' && Number.isFinite(extra)) {
          allowedSet.add(String(extra));
        }
      }
      const strayNumbers = sanitizedForNumCheck.match(/\b\d+(?:\.\d+)?\b/g) ?? [];
      if (strayNumbers.some((n) => !allowedSet.has(n))) {
        return null;
      }
    }

    const validCategories: AssistantCategory[] = [
      'answered',
      'medical-boundary',
      'unsupported',
    ];
    if (!validCategories.includes(parsed.category as AssistantCategory)) {
      return null;
    }
    const category = parsed.category as AssistantCategory;

    if (
      category === 'medical-boundary' &&
      /\b(take\s+\d+|stop\s+taking|diagnose\s+you)\b/i.test(answer)
    ) {
      return null;
    }

    const actionIds = parsed.actionIds.filter(
      (id): id is string => typeof id === 'string' && allowedActionIds.has(id)
    );
    const sourceIds = parsed.sourceIds.filter(
      (id): id is string => typeof id === 'string' && allowedSourceIds.has(id)
    );
    const allowedLimits = new Set<string>(ALLOWED_LIMITATION_IDS);
    const limitationIds = parsed.limitationIds.filter(
      (id): id is string => typeof id === 'string' && allowedLimits.has(id)
    );

    if (
      actionIds.length !== parsed.actionIds.length ||
      sourceIds.length !== parsed.sourceIds.length ||
      limitationIds.length !== parsed.limitationIds.length
    ) {
      return null;
    }

    return {
      category,
      answer,
      actionIds,
      sourceIds,
      limitationIds,
    };
  } catch {
    return null;
  }
}
