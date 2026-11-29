import { NextRequest, NextResponse } from 'next/server';
import { getAqiStatus } from '@/lib/aqi';
import { isSupportedLocalityId } from '@/data/localities';
import { ACTION_CATALOGUE } from '@/data/actions';
import { buildDailyPlan } from '@/lib/rules';
import {
  answerBoundedAsk,
  resolveEarlyAssistantResponse,
} from '@/lib/assistant';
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
  AssistantAskRequest,
  BudgetPreference,
  CommuteMode,
  DataMode,
  Language,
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
    `assistant-ask:${clientIp}`,
    Math.max(1, Math.floor(cfg.apiRateLimitPerWindow / 2)),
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
    const body = await readBoundedJsonBody<Partial<AssistantAskRequest>>(
      request
    );

    if (
      !body ||
      typeof body.question !== 'string' ||
      typeof body.localityId !== 'string' ||
      !isSupportedLocalityId(body.localityId)
    ) {
      return NextResponse.json(
        {
          error: 'INVALID_INPUT',
          message: 'Valid localityId and question are required.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const lang: Language = body.language === 'hi' ? 'hi' : 'en';
    const rawIds = Array.isArray(body.currentActionIds)
      ? body.currentActionIds
      : [];
    const catalogueIds = new Set(ACTION_CATALOGUE.map((a) => a.id));
    if (
      rawIds.some((id) => typeof id !== 'string' || !catalogueIds.has(id))
    ) {
      return NextResponse.json(
        {
          error: 'INVALID_INPUT',
          message: 'Requested action ID is not in the authorized daily plan.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    // Short-circuit greetings, empty prompts, injections, medical boundaries, and explicit
    // off-topic queries BEFORE fetching Open-Meteo or running daily-plan resolution.
    const earlyResponse = resolveEarlyAssistantResponse(body.question, lang);
    if (earlyResponse) {
      return NextResponse.json(earlyResponse, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const profileId: ProfileId = VALID_PROFILES.includes(body.profile as ProfileId)
      ? (body.profile as ProfileId)
      : 'general';

    const mode: DataMode = VALID_MODES.includes(body.dataMode as DataMode)
      ? (body.dataMode as DataMode)
      : 'live';

    const rawPrefs = body.preferences ?? {};
    const commuteMode: CommuteMode = VALID_COMMUTE_MODES.includes(
      rawPrefs.commuteMode as CommuteMode
    )
      ? (rawPrefs.commuteMode as CommuteMode)
      : 'none';
    const rawDist = rawPrefs.commuteDistanceKm;
    const commuteDistanceKm =
      typeof rawDist === 'number' &&
      Number.isFinite(rawDist) &&
      rawDist >= 1 &&
      rawDist <= 200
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

    // Server resolves validated AQI status and authorizes currentActionIds
    // against the server-generated plan. Profile is NOT sent to the model.
    const status = await getAqiStatus(body.localityId, mode);
    const serverPlan = buildDailyPlan(status, prefs);
    const allowedActionIds = new Set(serverPlan.map((a) => a.id));

    const hasUnknownActionId = rawIds.some(
      (id) => typeof id !== 'string' || !allowedActionIds.has(id)
    );
    if (hasUnknownActionId) {
      return NextResponse.json(
        {
          error: 'INVALID_INPUT',
          message: 'Requested action ID is not in the authorized daily plan.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const requestedIds = rawIds.filter(
      (id): id is string => typeof id === 'string' && allowedActionIds.has(id)
    );

    const authorizedActions =
      requestedIds.length > 0
        ? serverPlan.filter((a) => requestedIds.includes(a.id))
        : serverPlan;

    const sanitizedActions = authorizedActions.map((a) => ({
      id: a.id,
      title: a.title[lang],
      summary: a.summary[lang],
      reason: a.reason[lang],
      impactType: a.impactType,
      assumptions: a.assumptions[lang],
      limitations: a.limitations[lang],
      sourceBasis: a.sourceBasis[lang],
      sourceIds: a.sourceIds,
    }));

    // Do NOT log raw user questions (privacy boundary)
    const response = await answerBoundedAsk({
      question: body.question,
      language: lang,
      aqiStatus: status,
      approvedActions: sanitizedActions,
    });

    return NextResponse.json(response, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    if (err instanceof UnsupportedMediaTypeError) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'Content-Type must be application/json.' },
        { status: 415, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    if (err instanceof PayloadTooLargeError) {
      return NextResponse.json(
        { error: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' },
        { status: 413, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'Malformed JSON body.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json(
      {
        error: 'ASSISTANT_UNAVAILABLE',
        message: 'Unable to process assistant request.',
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
