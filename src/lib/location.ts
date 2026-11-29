import {
  SUPPORTED_LOCATIONS,
  getCityForLocalityId,
} from '@/data/localities';
import { ResolutionLevel } from '@/types/hawasaathi';

export const MAX_LOCATION_ACCURACY_METERS = 50_000;
export const MAX_MATCH_DISTANCE_KM = 60;
export const GEOLOCATION_TIMEOUT_MS = 10_000;
export const GEOLOCATION_MAX_AGE_MS = 60_000;

export interface TransientCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
}

export type LocationErrorCode =
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unsupported'
  | 'inaccurate'
  | 'no_nearby_city';

export type LocationLookupResult =
  | {
      status: 'matched';
      localityId: string;
      cityId: string;
      resolutionLevel: ResolutionLevel;
      distanceKm: number;
      accuracyKm: number | null;
    }
  | {
      status: 'no_nearby_city';
      closestCityId: string;
      distanceKm: number;
    }
  | {
      status: 'inaccurate';
      accuracyKm: number | null;
    }
  | {
      status: 'permission_denied' | 'position_unavailable' | 'timeout' | 'unsupported';
    };

export interface GeolocationLike {
  getCurrentPosition: (
    successCallback: (position: {
      coords: {
        latitude: number;
        longitude: number;
        accuracy?: number;
      };
    }) => void,
    errorCallback?: (error: { code: number }) => void,
    options?: PositionOptions
  ) => void;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Resolves transient in-memory coordinates to the nearest verified supported
 * city or locality, discarding raw coordinates from the returned value.
 */
export function resolveNearestSupportedLocation(
  coords: TransientCoordinates
): LocationLookupResult {
  const { latitude, longitude, accuracy } = coords;

  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return { status: 'inaccurate', accuracyKm: null };
  }

  if (accuracy !== undefined && accuracy !== null) {
    if (
      typeof accuracy !== 'number' ||
      !Number.isFinite(accuracy) ||
      accuracy < 0 ||
      accuracy > MAX_LOCATION_ACCURACY_METERS
    ) {
      const accuracyKm =
        typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy > 0
          ? Math.round((accuracy / 1000) * 10) / 10
          : null;
      return { status: 'inaccurate', accuracyKm };
    }
  }

  let closest = SUPPORTED_LOCATIONS[0];
  let closestDistKm = Number.POSITIVE_INFINITY;

  for (const loc of SUPPORTED_LOCATIONS) {
    const distKm = haversineDistanceKm(latitude, longitude, loc.lat, loc.lon);
    if (distKm < closestDistKm) {
      closestDistKm = distKm;
      closest = loc;
    }
  }

  const city = getCityForLocalityId(closest.id);

  if (closestDistKm > MAX_MATCH_DISTANCE_KM) {
    return {
      status: 'no_nearby_city',
      closestCityId: city.id,
      distanceKm: Math.round(closestDistKm),
    };
  }

  const accuracyKm =
    typeof accuracy === 'number' && Number.isFinite(accuracy) && accuracy > 0
      ? Math.round((accuracy / 1000) * 10) / 10
      : null;

  return {
    status: 'matched',
    localityId: closest.id,
    cityId: city.id,
    resolutionLevel: closest.resolutionLevel ?? city.resolutionLevel,
    distanceKm: Math.round(closestDistKm * 10) / 10,
    accuracyKm,
  };
}

/**
 * Performs a one-time browser geolocation lookup (`getCurrentPosition` only;
 * never `watchPosition`) and returns only the coarse city/locality match.
 */
export function requestOneTimeBrowserLocation(
  geolocationOverride?: GeolocationLike | null
): Promise<LocationLookupResult> {
  const geo =
    geolocationOverride !== undefined
      ? geolocationOverride
      : typeof navigator !== 'undefined'
        ? (navigator.geolocation as GeolocationLike | undefined)
        : undefined;

  if (!geo || typeof geo.getCurrentPosition !== 'function') {
    return Promise.resolve({ status: 'unsupported' });
  }

  return new Promise((resolve) => {
    geo.getCurrentPosition(
      (position) => {
        const result = resolveNearestSupportedLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
        resolve(result);
      },
      (error) => {
        if (error?.code === 1) {
          resolve({ status: 'permission_denied' });
        } else if (error?.code === 3) {
          resolve({ status: 'timeout' });
        } else {
          resolve({ status: 'position_unavailable' });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: GEOLOCATION_MAX_AGE_MS,
      }
    );
  });
}
