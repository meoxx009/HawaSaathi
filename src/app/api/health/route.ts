import { NextRequest, NextResponse } from 'next/server';
import { getSafeConfigStatus, getServerConfig } from '@/lib/env';
import { checkRateLimit } from '@/lib/rateLimit';
import { getClientIp } from '@/lib/requestValidation';

/**
 * Safe boolean integration/configuration status check.
 * Never returns secrets, raw env values, credentialed URLs, or stack traces.
 */
export async function GET(request: NextRequest) {
  const cfg = getServerConfig();
  const clientIp = getClientIp(request);
  const rl = checkRateLimit(`health:${clientIp}`, cfg.apiRateLimitPerWindow, 60_000);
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

  return NextResponse.json(getSafeConfigStatus(), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
