import {
  AqiCategory,
  AqiStatus,
  BilingualText,
  FreshnessState,
  IndexReading,
  Locality,
  PollutantReading,
} from '@/types/hawasaathi';
import { getCityForLocalityId } from '@/data/localities';
import { parseProviderTimestamp } from '@/lib/datetime';

export interface CpcbProviderPayload {
  metadata?: {
    indexScale?: string;
    sourceName?: string;
    sourceUrl?: string;
    attribution?: string;
    granularity?: 'station' | 'city';
    stationName?: string;
    isStale?: boolean;
  };
  city?: string;
  localityId?: string;
  latitude?: number;
  longitude?: number;
  observedAt?: string;
  aqi?: number | null;
  isPartial?: boolean;
  pollutantsCount?: number;
  pollutantUnits?: {
    pm2_5?: string;
    pm10?: string;
    no2?: string;
    so2?: string;
    o3?: string;
  };
  pm2_5?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  o3?: number | null;
}

export interface OpenMeteoResponse {
  latitude?: number;
  longitude?: number;
  current_units?: {
    us_aqi?: string;
    pm2_5?: string;
    pm10?: string;
  };
  current?: {
    time?: string;
    us_aqi?: number | null;
    pm2_5?: number | null;
    pm10?: number | null;
  };
  hourly?: {
    time?: string[];
    us_aqi?: Array<number | null>;
    isStale?: boolean;
  };
}

/** Maps US EPA AQI numeric reading to standard 6-tier category. */
export function categorizeUsAqi(aqi: number | null): AqiCategory {
  if (aqi === null || Number.isNaN(aqi) || aqi < 0 || aqi > 1000) return 'unknown';
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'satisfactory';
  if (aqi <= 150) return 'moderate';
  if (aqi <= 200) return 'poor';
  if (aqi <= 300) return 'very_poor';
  return 'severe';
}

/** Maps official India CPCB NAQI (0-500) reading to CPCB 6-band categories. */
export function categorizeIndiaNaqi(aqi: number | null): AqiCategory {
  if (aqi === null || Number.isNaN(aqi) || aqi < 0 || aqi > 500) return 'unknown';
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'satisfactory';
  if (aqi <= 200) return 'moderate';
  if (aqi <= 300) return 'poor';
  if (aqi <= 400) return 'very_poor';
  return 'severe';
}

export function severityRank(category: AqiCategory): number {
  switch (category) {
    case 'good':
      return 0;
    case 'satisfactory':
      return 1;
    case 'moderate':
      return 2;
    case 'poor':
      return 3;
    case 'very_poor':
      return 4;
    case 'severe':
      return 5;
    default:
      return 3; // Safe default when unknown
  }
}

export function buildGranularityText(locality: Locality): BilingualText {
  const city = getCityForLocalityId(locality.id);
  const level = locality.resolutionLevel ?? city.resolutionLevel;
  if (level === 'city_grid') {
    return {
      en: 'City-level (~45 km CAMS regional grid)',
      hi: 'शहर-स्तरीय (~45 किमी CAMS क्षेत्रीय ग्रिड)',
    };
  }
  return {
    en: 'Locality-level (~45 km CAMS regional grid near locality)',
    hi: 'क्षेत्र-स्तरीय (क्षेत्र के पास ~45 किमी CAMS क्षेत्रीय ग्रिड)',
  };
}

export function buildOpenMeteoAttribution(isCommercial: boolean): string {
  if (isCommercial) {
    return 'Air quality data by Open-Meteo (open-meteo.com) & Copernicus CAMS Global (~45 km grid), commercial subscription tier';
  }
  return 'Air quality data by Open-Meteo (open-meteo.com) & Copernicus CAMS Global (~45 km grid), CC BY 4.0 (non-commercial free tier)';
}

