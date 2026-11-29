import { AqiStatus, DataMode } from '@/types/hawasaathi';
import {
  getCityForLocalityId,
  getLocalityById,
  isSupportedLocalityId,
} from '@/data/localities';
import { getServerConfig } from '@/lib/env';
import {
  CpcbProviderPayload,
  buildUnavailableUsReading,
  combineDualScaleStatus,
  normalizeCpcbReading,
  normalizeOpenMeteoPayload,
  type OpenMeteoResponse,
} from '@/lib/aqiNormalization';
import {
  buildDemoStaleStatus,
  buildSampleStatus,
  buildUnavailableStatus,
  markStatusStale,
} from '@/lib/aqiStates';

export {
  buildUnavailableIndianReading,
  buildUnavailableUsReading,
  categorizeIndiaNaqi,
  categorizeUsAqi,
  combineDualScaleStatus,
  normalizeCpcbReading,
  normalizeOpenMeteoPayload,
  severityRank,
  type CpcbProviderPayload,
  type OpenMeteoResponse,
} from '@/lib/aqiNormalization';
export { buildSampleStatus, buildUnavailableStatus } from '@/lib/aqiStates';

interface CacheEntry {
  status: AqiStatus;
  fetchedAtMs: number;
}

const STALE_TTL_MS = 60 * 60 * 1000; // 60 minutes
const COOLDOWN_DEFAULT_MS = 30 * 1000; // 30s circuit-breaker on upstream 429/5xx

const aqiCache = new Map<string, CacheEntry>();
const providerCooldownUntil = new Map<string, number>();

export function resetAqiCacheForTest(): void {
  aqiCache.clear();
  providerCooldownUntil.clear();
}

export function getAqiCacheKeysForTest(): string[] {
  return Array.from(aqiCache.keys());
}

/**
 * Partitions cache and cooldown keys cleanly by provider, city,
 * station/locality, index scheme, and data tier/type.
 */
export function buildAqiCacheKey(params: {
  provider: string;
  cityId: string;
  localityId: string;
  indexType: 'us_aqi' | 'india_cpcb' | 'dual_scale';
  dataType: 'live_current_forecast' | 'commercial_live_forecast' | 'stale';
}): string {
  return [
    params.provider,
    params.cityId,
    params.localityId,
    params.indexType,
    params.dataType,
  ].join(':');
}

export interface AqiProviderOptions {
  cpcbPayload?: CpcbProviderPayload | null;
}

