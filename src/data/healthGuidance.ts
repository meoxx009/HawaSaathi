import { OfficialHealthGuidanceItem } from '@/types/hawasaathi';

const PROHIBITED_GUIDANCE_EN =
  /\b(diagnos(?:e|is|ed)|prescrib(?:e|ed|ing)|dosage|dose|stop\s+(?:taking|your)\s+(?:medicine|medication|inhaler|treatment)|start\s+(?:taking\s+)?(?:medicine|medication|treatment)|change\s+(?:your\s+)?(?:medication|treatment)|guaranteed?\s+(?:protection|safety|health)|100%\s*safe|cures?|prevents?\s+(?:illness|disease)|replaces?\s+(?:a\s+)?(?:doctor|clinician|physician))\b/i;

const NEGATED_SAFE_DISCLAIMER_EN =
  /\b(?:does\s+not|do\s+not|never|not|no|without)\b[^.!?;]{0,48}\b(?:diagnos(?:e|is|ed)|guarantee(?:d|s)?|prescrib(?:e|ed|ing)|prevent(?:s|ion)?|replac(?:e|es|ing)|cures?|medic(?:al|ation)|treatment|dosage)\b/gi;

const PROHIBITED_GUIDANCE_HI =
  /(निदान|दवा\s*बंद|इलाज\s*बंद|इलाज\s*शुरू|दवा\s*शुरू|खुराक|पूरी तरह सुरक्षित|गारंटी|रोग\s*से\s*बचाव\s*की\s*गारंटी|डॉक्टर\s*का\s*विकल्प)/;

const NEGATED_SAFE_DISCLAIMER_HI =
  /(?:न\s+ही|नहीं)[^।!?;]{0,60}(?:निदान|गारंटी|बचाव\s*की\s*गारंटी|विकल्प|स्थान\s*लेता)|(?:निदान|गारंटी|इलाज\s*में\s*बदलाव)[^।!?;]{0,30}नहीं/g;

/**
 * Specifically reviewed official public-health documents verified against live
 * HTTP 200 government/WHO sources (2026-11-29). Generic homepages and portals
 * are deliberately excluded; items failing validation are filtered out rather
 * than replaced with generated copy.
 */
