import {
  ActionItem,
  AqiStatus,
  BilingualText,
  CommuteMode,
  TravelEmissionsEstimate,
  UserPreferences,
} from '@/types/hawasaathi';
import { ACTION_CATALOGUE } from '@/data/actions';
import { severityRank } from '@/lib/aqi';

export interface EmissionFactorSet {
  version: string;
  source: BilingualText;
  scope: BilingualText;
  factorsKgPerPkm: Partial<Record<CommuteMode, number | null>>;
}

/**
 * Deterministic per-passenger-km operational CO2e planning factors (kg CO2e / pkm).
 * Reference basis: India GHG Program (WRI India / CII / TERI) road transport
 * & urban transit planning benchmarks (operational tailpipe/grid CO2e only).
 */
export const DEFAULT_EMISSION_FACTOR_SET: EmissionFactorSet = {
  version: 'IN-GHGP-v1.0',
  source: {
    en: 'India GHG Program (WRI India / CII / TERI) road & urban transit planning factors (IN-GHGP-v1.0)',
    hi: 'India GHG Program (WRI India / CII / TERI) सड़क एवं शहरी परिवहन योजना कारक (IN-GHGP-v1.0)',
  },
  scope: {
    en: 'Daily round-trip operational tailpipe/grid CO2e per passenger-km; excludes vehicle manufacturing and indirect lifecycle emissions.',
    hi: 'दैनिक आना-जाना परिचालन टेलपाइप/ग्रिड CO2e प्रति यात्री-किमी; इसमें वाहन निर्माण उत्सर्जन शामिल नहीं है।',
  },
  factorsKgPerPkm: {
    none: null,
    car_petrol: 0.192,
    car_diesel: 0.171,
    two_wheeler: 0.072,
    bus: 0.045,
    metro: 0.029,
    walk_cycle: 0,
  },
};

export const EMISSION_FACTORS_KG_PER_KM: Record<CommuteMode, number | null> = {
  none: null,
  car_petrol: 0.192,
  car_diesel: 0.171,
  two_wheeler: 0.072,
  bus: 0.045,
  metro: 0.029,
  walk_cycle: 0,
};

/**
 * Selects 3 to 5 ranked, safety-reviewed actions from the curated catalogue
 * based on AQI severity, valid forecast availability, and user preferences.
 */