export function buildUnavailableIndianReading(
  _locality: Locality,
  fetchedAtIso: string,
  note?: BilingualText
): IndexReading {
  return {
    scale: 'INDIA_CPCB_NAQI',
    scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
    confirmedBySourceMetadata: false,
    available: false,
    value: null,
    category: 'unknown',
    providerName: 'Official CPCB NAQI (Unavailable / Not Integrated)',
    sourceUrl: 'https://airquality.cpcb.gov.in/AQI_India/',
    granularity: {
      en: 'Station-level (requires verified CPCB source feed)',
      hi: 'स्टेशन-स्तरीय (सत्यापित CPCB स्रोत फ़ीड आवश्यक)',
    },
    observedAt: null,
    fetchedAt: fetchedAtIso,
    freshness: 'unavailable',
    pollutants: [],
    note: note ?? {
      en: 'CPCB/Indian NAQI value is unavailable here because no verified official CPCB source metadata is configured or confirmed. Separate US EPA AQI below is never converted or relabeled to CPCB NAQI.',
      hi: 'यहाँ CPCB/भारतीय NAQI उपलब्ध नहीं है क्योंकि कोई सत्यापित आधिकारिक CPCB स्रोत मेटाडेटा सक्रिय या पुष्ट नहीं है। नीचे दिखाया गया अलग US EPA AQI कभी भी CPCB NAQI में परिवर्तित या पुनः लेबल नहीं किया जाता।',
    },
  };
}

export function buildUnavailableUsReading(
  locality: Locality,
  fetchedAtIso: string
): IndexReading {
  return {
    scale: 'US_EPA_AQI',
    scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
    confirmedBySourceMetadata: false,
    available: false,
    value: null,
    category: 'unknown',
    providerName: 'Live AQI Provider Unavailable',
    granularity: buildGranularityText(locality),
    observedAt: null,
    fetchedAt: fetchedAtIso,
    freshness: 'unavailable',
    pollutants: [],
  };
}

function hasMismatchedCoordinates(
  lat: number | undefined,
  lon: number | undefined,
  locality: Locality
): boolean {
  return (
    (typeof lat === 'number' && Math.abs(lat - locality.lat) > 0.6) ||
    (typeof lon === 'number' && Math.abs(lon - locality.lon) > 0.6)
  );
}

function resolveOptionalObservedTimestamp(
  rawTime: string | undefined
): { valid: boolean; observedAtIso: string | null; rawObservedTimestamp?: string } {
  if (typeof rawTime !== 'string' || rawTime.trim() === '') {
    return { valid: true, observedAtIso: null };
  }
  const parsed = parseProviderTimestamp(rawTime);
  if (!parsed) {
    return { valid: false, observedAtIso: null };
  }
  return {
    valid: true,
    observedAtIso: parsed.isoUtc,
    rawObservedTimestamp: rawTime,
  };
}

function isValidPmUnit(unit?: string): boolean {
  if (!unit) return true;
  const normalized = unit.trim().toLowerCase();
  return normalized === 'μg/m³' || normalized === 'µg/m³' || normalized === 'ug/m3';
}

function isValidUsAqiUnit(unit?: string): boolean {
  if (!unit) return true;
  const normalized = unit.trim().toLowerCase();
  return (
    normalized === 'usaqi' ||
    normalized === 'us_aqi' ||
    normalized === 'index' ||
    normalized === 'unitless' ||
    normalized === 'aqi' ||
    normalized === ''
  );
}

function isConfirmedIndiaNaqiMetadata(indexScale?: string): boolean {
  if (!indexScale) return false;
  const normalized = indexScale.trim().toUpperCase();
  return (
    normalized === 'INDIA_CPCB_NAQI' ||
    normalized === 'CPCB_NAQI' ||
    normalized === 'IND_CPCB' ||
    normalized === 'INDIA_NAQI'
  );
}

function sanitizeSafeExternalUrl(
  rawUrl: string | undefined,
  fallbackUrl: string
): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return fallbackUrl;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return fallbackUrl;
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (
      parsed.protocol === 'https:' ||
      (isLocalHost && parsed.protocol === 'http:')
    ) {
      return parsed.toString();
    }
    return fallbackUrl;
  } catch {
    return fallbackUrl;
  }
}

/**
 * Validates and normalizes an optional CPCB/Indian NAQI payload.
 * Refuses to mark primary Indian AQI available unless source metadata explicitly confirms
 * the INDIA_CPCB_NAQI scale, locality/city matches, units are valid, and value is within 0-500.
 */
