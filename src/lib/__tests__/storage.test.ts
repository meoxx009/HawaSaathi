import { describe, it, expect, beforeEach } from 'vitest';
import {
  MAX_PROGRESS_ENTRIES,
  PREFERENCES_STORAGE_KEY,
  PROGRESS_STORAGE_KEY,
  clearLocalPreferences,
  clearLocalProgress,
  getWeeklyProgressEntries,
  loadLocalPreferences,
  loadLocalProgress,
  saveLocalPreferences,
  saveLocalProgress,
} from '@/lib/storage';
import { DEFAULT_USER_PREFERENCES } from '@/lib/defaults';

describe('versioned local storage schemas (DATABASE.md)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('saves and validates LocalPreferencesV1 and strips respiratory_sensitive', () => {
    saveLocalPreferences({
      language: 'hi',
      theme: 'dark',
      reduceGlass: true,
      localityId: 'anand-vihar',
      prefs: {
        ...DEFAULT_USER_PREFERENCES,
        profileId: 'respiratory_sensitive',
        commuteDistanceKm: 15,
      },
    });

    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('respiratory_sensitive');

    const loaded = loadLocalPreferences();
    expect(loaded?.schemaVersion).toBe(1);
    expect(loaded?.language).toBe('hi');
    expect(loaded?.theme).toBe('dark');
    expect(loaded?.profile).toBe('general');
    expect(loaded?.preferences?.approximateDistanceKm).toBe(15);
  });

  it('rejects invalid schemaVersion, unknown enums, and out-of-range distance', () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 2, language: 'en', theme: 'dark' })
    );
    expect(loadLocalPreferences()).toBeNull();

    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'invalid-theme',
        localityId: 'mars-city',
        profile: 'respiratory_sensitive',
        preferences: {
          approximateDistanceKm: 999,
          commuteMode: 'helicopter',
        },
      })
    );
    const loaded = loadLocalPreferences();
    expect(loaded?.theme).toBe('system');
    expect(loaded?.localityId).toBeUndefined();
    expect(loaded?.profile).toBeUndefined();
    expect(loaded?.preferences?.approximateDistanceKm).toBeNull();
    expect(loaded?.preferences?.commuteMode).toBeUndefined();
  });

  it('deduplicates, validates dates, and caps LocalProgressV1 entries', () => {
    const entries = [
      { actionId: 'reduce-indoor-smoke-sources', completedOn: '2026-11-28' },
      { actionId: 'reduce-indoor-smoke-sources', completedOn: '2026-11-28' }, // duplicate
      { actionId: 'unknown-action', completedOn: '2026-11-28' }, // invalid actionId
      { actionId: 'wet-mop-dust', completedOn: 'invalid-date' }, // invalid date
    ];
    saveLocalProgress(entries);
    const loaded = loadLocalProgress();
    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.entries).toHaveLength(1);
    expect(loaded.entries[0].actionId).toBe('reduce-indoor-smoke-sources');

    // Rolling cap enforcement
    const many = Array.from({ length: 40 }, (_, i) => ({
      actionId: 'wet-mop-dust',
      completedOn: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`,
    }));
    saveLocalProgress(many);
    expect(loadLocalProgress().entries.length).toBeLessThanOrEqual(
      MAX_PROGRESS_ENTRIES
    );

    clearLocalPreferences();
    clearLocalProgress();
    expect(localStorage.getItem(PREFERENCES_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('filters rolling 7-day weekly progress entries cleanly without health scoring', () => {
    const refNow = new Date(2026, 10, 29, 12, 0, 0); // 2026-11-29
    const entries = [
      { actionId: 'wet-mop-dust', completedOn: '2026-11-20' }, // > 6 days ago (excluded from weekly view)
      { actionId: 'reduce-indoor-smoke-sources', completedOn: '2026-11-23' }, // 6 days ago (included)
      { actionId: 'commute-metro-bus', completedOn: '2026-11-29' }, // today (included)
    ];
    const weekly = getWeeklyProgressEntries(entries, refNow);
    expect(weekly).toHaveLength(2);
    expect(weekly[0]).toEqual({ actionId: 'commute-metro-bus', completedOn: '2026-11-29' });
    expect(weekly[1]).toEqual({
      actionId: 'reduce-indoor-smoke-sources',
      completedOn: '2026-11-23',
    });
  });

  it('persists verified non-Delhi city IDs without storing raw lat/lon coordinates', () => {
    saveLocalPreferences({
      language: 'en',
      theme: 'light',
      reduceGlass: false,
      localityId: 'mumbai',
      prefs: DEFAULT_USER_PREFERENCES,
    });

    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? '';
    expect(raw).not.toContain('lat');
    expect(raw).not.toContain('lon');
    expect(raw).not.toContain('19.076');

    const loaded = loadLocalPreferences();
    expect(loaded?.localityId).toBe('mumbai');
  });
});