export const OFFICIAL_HEALTH_GUIDANCE: OfficialHealthGuidanceItem[] = [
  {
    id: 'SRC-NCDC-NPCCHH-2022',
    organization: {
      en: 'Ministry of Health and Family Welfare (MoHFW) — NCDC / NPCCHH (Government of India)',
      hi: 'स्वास्थ्य एवं परिवार कल्याण मंत्रालय (MoHFW) — NCDC / NPCCHH (भारत सरकार)',
    },
    documentTitle: {
      en: 'Health Advisory on Air Pollution (September 2022 Edition, Technical Expert Group Reviewed)',
      hi: 'वायु प्रदूषण पर स्वास्थ्य परामर्श (सितंबर 2022 संस्करण, तकनीकी विशेषज्ञ समूह द्वारा समीक्षित)',
    },
    documentUrl: 'https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf',
    publishedDate: {
      en: 'September 2022 (PDF metadata: 26 October 2022)',
      hi: 'सितंबर 2022 (PDF मेटाडेटा: 26 अक्टूबर 2022)',
    },
    reviewedDate: '2026-11-29',
    verified: true,
    educationalSummary: {
      en: 'National public-health guidance developed with AIIMS, ICMR, CPCB, IMD, PGIMER, and WHO India experts covering PM2.5/PM10 health significance across Indian AQI categories, heightened sensitivity for children, older adults, pregnant women, outdoor workers, and people with chronic respiratory or cardiac conditions, and practical community preparedness alongside early warning alerts.',
      hi: 'AIIMS, ICMR, CPCB, IMD, PGIMER और WHO इंडिया के विशेषज्ञों के साथ तैयार राष्ट्रीय जन-स्वास्थ्य परामर्श, जो भारतीय AQI श्रेणियों में PM2.5/PM10 के स्वास्थ्य महत्व, बच्चों, बुजुर्गों, गर्भवती महिलाओं, बाहरी कामगारों और सांस/हृदय संबंधी समस्याओं वाले लोगों की अतिरिक्त संवेदनशीलता तथा प्रारंभिक चेतावनी प्रणाली के साथ व्यावहारिक तैयारी की सामान्य जानकारी देता है।',
    },
    applicabilityAndLimitation: {
      en: 'National institutional and public awareness framework (September 2022); it does not diagnose individuals, measure indoor/personal exposure, or verify real-time station conditions.',
      hi: 'यह राष्ट्रीय संस्थागत और जन-जागरूकता ढांचा (सितंबर 2022) है; यह किसी व्यक्ति की बीमारी की पहचान नहीं करता, घर के अंदर या व्यक्तिगत संपर्क को नहीं मापता, और न ही लाइव स्टेशन स्थिति की पुष्टि करता है।',
    },
    disclaimer: {
      en: 'Informational only — not medical care. Does not guarantee protection or replace a qualified clinician or official public-health authority.',
      hi: 'केवल सूचनात्मक जानकारी — यह चिकित्सीय देखभाल नहीं है। यह सुरक्षा की गारंटी नहीं देता और न ही योग्य चिकित्सक या आधिकारिक स्वास्थ्य प्राधिकरण का स्थान लेता है।',
    },
  },
  {
    id: 'SRC-MOHFW-PIB-ADVISORY',
    organization: {
      en: 'Ministry of Health and Family Welfare (MoHFW), Government of India (via PIB Delhi)',
      hi: 'स्वास्थ्य एवं परिवार कल्याण मंत्रालय (MoHFW), भारत सरकार (PIB दिल्ली के माध्यम से)',
    },
    documentTitle: {
      en: 'Health Ministry issues pollution advisory for citizens (Press Release ID 1508690)',
      hi: 'स्वास्थ्य मंत्रालय द्वारा नागरिकों के लिए वायु प्रदूषण परामर्श (प्रेस विज्ञप्ति ID 1508690)',
    },
    documentUrl: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1508690',
    publishedDate: {
      en: '8 November 2017',
      hi: '8 नवंबर 2017',
    },
    reviewedDate: '2026-11-29',
    verified: true,
    educationalSummary: {
      en: 'During severe air-pollution episodes, MoHFW advises remaining indoors if experiencing breathing difficulty, keeping children indoors where feasible, avoiding vigorous morning walks or heavy outdoor exertion, avoiding smoke/dust-heavy areas, minimizing indoor tobacco smoke, deodorants, and room sprays, staying hydrated, and seeking timely medical help for severe cough, wheezing, palpitations, or breathlessness.',
      hi: 'गंभीर वायु प्रदूषण के समय MoHFW का परामर्श सांस लेने में कठिनाई होने पर घर के अंदर रहने, बच्चों को यथासंभव अंदर रखने, कठिन बाहरी व्यायाम या भारी धूल-धुएं वाले क्षेत्रों से बचने, घर के अंदर धूम्रपान, स्प्रे और डियोडरेंट कम रखने, पर्याप्त पानी पीने और गंभीर खांसी, घबराहट या सांस फूलने पर तुरंत चिकित्सकीय सहायता लेने की सामान्य सलाह देता है।',
    },
    applicabilityAndLimitation: {
      en: 'Issued during a severe Delhi pollution episode (8 Nov 2017) as general citizen precaution; it predates newer bulletins, is not city-specific telemetry, and those with chronic heart or lung conditions should follow their physician’s care plan.',
      hi: 'यह गंभीर प्रदूषण अवधि (8 नवंबर 2017) के दौरान जारी सामान्य नागरिक परामर्श है; यह किसी शहर का लाइव डेटा नहीं है और पहले से हृदय या सांस की बीमारी वाले लोगों को अपने चिकित्सक की सलाह के अनुसार ही चलना चाहिए।',
    },
    disclaimer: {
      en: 'Informational summary only — does not alter medical care or replace your doctor or local health advisories.',
      hi: 'केवल सूचनात्मक सारांश — यह चिकित्सीय सलाह में बदलाव नहीं करता और न ही आपके डॉक्टर या स्थानीय स्वास्थ्य निर्देशों का स्थान लेता है।',
    },
  },
  {
    id: 'SRC-WHO-FACT-SHEET-2024',
    organization: {
      en: 'World Health Organization (WHO)',
      hi: 'विश्व स्वास्थ्य संगठन (WHO)',
    },
    documentTitle: {
      en: 'Ambient (outdoor) air pollution — Fact Sheet',
      hi: 'परिवेशी (बाहरी) वायु प्रदूषण — तथ्य पत्रक (Fact Sheet)',
    },
    documentUrl:
      'https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health',
    publishedDate: {
      en: '24 October 2024',
      hi: '24 अक्टूबर 2024',
    },
    reviewedDate: '2026-11-29',
    verified: true,
    educationalSummary: {
      en: 'WHO summarizes global population evidence showing fine particulate matter (PM2.5) penetrates deep into the lungs and bloodstream and contributes to cardiovascular and respiratory morbidity worldwide, noting that most ambient outdoor pollution sources sit beyond individual control and require clean-transport, energy, waste, and urban policy action.',
      hi: 'WHO का तथ्य पत्रक बताता है कि बारीक कण (PM2.5) फेफड़ों और रक्तप्रवाह में गहराई तक पहुँचकर हृदय व श्वसन रोगों के वैश्विक जोखिम से जुड़े हैं, और बाहरी वायु प्रदूषण के अधिकांश स्रोत व्यक्तिगत नियंत्रण से बाहर होने के कारण स्वच्छ परिवहन, ऊर्जा और शहरी नीतियों पर निर्भर करते हैं।',
    },
    applicabilityAndLimitation: {
      en: 'Global population-level epidemiological summary (citing 2019 WHO burden estimates); it does not predict an individual user’s health risk or local street-level air quality.',
      hi: 'यह वैश्विक जनसंख्या-स्तरीय स्वास्थ्य सारांश (2019 के WHO अनुमानों पर आधारित) है; यह किसी एक व्यक्ति के जोखिम या सड़क-स्तरीय स्थानीय हवा की भविष्यवाणी नहीं करता।',
    },
    disclaimer: {
      en: 'Educational global health context only — not clinical advice and does not replace local health authorities.',
      hi: 'केवल शैक्षिक वैश्विक संदर्भ — यह चिकित्सीय सलाह नहीं है और स्थानीय स्वास्थ्य प्राधिकरणों का स्थान नहीं लेता।',
    },
  },
  {
    id: 'SRC-WHO-GAQG-2021',
    organization: {
      en: 'World Health Organization (WHO)',
      hi: 'विश्व स्वास्थ्य संगठन (WHO)',
    },
    documentTitle: {
      en: 'WHO global air quality guidelines: particulate matter (PM2.5 and PM10), ozone, nitrogen dioxide, sulfur dioxide and carbon monoxide (ISBN 9789240034228)',
      hi: 'WHO वैश्विक वायु गुणवत्ता दिशानिर्देश: PM2.5, PM10, ओज़ोन, NO2, SO2 और CO (ISBN 9789240034228)',
    },
    documentUrl: 'https://www.who.int/publications/i/item/9789240034228',
    publishedDate: {
      en: '22 September 2021',
      hi: '22 सितंबर 2021',
    },
    reviewedDate: '2026-11-29',
    verified: true,
    educationalSummary: {
      en: 'Establishes global health-based air quality guideline concentrations and phased interim targets (recognizing health impacts at lower pollutant levels than previously understood) alongside technical rationale for reducing both ambient and indoor combustion/dust exposure where feasible.',
      hi: 'यह दस्तावेज़ वैश्विक स्वास्थ्य-आधारित वायु गुणवत्ता दिशानिर्देश और चरणबद्ध अंतरिम लक्ष्य प्रस्तुत करता है, जो स्पष्ट करते हैं कि कम सांद्रता पर भी स्वास्थ्य प्रभाव देखे जाते हैं तथा जहाँ संभव हो बाहरी व घरेलू धुएं/धूल के संपर्क को कम करना उपयोगी होता है।',
    },
    applicabilityAndLimitation: {
      en: 'Global reference benchmarks (CC BY-NC-SA 3.0 IGO, 2021) — not an Indian statutory index (distinct from India CPCB NAQI and US EPA AQI), not personal medical advice, and no guarantee of illness prevention.',
      hi: 'ये वैश्विक संदर्भ मानक (CC BY-NC-SA 3.0 IGO, 2021) हैं — यह भारत का वैधानिक AQI सूचकांक (CPCB NAQI या US AQI) नहीं है, न ही व्यक्तिगत चिकित्सीय सलाह या बीमारी से बचाव की गारंटी है।',
    },
    disclaimer: {
      en: 'Reference standard only — does not measure individual exposure, prescribe treatment, or replace clinical care.',
      hi: 'केवल संदर्भ मानक — यह व्यक्तिगत संपर्क नहीं मापता, उपचार नहीं बताता और चिकित्सकीय देखभाल का विकल्प नहीं है।',
    },
  },
];