export function normalizeCpcbReading(
  payload: CpcbProviderPayload | null | undefined,
  locality: Locality,
  nowMs: number = Date.now()
): IndexReading {
  const fetchedAtIso = new Date(nowMs).toISOString();
  if (!payload || typeof payload !== 'object') {
    return buildUnavailableIndianReading(locality, fetchedAtIso);
  }

  if (!isConfirmedIndiaNaqiMetadata(payload.metadata?.indexScale)) {
    return buildUnavailableIndianReading(locality, fetchedAtIso, {
      en: 'Upstream source metadata did not confirm India CPCB NAQI scale; refused to relabel reading as Indian AQI.',
      hi: 'स्रोत मेटाडेटा ने भारत CPCB NAQI पैमाने की पुष्टि नहीं की; रीडिंग को भारतीय AQI के रूप में दिखाना अस्वीकार किया गया।',
    });
  }

  const city = getCityForLocalityId(locality.id);

  if (hasMismatchedCoordinates(payload.latitude, payload.longitude, locality)) {
    return buildUnavailableIndianReading(locality, fetchedAtIso, {
      en: 'CPCB provider returned coordinates from another location; rejected safely.',
      hi: 'CPCB प्रदाता ने दूसरे स्थान के निर्देशांक भेजे; सुरक्षित रूप से अस्वीकार किया गया।',
    });
  }

  if (typeof payload.localityId === 'string' && payload.localityId.trim()) {
    const reqLoc = payload.localityId.trim().toLowerCase();
    if (reqLoc !== locality.id.toLowerCase() && reqLoc !== city.id.toLowerCase()) {
      return buildUnavailableIndianReading(locality, fetchedAtIso, {
        en: 'CPCB provider locality metadata did not match requested city/locality; rejected safely.',
        hi: 'CPCB प्रदाता का स्थान मेटाडेटा चुने गए शहर/क्षेत्र से मेल नहीं खाता; सुरक्षित रूप से अस्वीकार किया गया।',
      });
    }
  }

  if (typeof payload.city === 'string' && payload.city.trim()) {
    const returnedCity = payload.city.trim().toLowerCase();
    const validCityTokens = [
      city.id.toLowerCase(),
      city.name.en.toLowerCase(),
      locality.name.en.toLowerCase(),
      ...city.searchTerms.map((t) => t.toLowerCase()),
    ];
    if (
      !validCityTokens.some(
        (tok) => tok === returnedCity || (tok.length > 3 && returnedCity.includes(tok))
      )
    ) {
      return buildUnavailableIndianReading(locality, fetchedAtIso, {
        en: 'CPCB provider returned data for a different city; rejected without displaying mismatched reading.',
        hi: 'CPCB प्रदाता ने किसी अन्य शहर का डेटा भेजा; गलत शहर की रीडिंग नहीं दिखाई गई।',
      });
    }
  }

  if (
    !isValidPmUnit(payload.pollutantUnits?.pm2_5) ||
    !isValidPmUnit(payload.pollutantUnits?.pm10) ||
    !isValidPmUnit(payload.pollutantUnits?.no2) ||
    !isValidPmUnit(payload.pollutantUnits?.so2) ||
    !isValidPmUnit(payload.pollutantUnits?.o3)
  ) {
    return buildUnavailableIndianReading(locality, fetchedAtIso, {
      en: 'CPCB provider returned invalid pollutant units; rejected safely without displaying unreliable values.',
      hi: 'CPCB प्रदाता ने अमान्य प्रदूषक इकाइयाँ (units) भेजीं; रीडिंग सुरक्षित रूप से अस्वीकार की गई।',
    });
  }

  const timeCheck = resolveOptionalObservedTimestamp(payload.observedAt);
  if (!timeCheck.valid) {
    return buildUnavailableIndianReading(locality, fetchedAtIso, {
      en: 'CPCB provider returned an invalid observation timestamp; rejected safely.',
      hi: 'CPCB प्रदाता ने अमान्य अवलोकन समय भेजा; रीडिंग सुरक्षित रूप से अस्वीकार की गई।',
    });
  }

  const rawAqi = payload.aqi;
  if (rawAqi !== undefined && rawAqi !== null) {
    if (
      typeof rawAqi !== 'number' ||
      !Number.isFinite(rawAqi) ||
      rawAqi < 0 ||
      rawAqi > 500
    ) {
      return buildUnavailableIndianReading(locality, fetchedAtIso, {
        en: 'CPCB provider returned out-of-bounds India NAQI value; rejected safely.',
        hi: 'CPCB प्रदाता से अमान्य या सीमा से बाहर भारत NAQI मान प्राप्त हुआ; रीडिंग अस्वीकार की गई।',
      });
    }
  }

  const pollutants: PollutantReading[] = [];
  const pmEntries: Array<{
    key: PollutantReading['pollutant'];
    raw: number | null | undefined;
  }> = [
    { key: 'PM2.5', raw: payload.pm2_5 },
    { key: 'PM10', raw: payload.pm10 },
    { key: 'NO2', raw: payload.no2 },
    { key: 'SO2', raw: payload.so2 },
    { key: 'O3', raw: payload.o3 },
  ];
  for (const item of pmEntries) {
    if (typeof item.raw === 'number' && Number.isFinite(item.raw) && item.raw >= 0) {
      pollutants.push({
        pollutant: item.key,
        value: Math.round(item.raw * 10) / 10,
        unit: 'µg/m³',
      });
    }
  }

  const hasNumericAqi = typeof rawAqi === 'number' && Number.isFinite(rawAqi);
  if (!hasNumericAqi && pollutants.length === 0) {
    return buildUnavailableIndianReading(locality, fetchedAtIso);
  }

  const value = hasNumericAqi ? Math.round(rawAqi) : null;
  const stationName = payload.metadata?.stationName?.trim();
  const isStation = payload.metadata?.granularity === 'station';
  const granularity: BilingualText = isStation
    ? {
        en: stationName
          ? `Station-level CPCB monitor (${stationName})`
          : `Station-level CPCB monitor (${locality.name.en})`,
        hi: stationName
          ? `स्टेशन-स्तरीय CPCB मॉनिटर (${stationName})`
          : `स्टेशन-स्तरीय CPCB मॉनिटर (${locality.name.hi})`,
      }
    : {
        en: `City-level CPCB NAQI summary (${city.name.en})`,
        hi: `शहर-स्तरीय CPCB NAQI सारांश (${city.name.hi})`,
      };

  const hasPrimaryPm = pollutants.some(
    (p) => p.pollutant === 'PM2.5' || p.pollutant === 'PM10'
  );
  const isPartial =
    Boolean(payload.isPartial) ||
    value === null ||
    (typeof payload.pollutantsCount === 'number' && payload.pollutantsCount < 3) ||
    !hasPrimaryPm ||
    timeCheck.observedAtIso === null;

  const freshness: FreshnessState = payload.metadata?.isStale
    ? 'stale'
    : isPartial
      ? 'partial'
      : 'live';

  return {
    scale: 'INDIA_CPCB_NAQI',
    scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
    confirmedBySourceMetadata: true,
    available: true,
    isPartial,
    value,
    category: categorizeIndiaNaqi(value),
    providerName:
      payload.metadata?.sourceName?.trim() || 'CPCB National Air Quality Index',
    sourceUrl: sanitizeSafeExternalUrl(
      payload.metadata?.sourceUrl,
      'https://airquality.cpcb.gov.in/AQI_India/'
    ),
    attribution:
      payload.metadata?.attribution?.trim() ||
      'Data attribution: Central Pollution Control Board (CPCB) CAAQMS',
    granularity,
    observedAt: timeCheck.observedAtIso,
    fetchedAt: fetchedAtIso,
    rawObservedTimestamp: timeCheck.rawObservedTimestamp,
    freshness,
    cacheAgeSeconds: 0,
    pollutants,
    ...(isPartial
      ? {
          note: {
            en: 'Partial CPCB index/pollutant reading (missing sub-pollutants, timestamp, or < 3 pollutants). Missing fields are omitted rather than set to 0.',
            hi: 'आंशिक CPCB सूचकांक/प्रदूषक रीडिंग। अनुपलब्ध मान कभी शून्य (0) नहीं माने जाते।',
          },
        }
      : {}),
  };
}

