import { NextRequest, NextResponse } from 'next/server';
import { getAqiStatus } from '@/lib/aqi';
import { isSupportedLocalityId } from '@/data/localities';
import { checkRateLimit } from '@/lib/rateLimit';
import { getServerConfig } from '@/lib/env';
import { getClientIp } from '@/lib/requestValidation';
import { DataMode } from '@/types/hawasaathi';

const VALID_MODES: DataMode[] = [
  'live',
  'sample_severe',
  'sample_moderate',
  'stale',
  'unavailable',
];

export async function GET(request: NextRequest) {
  const cfg = getServerConfig();
  const clientIp = getClientIp(request);
  const rl = checkRateLimit(
    `air-status:${clientIp}`,
    cfg.apiRateLimitPerWindow,
    60_000
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'RATE_LIMITED', message: 'Too many requests.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rl.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const localityId = searchParams.get('localityId') ?? searchParams.get('locality') ?? 'anand-vihar';
  const rawMode = searchParams.get('mode') ?? 'live';

  if (!isSupportedLocalityId(localityId)) {
    return NextResponse.json(
      {
        error: 'LOCALITY_UNSUPPORTED',
        message: 'Requested city or locality is not in the verified supported coverage list.',
      },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const mode: DataMode = VALID_MODES.includes(rawMode as DataMode)
    ? (rawMode as DataMode)
    : 'live';

  const status = await getAqiStatus(localityId, mode);
  const responseCheckedAt = new Date().toISOString();

  return NextResponse.json(
    {
      ...status,
      // Normalized Architecture Spec fields — never overwrite null observedAt with fetch time
      observedAt: status.observedAt,
      fetchedAt: status.fetchedAt ?? responseCheckedAt,
      sourceName: status.providerName,
      sourceUrl: status.sourceUrl,
      attribution: status.attribution,
      cacheAgeSeconds: status.cacheAgeSeconds ?? 0,
      pollutantIndex: status.aqi ?? undefined,
      indexLabel: status.scaleLabel.en,
      primaryIndexScale: status.primaryIndexScale ?? 'UNAVAILABLE',
      pollutantBreakdown:
        status.indianAqi?.available && status.indianAqi.pollutants.length > 0
          ? status.indianAqi.pollutants
          : status.usAqi?.available && status.usAqi.pollutants.length > 0
            ? status.usAqi.pollutants
            : [
                ...(status.pm25 !== null
                  ? [{ pollutant: 'PM2.5', value: status.pm25, unit: 'µg/m³' }]
                  : []),
                ...(status.pm10 !== null
                  ? [{ pollutant: 'PM10', value: status.pm10, unit: 'µg/m³' }]
                  : []),
              ],
      dataMode:
        status.freshness === 'sample'
          ? 'sample'
          : status.freshness === 'unavailable'
            ? 'unavailable'
            : 'live',
      normalizedFreshness:
        status.freshness === 'live' || status.freshness === 'sample'
          ? 'current'
          : status.freshness,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
