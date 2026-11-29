import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
  buildAqiCacheKey,
  buildSampleStatus,
  buildUnavailableStatus,
  categorizeIndiaNaqi,
  categorizeUsAqi,
  getAqiCacheKeysForTest,
  getAqiStatus,
  normalizeCpcbReading,
  resetAqiCacheForTest,
} from '@/lib/aqi';
import {
  formatIstDateTime,
  parseProviderTimestamp,
} from '@/lib/datetime';
import {
  VERIFIED_CITIES,
  getCityForLocalityId,
  getLocalitiesForCity,
  getLocalityById,
  isSupportedLocalityId,
  searchVerifiedCities,
} from '@/data/localities';
import { ACTION_CATALOGUE } from '@/data/actions';

describe('aqi status & categorization', () => {
  const locality = getLocalityById('ito');

  beforeEach(() => {
    resetAqiCacheForTest();
  });

  afterEach(() => {
    delete process.env.AQI_PROVIDER_BASE_URL;
    delete process.env.AQI_PROVIDER_API_KEY;
    vi.restoreAllMocks();
  });

  it('categorizes US AQI values accurately', () => {
    expect(categorizeUsAqi(35)).toBe('good');
    expect(categorizeUsAqi(85)).toBe('satisfactory');
    expect(categorizeUsAqi(140)).toBe('moderate');
    expect(categorizeUsAqi(180)).toBe('poor');
    expect(categorizeUsAqi(260)).toBe('very_poor');
    expect(categorizeUsAqi(350)).toBe('severe');
    expect(categorizeUsAqi(null)).toBe('unknown');
  });

  it('labels sample data explicitly as sample', () => {
    const sample = buildSampleStatus(locality, 'sample_severe');
    expect(sample.freshness).toBe('sample');
    expect(sample.providerName.toLowerCase()).toContain('sample');
  });

  it('never fabricates a numeric reading when unavailable', () => {
    const unavailable = buildUnavailableStatus(locality);
    expect(unavailable.freshness).toBe('unavailable');
    expect(unavailable.aqi).toBeNull();
    expect(unavailable.hasValidForecast).toBe(false);
  });

  it('suppresses forecast-based timing advice in stale mode', async () => {
    const stale = await getAqiStatus('anand-vihar', 'stale');
    expect(stale.freshness).toBe('stale');
    expect(stale.hasValidForecast).toBe(false);
    expect(stale.forecastWindow).toBeUndefined();
  });

  it('keeps exposure-conscious, travel emissions, and general practical steps separate', () => {
    const types = new Set(ACTION_CATALOGUE.map((a) => a.impactType));
    expect(types.has('exposure_conscious')).toBe(true);
    expect(types.has('estimated_travel_emissions')).toBe(true);
    expect(types.has('general_practical_step')).toBe(true);
  });

  it('returns unavailable when live provider returns malformed JSON or rejects', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ current: {} }),
      })
    );
    const malformed = await getAqiStatus('rohini', 'live');
    expect(malformed.freshness).toBe('unavailable');
    expect(malformed.aqi).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network timeout'))
    );
    const errored = await getAqiStatus('dwarka-sec8', 'live');
    expect(errored.freshness).toBe('unavailable');
    expect(errored.aqi).toBeNull();
  });

  it('rejects out-of-bounds AQI values and invalid observation timestamps (API-004)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          current: { us_aqi: 1500, time: '2026-11-28T18:00' },
        }),
      })
    );
    const outOfBounds = await getAqiStatus('gurugram-sec51', 'live');
    expect(outOfBounds.freshness).toBe('unavailable');
    expect(outOfBounds.aqi).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          current: { us_aqi: 180, time: 'not-a-valid-date' },
        }),
      })
    );
    const badTime = await getAqiStatus('noida-sec62', 'live');
    expect(badTime.freshness).toBe('unavailable');
    expect(badTime.aqi).toBeNull();
  });

  it('transitions expired cache to stale and then unavailable when provider fails (API-006)', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            current: {
              us_aqi: 210,
              pm2_5: 130,
              pm10: 180,
              time: '2026-11-28T17:00',
            },
          }),
        })
      );

      const live = await getAqiStatus('faridabad-sec16a', 'live');
      expect(live.freshness).toBe('live');
      expect(live.aqi).toBe(210);

      // Advance past 5-minute fresh TTL (to 10 minutes), provider fails -> stale
      vi.setSystemTime(new Date('2026-11-28T12:10:00Z'));
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValueOnce(new Error('Provider down'))
      );
      const stale = await getAqiStatus('faridabad-sec16a', 'live');
      expect(stale.freshness).toBe('stale');
      expect(stale.hasValidForecast).toBe(false);
      expect(stale.cacheAgeSeconds).toBe(600);

      // Advance past 60-minute stale TTL (to 70 minutes), provider fails -> unavailable
      vi.setSystemTime(new Date('2026-11-28T13:10:00Z'));
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValueOnce(new Error('Provider down'))
      );
      const expired = await getAqiStatus('faridabad-sec16a', 'live');
      expect(expired.freshness).toBe('unavailable');
      expect(expired.aqi).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects unsupported locality IDs before calling provider (API-002)', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await expect(getAqiStatus('mumbai-central', 'live')).rejects.toThrow(
      'LOCALITY_UNSUPPORTED'
    );
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects wrong-locality coordinates (API-005) and unexpected pollutant units (API-004)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 52.52, // Berlin instead of Delhi NCR
          longitude: 13.41,
          current: { us_aqi: 45, time: '2026-11-28T18:00' },
        }),
      })
    );
    const wrongLoc = await getAqiStatus('ito', 'live');
    expect(wrongLoc.freshness).toBe('unavailable');
    expect(wrongLoc.aqi).toBeNull();

    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.63,
          longitude: 77.24,
          current_units: { pm2_5: 'mg/m³' },
          current: { us_aqi: 150, pm2_5: 0.1, time: '2026-11-28T18:00' },
        }),
      })
    );
    const badUnit = await getAqiStatus('ito', 'live');
    expect(badUnit.freshness).toBe('unavailable');
    expect(badUnit.aqi).toBeNull();
  });

  it('activates circuit-breaker cooldown on provider 429 and preserves CC BY 4.0 attribution (API-003/009)', async () => {
    const fetch429 = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '60' }),
    });
    vi.stubGlobal('fetch', fetch429);

    const first = await getAqiStatus('anand-vihar', 'live');
    expect(first.freshness).toBe('unavailable');
    const second = await getAqiStatus('anand-vihar', 'live');
    expect(second.freshness).toBe('unavailable');
    expect(fetch429).toHaveBeenCalledTimes(1);

    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 254, pm2_5: 180, pm10: 190, time: '2026-11-28T18:00' },
        }),
      })
    );
    const live = await getAqiStatus('anand-vihar', 'live');
    expect(live.freshness).toBe('live');
    expect(live.attribution).toContain('CC BY 4.0');
    expect(live.sourceUrl).toBe('https://open-meteo.com/en/docs/air-quality-api');
  });

  it('wires commercial AQI_PROVIDER_API_KEY server-side without leaking it and fails closed on invalid base URL', async () => {
    process.env.AQI_PROVIDER_BASE_URL = 'http://untrusted.remote.example/v1';
    const fetchBlocked = vi.fn();
    vi.stubGlobal('fetch', fetchBlocked);
    const badCfg = await getAqiStatus('ito', 'live');
    expect(badCfg.freshness).toBe('unavailable');
    expect(badCfg.aqi).toBeNull();
    expect(fetchBlocked).not.toHaveBeenCalled();

    resetAqiCacheForTest();
    process.env.AQI_PROVIDER_BASE_URL =
      'https://customer-api.open-meteo.com/v1/air-quality';
    const keyCanary = 'CANARY_OPEN_METEO_KEY_4455';
    process.env.AQI_PROVIDER_API_KEY = keyCanary;

    const fetchOk = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        latitude: 28.63,
        longitude: 77.24,
        current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
        current: { us_aqi: 195, pm2_5: 112, pm10: 145, time: '2026-11-28T18:00' },
      }),
    });
    vi.stubGlobal('fetch', fetchOk);

    const status = await getAqiStatus('ito', 'live');
    expect(status.freshness).toBe('live');
    expect(status.aqi).toBe(195);
    expect(status.scaleLabel.en).toBe('US EPA AQI');
    expect(status.attribution).toContain('commercial subscription tier');
    expect(status.attribution).not.toContain('non-commercial free tier');
    const calledUrl = String(fetchOk.mock.calls[0]?.[0] ?? '');
    expect(calledUrl).toContain(`apikey=${keyCanary}`);
    expect(JSON.stringify(status)).not.toContain(keyCanary);
  });

  it('selects only future upcoming daytime forecast windows and omits when no valid future pair exists', async () => {
    const times: string[] = [];
    const aqis: number[] = [];
    // Build 48h IST forecast grid (2026-11-29T00:00 .. 2026-11-30T23:00)
    for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
      const day = dayOffset === 0 ? '29' : '30';
      for (let h = 0; h < 24; h++) {
        const hh = String(h).padStart(2, '0');
        times.push(`2026-11-${day}T${hh}:00`);
        // Make elapsed early morning today (01:00-02:00) misleadingly low (70),
        // today afternoon upcoming (16:00-17:00) moderate-high (185),
        // tomorrow overnight (03:00-04:00) lower (140),
        // tomorrow daytime (11:00-12:00) 160 (best upcoming daytime pair)
        if (dayOffset === 0 && h <= 4) {
          aqis.push(70);
        } else if (dayOffset === 0 && (h === 16 || h === 17)) {
          aqis.push(185);
        } else if (dayOffset === 1 && (h === 3 || h === 4)) {
          aqis.push(140);
        } else if (dayOffset === 1 && (h === 11 || h === 12)) {
          aqis.push(160);
        } else {
          aqis.push(240);
        }
      }
    }

    const fetchForecast = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        latitude: 28.6469,
        longitude: 77.3164,
        current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
        current: {
          us_aqi: 260,
          pm2_5: 175,
          pm10: 210,
          time: '2026-11-29T15:00',
        },
        hourly: { time: times, us_aqi: aqis },
      }),
    });
    vi.stubGlobal('fetch', fetchForecast);

    const liveWithTomorrowWindow = await getAqiStatus('anand-vihar', 'live');
    const urlCalled = String(fetchForecast.mock.calls[0]?.[0] ?? '');
    expect(urlCalled).toContain('forecast_days=2');
    expect(urlCalled).toContain('timezone=Asia%2FKolkata');
    expect(liveWithTomorrowWindow.hasValidForecast).toBe(true);
    expect(liveWithTomorrowWindow.forecastWindow?.en).toContain('Tomorrow, 11:00 AM – 1:00 PM');
    expect(liveWithTomorrowWindow.forecastWindow?.en).toContain('comparatively lower upcoming forecast reading ~160 US EPA AQI');
    expect(liveWithTomorrowWindow.forecastWindow?.en.toLowerCase()).not.toContain('safe');

    // When only elapsed morning hours are present, omit forecast timing cleanly
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.63,
          longitude: 77.24,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 220, pm2_5: 140, pm10: 170, time: '2026-11-29T15:00' },
          hourly: {
            time: ['2026-11-29T01:00', '2026-11-29T02:00', '2026-11-29T03:00'],
            us_aqi: [60, 65, 70],
          },
        }),
      })
    );

    const pastOnly = await getAqiStatus('ito', 'live');
    expect(pastOnly.freshness).toBe('live');
    expect(pastOnly.hasValidForecast).toBe(false);
    expect(pastOnly.forecastWindow).toBeUndefined();
  });

  it('handles UTC-to-Asia/Kolkata date rollover and formats IST timestamps without leaking raw ISO strings', () => {
    // 18:30Z -> exact midnight 00:00 next calendar day in Asia/Kolkata (+05:30)
    const exactMidnight = parseProviderTimestamp('2026-11-29T18:30:00Z');
    expect(exactMidnight).not.toBeNull();
    expect(exactMidnight?.istDate).toBe('2026-11-30');
    expect(exactMidnight?.istHour).toBe(0);
    expect(exactMidnight?.istMinute).toBe(0);

    // Month-end rollover: Nov 30 20:00Z -> Dec 01 01:30 IST
    const monthRollover = parseProviderTimestamp('2026-11-30T20:00:00Z');
    expect(monthRollover).not.toBeNull();
    expect(monthRollover?.istDate).toBe('2026-12-01');
    expect(monthRollover?.istHour).toBe(1);
    expect(monthRollover?.istMinute).toBe(30);

    // Invalid calendar date rejected cleanly
    expect(parseProviderTimestamp('2026-02-30T10:00')).toBeNull();

    // Formatting respects Asia/Kolkata rollover and never outputs raw ISO string
    const formattedEn = formatIstDateTime('2026-11-29T20:00:00.000Z', 'en');
    expect(formattedEn).toContain('30 Nov 2026');
    expect(formattedEn).toContain('1:30');
    expect(formattedEn).toContain('IST');
    expect(formattedEn).not.toContain('2026-11-29T20:00:00.000Z');

    const formattedHi = formatIstDateTime('2026-11-29T20:00:00.000Z', 'hi');
    expect(formattedHi).toContain('30');
    expect(formattedHi).toContain('IST');
    expect(formattedHi).not.toContain('2026-11-29T20:00:00.000Z');

    expect(formatIstDateTime('not-valid', 'en')).toBe('Unavailable');
    expect(formatIstDateTime(null, 'hi')).toBe('उपलब्ध नहीं');
  });

  it('keeps provider observedAt separate from server fetchedAt across live, cache, UTC rollover, and unavailable states', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-11-29T19:10:00Z')); // 2026-11-30 00:40 IST

      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            latitude: 28.6469,
            longitude: 77.3164,
            current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
            // 19:00Z = Nov 30 00:30 IST (UTC date rollover)
            current: {
              us_aqi: 245,
              pm2_5: 160,
              pm10: 190,
              time: '2026-11-29T19:00:00Z',
            },
            hourly: {
              // 18:00Z is Nov 29 23:30 IST (elapsed), 01:00Z & 02:00Z are Nov 30 06:30–08:30 IST (same IST day!)
              time: [
                '2026-11-29T18:00:00Z',
                '2026-11-30T01:00:00Z',
                '2026-11-30T02:00:00Z',
              ],
              us_aqi: [90, 150, 170],
            },
          }),
        })
      );

      const live = await getAqiStatus('anand-vihar', 'live');
      expect(live.freshness).toBe('live');
      expect(live.observedAt).toBe('2026-11-29T19:00:00.000Z');
      expect(live.fetchedAt).toBe('2026-11-29T19:10:00.000Z');
      expect(live.rawObservedTimestamp).toBe('2026-11-29T19:00:00Z');
      expect(live.observedAt).not.toBe(live.fetchedAt);
      expect(live.hasValidForecast).toBe(true);
      // Same IST calendar day (Nov 30), so must NOT say "Tomorrow"
      expect(live.forecastWindow?.en).toContain('6:30 AM – 8:30 AM IST');
      expect(live.forecastWindow?.en).not.toContain('Tomorrow');

      // Missing current.time must NOT fabricate observedAt from server clock
      resetAqiCacheForTest();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            latitude: 28.63,
            longitude: 77.24,
            current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
            current: { us_aqi: 200, pm2_5: 120, pm10: 150 },
          }),
        })
      );
      const missingTime = await getAqiStatus('ito', 'live');
      expect(missingTime.observedAt).toBeNull();
      expect(missingTime.rawObservedTimestamp).toBeUndefined();
      expect(missingTime.fetchedAt).toBe('2026-11-29T19:10:00.000Z');
      expect(missingTime.hasValidForecast).toBe(false);

      const unavailable = buildUnavailableStatus(locality);
      expect(unavailable.observedAt).toBeNull();
      expect(unavailable.updatedAt).toBeNull();
      expect(unavailable.fetchedAt).toBe('2026-11-29T19:10:00.000Z');
    } finally {
      vi.useRealTimers();
    }
  });

  it('exposes the 10 verified cities alphabetically, distinguishes city_grid vs locality_grid, and rejects unverified cities', async () => {
    expect(VERIFIED_CITIES.map((c) => c.id)).toEqual([
      'bengaluru',
      'bhopal',
      'chennai',
      'delhi',
      'hyderabad',
      'indore',
      'jaipur',
      'kolkata',
      'lucknow',
      'mumbai',
    ]);

    for (const city of VERIFIED_CITIES) {
      expect(isSupportedLocalityId(city.defaultLocalityId)).toBe(true);
    }

    expect(getLocalitiesForCity('delhi')).toHaveLength(8);
    expect(getLocalitiesForCity('mumbai')).toHaveLength(0);
    expect(getCityForLocalityId('anand-vihar').id).toBe('delhi');
    expect(getCityForLocalityId('mumbai').id).toBe('mumbai');

    // Bilingual + transliteration search
    expect(searchVerifiedCities('bangalore').map((c) => c.id)).toContain('bengaluru');
    expect(searchVerifiedCities('बंगलौर').map((c) => c.id)).toContain('bengaluru');
    expect(searchVerifiedCities('dilli').map((c) => c.id)).toContain('delhi');
    expect(searchVerifiedCities('bombay').map((c) => c.id)).toContain('mumbai');
    expect(searchVerifiedCities('जयपुर').map((c) => c.id)).toContain('jaipur');
    expect(searchVerifiedCities('calcutta').map((c) => c.id)).toContain('kolkata');
    expect(searchVerifiedCities('madras').map((c) => c.id)).toContain('chennai');
    expect(searchVerifiedCities('lakhnau').map((c) => c.id)).toContain('lucknow');

    // Unverified cities remain unsupported
    expect(searchVerifiedCities('Pune')).toHaveLength(0);
    expect(isSupportedLocalityId('pune')).toBe(false);
    await expect(getAqiStatus('pune', 'live')).rejects.toThrow(
      'LOCALITY_UNSUPPORTED'
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 19.08,
          longitude: 72.88,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 112, pm2_5: 40, pm10: 68, time: '2026-11-29T11:00' },
        }),
      })
    );

    const mumbai = await getAqiStatus('mumbai', 'live');
    expect(mumbai.freshness).toBe('live');
    expect(mumbai.cityId).toBe('mumbai');
    expect(mumbai.resolutionLevel).toBe('city_grid');
    expect(mumbai.statusNote.en).toContain('city-level air-quality model');
    expect(mumbai.statusNote.hi).toContain('शहर-स्तरीय');
  });

  it('handles CPCB-only, US-only, both, neither, unconfirmed scale metadata, wrong-city, invalid units, partial-index, and stale forecast contracts', async () => {
    const anandVihar = getLocalityById('anand-vihar');
    const cpcbConfirmedPayload = {
      metadata: {
        indexScale: 'INDIA_CPCB_NAQI',
        sourceName: 'CPCB Official CAAQMS Feed',
        sourceUrl: 'https://airquality.cpcb.gov.in/AQI_India/',
        attribution: 'Central Pollution Control Board (CPCB)',
        granularity: 'station' as const,
        stationName: 'Anand Vihar DPCC',
      },
      city: 'Delhi',
      localityId: 'anand-vihar',
      latitude: 28.647,
      longitude: 77.316,
      observedAt: '2026-11-29T18:45:00Z', // 2026-11-30 00:15 IST rollover
      aqi: 165, // Moderately Polluted in India NAQI (101-200)
      pollutantsCount: 4,
      pollutantUnits: { pm2_5: 'µg/m³', pm10: 'µg/m³' },
      pm2_5: 82,
      pm10: 145,
    };

    // 1. Metadata scale confirmation + India NAQI breakpoints + UTC->IST rollover
    expect(categorizeIndiaNaqi(40)).toBe('good');
    expect(categorizeIndiaNaqi(85)).toBe('satisfactory');
    expect(categorizeIndiaNaqi(165)).toBe('moderate');
    expect(categorizeIndiaNaqi(250)).toBe('poor');
    expect(categorizeIndiaNaqi(350)).toBe('very_poor');
    expect(categorizeIndiaNaqi(450)).toBe('severe');
    expect(categorizeIndiaNaqi(550)).toBe('unknown');

    // Unconfirmed metadata claiming US_EPA_AQI is NEVER treated as primary CPCB Indian NAQI
    const mislabeled = normalizeCpcbReading(
      {
        ...cpcbConfirmedPayload,
        metadata: { ...cpcbConfirmedPayload.metadata, indexScale: 'US_EPA_AQI' },
      },
      anandVihar
    );
    expect(mislabeled.available).toBe(false);
    expect(mislabeled.confirmedBySourceMetadata).toBe(false);
    expect(mislabeled.value).toBeNull();

    // CPCB wrong-city & invalid-units rejections
    const wrongCity = normalizeCpcbReading(
      { ...cpcbConfirmedPayload, city: 'Mumbai' },
      anandVihar
    );
    expect(wrongCity.available).toBe(false);

    const invalidUnits = normalizeCpcbReading(
      {
        ...cpcbConfirmedPayload,
        pollutantUnits: { pm2_5: 'ppb', pm10: 'µg/m³' },
      },
      anandVihar
    );
    expect(invalidUnits.available).toBe(false);

    // 2. US-only (default live Open-Meteo when CPCB unsupported): Indian AQI unavailable, US AQI separate
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { us_aqi: 'USAQI', pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: {
            us_aqi: 215,
            pm2_5: 132,
            pm10: 170,
            time: '2026-11-29T16:00',
          },
          hourly: {
            time: ['2026-11-29T16:00', '2026-11-29T17:00', '2026-11-29T18:00'],
            us_aqi: [215, 190, 180],
          },
        }),
      })
    );
    const usOnly = await getAqiStatus('anand-vihar', 'live');
    expect(usOnly.primaryIndexScale).toBe('UNAVAILABLE');
    expect(usOnly.indianAqi?.available).toBe(false);
    expect(usOnly.indianAqi?.value).toBeNull();
    expect(usOnly.usAqi?.available).toBe(true);
    expect(usOnly.usAqi?.value).toBe(215);
    expect(usOnly.usAqi?.scale).toBe('US_EPA_AQI');
    expect(usOnly.hasValidForecast).toBe(true);
    expect(usOnly.forecastTimestamp).toBeTruthy();
    expect(usOnly.forecastScaleLabel?.en).toContain('US EPA AQI');

    // 3. Both CPCB (primary) + US AQI (separate secondary with independent timestamps/scales)
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { us_aqi: 'USAQI', pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: {
            us_aqi: 212,
            pm2_5: 128,
            pm10: 165,
            time: '2026-11-29T17:00',
          },
        }),
      })
    );
    const both = await getAqiStatus('anand-vihar', 'live', {
      cpcbPayload: cpcbConfirmedPayload,
    });
    expect(both.primaryIndexScale).toBe('INDIA_CPCB_NAQI');
    expect(both.indianAqi?.available).toBe(true);
    expect(both.indianAqi?.confirmedBySourceMetadata).toBe(true);
    expect(both.indianAqi?.value).toBe(165);
    expect(both.indianAqi?.category).toBe('moderate'); // India NAQI
    expect(both.indianAqi?.rawObservedTimestamp).toBe('2026-11-29T18:45:00Z');
    expect(both.usAqi?.available).toBe(true);
    expect(both.usAqi?.value).toBe(212);
    expect(both.usAqi?.category).toBe('very_poor'); // US EPA scale
    expect(both.usAqi?.providerName).toBe('Open-Meteo Air Quality API');
    expect(both.indianAqi?.providerName).not.toBe(both.usAqi?.providerName);
    expect(both.indianAqi?.observedAt).not.toBe(both.usAqi?.observedAt);

    // 4. CPCB-only (Open-Meteo unavailable / outage)
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('Open-Meteo unreachable'))
    );
    const cpcbOnly = await getAqiStatus('anand-vihar', 'live', {
      cpcbPayload: cpcbConfirmedPayload,
    });
    expect(cpcbOnly.primaryIndexScale).toBe('INDIA_CPCB_NAQI');
    expect(cpcbOnly.indianAqi?.available).toBe(true);
    expect(cpcbOnly.indianAqi?.value).toBe(165);
    expect(cpcbOnly.usAqi?.available).toBe(false);
    expect(cpcbOnly.usAqi?.value).toBeNull();
    expect(cpcbOnly.hasValidForecast).toBe(false);

    // 5. Neither available (outage) -> never defaults to 0 / Good
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('All providers down'))
    );
    const neither = await getAqiStatus('anand-vihar', 'live');
    expect(neither.freshness).toBe('unavailable');
    expect(neither.aqi).toBeNull();
    expect(neither.indianAqi?.available).toBe(false);
    expect(neither.usAqi?.available).toBe(false);
    expect(neither.hasValidForecast).toBe(false);

    // 6. Partial-index states (missing pollutant OR pollutants-only without numeric AQI index)
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { pm2_5: 78.4, time: '2026-11-29T17:00' }, // us_aqi & pm10 missing!
        }),
      })
    );
    const partialPollutantOnly = await getAqiStatus('anand-vihar', 'live');
    expect(partialPollutantOnly.freshness).toBe('partial');
    expect(partialPollutantOnly.aqi).toBeNull(); // Missing index NEVER defaulted to 0
    expect(partialPollutantOnly.pm25).toBe(78.4);
    expect(partialPollutantOnly.pm10).toBeNull();
    expect(partialPollutantOnly.usAqi?.isPartial).toBe(true);
    expect(partialPollutantOnly.hasValidForecast).toBe(false);

    // 7. Stale forecast explicitly marked stale by upstream must be suppressed even when live reading exists
    resetAqiCacheForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 190, pm2_5: 90, pm10: 120, time: '2026-11-29T16:00' },
          hourly: {
            isStale: true,
            time: ['2026-11-29T17:00', '2026-11-29T18:00'],
            us_aqi: [120, 125],
          },
        }),
      })
    );
    const staleForecastSuppressed = await getAqiStatus('anand-vihar', 'live');
    expect(staleForecastSuppressed.freshness).toBe('live');
    expect(staleForecastSuppressed.hasValidForecast).toBe(false);
    expect(staleForecastSuppressed.forecastWindow).toBeUndefined();
  });

  it('partitions cache keys by provider, city, locality/station, index type, and data tier without cross-city contamination', async () => {
    resetAqiCacheForTest();
    expect(
      buildAqiCacheKey({
        provider: 'open-meteo',
        cityId: 'delhi',
        localityId: 'anand-vihar',
        indexType: 'us_aqi',
        dataType: 'live_current_forecast',
      })
    ).toBe('open-meteo:delhi:anand-vihar:us_aqi:live_current_forecast');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6469,
          longitude: 77.3164,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 240, pm2_5: 150, pm10: 200, time: '2026-11-29T16:00' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 28.6289,
          longitude: 77.2414,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 192, pm2_5: 110, pm10: 150, time: '2026-11-29T16:00' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          latitude: 19.076,
          longitude: 72.8777,
          current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
          current: { us_aqi: 114, pm2_5: 42, pm10: 66, time: '2026-11-29T16:00' },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const anand = await getAqiStatus('anand-vihar', 'live');
    const ito = await getAqiStatus('ito', 'live');
    const mumbai = await getAqiStatus('mumbai', 'live');

    expect(anand.aqi).toBe(240);
    expect(ito.aqi).toBe(192);
    expect(mumbai.aqi).toBe(114);

    // Commercial tier creates separate cache partition even for same locality
    process.env.AQI_PROVIDER_API_KEY = 'CANARY_KEY_PARTITION_CHECK';
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        latitude: 19.076,
        longitude: 72.8777,
        current_units: { pm2_5: 'μg/m³', pm10: 'μg/m³' },
        current: { us_aqi: 118, pm2_5: 45, pm10: 70, time: '2026-11-29T16:00' },
      }),
    });
    const mumbaiCommercial = await getAqiStatus('mumbai', 'live');
    expect(mumbaiCommercial.aqi).toBe(118);

    const keys = getAqiCacheKeysForTest();
    expect(keys).toEqual(
      expect.arrayContaining([
        'open-meteo:delhi:anand-vihar:us_aqi:live_current_forecast',
        'open-meteo:delhi:ito:us_aqi:live_current_forecast',
        'open-meteo:mumbai:mumbai:us_aqi:live_current_forecast',
        'open-meteo:mumbai:mumbai:us_aqi:commercial_live_forecast',
      ])
    );

    // Switching back to non-commercial tier serves Anand Vihar cached value (240), never Mumbai's
    delete process.env.AQI_PROVIDER_API_KEY;
    const cachedAnand = await getAqiStatus('anand-vihar', 'live');
    expect(cachedAnand.aqi).toBe(240);
    expect(cachedAnand.cityId).toBe('delhi');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('sanitizes unsafe metadata sourceUrl schemes and activates 429 cooldown without unlimited retries', async () => {
    const loc = getLocalityById('anand-vihar');
    const cpcbUnsafeUrl = normalizeCpcbReading(
      {
        metadata: {
          indexScale: 'INDIA_CPCB_NAQI',
          sourceUrl: 'javascript:alert(1)',
        },
        observedAt: '2026-11-29T16:00',
        aqi: 210,
        pm2_5: 90,
        pm10: 140,
        pollutantsCount: 3,
      },
      loc
    );
    expect(cpcbUnsafeUrl.available).toBe(true);
    expect(cpcbUnsafeUrl.sourceUrl).toBe(
      'https://airquality.cpcb.gov.in/AQI_India/'
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: { get: () => '30' },
    });
    vi.stubGlobal('fetch', fetchMock);

    const firstOutage = await getAqiStatus('ito', 'live');
    expect(firstOutage.freshness).toBe('unavailable');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Second call during active 429 cooldown skips network fetch instead of retrying blindly
    const secondDuringCooldown = await getAqiStatus('ito', 'live');
    expect(secondDuringCooldown.freshness).toBe('unavailable');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
