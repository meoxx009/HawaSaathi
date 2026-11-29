import { describe, it, expect } from 'vitest';
import {
  DEFAULT_EMISSION_FACTOR_SET,
  EMISSION_FACTORS_KG_PER_KM,
  EmissionFactorSet,
  buildDailyPlan,
  calculateTravelEmissions,
} from '@/lib/rules';
import { buildSampleStatus } from '@/lib/aqi';
import { getLocalityById } from '@/data/localities';
import { ACTION_CATALOGUE } from '@/data/actions';
import { UserPreferences } from '@/types/hawasaathi';

describe('buildDailyPlan', () => {
  const locality = getLocalityById('anand-vihar');
  const severeStatus = buildSampleStatus(locality, 'sample_severe');

  it('returns 3 to 5 actions for a valid status', () => {
    const prefs: UserPreferences = {
      profileId: 'general',
      commuteMode: 'metro',
      commuteDistanceKm: 10,
      schedule: 'flexible',
      budget: 'low_cost',
      hasHouseholdChildren: false,
    };
    const plan = buildDailyPlan(severeStatus, prefs);
    expect(plan.length).toBeGreaterThanOrEqual(3);
    expect(plan.length).toBeLessThanOrEqual(5);
  });

  it('produces different plans for family_child vs commuter under identical AQI', () => {
    const familyPrefs: UserPreferences = {
      profileId: 'family_child',
      commuteMode: 'none',
      commuteDistanceKm: null,
      schedule: 'flexible',
      budget: 'low_cost',
      hasHouseholdChildren: true,
    };
    const commuterPrefs: UserPreferences = {
      profileId: 'commuter',
      commuteMode: 'car_petrol',
      commuteDistanceKm: 15,
      schedule: 'morning_rush',
      budget: 'standard',
      hasHouseholdChildren: false,
    };

    const familyPlan = buildDailyPlan(severeStatus, familyPrefs);
    const commuterPlan = buildDailyPlan(severeStatus, commuterPrefs);

    expect(familyPlan[0].id).not.toBe(commuterPlan[0].id);
    expect(familyPlan.some((a) => a.id === 'family-child-play-shift')).toBe(true);
    expect(commuterPlan.some((a) => a.id === 'commute-metro-bus')).toBe(true);
  });

  it('omits forecast-based timing advice when hasValidForecast is false', () => {
    const noForecastStatus = { ...severeStatus, hasValidForecast: false };
    const prefs: UserPreferences = {
      profileId: 'general',
      commuteMode: 'none',
      commuteDistanceKm: null,
      schedule: 'flexible',
      budget: 'low_cost',
      hasHouseholdChildren: false,
    };
    const plan = buildDailyPlan(noForecastStatus, prefs);
    expect(plan.some((a) => a.requiresForecast)).toBe(false);
  });

  it('maintains 3 to 5 valid actions on Good air and skips Metro-shift prompt when already walking/Metro', () => {
    const goodStatus = {
      ...severeStatus,
      aqi: 35,
      category: 'good' as const,
    };
    const walkPrefs: UserPreferences = {
      profileId: 'general',
      commuteMode: 'walk_cycle',
      commuteDistanceKm: 2,
      schedule: 'flexible',
      budget: 'low_cost',
      hasHouseholdChildren: false,
    };
    const plan = buildDailyPlan(goodStatus, walkPrefs);
    expect(plan.length).toBeGreaterThanOrEqual(3);
    expect(plan.length).toBeLessThanOrEqual(5);
    expect(plan.some((a) => a.id === 'commute-metro-bus')).toBe(false);
  });

  it('adapts ranking for rush-hour vs flexible schedule under identical AQI', () => {
    const rushPrefs: UserPreferences = {
      profileId: 'general',
      commuteMode: 'car_petrol',
      commuteDistanceKm: 10,
      schedule: 'morning_rush',
      budget: 'standard',
      hasHouseholdChildren: false,
    };
    const flexPrefs: UserPreferences = {
      ...rushPrefs,
      commuteMode: 'none',
      commuteDistanceKm: null,
      schedule: 'flexible',
    };
    const rushPlan = buildDailyPlan(severeStatus, rushPrefs);
    const flexPlan = buildDailyPlan(severeStatus, flexPrefs);
    expect(rushPlan.map((a) => a.id)).not.toEqual(flexPlan.map((a) => a.id));
  });
});

