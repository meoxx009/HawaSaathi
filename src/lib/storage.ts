import {
  BudgetPreference,
  CommuteMode,
  Language,
  ProfileId,
  ScheduleConstraint,
  UserPreferences,
} from '@/types/hawasaathi';
import { isSupportedLocalityId } from '@/data/localities';
import { ACTION_CATALOGUE } from '@/data/actions';

export type ThemePreference = 'system' | 'light' | 'dark';

export const PREFERENCES_STORAGE_KEY = 'hawasaathi.preferences.v1';
export const PROGRESS_STORAGE_KEY = 'hawasaathi.progress.v1';
export const MAX_PROGRESS_ENTRIES = 30;

export interface LocalPreferencesV1 {
  schemaVersion: 1;
  language: Language;
  theme: ThemePreference;
  reduceGlass: boolean;
  localityId?: string;
  profile?: Exclude<ProfileId, 'respiratory_sensitive'>;
  preferences?: {
    commuteMode?: CommuteMode;
    approximateDistanceKm?: number | null;
    scheduleWindow?: ScheduleConstraint;
    budgetPreference?: BudgetPreference;
    hasHouseholdChildren?: boolean;
  };
}

export interface ProgressEntryV1 {
  actionId: string;
  completedOn: string; // YYYY-MM-DD
}

export interface LocalProgressV1 {
  schemaVersion: 1;
  entries: ProgressEntryV1[];
}

const VALID_NON_SENSITIVE_PROFILES = [
  'general',
  'commuter',
  'family_child',
  'senior',
] as const;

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
const ALLOWED_ACTION_IDS = new Set(ACTION_CATALOGUE.map((a) => a.id));

export function getLocalCalendarDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadLocalPreferences(): LocalPreferencesV1 | null {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== 1) {
      return null;
    }

    const language: Language = parsed.language === 'hi' ? 'hi' : 'en';
    const theme: ThemePreference =
      parsed.theme === 'light' ||
      parsed.theme === 'dark' ||
      parsed.theme === 'system'
        ? parsed.theme
        : 'system';
    const reduceGlass = Boolean(parsed.reduceGlass);

    const localityId =
      typeof parsed.localityId === 'string' &&
      isSupportedLocalityId(parsed.localityId)
        ? parsed.localityId
        : undefined;

    // Never restore respiratory_sensitive from persistent storage
    const profile = VALID_NON_SENSITIVE_PROFILES.includes(
      parsed.profile as (typeof VALID_NON_SENSITIVE_PROFILES)[number]
    )
      ? (parsed.profile as Exclude<ProfileId, 'respiratory_sensitive'>)
      : undefined;

    const rawPrefs =
      parsed.preferences && typeof parsed.preferences === 'object'
        ? (parsed.preferences as Record<string, unknown>)
        : undefined;

    const preferences = rawPrefs
      ? {
          commuteMode: VALID_COMMUTE_MODES.includes(
            rawPrefs.commuteMode as CommuteMode
          )
            ? (rawPrefs.commuteMode as CommuteMode)
            : undefined,
          approximateDistanceKm:
            typeof rawPrefs.approximateDistanceKm === 'number' &&
            Number.isFinite(rawPrefs.approximateDistanceKm) &&
            rawPrefs.approximateDistanceKm > 0 &&
            rawPrefs.approximateDistanceKm <= 200
              ? rawPrefs.approximateDistanceKm
              : null,
          scheduleWindow: VALID_SCHEDULES.includes(
            rawPrefs.scheduleWindow as ScheduleConstraint
          )
            ? (rawPrefs.scheduleWindow as ScheduleConstraint)
            : undefined,
          budgetPreference: VALID_BUDGETS.includes(
            rawPrefs.budgetPreference as BudgetPreference
          )
            ? (rawPrefs.budgetPreference as BudgetPreference)
            : undefined,
          hasHouseholdChildren:
            typeof rawPrefs.hasHouseholdChildren === 'boolean'
              ? rawPrefs.hasHouseholdChildren
              : undefined,
        }
      : undefined;

    return {
      schemaVersion: 1,
      language,
      theme,
      reduceGlass,
      localityId,
      profile,
      preferences,
    };
  } catch {
    return null;
  }
}

