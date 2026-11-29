const requestWindows = new Map<string, number[]>();
const MAX_RATE_LIMIT_BUCKETS = 2000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Simple in-memory sliding-window rate limiter per client key and route.
 */
export function checkRateLimit(
  key: string,
  limit = Number(process.env.API_RATE_LIMIT_PER_WINDOW) || 60,
  windowMs = 60_000
): RateLimitResult {
  const safeLimit = Number.isFinite(limit) && limit >= 1 ? Math.floor(limit) : 60;
  const now = Date.now();
  const cutoff = now - windowMs;

  if (requestWindows.size > 500) {
    for (const [entryKey, times] of requestWindows.entries()) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        requestWindows.delete(entryKey);
      } else {
        requestWindows.set(entryKey, fresh);
      }
    }
    while (requestWindows.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = requestWindows.keys().next().value;
      if (oldestKey === undefined) break;
      requestWindows.delete(oldestKey);
    }
  }

  const timestamps = (requestWindows.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= safeLimit) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    requestWindows.set(key, timestamps);
    return { allowed: false, retryAfterSeconds };
  }

  timestamps.push(now);
  requestWindows.set(key, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTest(): void {
  requestWindows.clear();
}
