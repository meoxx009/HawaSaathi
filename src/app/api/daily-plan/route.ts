import { NextRequest, NextResponse } from 'next/server';
import { getAqiStatus } from '@/lib/aqi';
import { isSupportedLocalityId } from '@/data/localities';
import { buildDailyPlan, calculateTravelEmissions } from '@/lib/rules';
import { checkRateLimit } from '@/lib/rateLimit';
import { getServerConfig } from '@/lib/env';
import {
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  getClientIp,
  isSameOriginRequest,
  readBoundedJsonBody,
} from '@/lib/requestValidation';
import {
  BudgetPreference,
  CommuteMode,
  DailyPlanApiRequest,
  DataMode,
  ProfileId,
  ScheduleConstraint,
  UserPreferences,
} from '@/types/hawasaathi';

const VALID_PROFILES: ProfileId[] = [
  'general',
  'commuter',
  'family_child',
  'senior',
  'respiratory_sensitive',
];

const VALID_COMMUTE_MODES: CommuteMode[] = [
  'none',
  'car_petrol',
  'car_diesel',
  'two_wheeler',
  'bus',
  'metro',
  'walk_cycle',
];

const VALID_SCHEDULES: ScheduleConstraint[] = [
  'flexible',
  'morning_rush',
  'evening_rush',
  'midday',
];

const VALID_BUDGETS: BudgetPreference[] = ['low_cost', 'standard'];

const VALID_MODES: DataMode[] = [
  'live',
  'sample_severe',
  'sample_moderate',
  'stale',
  'unavailable',
];

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'Cross-origin requests are not permitted.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const cfg = getServerConfig();
  const clientIp = getClientIp(request);
  const rl = checkRateLimit(
    `daily-plan:${clientIp}`,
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

  try {
    const body = await readBoundedJsonBody<Partial<DailyPlanApiRequest>>(
      request
    );
    const localityId = body?.localityId;

    if (!localityId || typeof localityId !== 'string' || !isSupportedLocalityId(localityId)) {
      return NextResponse.json(
        {
          error: 'LOCALITY_UNSUPPORTED',
          message: 'Unsupported or missing supported city/localityId.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const profileId: ProfileId = VALID_PROFILES.includes(body.profile as ProfileId)
      ? (body.profile as ProfileId)
      : 'general';

    const rawPrefs = body.preferences ?? {};
    const commuteMode: CommuteMode = VALID_COMMUTE_MODES.includes(
      rawPrefs.commuteMode as CommuteMode
    )
      ? (rawPrefs.commuteMode as CommuteMode)
      : 'none';

    const rawDist = rawPrefs.commuteDistanceKm;
    const commuteDistanceKm =
      typeof rawDist === 'number' && !Number.isNaN(rawDist) && rawDist > 0 && rawDist <= 200
        ? rawDist
        : null;

    const schedule: ScheduleConstraint = VALID_SCHEDULES.includes(
      rawPrefs.schedule as ScheduleConstraint
    )
      ? (rawPrefs.schedule as ScheduleConstraint)
      : 'flexible';

    const budget: BudgetPreference = VALID_BUDGETS.includes(
      rawPrefs.budget as BudgetPreference
    )
      ? (rawPrefs.budget as BudgetPreference)
      : 'low_cost';

    const prefs: UserPreferences = {
      profileId,
      commuteMode,
      commuteDistanceKm,
      schedule,
      budget,
      hasHouseholdChildren: Boolean(rawPrefs.hasHouseholdChildren),
    };

    const mode: DataMode = VALID_MODES.includes(body.dataMode as DataMode)
      ? (body.dataMode as DataMode)
      : 'live';

    // Server always resolves validated status; never trusts client-supplied AQI values.
    const status = await getAqiStatus(localityId, mode);
    const actions = buildDailyPlan(status, prefs);
    const emissions = calculateTravelEmissions(
      prefs.commuteMode,
      prefs.commuteDistanceKm
    );

    return NextResponse.json(
      {
        status,
        actions,
        emissions,
        personalizationMode: status.freshness === 'sample' ? 'sample' : 'rules',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    if (err instanceof UnsupportedMediaTypeError) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'Content-Type must be application/json.' },
        { status: 415 }
      );
    }
    if (err instanceof PayloadTooLargeError) {
      return NextResponse.json(
        { error: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' },
        { status: 413 }
      );
    }
    return NextResponse.json(
      {
        error: 'INVALID_INPUT',
        message: 'Invalid daily-plan request payload.',
      },
      { status: 400 }
    );
  }
}
