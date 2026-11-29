import { AqiStatus, IndexReading, Locality } from '@/types/hawasaathi';
import { getCityForLocalityId } from '@/data/localities';
import { formatIstWallClock } from '@/lib/datetime';
import {
  buildGranularityText,
  buildOpenMeteoAttribution,
  buildUnavailableIndianReading,
  buildUnavailableUsReading,
} from '@/lib/aqiNormalization';

/** Builds an explicitly labeled demo scenario without claiming live telemetry or CPCB support. */
export function buildSampleStatus(
  locality: Locality,
  variant: 'sample_severe' | 'sample_moderate'
): AqiStatus {
  const isSevere = variant === 'sample_severe';
  const generatedIso = new Date().toISOString();
  const city = getCityForLocalityId(locality.id);
  const aqi = isSevere ? 342 : 138;
  const pm25 = isSevere ? 218 : 51;
  const pm10 = isSevere ? 310 : 94;
  const category = isSevere ? 'severe' : 'moderate';
  const scaleLabel = { en: 'US EPA AQI (Sample)', hi: 'US EPA AQI (नमूना)' };
  const granularity = buildGranularityText(locality);
  const forecastWindow = isSevere
    ? {
        en: '1:00 PM – 3:30 PM IST (comparatively lower dispersion window in sample forecast)',
        hi: 'दोपहर 1:00 – 3:30 बजे IST (नमूना पूर्वानुमान में अपेक्षाकृत कम स्तर का समय)',
      }
    : {
        en: '12:00 PM – 4:00 PM IST (comparatively clearer window in sample forecast)',
        hi: 'दोपहर 12:00 – 4:00 बजे IST (नमूना पूर्वानुमान में अपेक्षाकृत साफ समय)',
      };

  const indianAqi = buildUnavailableIndianReading(locality, generatedIso, {
    en: 'Sample scenario uses simulated US EPA AQI values only; CPCB/Indian NAQI is not active or simulated here.',
    hi: 'यह नमूना परिदृश्य केवल US EPA AQI दिखाता है; यहाँ CPCB/भारतीय NAQI सक्रिय या नकली नहीं बनाया गया है।',
  });

  const usAqi: IndexReading = {
    scale: 'US_EPA_AQI',
    scaleLabel,
    confirmedBySourceMetadata: true,
    available: true,
    isPartial: false,
    value: aqi,
    category,
    providerName: 'HawaSaathi Demo Scenario (Sample Data)',
    granularity,
    observedAt: null,
    fetchedAt: generatedIso,
    freshness: 'sample',
    cacheAgeSeconds: 0,
    pollutants: [
      { pollutant: 'PM2.5', value: pm25, unit: 'µg/m³' },
      { pollutant: 'PM10', value: pm10, unit: 'µg/m³' },
    ],
  };

  return {
    localityId: locality.id,
    localityName: locality.name,
    cityId: locality.cityId ?? city.id,
    cityName: city.name,
    resolutionLevel: locality.resolutionLevel ?? city.resolutionLevel,
    primaryIndexScale: 'UNAVAILABLE',
    indianAqi,
    usAqi,
    aqi,
    scaleLabel,
    pm25,
    pm10,
    category,
    providerName: 'HawaSaathi Demo Scenario (Sample Data)',
    observedAt: null,
    fetchedAt: generatedIso,
    updatedAt: generatedIso,
    freshness: 'sample',
    statusNote: isSevere
      ? {
          en: 'Explicitly labeled sample winter smog scenario for demonstration. Not a live sensor reading.',
          hi: 'यह प्रदर्शन के लिए स्पष्ट रूप से चिह्नित शीतकालीन स्मॉग नमूना डेटा है, लाइव रीडिंग नहीं।',
        }
      : {
          en: 'Explicitly labeled sample moderate-air scenario for demonstration. Not a live sensor reading.',
          hi: 'यह प्रदर्शन के लिए स्पष्ट रूप से चिह्नित मध्यम वायु गुणवत्ता नमूना डेटा है, लाइव रीडिंग नहीं।',
        },
    hasValidForecast: true,
    forecastSource: 'HawaSaathi Demo Scenario (Sample Forecast)',
    forecastTimestamp: generatedIso,
    forecastScaleLabel: scaleLabel,
    forecastWindow,
  };
}

