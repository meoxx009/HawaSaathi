import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { getSafeConfigStatus, getServerConfig } from '@/lib/env';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getAirStatus } from '@/app/api/air-status/route';
import { POST as postDailyPlan } from '@/app/api/daily-plan/route';
import { resetAqiCacheForTest } from '@/lib/aqi';
import { resetRateLimitsForTest } from '@/lib/rateLimit';

const MANAGED_ENV_KEYS = [
  'AQI_PROVIDER_BASE_URL',
  'AQI_PROVIDER_API_KEY',
  'GENAI_PROVIDER',
  'GENAI_API_KEY',
  'GEMINI_API_KEY',
  'GOOGLE_API_KEY',
  'AIR_STATUS_CACHE_TTL_SECONDS',
  'GENAI_TIMEOUT_MS',
  'GENAI_MAX_OUTPUT_TOKENS',
  'API_RATE_LIMIT_PER_WINDOW',
  'APP_PUBLIC_BASE_URL',
  'SAMPLE_DATA_ENABLED',
] as const;

describe('server env configuration & safe health endpoint', () => {
  const backup: Record<string, string | undefined> = {};

  beforeEach(() => {
    resetRateLimitsForTest();
    resetAqiCacheForTest();
    for (const key of MANAGED_ENV_KEYS) {
      backup[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of MANAGED_ENV_KEYS) {
      if (backup[key] !== undefined) process.env[key] = backup[key];
      else delete process.env[key];
    }
  });

  it('treats empty values and placeholders as unconfigured secrets', () => {
    process.env.AQI_PROVIDER_API_KEY =
      'replace-with-optional-commercial-open-meteo-key';
    process.env.GENAI_API_KEY = 'replace-with-your-local-value';
    process.env.GEMINI_API_KEY = 'your-api-key';

    const cfg = getServerConfig();
    expect(cfg.aqiConfigured).toBe(true);
    expect(cfg.aqiCommercialKeyPresent).toBe(false);
    expect(cfg.aqiApiKey).toBeNull();
    expect(cfg.assistantConfigured).toBe(false);
    expect(cfg.genaiApiKey).toBeNull();
  });

  it('flags invalid URL, provider, numeric, and boolean env values safely', () => {
    process.env.AQI_PROVIDER_BASE_URL = 'http://insecure.remote.example/v1';
    process.env.GENAI_PROVIDER = 'unknown-llm';
    process.env.AIR_STATUS_CACHE_TTL_SECONDS = 'not-a-number';
    process.env.GENAI_TIMEOUT_MS = '-10';
    process.env.GENAI_MAX_OUTPUT_TOKENS = '0';
    process.env.API_RATE_LIMIT_PER_WINDOW = 'abc';
    process.env.APP_PUBLIC_BASE_URL = 'invalid-origin';
    process.env.SAMPLE_DATA_ENABLED = 'maybe';

    const cfg = getServerConfig();
    expect(cfg.aqiConfigured).toBe(false);
    expect(cfg.aqiBaseUrl).toBeNull();
    expect(cfg.assistantProvider).toBe('invalid');
    expect(cfg.assistantConfigured).toBe(false);
    expect(cfg.sampleDataEnabled).toBe(false);
    expect(cfg.configWarnings).toEqual(
      expect.arrayContaining([
        'INVALID_AQI_PROVIDER_BASE_URL',
        'UNSUPPORTED_GENAI_PROVIDER',
        'INVALID_AIR_STATUS_CACHE_TTL_SECONDS',
        'INVALID_GENAI_TIMEOUT_MS',
        'INVALID_GENAI_MAX_OUTPUT_TOKENS',
        'INVALID_API_RATE_LIMIT_PER_WINDOW',
        'INVALID_APP_PUBLIC_BASE_URL',
        'INVALID_SAMPLE_DATA_ENABLED',
      ])
    );
  });

  it('never leaks secret canary values through getSafeConfigStatus() or GET /api/health', async () => {
    const aqiCanary = 'CANARY_AQI_SECRET_9911';
    const genaiCanary = 'CANARY_GENAI_SECRET_8822';
    process.env.AQI_PROVIDER_API_KEY = aqiCanary;
    process.env.GENAI_API_KEY = genaiCanary;
    process.env.GENAI_PROVIDER = 'gemini';
    process.env.SAMPLE_DATA_ENABLED = 'true';

    const safe = getSafeConfigStatus();
    expect(safe.ok).toBe(true);
    expect(safe.aqiConfigured).toBe(true);
    expect(safe.aqiCommercialKeyPresent).toBe(true);
    expect(safe.assistantConfigured).toBe(true);
    expect(safe.sampleDataDefaultEnabled).toBe(true);
    expect(JSON.stringify(safe)).not.toContain(aqiCanary);
    expect(JSON.stringify(safe)).not.toContain(genaiCanary);

    const req = new NextRequest('http://localhost:3000/api/health');
    const res = await getHealth(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const rawJson = await res.text();
    expect(rawJson).not.toContain(aqiCanary);
    expect(rawJson).not.toContain(genaiCanary);
    expect(rawJson).not.toContain('open-meteo.com');

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    expect(Object.keys(parsed).sort()).toEqual([
      'aqiCommercialKeyPresent',
      'aqiConfigured',
      'assistantConfigured',
      'assistantProvider',
      'configWarnings',
      'ok',
      'sampleDataDefaultEnabled',
    ]);
  });

  it('rejects secret-bearing URLs and additional placeholder variants without exposing values in health or API fallbacks', async () => {
    const urlCanary = 'CANARY_URL_SECRET_7788';
    const originCanary = 'CANARY_ORIGIN_SECRET_3344';
    process.env.AQI_PROVIDER_BASE_URL = `https://customer-api.open-meteo.com/v1/air-quality?apikey=${urlCanary}`;
    process.env.APP_PUBLIC_BASE_URL = `https://user:${originCanary}@app.example.com`;
    process.env.GENAI_API_KEY = 'placeholder-secret-value';
    process.env.AQI_PROVIDER_API_KEY = 'none';

    const cfg = getServerConfig();
    expect(cfg.aqiConfigured).toBe(false);
    expect(cfg.aqiBaseUrl).toBeNull();
    expect(cfg.appPublicOrigin).toBeNull();
    expect(cfg.assistantConfigured).toBe(false);
    expect(cfg.aqiCommercialKeyPresent).toBe(false);
    expect(cfg.configWarnings).toEqual(
      expect.arrayContaining([
        'INVALID_AQI_PROVIDER_BASE_URL',
        'INVALID_APP_PUBLIC_BASE_URL',
      ])
    );

    const healthRes = await getHealth(new NextRequest('http://localhost:3000/api/health'));
    const healthText = await healthRes.text();
    expect(healthText).not.toContain(urlCanary);
    expect(healthText).not.toContain(originCanary);

    const statusRes = await getAirStatus(
      new NextRequest('http://localhost:3000/api/air-status?localityId=anand-vihar&mode=live')
    );
    expect(statusRes.status).toBe(200);
    const statusJson = await statusRes.json();
    expect(statusJson.freshness).toBe('unavailable');
    expect(statusJson.aqi).toBeNull();
    expect(JSON.stringify(statusJson)).not.toContain(urlCanary);

    const planRes = await postDailyPlan(
      new NextRequest('http://localhost:3000/api/daily-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ localityId: 'anand-vihar', profile: 'general', dataMode: 'live' }),
      })
    );
    expect(planRes.status).toBe(200);
    const planJson = await planRes.json();
    expect(planJson.status.freshness).toBe('unavailable');
    expect(Array.isArray(planJson.actions)).toBe(true);
    expect(planJson.actions.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(planJson)).not.toContain(urlCanary);
  });

  it('resolves valid GEMINI_API_KEY even when GENAI_API_KEY contains a placeholder', () => {
    const geminiCanary = 'CANARY_GEMINI_ALIAS_KEY_9911';
    process.env.GENAI_API_KEY = 'replace-with-your-server-genai-key';
    process.env.GEMINI_API_KEY = geminiCanary;

    const cfg = getServerConfig();
    expect(cfg.assistantConfigured).toBe(true);
    expect(cfg.genaiApiKey).toBe(geminiCanary);
    expect(cfg.configWarnings).not.toContain('INVALID_GENAI_API_KEY');
  });
});