export function buildDailyPlan(
  aqiStatus: AqiStatus,
  prefs: UserPreferences
): ActionItem[] {
  const rank = severityRank(aqiStatus.category);

  const isStaleOrUnavailable =
    aqiStatus.freshness === 'stale' ||
    aqiStatus.freshness === 'unavailable' ||
    aqiStatus.usAqi?.freshness === 'stale' ||
    aqiStatus.usAqi?.freshness === 'unavailable';

  const eligible = ACTION_CATALOGUE.filter((action) => {
    if (
      (action.requiresForecast || action.id === 'forecast-outdoor-window') &&
      (!aqiStatus.hasValidForecast ||
        !aqiStatus.forecastWindow ||
        isStaleOrUnavailable)
    ) {
      return false;
    }
    if (
      typeof action.minSeverityRank === 'number' &&
      rank < action.minSeverityRank
    ) {
      return false;
    }
    if (prefs.budget === 'low_cost' && action.costCue === 'standard') {
      return false;
    }
    // Commute-specific mode filtering: do not suggest shifting to Metro/bus if already walking/cycling/using Metro, or if not commuting (unless Commuter preset)
    if (
      action.id === 'commute-metro-bus' &&
      (prefs.commuteMode === 'metro' ||
        prefs.commuteMode === 'walk_cycle' ||
        (prefs.commuteMode === 'none' && prefs.profileId !== 'commuter'))
    ) {
      return false;
    }
    return true;
  });

  const scored = eligible.map((action) => {
    let score = 10;

    // Profile match boost
    if (action.profiles?.includes(prefs.profileId)) {
      score += 25;
    }

    // Household children boost
    if (prefs.hasHouseholdChildren && action.id === 'family-child-play-shift') {
      score += 20;
    }

    // Commuter with private vehicle boost
    if (
      (prefs.commuteMode === 'car_petrol' ||
        prefs.commuteMode === 'car_diesel' ||
        prefs.commuteMode === 'two_wheeler') &&
      action.category === 'commute'
    ) {
      score += 18;
    }

    // Schedule-aware ranking: flexible/midday favors forecast timing; rush-hour favors transit/mask prep
    if (
      (prefs.schedule === 'flexible' || prefs.schedule === 'midday') &&
      action.id === 'forecast-outdoor-window'
    ) {
      score += 10;
    }
    if (
      (prefs.schedule === 'morning_rush' ||
        prefs.schedule === 'evening_rush') &&
      action.category === 'commute'
    ) {
      score += 8;
    }

    // Budget preference boost for free actions
    if (prefs.budget === 'low_cost' && action.costCue === 'free') {
      score += 6;
    }

    // High severity boosts exposure-conscious actions
    if (rank >= 3 && action.impactType === 'exposure_conscious') {
      score += 8;
    }

    return { action, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, 5).map((item) => item.action);
}

/**
 * Deterministic, assumption-based daily round-trip travel emissions calculator.
 * Never claims local AQI reduction or health outcome.
 * Returns available: false when required inputs are missing or out of bounds.
 */
export function calculateTravelEmissions(
  commuteMode: CommuteMode,
  oneWayDistanceKm: number | null,
  factorSet: EmissionFactorSet = DEFAULT_EMISSION_FACTOR_SET
): TravelEmissionsEstimate {
  const methodology = {
    en: 'Round-trip distance (2 × one-way km) × mode emission factor (kg CO2e/passenger-km), rounded to 0.01 kg CO2e.',
    hi: 'आना-जाना कुल दूरी (2 × एकतरफा किमी) × वाहन उत्सर्जन कारक (किग्रा CO2e/यात्री-किमी), 0.01 किग्रा तक पूर्णांकित।',
  };

  const assumptions = {
    en: `Assumes single-occupancy (1.0 passenger) for private car/two-wheeler, standard occupancy for bus/Metro, and factor set ${factorSet.version} (petrol car ${factorSet.factorsKgPerPkm.car_petrol ?? 'N/A'}, diesel car ${factorSet.factorsKgPerPkm.car_diesel ?? 'N/A'}, two-wheeler ${factorSet.factorsKgPerPkm.two_wheeler ?? 'N/A'}, bus ${factorSet.factorsKgPerPkm.bus ?? 'N/A'}, Metro ${factorSet.factorsKgPerPkm.metro ?? 'N/A'} kg/km).`,
    hi: `निजी कार/दोपहिया में एक यात्री (1.0), बस/मेट्रो में मानक यात्री भार, तथा कारक सेट ${factorSet.version} (पेट्रोल कार ${factorSet.factorsKgPerPkm.car_petrol ?? 'N/A'}, डीजल कार ${factorSet.factorsKgPerPkm.car_diesel ?? 'N/A'}, दोपहिया ${factorSet.factorsKgPerPkm.two_wheeler ?? 'N/A'}, बस ${factorSet.factorsKgPerPkm.bus ?? 'N/A'}, मेट्रो ${factorSet.factorsKgPerPkm.metro ?? 'N/A'} किग्रा/किमी) माने गए हैं।`,
  };

  const disclaimer = {
    en: 'Assumption-based travel emissions estimate only. This does NOT measure local AQI reduction, personal exposure, or health benefit.',
    hi: 'यह केवल मान्यताओं पर आधारित यात्रा उत्सर्जन अनुमान है। यह स्थानीय AQI में कमी, व्यक्तिगत प्रदूषण-संपर्क या स्वास्थ्य लाभ को नहीं मापता।',
  };

  const currentFactor = factorSet.factorsKgPerPkm[commuteMode];
  const isValidDistance =
    oneWayDistanceKm !== null &&
    Number.isFinite(oneWayDistanceKm) &&
    oneWayDistanceKm > 0 &&
    oneWayDistanceKm <= 200;

  if (
    commuteMode === 'none' ||
    typeof currentFactor !== 'number' ||
    !Number.isFinite(currentFactor) ||
    currentFactor < 0 ||
    !isValidDistance
  ) {
    return {
      available: false,
      reasonUnavailable: {
        en: 'Estimate unavailable: select a supported commute mode with a verified factor and enter a valid one-way distance (1–200 km).',
        hi: 'अनुमान उपलब्ध नहीं: कृपया सत्यापित कारक वाला यात्रा माध्यम चुनें और 1–200 किमी के बीच एकतरफा दूरी दर्ज करें।',
      },
      currentMode: commuteMode,
      alternativeMode: 'metro',
      distanceKm: isValidDistance ? oneWayDistanceKm : null,
      roundTripKm: null,
      currentCo2Kg: null,
      alternativeCo2Kg: null,
      estimatedSavedCo2Kg: null,
      unit: 'kg CO2e / day',
      factorVersion: factorSet.version,
      factorSource: factorSet.source,
      scope: factorSet.scope,
      methodology,
      assumptions,
      disclaimer,
    };
  }

  // Only propose walk/cycle as comparison when one-way distance <= 5 km; otherwise compare against Delhi Metro (or retain walk/cycle / Metro if already on it)
  const alternativeMode: CommuteMode =
    commuteMode === 'walk_cycle'
      ? 'walk_cycle'
      : commuteMode === 'metro'
        ? oneWayDistanceKm <= 5
          ? 'walk_cycle'
          : 'metro'
        : 'metro';

  const altFactor = factorSet.factorsKgPerPkm[alternativeMode];
  if (typeof altFactor !== 'number' || !Number.isFinite(altFactor)) {
    return {
      available: false,
      reasonUnavailable: {
        en: 'Estimate unavailable: comparison mode factor is missing in the active factor set.',
        hi: 'अनुमान उपलब्ध नहीं: सक्रिय कारक सेट में तुलना माध्यम का मान उपलब्ध नहीं है।',
      },
      currentMode: commuteMode,
      alternativeMode,
      distanceKm: oneWayDistanceKm,
      roundTripKm: null,
      currentCo2Kg: null,
      alternativeCo2Kg: null,
      estimatedSavedCo2Kg: null,
      unit: 'kg CO2e / day',
      factorVersion: factorSet.version,
      factorSource: factorSet.source,
      scope: factorSet.scope,
      methodology,
      assumptions,
      disclaimer,
    };
  }

  const roundTripKm = Math.round(oneWayDistanceKm * 2 * 10) / 10;
  const currentCo2Kg = Math.round(roundTripKm * currentFactor * 100) / 100;
  const alternativeCo2Kg = Math.round(roundTripKm * altFactor * 100) / 100;
  const estimatedSavedCo2Kg =
    Math.round(Math.max(0, currentCo2Kg - alternativeCo2Kg) * 100) / 100;

  return {
    available: true,
    currentMode: commuteMode,
    alternativeMode,
    distanceKm: oneWayDistanceKm,
    roundTripKm,
    currentCo2Kg,
    alternativeCo2Kg,
    estimatedSavedCo2Kg,
    unit: 'kg CO2e / day',
    factorVersion: factorSet.version,
    factorSource: factorSet.source,
    scope: factorSet.scope,
    methodology,
    assumptions,
    disclaimer,
  };
}