function formatIstHourMin12(h: number, m: number): string {
  const norm = ((h % 24) + 24) % 24;
  const period = norm >= 12 ? 'PM' : 'AM';
  const hr12 = norm % 12 === 0 ? 12 : norm % 12;
  const mm = String(m).padStart(2, '0');
  return `${hr12}:${mm} ${period}`;
}

function findLowestForecastWindow(
  hourly?: OpenMeteoResponse['hourly'],
  currentTimeStr?: string
): { en: string; hi: string } | undefined {
  if (!hourly || hourly.isStale) return undefined;
  if (!hourly.time || !hourly.us_aqi || hourly.time.length === 0) return undefined;
  const currentParsed = parseProviderTimestamp(currentTimeStr);
  if (!currentParsed) return undefined;

  const maxHorizonMs = currentParsed.ms + 24 * 60 * 60 * 1000;
  const limit = Math.min(hourly.time.length, hourly.us_aqi.length);

  interface CandidateWindow {
    avg: number;
    startHour: number;
    startMinute: number;
    endHour: number;
    isTomorrow: boolean;
  }

  let bestDaytime: CandidateWindow | null = null;
  let bestAny: CandidateWindow | null = null;

  for (let i = 0; i < limit - 1; i++) {
    const slotA = parseProviderTimestamp(hourly.time[i]);
    const slotB = parseProviderTimestamp(hourly.time[i + 1]);
    const valA = hourly.us_aqi[i];
    const valB = hourly.us_aqi[i + 1];

    if (!slotA || !slotB) continue;
    if (slotA.ms < currentParsed.ms || slotA.ms > maxHorizonMs) continue;
    if (slotB.ms - slotA.ms !== 60 * 60 * 1000) continue;
    if (
      typeof valA !== 'number' ||
      !Number.isFinite(valA) ||
      valA < 0 ||
      valA > 1000 ||
      typeof valB !== 'number' ||
      !Number.isFinite(valB) ||
      valB < 0 ||
      valB > 1000
    ) {
      continue;
    }

    const avg = (valA + valB) / 2;
    const candidate: CandidateWindow = {
      avg,
      startHour: slotA.istHour,
      startMinute: slotA.istMinute,
      endHour: (slotA.istHour + 2) % 24,
      isTomorrow: slotA.istDate !== currentParsed.istDate,
    };

    const isDaytime = slotA.istHour >= 6 && slotA.istHour <= 19;
    if (isDaytime && (!bestDaytime || candidate.avg < bestDaytime.avg)) {
      bestDaytime = candidate;
    }
    if (!bestAny || candidate.avg < bestAny.avg) {
      bestAny = candidate;
    }
  }

  const chosen = bestDaytime ?? bestAny;
  if (!chosen) return undefined;

  const roundedAvg = Math.round(chosen.avg);
  const timeRange = `${formatIstHourMin12(chosen.startHour, chosen.startMinute)} – ${formatIstHourMin12(chosen.endHour, chosen.startMinute)} IST`;
  const dayPrefixEn = chosen.isTomorrow ? 'Tomorrow, ' : '';
  const dayPrefixHi = chosen.isTomorrow ? 'कल, ' : '';

  return {
    en: `${dayPrefixEn}${timeRange} (comparatively lower upcoming forecast reading ~${roundedAvg} US EPA AQI)`,
    hi: `${dayPrefixHi}${timeRange} (आगामी पूर्वानुमान में अपेक्षाकृत कम स्तर ~${roundedAvg} US EPA AQI)`,
  };
}

