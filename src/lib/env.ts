export interface ServerConfig {
  aqiConfigured: boolean;
  aqiBaseUrl: string | null;
  aqiApiKey: string | null;
  aqiCommercialKeyPresent: boolean;
  aqiFreshTtlMs: number;
  assistantProvider: 'gemini' | 'disabled' | 'invalid';
  assistantConfigured: boolean;
  genaiApiKey: string | null;
  genaiTimeoutMs: number;
  genaiMaxOutputTokens: number;
  apiRateLimitPerWindow: number;
  appPublicOrigin: string | null;
  sampleDataEnabled: boolean;
  configWarnings: string[];
}

export interface SafeConfigStatus {
  ok: boolean;
  aqiConfigured: boolean;
  aqiCommercialKeyPresent: boolean;
  assistantConfigured: boolean;
  assistantProvider: string;
  sampleDataDefaultEnabled: boolean;
  configWarnings: string[];
}

const DEFAULT_AQI_BASE_URL =
  'https://air-quality-api.open-meteo.com/v1/air-quality';

const PLACEHOLDER_PREFIXES = [
  'replace-with',
  'replace_',
  'your-',
  'your_',
  'changeme',
  'change-me',
  'change_me',
  'placeholder',
  'insert-',
  'insert_',
  'todo',
  '<',
  'example',
];

const PLACEHOLDER_EXACT = new Set(['none', 'null', 'undefined', 'false', 'na', 'n/a']);

/**
 * Returns true only for plausible non-placeholder secret values.
 * Never returns or logs the secret itself.
 */
export function isConfiguredSecretValue(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_EXACT.has(lower)) return false;
  return !PLACEHOLDER_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function parseClampedInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  warningCode: string,
  warnings: string[]
): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed <= 0) {
    warnings.push(warningCode);
    return fallback;
  }
  return Math.max(min, Math.min(max, parsed));
}

function validateProviderUrl(
  raw: string | undefined,
  warnings: string[]
): string | null {
  const candidate = (raw?.trim() || DEFAULT_AQI_BASE_URL).trim();
  try {
    const parsed = new URL(candidate);
    if (
      parsed.username ||
      parsed.password ||
      parsed.search.length > 0 ||
      parsed.hash.length > 0
    ) {
      warnings.push('INVALID_AQI_PROVIDER_BASE_URL');
      return null;
    }
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (
      parsed.protocol !== 'https:' &&
      !(isLocalHost && parsed.protocol === 'http:')
    ) {
      warnings.push('INVALID_AQI_PROVIDER_BASE_URL');
      return null;
    }
    return parsed.toString().replace(/\/$/, '');
  } catch {
    warnings.push('INVALID_AQI_PROVIDER_BASE_URL');
    return null;
  }
}

/**
 * Reads and validates server-only environment configuration safely.
 * Missing/invalid optional settings fall back cleanly with machine-readable warnings.
 */
