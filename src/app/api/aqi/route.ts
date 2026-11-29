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
  const rl = checkRateLimit(`aqi:${clientIp}`, cfg.apiRateLimitPerWindow, 60_000);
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
  const localityId =
    searchParams.get('localityId') ?? searchParams.get('locality') ?? 'anand-vihar';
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
  return NextResponse.json(status, {
    headers: {
      'Cache-Control': 'no-store',
    },
  });
}
