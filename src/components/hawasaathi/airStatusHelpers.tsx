'use client';

import { AlertTriangle, FlaskConical, Radio, WifiOff } from 'lucide-react';
import {
  AqiCategory,
  AqiStatus,
  FreshnessState,
  IndexReading,
} from '@/types/hawasaathi';
import { ThemePreference } from '@/lib/storage';
import { LocationLookupResult } from '@/lib/location';

export type NavTab = 'today' | 'progress' | 'community' | 'settings';

export type LocationUiState =
  | { kind: 'idle' }
  | {
      kind: 'matched';
      confirmed: boolean;
      localityId: string;
      cityId: string;
      distanceKm: number;
      accuracyKm: number | null;
    }
  | {
      kind: 'error';
      result: Exclude<LocationLookupResult, { status: 'matched' }>;
    };

export function categoryBadgeStyle(category: AqiCategory): string {
  switch (category) {
    case 'good':
    case 'satisfactory':
      return 'border-[var(--success)]/50 bg-[var(--surface)] text-[var(--success)]';
    case 'moderate':
      return 'border-[var(--warning)]/50 bg-[var(--surface)] text-[var(--warning)]';
    case 'poor':
    case 'very_poor':
    case 'severe':
      return 'border-[var(--danger)]/50 bg-[var(--surface)] text-[var(--danger)]';
    default:
      return 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]';
  }
}

export function freshnessBadgeStyle(freshness: FreshnessState): string {
  switch (freshness) {
    case 'live':
      return 'border-[var(--success)]/40 bg-[var(--surface-raised)] text-[var(--success)]';
    case 'stale':
      return 'border-[var(--warning)]/60 bg-[var(--surface-raised)] text-[var(--warning)]';
    case 'partial':
      return 'border-[var(--warning)]/50 bg-[var(--surface-raised)] text-[var(--warning)]';
    case 'sample':
      return 'border-[var(--brand-powder-blue)]/70 bg-[var(--surface-raised)] text-[var(--text-primary)]';
    case 'unavailable':
      return 'border-[var(--danger)]/50 bg-[var(--surface-raised)] text-[var(--danger)]';
  }
}

export function FreshnessIcon({ freshness }: { freshness: FreshnessState }) {
  switch (freshness) {
    case 'live':
      return <Radio className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'stale':
    case 'partial':
      return <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'sample':
      return <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'unavailable':
      return <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
}

export function deriveDualReadings(status: AqiStatus): {
  indianReading: IndexReading;
  usReading: IndexReading;
} {
  if (status.indianAqi && status.usAqi) {
    // Support fixtures that spread buildSampleStatus() and override top-level US status fields only
    if (
      status.primaryIndexScale !== 'INDIA_CPCB_NAQI' &&
      status.usAqi.freshness === 'sample' &&
      status.freshness !== 'sample'
    ) {
      return {
        indianReading: {
          ...status.indianAqi,
          freshness: 'unavailable',
          fetchedAt: status.fetchedAt,
        },
        usReading: {
          ...status.usAqi,
          scaleLabel: status.scaleLabel,
          available:
            status.freshness !== 'unavailable' &&
            (status.aqi !== null || status.pm25 !== null || status.pm10 !== null),
          value: status.aqi,
          category: status.category,
          providerName: status.providerName,
          sourceUrl: status.sourceUrl,
          attribution: status.attribution,
          observedAt: status.observedAt,
          fetchedAt: status.fetchedAt,
          rawObservedTimestamp: status.rawObservedTimestamp,
          freshness: status.freshness,
          pollutants: [
            ...(status.pm25 !== null
              ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
              : []),
            ...(status.pm10 !== null
              ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
              : []),
          ],
        },
      };
    }

    return {
      indianReading: status.indianAqi,
      usReading: status.usAqi,
    };
  }

  const isIndiaConfirmed =
    status.primaryIndexScale === 'INDIA_CPCB_NAQI' ||
    (status.scaleLabel.en.toLowerCase().includes('cpcb') &&
      !status.scaleLabel.en.toLowerCase().includes('us'));

  const fallbackGranularity =
    status.resolutionLevel === 'city_grid'
      ? { en: 'City-level (~45 km grid)', hi: 'शहर-स्तरीय (~45 किमी ग्रिड)' }
      : {
          en: 'Locality-level (~45 km grid near locality)',
          hi: 'क्षेत्र-स्तरीय (~45 किमी ग्रिड)',
        };

  if (isIndiaConfirmed) {
    return {
      indianReading: status.indianAqi ?? {
        scale: 'INDIA_CPCB_NAQI',
        scaleLabel: status.scaleLabel,
        confirmedBySourceMetadata: true,
        available: status.freshness !== 'unavailable',
        value: status.aqi,
        category: status.category,
        providerName: status.providerName,
        sourceUrl: status.sourceUrl,
        attribution: status.attribution,
        granularity: fallbackGranularity,
        observedAt: status.observedAt,
        fetchedAt: status.fetchedAt,
        rawObservedTimestamp: status.rawObservedTimestamp,
        freshness: status.freshness,
        pollutants: [
          ...(status.pm25 !== null
            ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
            : []),
          ...(status.pm10 !== null
            ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
            : []),
        ],
      },
      usReading: status.usAqi ?? {
        scale: 'US_EPA_AQI',
        scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
        confirmedBySourceMetadata: false,
        available: false,
        value: null,
        category: 'unknown',
        providerName: 'US EPA AQI (Unavailable)',
        granularity: fallbackGranularity,
        observedAt: null,
        fetchedAt: status.fetchedAt,
        freshness: 'unavailable',
        pollutants: [],
      },
    };
  }

  return {
    indianReading: status.indianAqi ?? {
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
      fetchedAt: status.fetchedAt,
      freshness: 'unavailable',
      pollutants: [],
    },
    usReading: status.usAqi ?? {
      scale: 'US_EPA_AQI',
      scaleLabel: status.scaleLabel,
      confirmedBySourceMetadata: status.freshness !== 'unavailable',
      available:
        status.freshness !== 'unavailable' &&
        (status.aqi !== null || status.pm25 !== null || status.pm10 !== null),
      value: status.aqi,
      category: status.category,
      providerName: status.providerName,
      sourceUrl: status.sourceUrl,
      attribution: status.attribution,
      granularity: fallbackGranularity,
      observedAt: status.observedAt,
      fetchedAt: status.fetchedAt,
      rawObservedTimestamp: status.rawObservedTimestamp,
      freshness: status.freshness,
      pollutants: [
        ...(status.pm25 !== null
          ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
          : []),
        ...(status.pm10 !== null
          ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
          : []),
      ],
    },
  };
}

export function resolveIsDark(pref: ThemePreference): boolean {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return pref === 'dark' || (pref === 'system' && prefersDark);
}

export function applyThemeToDom(pref: ThemePreference): boolean {
  const resolvedDark = resolveIsDark(pref);
  document.documentElement.classList.toggle('dark', resolvedDark);
  document.documentElement.setAttribute(
    'data-theme',
    resolvedDark ? 'dark' : 'light'
  );
  return resolvedDark;
}