/**
 * Validates and normalizes an Open-Meteo response into an independent US EPA AQI IndexReading
 * plus validated forecast metadata (suppressing invalid/stale forecasts cleanly).
 */
export function normalizeOpenMeteoPayload(
  data: OpenMeteoResponse | null | undefined,
  locality: Locality,
  nowMs: number = Date.now(),
  isCommercialKeyPresent: boolean = false
): {
  usReading: IndexReading;
  pm25: number | null;
  pm10: number | null;
  forecastWindow?: BilingualText;
  forecastTimestamp?: string | null;
  forecastScaleLabel?: BilingualText;
  forecastSource?: string;
} {
  const fetchedAtIso = new Date(nowMs).toISOString();
  const emptyResult = () => ({
    usReading: buildUnavailableUsReading(locality, fetchedAtIso),
    pm25: null,
    pm10: null,
  });

  if (!data || typeof data !== 'object' || !data.current) {
    return emptyResult();
  }

  if (hasMismatchedCoordinates(data.latitude, data.longitude, locality)) {
    return emptyResult();
  }

  if (
    !isValidPmUnit(data.current_units?.pm2_5) ||
    !isValidPmUnit(data.current_units?.pm10) ||
    !isValidUsAqiUnit(data.current_units?.us_aqi)
  ) {
    return emptyResult();
  }

  const timeCheck = resolveOptionalObservedTimestamp(data.current.time);
  if (!timeCheck.valid) {
    return emptyResult();
  }

  const rawAqi = data.current.us_aqi;
  if (rawAqi !== undefined && rawAqi !== null) {
    if (
      typeof rawAqi !== 'number' ||
      Number.isNaN(rawAqi) ||
      !Number.isFinite(rawAqi) ||
      rawAqi < 0 ||
      rawAqi > 1000
    ) {
      return emptyResult();
    }
  }

  const pm25 =
    typeof data.current.pm2_5 === 'number' &&
    Number.isFinite(data.current.pm2_5) &&
    data.current.pm2_5 >= 0
      ? Math.round(data.current.pm2_5 * 10) / 10
      : null;
  const pm10 =
    typeof data.current.pm10 === 'number' &&
    Number.isFinite(data.current.pm10) &&
    data.current.pm10 >= 0
      ? Math.round(data.current.pm10 * 10) / 10
      : null;

  const hasValidAqi = typeof rawAqi === 'number' && Number.isFinite(rawAqi);
  if (!hasValidAqi && pm25 === null && pm10 === null) {
    return emptyResult();
  }

  const aqi = hasValidAqi ? Math.round(rawAqi) : null;
  const pollutants: PollutantReading[] = [
    ...(pm25 !== null ? [{ pollutant: 'PM2.5' as const, value: pm25, unit: 'µg/m³' }] : []),
    ...(pm10 !== null ? [{ pollutant: 'PM10' as const, value: pm10, unit: 'µg/m³' }] : []),
  ];

  const isPartial =
    aqi === null || pm25 === null || pm10 === null || timeCheck.observedAtIso === null;
  const freshness: FreshnessState = isPartial ? 'partial' : 'live';

  const forecastWindow =
    timeCheck.observedAtIso && aqi !== null
      ? findLowestForecastWindow(data.hourly, data.current.time)
      : undefined;

  const scaleLabel = { en: 'US EPA AQI', hi: 'US EPA AQI' };
  const usReading: IndexReading = {
    scale: 'US_EPA_AQI',
    scaleLabel,
    confirmedBySourceMetadata: true,
    available: true,
    isPartial,
    value: aqi,
    category: categorizeUsAqi(aqi),
    providerName: 'Open-Meteo Air Quality API',
    sourceUrl: 'https://open-meteo.com/en/docs/air-quality-api',
    attribution: buildOpenMeteoAttribution(isCommercialKeyPresent),
    granularity: buildGranularityText(locality),
    observedAt: timeCheck.observedAtIso,
    fetchedAt: fetchedAtIso,
    rawObservedTimestamp: timeCheck.rawObservedTimestamp,
    freshness,
    cacheAgeSeconds: 0,
    pollutants,
    ...(isPartial
      ? {
          note: {
            en: 'Partial US AQI / pollutant reading (missing sub-pollutant, index, or timestamp). Missing values are omitted cleanly and never set to 0.',
            hi: 'आंशिक US AQI / प्रदूषक रीडिंग। अनुपलब्ध मान कभी 0 या अच्छा स्तर नहीं माने जाते।',
          },
        }
      : {}),
  };

  return {
    usReading,
    pm25,
    pm10,
    forecastWindow,
    forecastTimestamp: forecastWindow ? timeCheck.observedAtIso : undefined,
    forecastScaleLabel: forecastWindow
      ? { en: 'US EPA AQI (0–500)', hi: 'US EPA AQI (0–500)' }
      : undefined,
    forecastSource: forecastWindow
      ? 'Open-Meteo Hourly Forecast (CAMS Global ~45 km model)'
      : undefined,
  };
}

