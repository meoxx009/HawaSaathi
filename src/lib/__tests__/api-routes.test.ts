import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getAirStatus } from '@/app/api/air-status/route';
import { GET as getLegacyAqi } from '@/app/api/aqi/route';
import { POST as postDailyPlan } from '@/app/api/daily-plan/route';
import { POST as postAssistantAsk } from '@/app/api/assistant/ask/route';
import { POST as postLegacyAssistant } from '@/app/api/assistant/route';
import { validateStructuredModelOutput } from '@/lib/assistant';
import { checkRateLimit, resetRateLimitsForTest } from '@/lib/rateLimit';
import nextConfig from '../../../next.config';

describe('API route integration & security contracts', () => {
  beforeEach(() => {
    resetRateLimitsForTest();
  });
  it('GET /api/air-status returns 400 LOCALITY_UNSUPPORTED for unknown locality', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/air-status?localityId=unknown-city'
    );
    const res = await getAirStatus(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('LOCALITY_UNSUPPORTED');
  });

  it('GET /api/air-status returns normalized AirQualityStatus in sample mode', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/air-status?localityId=anand-vihar&mode=sample_severe'
    );
    const res = await getAirStatus(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.dataMode).toBe('sample');
    expect(body.pollutantIndex).toBe(342);
    expect(body.sourceName).toContain('Sample');
  });

  it('POST /api/daily-plan ignores client-supplied AQI and uses server status', async () => {
    const req = new NextRequest('http://localhost:3000/api/daily-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localityId: 'ito',
        profile: 'commuter',
        dataMode: 'sample_severe',
        // Attempted client-side AQI spoofing must be ignored
        aqi: 12,
        preferences: {
          commuteMode: 'car_petrol',
          commuteDistanceKm: 10,
        },
      }),
    });
    const res = await postDailyPlan(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status.aqi).toBe(342);
    expect(body.personalizationMode).toBe('sample');
    expect(body.emissions.available).toBe(true);
    expect(body.emissions.estimatedSavedCo2Kg).toBe(3.26);
  });

  it('POST /api/assistant/ask enforces medical boundary and server plan authorization', async () => {
    const req = new NextRequest('http://localhost:3000/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'respiratory_sensitive',
        language: 'en',
        question: 'What inhaler dosage should I take?',
        currentActionIds: ['reduce-indoor-smoke-sources'],
        dataMode: 'sample_severe',
      }),
    });
    const res = await postAssistantAsk(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.category).toBe('medical-boundary');
    expect(body.actionIds).toEqual([]);
  });

  it('POST /api/assistant/ask rejects unknown action IDs outside server plan (SEC-004)', async () => {
    const req = new NextRequest('http://localhost:3000/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        language: 'en',
        question: 'Why is this action suggested?',
        currentActionIds: ['invented-action-id'],
        dataMode: 'sample_severe',
      }),
    });
    const res = await postAssistantAsk(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('INVALID_INPUT');
  });

  it('rejects non-JSON Content-Type with 415 INVALID_INPUT (API-008)', async () => {
    const req = new NextRequest('http://localhost:3000/api/daily-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'localityId=anand-vihar',
    });
    const res = await postDailyPlan(req);
    expect(res.status).toBe(415);
    const body = await res.json();
    expect(body.error).toBe('INVALID_INPUT');
  });

  it('validateStructuredModelOutput enforces strict schema, exact keys, allowlists, and rejects HTML/links', () => {
    const allowedActions = new Set(['reduce-indoor-smoke-sources']);
    const allowedSources = new Set(['aqi-source-current']);

    const valid = validateStructuredModelOutput(
      JSON.stringify({
        category: 'answered',
        answer: 'Pause indoor smoke sources to reduce indoor particulates.',
        actionIds: ['reduce-indoor-smoke-sources'],
        sourceIds: ['aqi-source-current'],
        limitationIds: ['indoor-unmeasured-without-sensor'],
      }),
      allowedActions,
      allowedSources
    );
    expect(valid).not.toBeNull();
    expect(valid?.actionIds).toEqual(['reduce-indoor-smoke-sources']);
    expect(valid?.sourceIds).toEqual(['aqi-source-current']);
    expect(valid?.limitationIds).toEqual(['indoor-unmeasured-without-sensor']);

    // Unknown IDs or extra fields must be rejected (returns null -> triggers fallback)
    const rejectedUnknownId = validateStructuredModelOutput(
      JSON.stringify({
        category: 'answered',
        answer: 'Pause indoor smoke sources.',
        actionIds: ['reduce-indoor-smoke-sources', 'rogue-action'],
        sourceIds: ['aqi-source-current'],
        limitationIds: ['indoor-unmeasured-without-sensor'],
      }),
      allowedActions,
      allowedSources
    );
    expect(rejectedUnknownId).toBeNull();

    const rejectedExtraField = validateStructuredModelOutput(
      JSON.stringify({
        category: 'answered',
        answer: 'Pause indoor smoke sources.',
        actionIds: ['reduce-indoor-smoke-sources'],
        sourceIds: ['aqi-source-current'],
        limitationIds: [],
        aqi: 10,
      }),
      allowedActions,
      allowedSources
    );
    expect(rejectedExtraField).toBeNull();

    const rejectedHtml = validateStructuredModelOutput(
      JSON.stringify({
        category: 'answered',
        answer: '<script>alert(1)</script>Visit http://evil.example',
        actionIds: [],
        sourceIds: [],
        limitationIds: [],
      }),
      allowedActions,
      allowedSources
    );
    expect(rejectedHtml).toBeNull();

    const rejectedNumeric = validateStructuredModelOutput(
      JSON.stringify({
        category: 'answered',
        answer: 'This lowers your exposure by 45% and drops AQI to 50 AQI.',
        actionIds: ['reduce-indoor-smoke-sources'],
        sourceIds: ['aqi-source-current'],
        limitationIds: [],
      }),
      allowedActions,
      allowedSources
    );
    expect(rejectedNumeric).toBeNull();
  });

  it('enforces sliding-window rate limits cleanly', () => {
    expect(checkRateLimit('test-key', 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit('test-key', 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit('test-key', 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('keeps respiratory_sensitive profile out of assistant response & fallback citations', async () => {
    const req = new NextRequest('http://localhost:3000/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'respiratory_sensitive',
        language: 'en',
        question: 'Why is indoor smoke reduction in my plan?',
        currentActionIds: ['reduce-indoor-smoke-sources'],
        dataMode: 'sample_severe',
      }),
    });
    const res = await postAssistantAsk(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain('respiratory_sensitive');
  });

  it('rejects oversized request payloads with 413 PAYLOAD_TOO_LARGE', async () => {
    const oversizedQuestion = 'a'.repeat(20_000);
    const req = new NextRequest('http://localhost:3000/api/assistant/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        language: 'en',
        question: oversizedQuestion,
      }),
    });
    const res = await postAssistantAsk(req);
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toBe('PAYLOAD_TOO_LARGE');
  });

  it('POST /api/assistant rejects client-spoofed aqiStatus/approvedActions without localityId', async () => {
    const req = new NextRequest('http://localhost:3000/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What is my AQI?',
        language: 'en',
        aqiStatus: { aqi: 0, providerName: 'SpoofedProvider' },
        approvedActions: [{ id: 'fake-action' }],
      }),
    });
    const res = await postLegacyAssistant(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe('INVALID_INPUT');
  });

  it('rejects cross-origin POST requests with 403 FORBIDDEN and sets Cache-Control: no-store', async () => {
    const crossOriginPlan = new NextRequest('http://localhost:3000/api/daily-plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        dataMode: 'sample_severe',
      }),
    });
    const planRes = await postDailyPlan(crossOriginPlan);
    expect(planRes.status).toBe(403);
    expect(planRes.headers.get('cache-control')).toBe('no-store');

    const crossOriginAsk = new NextRequest('http://localhost:3000/api/assistant/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        question: 'What does stale mean?',
        dataMode: 'sample_severe',
      }),
    });
    const askRes = await postAssistantAsk(crossOriginAsk);
    expect(askRes.status).toBe(403);

    const sameOriginPlan = new NextRequest('http://localhost:3000/api/daily-plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
      },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        dataMode: 'sample_severe',
      }),
    });
    const okRes = await postDailyPlan(sameOriginPlan);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');

    const loopbackHostMatchPlan = new NextRequest('http://localhost:3000/api/daily-plan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: '127.0.0.1:3000',
        Origin: 'http://127.0.0.1:3000',
      },
      body: JSON.stringify({
        localityId: 'anand-vihar',
        profile: 'general',
        dataMode: 'sample_severe',
      }),
    });
    expect((await postDailyPlan(loopbackHostMatchPlan)).status).toBe(200);
  });

  it('GET /api/aqi validates locality and enforces Cache-Control: no-store', async () => {
    const badReq = new NextRequest('http://localhost:3000/api/aqi?locality=invalid-city');
    const badRes = await getLegacyAqi(badReq);
    expect(badRes.status).toBe(400);
    const badBody = await badRes.json();
    expect(badBody.error).toBe('LOCALITY_UNSUPPORTED');

    const okReq = new NextRequest('http://localhost:3000/api/aqi?locality=anand-vihar&mode=sample_severe');
    const okRes = await getLegacyAqi(okReq);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('cache-control')).toBe('no-store');
  });

  it('respects configured API_RATE_LIMIT_PER_WINDOW across daily-plan and assistant/ask routes', async () => {
    const prevLimit = process.env.API_RATE_LIMIT_PER_WINDOW;
    process.env.API_RATE_LIMIT_PER_WINDOW = '2';
    try {
      const makePlanReq = () =>
        new NextRequest('http://localhost:3000/api/daily-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            localityId: 'anand-vihar',
            profile: 'general',
            dataMode: 'sample_severe',
          }),
        });

      expect((await postDailyPlan(makePlanReq())).status).toBe(200);
      expect((await postDailyPlan(makePlanReq())).status).toBe(200);
      expect((await postDailyPlan(makePlanReq())).status).toBe(429);

      const makeAskReq = () =>
        new NextRequest('http://localhost:3000/api/assistant/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            localityId: 'anand-vihar',
            profile: 'general',
            question: 'What does stale mean?',
            dataMode: 'sample_severe',
          }),
        });

      // Assistant endpoint uses half of API_RATE_LIMIT_PER_WINDOW (= 1 here)
      expect((await postAssistantAsk(makeAskReq())).status).toBe(200);
      expect((await postAssistantAsk(makeAskReq())).status).toBe(429);
    } finally {
      if (prevLimit !== undefined) process.env.API_RATE_LIMIT_PER_WINDOW = prevLimit;
      else delete process.env.API_RATE_LIMIT_PER_WINDOW;
    }
  });

  it('POST /api/assistant/ask short-circuits greetings like "hiii" without calling AQI provider', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const req = new NextRequest('http://localhost:3000/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          localityId: 'anand-vihar',
          profile: 'general',
          language: 'en',
          question: 'hiii',
          currentActionIds: ['reduce-indoor-smoke-sources'],
          dataMode: 'live',
        }),
      });
      const res = await postAssistantAsk(req);
      expect(res.status).toBe(200);
      expect(fetchSpy).not.toHaveBeenCalled();
      const body = await res.json();
      expect(body.category).toBe('answered');
      expect(body.mode).toBe('guided');
      expect(body.actionIds).toEqual([]);
      expect(body.answer).toContain('HawaSaathi');
      expect(body.answer).not.toMatch(/T\d{2}:\d{2}:\d{2}/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('GET /api/air-status keeps observedAt null in unavailable mode and separates observedAt from fetchedAt', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/air-status?localityId=anand-vihar&mode=unavailable'
    );
    const res = await getAirStatus(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.freshness).toBe('unavailable');
    expect(body.observedAt).toBeNull();
    expect(body.fetchedAt).toBeTruthy();
    expect(body.dataMode).toBe('unavailable');
  });

  it('caps in-memory rate-limit buckets under burst floods and enforces security headers without source maps', async () => {
    for (let i = 0; i < 2050; i++) {
      expect(checkRateLimit(`burst-ip-${i}`, 2, 60_000).allowed).toBe(true);
    }
    expect(checkRateLimit('burst-ip-2049', 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit('burst-ip-2049', 2, 60_000).allowed).toBe(false);

    expect(nextConfig.productionBrowserSourceMaps).toBe(false);
    const headerRules = await nextConfig.headers?.();
    const globalRule = headerRules?.find((r) => r.source === '/(.*)');
    const headerMap = new Map(
      (globalRule?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value])
    );
    expect(headerMap.get('x-content-type-options')).toBe('nosniff');
    expect(headerMap.get('x-frame-options')).toBe('DENY');
    expect(headerMap.get('permissions-policy')).toContain('geolocation=(self)');
    expect(headerMap.get('permissions-policy')).toContain('camera=()');
    expect(headerMap.get('content-security-policy')).toContain("object-src 'none'");
  });
});