describe('calculateTravelEmissions (I-001 to I-006)', () => {
  it('I-001: computes deterministic CO2e savings, units, factorVersion, and scope for petrol car vs metro', () => {
    const res = calculateTravelEmissions('car_petrol', 10);
    expect(res.available).toBe(true);
    expect(res.roundTripKm).toBe(20);
    expect(res.currentCo2Kg).toBe(3.84);
    expect(res.alternativeMode).toBe('metro');
    expect(res.alternativeCo2Kg).toBe(0.58);
    expect(res.estimatedSavedCo2Kg).toBe(3.26);
    expect(res.unit).toBe('kg CO2e / day');
    expect(res.factorVersion).toBe(DEFAULT_EMISSION_FACTOR_SET.version);
    expect(res.factorSource.en).toContain('India GHG Program');
    expect(res.scope.en).toContain('operational');
  });

  it('I-002 & I-003: handles boundary, missing, invalid distances and missing factors', () => {
    expect(calculateTravelEmissions('car_petrol', 200).available).toBe(true);
    expect(calculateTravelEmissions('none', 10).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', null).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', 0).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', -5).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', 200.1).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', Number.NaN).available).toBe(false);
    expect(calculateTravelEmissions('car_petrol', Infinity).available).toBe(false);

    const missingFactorSet: EmissionFactorSet = {
      ...DEFAULT_EMISSION_FACTOR_SET,
      factorsKgPerPkm: { ...DEFAULT_EMISSION_FACTOR_SET.factorsKgPerPkm, bus: null },
    };
    expect(calculateTravelEmissions('bus', 10, missingFactorSet).available).toBe(
      false
    );
  });

  it('I-004: records factor version changes and updates output strictly per formula', () => {
    const v2Set: EmissionFactorSet = {
      version: 'IN-GHGP-v2.0-test',
      source: { en: 'Test v2 factor set', hi: 'टेस्ट v2 कारक सेट' },
      scope: DEFAULT_EMISSION_FACTOR_SET.scope,
      factorsKgPerPkm: {
        ...DEFAULT_EMISSION_FACTOR_SET.factorsKgPerPkm,
        car_petrol: 0.15,
      },
    };
    const res = calculateTravelEmissions('car_petrol', 10, v2Set);
    expect(res.available).toBe(true);
    expect(res.factorVersion).toBe('IN-GHGP-v2.0-test');
    expect(res.currentCo2Kg).toBe(3);
    expect(res.estimatedSavedCo2Kg).toBe(2.42);
  });

  it('I-005 & realistic comparison: never claims local AQI/health reduction and respects short-trip walk threshold', () => {
    const longMetro = calculateTravelEmissions('metro', 15);
    expect(longMetro.alternativeMode).toBe('metro');
    expect(longMetro.estimatedSavedCo2Kg).toBe(0);

    const shortMetro = calculateTravelEmissions('metro', 3);
    expect(shortMetro.alternativeMode).toBe('walk_cycle');
    expect(shortMetro.estimatedSavedCo2Kg).toBe(0.17);

    expect(longMetro.disclaimer.en.toLowerCase()).toContain('does not measure local aqi');
    expect(longMetro.disclaimer.en.toLowerCase()).not.toContain('aqi reduced');
  });
});

describe('ACTION_CATALOGUE safety & traceability', () => {
  it('ensures every action has EN/HI copy, documented sourceIds, claimIds, safetyReviewVersion, and no prohibited health guarantees', () => {
    const prohibited = /\b(risk-free|guaranteed protection|cures|prevents illness|aqi reduced by your)\b/i;
    const documentedSourceIds = new Set([
      'SRC-OPEN-METEO-AQ',
      'SRC-WHO-GAQG-2021',
      'SRC-CPCB-AQI-PORTAL',
      'SRC-CAQM',
      'SRC-MOHFW',
      'SRC-EPA-AQI',
      'SRC-TRANSPORT-EF-IN',
    ]);

    for (const action of ACTION_CATALOGUE) {
      expect(action.title.en.length).toBeGreaterThan(5);
      expect(action.title.hi.length).toBeGreaterThan(5);
      expect(action.summary.en.length).toBeGreaterThan(10);
      expect(action.summary.hi.length).toBeGreaterThan(10);
      expect(action.sourceIds.length).toBeGreaterThanOrEqual(1);
      expect(
        action.sourceIds.every((id) => documentedSourceIds.has(id))
      ).toBe(true);
      expect(action.claimIds.length).toBeGreaterThanOrEqual(1);
      expect(action.safetyReviewVersion).toBeTruthy();

      const combinedEn = `${action.title.en} ${action.summary.en} ${action.reason.en}`;
      expect(prohibited.test(combinedEn)).toBe(false);
    }
  });

  it('uses a single shared source of truth for IN-GHGP-v1.0 emission factors', () => {
    expect(DEFAULT_EMISSION_FACTOR_SET.factorsKgPerPkm).toBe(
      EMISSION_FACTORS_KG_PER_KM
    );
  });
});
