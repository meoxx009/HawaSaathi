import { Language } from '@/types/hawasaathi';

export interface ParsedIstTimestamp {
  ms: number;
  isoUtc: string;
  istDate: string;
  istHour: number;
  istMinute: number;
}

const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata is permanently UTC+05:30 (no DST)

/**
 * Parses a provider timestamp string into UTC epoch milliseconds and Asia/Kolkata wall-clock parts.
 * Supports timezone-naive IST strings returned when Open-Meteo receives `timezone=Asia/Kolkata`
 * (e.g. "2026-11-29T15:00") as well as explicit UTC/offset ISO strings (e.g. "2026-11-29T19:00:00Z"),
 * preserving UTC-to-IST date rollovers cleanly.
 */
export function parseProviderTimestamp(ts?: string | null): ParsedIstTimestamp | null {
  if (!ts || typeof ts !== 'string') return null;
  const trimmed = ts.trim();
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(Z|[+-]\d{2}:?\d{2})?$/i
  );
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const tzSuffix = match[7];

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const calendarCheck = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() + 1 !== month ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  const ss = String(second).padStart(2, '0');
  const normalizedOffset = tzSuffix
    ? tzSuffix.toUpperCase() === 'Z'
      ? 'Z'
      : tzSuffix.includes(':')
        ? tzSuffix
        : `${tzSuffix.slice(0, 3)}:${tzSuffix.slice(3)}`
    : '+05:30';

  const ms = Date.parse(
    `${match[1]}-${match[2]}-${match[3]}T${hh}:${mm}:${ss}${normalizedOffset}`
  );
  if (Number.isNaN(ms)) return null;

  const istWall = new Date(ms + IST_OFFSET_MS);
  const istYear = istWall.getUTCFullYear();
  const istMonth = String(istWall.getUTCMonth() + 1).padStart(2, '0');
  const istDay = String(istWall.getUTCDate()).padStart(2, '0');

  return {
    ms,
    isoUtc: new Date(ms).toISOString(),
    istDate: `${istYear}-${istMonth}-${istDay}`,
    istHour: istWall.getUTCHours(),
    istMinute: istWall.getUTCMinutes(),
  };
}

export function formatIstWallClock(ms: number): string {
  const istWall = new Date(ms + IST_OFFSET_MS);
  const yyyy = istWall.getUTCFullYear();
  const mm = String(istWall.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(istWall.getUTCDate()).padStart(2, '0');
  const hh = String(istWall.getUTCHours()).padStart(2, '0');
  const min = String(istWall.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/**
 * Formats an ISO timestamp into readable Asia/Kolkata local time with explicit "IST" label.
 * Never outputs raw ISO strings such as "2026-11-29T09:00:00.000Z" in UI copy.
 */
export function formatIstDateTime(
  iso: string | null | undefined,
  lang: Language,
  emptyLabel?: string
): string {
  const fallback = emptyLabel ?? (lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable');
  if (!iso || typeof iso !== 'string') return fallback;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return fallback;
  try {
    const formatted = new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed);
    return `${formatted} IST`;
  } catch {
    return fallback;
  }
}