export async function getAqiStatus(
  localityId: string,
  mode: DataMode = 'live',
  options?: AqiProviderOptions
): Promise<AqiStatus> {
  if (!isSupportedLocalityId(localityId)) {
    throw new Error(`LOCALITY_UNSUPPORTED:${localityId}`);
  }
  const locality = getLocalityById(localityId);

  if (mode === 'sample_severe' || mode === 'sample_moderate') {
    return buildSampleStatus(locality, mode);
  }

  if (mode === 'unavailable') {
    return buildUnavailableStatus(locality);
  }

  const cfg = getServerConfig();
  const city = getCityForLocalityId(locality.id);
  const cacheKey = buildAqiCacheKey({
    provider: 'open-meteo',
    cityId: city.id,
    localityId: locality.id,
    indexType: options?.cpcbPayload ? 'dual_scale' : 'us_aqi',
    dataType: cfg.aqiCommercialKeyPresent
      ? 'commercial_live_forecast'
      : 'live_current_forecast',
  });
  const cached = aqiCache.get(cacheKey);
  const now = Date.now();

  if (mode === 'stale') {
    if (cached) {
      return markStatusStale(cached.status, now, cached.fetchedAtMs, {
        en: 'Showing previously cached reading (stale); current conditions may differ.',
        hi: 'पहले से सहेजी गई पुरानी (Stale) रीडिंग दिखाई जा रही है; वर्तमान स्थिति भिन्न हो सकती है।',
      });
    }
    return buildDemoStaleStatus(locality, now);
  }

  const indianReading = normalizeCpcbReading(options?.cpcbPayload, locality, now);

  if (!options?.cpcbPayload && cached && now - cached.fetchedAtMs < cfg.aqiFreshTtlMs) {
    return {
      ...cached.status,
      cacheAgeSeconds: Math.max(0, Math.floor((now - cached.fetchedAtMs) / 1000)),
    };
  }

  const fetchedAtIso = new Date(now).toISOString();

  if (!cfg.aqiConfigured || !cfg.aqiBaseUrl) {
    if (!options?.cpcbPayload && cached && now - cached.fetchedAtMs < STALE_TTL_MS) {
      return markStatusStale(cached.status, now, cached.fetchedAtMs, {
        en: 'AQI provider configuration is invalid; showing last cached reading (stale). Current conditions may differ.',
        hi: 'AQI प्रदाता विन्यास अमान्य है; पिछली सहेजी गई (Stale) रीडिंग दिखाई जा रही है। वर्तमान स्थिति भिन्न हो सकती है।',
      });
    }
    return combineDualScaleStatus({
      locality,
      indianReading,
      usReading: buildUnavailableUsReading(locality, fetchedAtIso),
    });
  }

  const cooldownUntil = providerCooldownUntil.get(cacheKey) ?? 0;
  if (now < cooldownUntil) {
    if (!options?.cpcbPayload && cached && now - cached.fetchedAtMs < STALE_TTL_MS) {
      return markStatusStale(cached.status, now, cached.fetchedAtMs, {
        en: 'Provider rate-limit/outage cooldown active; showing last cached reading (stale). Current conditions may differ.',
        hi: 'प्रदाता अस्थायी रूप से सीमित है; पिछली सहेजी गई (Stale) रीडिंग दिखाई जा रही है। वर्तमान स्थिति भिन्न हो सकती है।',
      });
    }
    return combineDualScaleStatus({
      locality,
      indianReading,
      usReading: buildUnavailableUsReading(locality, fetchedAtIso),
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const requestUrl = new URL(cfg.aqiBaseUrl);
    requestUrl.searchParams.set('latitude', String(locality.lat));
    requestUrl.searchParams.set('longitude', String(locality.lon));
    requestUrl.searchParams.set('current', 'us_aqi,pm2_5,pm10');
    requestUrl.searchParams.set('hourly', 'us_aqi');
    requestUrl.searchParams.set('forecast_days', '2');
    requestUrl.searchParams.set('timezone', 'Asia/Kolkata');
    if (cfg.aqiApiKey) {
      requestUrl.searchParams.set('apikey', cfg.aqiApiKey);
    }

    const res = await fetch(requestUrl.toString(), {
      signal: controller.signal,
      next: { revalidate: Math.round(cfg.aqiFreshTtlMs / 1000) },
    });

    if (!res.ok) {
      if (res.status === 429 || res.status >= 500) {
        const retryAfterSec = Number(res.headers?.get?.('retry-after'));
        const cooldownMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 120_000)
            : COOLDOWN_DEFAULT_MS;
        providerCooldownUntil.set(cacheKey, now + cooldownMs);
      }
      throw new Error(`Provider HTTP ${res.status}`);
    }

    const data = (await res.json()) as OpenMeteoResponse;
    const normalizedUs = normalizeOpenMeteoPayload(
      data,
      locality,
      now,
      cfg.aqiCommercialKeyPresent
    );

    if (!normalizedUs.usReading.available && !indianReading.available) {
      throw new Error('Provider returned invalid/unusable response');
    }

    const combined = combineDualScaleStatus({
      locality,
      indianReading,
      usReading: normalizedUs.usReading,
      forecastWindow: normalizedUs.forecastWindow,
      forecastTimestamp: normalizedUs.forecastTimestamp,
      forecastScaleLabel: normalizedUs.forecastScaleLabel,
      forecastSource: normalizedUs.forecastSource,
    });

    if (!options?.cpcbPayload && combined.freshness !== 'unavailable') {
      aqiCache.set(cacheKey, { status: combined, fetchedAtMs: now });
    }
    return combined;
  } catch {
    if (!options?.cpcbPayload && cached && now - cached.fetchedAtMs < STALE_TTL_MS) {
      return markStatusStale(cached.status, now, cached.fetchedAtMs, {
        en: 'Live provider timed out; showing last cached reading (stale). Current conditions may differ.',
        hi: 'लाइव प्रदाता से संपर्क नहीं हो सका; पिछली सहेजी गई (Stale) रीडिंग दिखाई जा रही है। वर्तमान स्थिति भिन्न हो सकती है।',
      });
    }
    return combineDualScaleStatus({
      locality,
      indianReading,
      usReading: buildUnavailableUsReading(locality, fetchedAtIso),
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