/**
 * Combines independent CPCB (primary if metadata-confirmed) and US EPA AQI (secondary)
 * readings into a normalized dual-scale AqiStatus without ever merging or converting scales.
 */
export function combineDualScaleStatus(params: {
  locality: Locality;
  indianReading: IndexReading;
  usReading: IndexReading;
  forecastWindow?: BilingualText;
  forecastTimestamp?: string | null;
  forecastScaleLabel?: BilingualText;
  forecastSource?: string;
  unavailableFallback?: AqiStatus;
}): AqiStatus {
  const {
    locality,
    indianReading,
    usReading,
    forecastWindow,
    forecastTimestamp,
    forecastScaleLabel,
    forecastSource,
  } = params;
  const city = getCityForLocalityId(locality.id);
  const resolutionLevel = locality.resolutionLevel ?? city.resolutionLevel;

  const hasIndianPrimary =
    indianReading.available && indianReading.confirmedBySourceMetadata;
  const hasUsSecondary = usReading.available;

  if (!hasIndianPrimary && !hasUsSecondary) {
    return {
      localityId: locality.id,
      localityName: locality.name,
      cityId: locality.cityId ?? city.id,
      cityName: city.name,
      resolutionLevel,
      primaryIndexScale: 'UNAVAILABLE',
      indianAqi: indianReading,
      usAqi: usReading,
      aqi: null,
      scaleLabel: { en: 'Unavailable', hi: 'उपलब्ध नहीं' },
      pm25: null,
      pm10: null,
      category: 'unknown',
      providerName: 'Live AQI Provider Unavailable',
      observedAt: null,
      fetchedAt: usReading.fetchedAt ?? new Date().toISOString(),
      updatedAt: null,
      freshness: 'unavailable',
      statusNote: {
        en: 'Live air-quality data could not be reached right now. Showing safe general guidance without fabricating a reading.',
        hi: 'इस समय लाइव वायु-गुणवत्ता डेटा उपलब्ध नहीं हो सका। बिना कोई नकली रीडिंग बनाए सुरक्षित सामान्य मार्गदर्शन दिखाया जा रहा है।',
      },
      hasValidForecast: false,
    };
  }

  const forecastEligible =
    Boolean(forecastWindow) &&
    hasUsSecondary &&
    usReading.freshness !== 'stale' &&
    usReading.freshness !== 'unavailable' &&
    (!hasIndianPrimary || indianReading.freshness !== 'stale');

  if (hasIndianPrimary) {
    const pm25 =
      indianReading.pollutants.find((p) => p.pollutant === 'PM2.5')?.value ??
      usReading.pollutants.find((p) => p.pollutant === 'PM2.5')?.value ??
      null;
    const pm10 =
      indianReading.pollutants.find((p) => p.pollutant === 'PM10')?.value ??
      usReading.pollutants.find((p) => p.pollutant === 'PM10')?.value ??
      null;

    return {
      localityId: locality.id,
      localityName: locality.name,
      cityId: locality.cityId ?? city.id,
      cityName: city.name,
      resolutionLevel,
      primaryIndexScale: 'INDIA_CPCB_NAQI',
      indianAqi: indianReading,
      usAqi: usReading,
      aqi: indianReading.value,
      scaleLabel: indianReading.scaleLabel,
      pm25,
      pm10,
      category: indianReading.category,
      providerName: indianReading.providerName,
      sourceUrl: indianReading.sourceUrl,
      attribution: indianReading.attribution,
      cacheAgeSeconds: indianReading.cacheAgeSeconds ?? 0,
      observedAt: indianReading.observedAt,
      fetchedAt: indianReading.fetchedAt,
      rawObservedTimestamp: indianReading.rawObservedTimestamp,
      updatedAt: indianReading.observedAt,
      freshness: indianReading.freshness,
      statusNote: hasUsSecondary
        ? {
            en: 'Primary reading follows verified India CPCB NAQI metadata. US EPA AQI is displayed separately below with its own provider, scale, timestamp, and freshness.',
            hi: 'मुख्य रीडिंग सत्यापित भारत CPCB NAQI पर आधारित है। US EPA AQI को अपने अलग स्रोत, पैमाने, समय और ताज़गी के साथ नीचे अलग दिखाया गया है।',
          }
        : {
            en: 'Primary reading follows verified India CPCB NAQI metadata. Secondary US EPA AQI is currently unavailable.',
            hi: 'मुख्य रीडिंग सत्यापित भारत CPCB NAQI पर आधारित है। द्वितीयक US EPA AQI इस समय उपलब्ध नहीं है।',
          },
      hasValidForecast: forecastEligible,
      forecastWindow: forecastEligible ? forecastWindow : undefined,
      forecastSource: forecastEligible ? forecastSource : undefined,
      forecastTimestamp: forecastEligible ? forecastTimestamp : undefined,
      forecastScaleLabel: forecastEligible ? forecastScaleLabel : undefined,
    };
  }

  const usPm25 =
    usReading.pollutants.find((p) => p.pollutant === 'PM2.5')?.value ?? null;
  const usPm10 =
    usReading.pollutants.find((p) => p.pollutant === 'PM10')?.value ?? null;

  return {
    localityId: locality.id,
    localityName: locality.name,
    cityId: locality.cityId ?? city.id,
    cityName: city.name,
    resolutionLevel,
    primaryIndexScale: 'UNAVAILABLE',
    indianAqi: indianReading,
    usAqi: usReading,
    aqi: usReading.value,
    scaleLabel: usReading.scaleLabel,
    pm25: usPm25,
    pm10: usPm10,
    category: usReading.category,
    providerName: usReading.providerName,
    sourceUrl: usReading.sourceUrl,
    attribution: usReading.attribution,
    cacheAgeSeconds: usReading.cacheAgeSeconds ?? 0,
    observedAt: usReading.observedAt,
    fetchedAt: usReading.fetchedAt,
    rawObservedTimestamp: usReading.rawObservedTimestamp,
    updatedAt: usReading.observedAt,
    freshness: usReading.freshness,
    statusNote:
      resolutionLevel === 'city_grid'
        ? {
            en: 'Indian CPCB NAQI is unavailable here. Live city-level air-quality model (~45 km CAMS Global grid) provides US EPA AQI separately — not a street-level CPCB station and not converted to CPCB NAQI.',
            hi: 'यहाँ भारतीय CPCB NAQI उपलब्ध नहीं है। लाइव शहर-स्तरीय क्षेत्रीय मॉडल (~45 किमी CAMS ग्रिड) अलग से US EPA AQI देता है — यह CPCB स्टेशन या CPCB NAQI नहीं है।',
          }
        : {
            en: 'Indian CPCB NAQI is unavailable here. Live regional model (~45 km CAMS Global grid) near this Delhi NCR locality provides US EPA AQI separately — not a street-level CPCB station and not converted to CPCB NAQI.',
            hi: 'यहाँ भारतीय CPCB NAQI उपलब्ध नहीं है। इस दिल्ली एनसीआर क्षेत्र के पास का लाइव क्षेत्रीय मॉडल (~45 किमी CAMS ग्रिड) अलग से US EPA AQI देता है — यह CPCB स्टेशन या CPCB NAQI नहीं है।',
          },
    hasValidForecast: forecastEligible,
    forecastWindow: forecastEligible ? forecastWindow : undefined,
    forecastSource: forecastEligible ? forecastSource : undefined,
    forecastTimestamp: forecastEligible ? forecastTimestamp : undefined,
    forecastScaleLabel: forecastEligible ? forecastScaleLabel : undefined,
  };
}