/** Builds an explicit unavailable state keeping null observedAt and suppressed forecast. */
export function buildUnavailableStatus(locality: Locality): AqiStatus {
  const city = getCityForLocalityId(locality.id);
  const fetchedAtIso = new Date().toISOString();
  return {
    localityId: locality.id,
    localityName: locality.name,
    cityId: locality.cityId ?? city.id,
    cityName: city.name,
    resolutionLevel: locality.resolutionLevel ?? city.resolutionLevel,
    primaryIndexScale: 'UNAVAILABLE',
    indianAqi: buildUnavailableIndianReading(locality, fetchedAtIso),
    usAqi: buildUnavailableUsReading(locality, fetchedAtIso),
    aqi: null,
    scaleLabel: { en: 'Unavailable', hi: 'उपलब्ध नहीं' },
    pm25: null,
    pm10: null,
    category: 'unknown',
    providerName: 'Live AQI Provider Unavailable',
    observedAt: null,
    fetchedAt: fetchedAtIso,
    updatedAt: null,
    freshness: 'unavailable',
    statusNote: {
      en: 'Live air-quality data could not be reached right now. Showing safe general guidance without fabricating a reading.',
      hi: 'इस समय लाइव वायु-गुणवत्ता डेटा उपलब्ध नहीं हो सका। बिना कोई नकली रीडिंग बनाए सुरक्षित सामान्य मार्गदर्शन दिखाया जा रहा है।',
    },
    hasValidForecast: false,
  };
}

function markReadingStale(
  reading: IndexReading | undefined,
  cacheAgeSeconds: number
): IndexReading | undefined {
  if (!reading) return undefined;
  return {
    ...reading,
    freshness: reading.available ? 'stale' : 'unavailable',
    cacheAgeSeconds,
  };
}

/** Marks a cached status stale and suppresses forecast timing advice safely. */
export function markStatusStale(
  cachedStatus: AqiStatus,
  nowMs: number,
  fetchedAtMs: number,
  statusNote: { en: string; hi: string }
): AqiStatus {
  const cacheAgeSeconds = Math.max(1, Math.floor((nowMs - fetchedAtMs) / 1000));
  return {
    ...cachedStatus,
    freshness: 'stale',
    cacheAgeSeconds,
    indianAqi: markReadingStale(cachedStatus.indianAqi, cacheAgeSeconds),
    usAqi: markReadingStale(cachedStatus.usAqi, cacheAgeSeconds),
    hasValidForecast: false,
    forecastWindow: undefined,
    forecastSource: undefined,
    forecastTimestamp: undefined,
    forecastScaleLabel: undefined,
    statusNote,
  };
}

/** Builds a synthetic stale demo status when no cached live entry is populated yet. */
export function buildDemoStaleStatus(locality: Locality, nowMs: number): AqiStatus {
  const sampleStale = buildSampleStatus(locality, 'sample_severe');
  const demoObservedMs = nowMs - 45 * 60 * 1000;
  const demoFetchedMs = nowMs - 35 * 60 * 1000;
  const demoObservedIso = new Date(demoObservedMs).toISOString();
  const staleBase: AqiStatus = {
    ...sampleStale,
    providerName: 'Open-Meteo Air Quality (Cached Stale Demo)',
    sourceUrl: 'https://open-meteo.com/en/docs/air-quality-api',
    attribution: buildOpenMeteoAttribution(false),
    observedAt: demoObservedIso,
    fetchedAt: new Date(demoFetchedMs).toISOString(),
    rawObservedTimestamp: formatIstWallClock(demoObservedMs),
    updatedAt: demoObservedIso,
    usAqi: sampleStale.usAqi
      ? {
          ...sampleStale.usAqi,
          providerName: 'Open-Meteo Air Quality (Cached Stale Demo)',
          sourceUrl: 'https://open-meteo.com/en/docs/air-quality-api',
          attribution: buildOpenMeteoAttribution(false),
          observedAt: demoObservedIso,
          fetchedAt: new Date(demoFetchedMs).toISOString(),
          rawObservedTimestamp: formatIstWallClock(demoObservedMs),
        }
      : undefined,
  };
  return markStatusStale(staleBase, nowMs, demoFetchedMs, {
    en: 'Cached reading is older than 30 minutes (stale); current conditions may differ until live refresh succeeds.',
    hi: 'यह सहेजी गई रीडिंग 30 मिनट से अधिक पुरानी (Stale) है; लाइव अपडेट आने तक वर्तमान स्थिति भिन्न हो सकती है।',
  });
}
