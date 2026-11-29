import { describe, it, expect, vi } from 'vitest';
import {
  GEOLOCATION_MAX_AGE_MS,
  GEOLOCATION_TIMEOUT_MS,
  MAX_LOCATION_ACCURACY_METERS,
  MAX_MATCH_DISTANCE_KM,
  requestOneTimeBrowserLocation,
  resolveNearestSupportedLocation,
  type GeolocationLike,
} from '@/lib/location';
import {
  DELHI_NCR_LOCALITIES,
  VERIFIED_CITIES,
  getLocalitiesForCity,
  getLocalityById,
  isSupportedLocalityId,
} from '@/data/localities';

describe('transient GPS location resolution (privacy & boundaries)', () => {
  it('resolves Mumbai coordinates transiently to city_grid and discards raw coordinates', () => {
    const result = resolveNearestSupportedLocation({
      latitude: 19.091234,
      longitude: 72.885678,
      accuracy: 400,
    });

    expect(result.status).toBe('matched');
    if (result.status === 'matched') {
      expect(result.cityId).toBe('mumbai');
      expect(result.localityId).toBe('mumbai');
      expect(result.resolutionLevel).toBe('city_grid');
      expect(result.distanceKm).toBeGreaterThanOrEqual(0);
      expect(result.distanceKm).toBeLessThan(5);
    }

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('19.091234');
    expect(serialized).not.toContain('72.885678');
    expect(serialized).not.toContain('latitude');
    expect(serialized).not.toContain('longitude');
  });

  it('resolves South Delhi coordinates to the closest Delhi NCR locality (locality_grid)', () => {
    const result = resolveNearestSupportedLocation({
      latitude: 28.567,
      longitude: 77.177,
      accuracy: 150,
    });

    expect(result.status).toBe('matched');
    if (result.status === 'matched') {
      expect(result.cityId).toBe('delhi');
      expect(result.localityId).toBe('rk-puram');
      expect(result.resolutionLevel).toBe('locality_grid');
    }
  });

  it('rejects overly coarse or invalid accuracy as inaccurate', () => {
    const tooWide = resolveNearestSupportedLocation({
      latitude: 19.076,
      longitude: 72.8777,
      accuracy: MAX_LOCATION_ACCURACY_METERS + 25_000,
    });
    expect(tooWide).toEqual({
      status: 'inaccurate',
      accuracyKm: 75,
    });

    const invalidCoords = resolveNearestSupportedLocation({
      latitude: 120,
      longitude: 77.2,
      accuracy: 50,
    });
    expect(invalidCoords.status).toBe('inaccurate');
  });

  it('returns no_nearby_city without coordinates when user is outside MAX_MATCH_DISTANCE_KM', () => {
    // Pune (~118 km from Mumbai)
    const puneResult = resolveNearestSupportedLocation({
      latitude: 18.5204,
      longitude: 73.8567,
      accuracy: 100,
    });

    expect(puneResult.status).toBe('no_nearby_city');
    if (puneResult.status === 'no_nearby_city') {
      expect(puneResult.closestCityId).toBe('mumbai');
      expect(puneResult.distanceKm).toBeGreaterThan(MAX_MATCH_DISTANCE_KM);
    }
    expect(JSON.stringify(puneResult)).not.toContain('18.5204');
    expect(JSON.stringify(puneResult)).not.toContain('73.8567');
  });

  it('uses one-time getCurrentPosition only (no watchPosition) and maps permission_denied, position_unavailable, timeout, and unsupported', async () => {
    const unsupported = await requestOneTimeBrowserLocation(null);
    expect(unsupported).toEqual({ status: 'unsupported' });

    const watchPosition = vi.fn();
    const deniedGeo = {
      watchPosition,
      getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 1 })),
    } as GeolocationLike & { watchPosition: typeof watchPosition };

    const denied = await requestOneTimeBrowserLocation(deniedGeo);
    expect(denied).toEqual({ status: 'permission_denied' });
    expect(deniedGeo.getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(deniedGeo.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: GEOLOCATION_MAX_AGE_MS,
      }
    );
    expect(watchPosition).not.toHaveBeenCalled();

    const unavailableGeo: GeolocationLike = {
      getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 2 })),
    };
    expect(await requestOneTimeBrowserLocation(unavailableGeo)).toEqual({
      status: 'position_unavailable',
    });

    const timeoutGeo: GeolocationLike = {
      getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 3 })),
    };
    expect(await requestOneTimeBrowserLocation(timeoutGeo)).toEqual({
      status: 'timeout',
    });

    const grantedGeo: GeolocationLike = {
      getCurrentPosition: vi.fn((ok) =>
        ok({
          coords: { latitude: 12.9716, longitude: 77.5946, accuracy: 2500 },
        })
      ),
    };
    const matched = await requestOneTimeBrowserLocation(grantedGeo);
    expect(matched).toEqual({
      status: 'matched',
      localityId: 'bengaluru',
      cityId: 'bengaluru',
      resolutionLevel: 'city_grid',
      distanceKm: 0,
      accuracyKm: 2.5,
    });
  });

  it('covers all 10 verified cities, 8 Delhi NCR localities, station-vs-city resolution, unsupported IDs, and emits zero console logs', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(VERIFIED_CITIES).toHaveLength(10);
      expect(DELHI_NCR_LOCALITIES).toHaveLength(8);

      for (const city of VERIFIED_CITIES) {
        expect(isSupportedLocalityId(city.defaultLocalityId)).toBe(true);
        const defaultLoc = getLocalityById(city.defaultLocalityId);
        expect(defaultLoc.id).toBe(city.defaultLocalityId);
        const locs = getLocalitiesForCity(city.id);

        if (city.id === 'delhi') {
          expect(city.resolutionLevel).toBe('locality_grid');
          expect(city.hasLocalities).toBe(true);
          expect(locs).toHaveLength(8);
          for (const dLoc of DELHI_NCR_LOCALITIES) {
            expect(isSupportedLocalityId(dLoc.id)).toBe(true);
          }
        } else {
          expect(city.resolutionLevel).toBe('city_grid');
          expect(city.hasLocalities).toBe(false);
          expect(locs).toHaveLength(0);
          expect(defaultLoc.resolutionLevel).toBe('city_grid');
        }

        const resolved = await requestOneTimeBrowserLocation({
          getCurrentPosition: (ok) =>
            ok({ coords: { latitude: city.lat, longitude: city.lon, accuracy: 500 } }),
        });
        expect(resolved.status).toBe('matched');
        if (resolved.status === 'matched') {
          expect(resolved.cityId).toBe(city.id);
        }
      }

      expect(isSupportedLocalityId('pune')).toBe(false);
      expect(isSupportedLocalityId('surat')).toBe(false);
      expect(isSupportedLocalityId('')).toBe(false);

      expect(logSpy).not.toHaveBeenCalled();
      expect(infoSpy).not.toHaveBeenCalled();
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      infoSpy.mockRestore();
      warnSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });
});