/**
 * Rejects bare origins, generic homepages, and top-level portal URLs so
 * unreviewed homepages cannot masquerade as reviewed official health guidance.
 */
export function isGenericHomepageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return true;

    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    if (!normalizedPath && !parsed.search) return true;

    if (/^\/(?:index(?:\.[a-z]+)?|home|en|hi)$/i.test(normalizedPath) && !parsed.search) {
      return true;
    }

    // Generic portals without a specific publication/document route
    if (/^\/AQI_India$/i.test(normalizedPath) && !parsed.search) {
      return true;
    }

    return false;
  } catch {
    return true;
  }
}

export function isVerifiedOfficialGuidanceItem(
  item: OfficialHealthGuidanceItem
): boolean {
  if (!item || !item.verified) return false;
  if (isGenericHomepageUrl(item.documentUrl)) return false;

  const requiredFields = [
    item.id,
    item.reviewedDate,
    item.organization?.en,
    item.organization?.hi,
    item.documentTitle?.en,
    item.documentTitle?.hi,
    item.publishedDate?.en,
    item.publishedDate?.hi,
    item.educationalSummary?.en,
    item.educationalSummary?.hi,
    item.applicabilityAndLimitation?.en,
    item.applicabilityAndLimitation?.hi,
    item.disclaimer?.en,
    item.disclaimer?.hi,
  ];
  if (requiredFields.some((v) => !v || !v.trim())) {
    return false;
  }

  const combinedEn = `${item.documentTitle.en} ${item.educationalSummary.en} ${item.applicabilityAndLimitation.en}`
    .replace(NEGATED_SAFE_DISCLAIMER_EN, ' ');
  const combinedHi = `${item.documentTitle.hi} ${item.educationalSummary.hi} ${item.applicabilityAndLimitation.hi}`
    .replace(NEGATED_SAFE_DISCLAIMER_HI, ' ');

  if (
    PROHIBITED_GUIDANCE_EN.test(combinedEn) ||
    PROHIBITED_GUIDANCE_HI.test(combinedHi)
  ) {
    return false;
  }

  return true;
}

export function resolveOfficialHealthGuidance(
  items: OfficialHealthGuidanceItem[] = OFFICIAL_HEALTH_GUIDANCE
): {
  verifiedItems: OfficialHealthGuidanceItem[];
  unverifiedCount: number;
  hasVerifiedGuidance: boolean;
} {
  const verifiedItems = items.filter(isVerifiedOfficialGuidanceItem);
  return {
    verifiedItems,
    unverifiedCount: Math.max(0, items.length - verifiedItems.length),
    hasVerifiedGuidance: verifiedItems.length > 0,
  };
}