export function saveLocalPreferences(params: {
  language: Language;
  theme: ThemePreference;
  reduceGlass: boolean;
  localityId: string;
  prefs: UserPreferences;
}): void {
  try {
    // Keep respiratory_sensitive in session memory ONLY (DATABASE.md §3)
    const safeProfile =
      params.prefs.profileId === 'respiratory_sensitive'
        ? 'general'
        : params.prefs.profileId;

    const payload: LocalPreferencesV1 = {
      schemaVersion: 1,
      language: params.language,
      theme: params.theme,
      reduceGlass: params.reduceGlass,
      localityId: isSupportedLocalityId(params.localityId)
        ? params.localityId
        : undefined,
      profile: safeProfile,
      preferences: {
        commuteMode: params.prefs.commuteMode,
        approximateDistanceKm: params.prefs.commuteDistanceKm,
        scheduleWindow: params.prefs.schedule,
        budgetPreference: params.prefs.budget,
        hasHouseholdChildren: params.prefs.hasHouseholdChildren,
      },
    };
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors when unavailable
  }
}

export function clearLocalPreferences(): void {
  try {
    localStorage.removeItem(PREFERENCES_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadLocalProgress(): LocalProgressV1 {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { schemaVersion: 1, entries: [] };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.schemaVersion !== 1 ||
      !Array.isArray(parsed.entries)
    ) {
      return { schemaVersion: 1, entries: [] };
    }

    const seen = new Set<string>();
    const validEntries: ProgressEntryV1[] = [];
    for (const item of parsed.entries) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Record<string, unknown>;
      if (
        typeof entry.actionId === 'string' &&
        ALLOWED_ACTION_IDS.has(entry.actionId) &&
        typeof entry.completedOn === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(entry.completedOn)
      ) {
        const dedupeKey = `${entry.actionId}:${entry.completedOn}`;
        if (!seen.has(dedupeKey)) {
          seen.add(dedupeKey);
          validEntries.push({
            actionId: entry.actionId,
            completedOn: entry.completedOn,
          });
        }
      }
    }

    return {
      schemaVersion: 1,
      entries: validEntries.slice(-MAX_PROGRESS_ENTRIES),
    };
  } catch {
    return { schemaVersion: 1, entries: [] };
  }
}

export function saveLocalProgress(entries: ProgressEntryV1[]): void {
  try {
    const seen = new Set<string>();
    const normalized: ProgressEntryV1[] = [];
    for (const e of entries) {
      if (
        ALLOWED_ACTION_IDS.has(e.actionId) &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.completedOn)
      ) {
        const key = `${e.actionId}:${e.completedOn}`;
        if (!seen.has(key)) {
          seen.add(key);
          normalized.push(e);
        }
      }
    }
    const payload: LocalProgressV1 = {
      schemaVersion: 1,
      entries: normalized.slice(-MAX_PROGRESS_ENTRIES),
    };
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

export function clearLocalProgress(): void {
  try {
    localStorage.removeItem(PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Returns validated progress entries within the rolling 7-day calendar window
 * ending on `now`'s local calendar date (inclusive). Keeps no health or impact score.
 */
export function getWeeklyProgressEntries(
  entries: ProgressEntryV1[],
  now = new Date()
): ProgressEntryV1[] {
  const todayStr = getLocalCalendarDate(now);
  const cutoffDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const cutoffStr = getLocalCalendarDate(cutoffDate);
  return entries
    .filter(
      (e) =>
        /^\d{4}-\d{2}-\d{2}$/.test(e.completedOn) &&
        e.completedOn >= cutoffStr &&
        e.completedOn <= todayStr
    )
    .slice()
    .reverse();
}