export function getServerConfig(): ServerConfig {
  const warnings: string[] = [];

  const aqiBaseUrl = validateProviderUrl(
    process.env.AQI_PROVIDER_BASE_URL,
    warnings
  );

  const rawAqiKey = process.env.AQI_PROVIDER_API_KEY;
  const aqiCommercialKeyPresent = isConfiguredSecretValue(rawAqiKey);
  const aqiApiKey = aqiCommercialKeyPresent && rawAqiKey ? rawAqiKey.trim() : null;
  if (rawAqiKey && rawAqiKey.trim().length > 0 && !aqiCommercialKeyPresent) {
    const lower = rawAqiKey.trim().toLowerCase();
    if (!PLACEHOLDER_PREFIXES.some((p) => lower.startsWith(p))) {
      warnings.push('INVALID_AQI_PROVIDER_API_KEY');
    }
  }

  const rawProvider = (process.env.GENAI_PROVIDER ?? 'gemini').trim().toLowerCase();
  const assistantProvider: ServerConfig['assistantProvider'] =
    rawProvider === '' || rawProvider === 'gemini'
      ? 'gemini'
      : rawProvider === 'disabled'
        ? 'disabled'
        : 'invalid';
  if (assistantProvider === 'invalid') {
    warnings.push('UNSUPPORTED_GENAI_PROVIDER');
  }

  const genaiCandidates = [
    process.env.GENAI_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
  ];
  const validGenaiCandidate = genaiCandidates.find((val) =>
    isConfiguredSecretValue(val)
  );
  const genaiApiKey = validGenaiCandidate ? validGenaiCandidate.trim() : null;
  if (!genaiApiKey) {
    const hasMalformedNonPlaceholder = genaiCandidates.some((raw) => {
      if (!raw || raw.trim().length === 0) return false;
      const lower = raw.trim().toLowerCase();
      if (PLACEHOLDER_EXACT.has(lower)) return false;
      return !PLACEHOLDER_PREFIXES.some((p) => lower.startsWith(p));
    });
    if (hasMalformedNonPlaceholder) {
      warnings.push('INVALID_GENAI_API_KEY');
    }
  }

  const cacheTtlSec = parseClampedInt(
    process.env.AIR_STATUS_CACHE_TTL_SECONDS,
    300,
    1,
    3600,
    'INVALID_AIR_STATUS_CACHE_TTL_SECONDS',
    warnings
  );
  const genaiTimeoutMs = parseClampedInt(
    process.env.GENAI_TIMEOUT_MS,
    8000,
    10,
    30_000,
    'INVALID_GENAI_TIMEOUT_MS',
    warnings
  );
  const genaiMaxOutputTokens = parseClampedInt(
    process.env.GENAI_MAX_OUTPUT_TOKENS,
    300,
    64,
    1024,
    'INVALID_GENAI_MAX_OUTPUT_TOKENS',
    warnings
  );
  const apiRateLimitPerWindow = parseClampedInt(
    process.env.API_RATE_LIMIT_PER_WINDOW,
    60,
    1,
    600,
    'INVALID_API_RATE_LIMIT_PER_WINDOW',
    warnings
  );

  let appPublicOrigin: string | null = null;
  const rawPublicUrl = process.env.APP_PUBLIC_BASE_URL?.trim();
  if (rawPublicUrl) {
    try {
      const parsedOrigin = new URL(rawPublicUrl);
      if (
        (parsedOrigin.protocol === 'https:' || parsedOrigin.protocol === 'http:') &&
        !parsedOrigin.username &&
        !parsedOrigin.password &&
        parsedOrigin.search.length === 0 &&
        parsedOrigin.hash.length === 0
      ) {
        appPublicOrigin = parsedOrigin.origin;
      } else {
        warnings.push('INVALID_APP_PUBLIC_BASE_URL');
      }
    } catch {
      warnings.push('INVALID_APP_PUBLIC_BASE_URL');
    }
  }

  const rawSampleFlag = process.env.SAMPLE_DATA_ENABLED?.trim().toLowerCase();
  let sampleDataEnabled = false;
  if (rawSampleFlag !== undefined && rawSampleFlag !== '') {
    if (rawSampleFlag === 'true') {
      sampleDataEnabled = true;
    } else if (rawSampleFlag !== 'false') {
      warnings.push('INVALID_SAMPLE_DATA_ENABLED');
    }
  }

  return {
    aqiConfigured: aqiBaseUrl !== null,
    aqiBaseUrl,
    aqiApiKey,
    aqiCommercialKeyPresent,
    aqiFreshTtlMs: cacheTtlSec * 1000,
    assistantProvider,
    assistantConfigured: assistantProvider === 'gemini' && genaiApiKey !== null,
    genaiApiKey,
    genaiTimeoutMs,
    genaiMaxOutputTokens,
    apiRateLimitPerWindow,
    appPublicOrigin,
    sampleDataEnabled,
    configWarnings: warnings,
  };
}

/**
 * Safe boolean integration status check: never returns secrets, full URLs,
 * raw env strings, or stack traces.
 */
export function getSafeConfigStatus(): SafeConfigStatus {
  const cfg = getServerConfig();
  return {
    ok: cfg.aqiConfigured && cfg.configWarnings.length === 0,
    aqiConfigured: cfg.aqiConfigured,
    aqiCommercialKeyPresent: cfg.aqiCommercialKeyPresent,
    assistantConfigured: cfg.assistantConfigured,
    assistantProvider: cfg.assistantProvider,
    sampleDataDefaultEnabled: cfg.sampleDataEnabled,
    configWarnings: cfg.configWarnings,
  };
}
