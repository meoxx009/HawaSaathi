'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Wind,
  Sun,
  Moon,
  Monitor,
  Languages,
  MapPin,
  UserCheck,
  RefreshCw,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Info,
  Leaf,
  ShieldCheck,
  MessageSquare,
  Send,
  BarChart3,
  Users,
  Settings,
  Trash2,
  HelpCircle,
  SlidersHorizontal,
  FlaskConical,
  RotateCcw,
  Radio,
  WifiOff,
  Navigation,
} from 'lucide-react';
import {
  ActionItem,
  AqiCategory,
  AqiStatus,
  AssistantAskResponse,
  AssistantResponse,
  BudgetPreference,
  CommuteMode,
  DailyPlanApiResponse,
  DataMode,
  FreshnessState,
  IndexReading,
  Language,
  OfficialHealthGuidanceItem,
  ProfileId,
  ScheduleConstraint,
  TravelEmissionsEstimate,
  UserPreferences,
} from '@/types/hawasaathi';
import {
  getCityById,
  getCityForLocalityId,
  getLocalitiesForCity,
  getLocalityById,
} from '@/data/localities';
import { ACTION_CATALOGUE } from '@/data/actions';
import { DEFAULT_USER_PREFERENCES } from '@/lib/defaults';
import { formatIstDateTime } from '@/lib/datetime';
import { getUi } from '@/lib/i18n';
import {
  ThemePreference,
  ProgressEntryV1,
  clearLocalPreferences,
  clearLocalProgress,
  getLocalCalendarDate,
  getWeeklyProgressEntries,
  loadLocalPreferences,
  loadLocalProgress,
  saveLocalPreferences,
  saveLocalProgress,
} from '@/lib/storage';
import { ActionDetailModal } from '@/components/ActionDetailModal';
import { CitySelector } from '@/components/CitySelector';
import { OfficialHealthGuidanceSection } from '@/components/OfficialHealthGuidanceSection';
import {
  LocationLookupResult,
  requestOneTimeBrowserLocation,
} from '@/lib/location';

type LocationUiState =
  | { kind: 'idle' }
  | {
      kind: 'matched';
      confirmed: boolean;
      localityId: string;
      cityId: string;
      distanceKm: number;
      accuracyKm: number | null;
    }
  | {
      kind: 'error';
      result: Exclude<LocationLookupResult, { status: 'matched' }>;
    };

interface HawaSaathiAppProps {
  initialStatus: AqiStatus;
  initialActions: ActionItem[];
  initialEmissions: TravelEmissionsEstimate;
  initialDataMode?: DataMode;
  officialHealthGuidance?: OfficialHealthGuidanceItem[];
}

type NavTab = 'today' | 'progress' | 'community' | 'settings';

const COMMUNITY_OPTIN_KEY = 'hawasaathi_community_optin_v1';

function categoryBadgeStyle(category: AqiCategory): string {
  switch (category) {
    case 'good':
    case 'satisfactory':
      return 'border-[var(--success)]/50 bg-[var(--surface)] text-[var(--success)]';
    case 'moderate':
      return 'border-[var(--warning)]/50 bg-[var(--surface)] text-[var(--warning)]';
    case 'poor':
    case 'very_poor':
    case 'severe':
      return 'border-[var(--danger)]/50 bg-[var(--surface)] text-[var(--danger)]';
    default:
      return 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]';
  }
}

function freshnessBadgeStyle(freshness: FreshnessState): string {
  switch (freshness) {
    case 'live':
      return 'border-[var(--success)]/40 bg-[var(--surface-raised)] text-[var(--success)]';
    case 'stale':
      return 'border-[var(--warning)]/60 bg-[var(--surface-raised)] text-[var(--warning)]';
    case 'partial':
      return 'border-[var(--warning)]/50 bg-[var(--surface-raised)] text-[var(--warning)]';
    case 'sample':
      return 'border-[var(--brand-powder-blue)]/70 bg-[var(--surface-raised)] text-[var(--text-primary)]';
    case 'unavailable':
      return 'border-[var(--danger)]/50 bg-[var(--surface-raised)] text-[var(--danger)]';
  }
}

function FreshnessIcon({ freshness }: { freshness: FreshnessState }) {
  switch (freshness) {
    case 'live':
      return <Radio className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'stale':
    case 'partial':
      return <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'sample':
      return <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />;
    case 'unavailable':
      return <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />;
  }
}

function deriveDualReadings(status: AqiStatus): {
  indianReading: IndexReading;
  usReading: IndexReading;
} {
  if (status.indianAqi && status.usAqi) {
    // Support fixtures that spread buildSampleStatus() and override top-level US status fields only
    if (
      status.primaryIndexScale !== 'INDIA_CPCB_NAQI' &&
      status.usAqi.freshness === 'sample' &&
      status.freshness !== 'sample'
    ) {
      return {
        indianReading: {
          ...status.indianAqi,
          freshness: 'unavailable',
          fetchedAt: status.fetchedAt,
        },
        usReading: {
          ...status.usAqi,
          scaleLabel: status.scaleLabel,
          available:
            status.freshness !== 'unavailable' &&
            (status.aqi !== null || status.pm25 !== null || status.pm10 !== null),
          value: status.aqi,
          category: status.category,
          providerName: status.providerName,
          sourceUrl: status.sourceUrl,
          attribution: status.attribution,
          observedAt: status.observedAt,
          fetchedAt: status.fetchedAt,
          rawObservedTimestamp: status.rawObservedTimestamp,
          freshness: status.freshness,
          pollutants: [
            ...(status.pm25 !== null
              ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
              : []),
            ...(status.pm10 !== null
              ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
              : []),
          ],
        },
      };
    }

    return {
      indianReading: status.indianAqi,
      usReading: status.usAqi,
    };
  }

  const isIndiaConfirmed =
    status.primaryIndexScale === 'INDIA_CPCB_NAQI' ||
    (status.scaleLabel.en.toLowerCase().includes('cpcb') &&
      !status.scaleLabel.en.toLowerCase().includes('us'));

  const fallbackGranularity =
    status.resolutionLevel === 'city_grid'
      ? { en: 'City-level (~45 km grid)', hi: 'शहर-स्तरीय (~45 किमी ग्रिड)' }
      : {
          en: 'Locality-level (~45 km grid near locality)',
          hi: 'क्षेत्र-स्तरीय (~45 किमी ग्रिड)',
        };

  if (isIndiaConfirmed) {
    return {
      indianReading: status.indianAqi ?? {
        scale: 'INDIA_CPCB_NAQI',
        scaleLabel: status.scaleLabel,
        confirmedBySourceMetadata: true,
        available: status.freshness !== 'unavailable',
        value: status.aqi,
        category: status.category,
        providerName: status.providerName,
        sourceUrl: status.sourceUrl,
        attribution: status.attribution,
        granularity: fallbackGranularity,
        observedAt: status.observedAt,
        fetchedAt: status.fetchedAt,
        rawObservedTimestamp: status.rawObservedTimestamp,
        freshness: status.freshness,
        pollutants: [
          ...(status.pm25 !== null
            ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
            : []),
          ...(status.pm10 !== null
            ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
            : []),
        ],
      },
      usReading: status.usAqi ?? {
        scale: 'US_EPA_AQI',
        scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
        confirmedBySourceMetadata: false,
        available: false,
        value: null,
        category: 'unknown',
        providerName: 'US EPA AQI (Unavailable)',
        granularity: fallbackGranularity,
        observedAt: null,
        fetchedAt: status.fetchedAt,
        freshness: 'unavailable',
        pollutants: [],
      },
    };
  }

  return {
    indianReading: status.indianAqi ?? {
      scale: 'INDIA_CPCB_NAQI',
      scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
      confirmedBySourceMetadata: false,
      available: false,
      value: null,
      category: 'unknown',
      providerName: 'Official CPCB NAQI (Unavailable / Not Integrated)',
      sourceUrl: 'https://airquality.cpcb.gov.in/AQI_India/',
      granularity: {
        en: 'Station-level (requires verified CPCB source feed)',
        hi: 'स्टेशन-स्तरीय (सत्यापित CPCB स्रोत फ़ीड आवश्यक)',
      },
      observedAt: null,
      fetchedAt: status.fetchedAt,
      freshness: 'unavailable',
      pollutants: [],
    },
    usReading: status.usAqi ?? {
      scale: 'US_EPA_AQI',
      scaleLabel: status.scaleLabel,
      confirmedBySourceMetadata: status.freshness !== 'unavailable',
      available:
        status.freshness !== 'unavailable' &&
        (status.aqi !== null || status.pm25 !== null || status.pm10 !== null),
      value: status.aqi,
      category: status.category,
      providerName: status.providerName,
      sourceUrl: status.sourceUrl,
      attribution: status.attribution,
      granularity: fallbackGranularity,
      observedAt: status.observedAt,
      fetchedAt: status.fetchedAt,
      rawObservedTimestamp: status.rawObservedTimestamp,
      freshness: status.freshness,
      pollutants: [
        ...(status.pm25 !== null
          ? [{ pollutant: 'PM2.5' as const, value: status.pm25, unit: 'µg/m³' }]
          : []),
        ...(status.pm10 !== null
          ? [{ pollutant: 'PM10' as const, value: status.pm10, unit: 'µg/m³' }]
          : []),
      ],
    },
  };
}

function resolveIsDark(pref: ThemePreference): boolean {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return pref === 'dark' || (pref === 'system' && prefersDark);
}

function applyThemeToDom(pref: ThemePreference): boolean {
  const resolvedDark = resolveIsDark(pref);
  document.documentElement.classList.toggle('dark', resolvedDark);
  document.documentElement.setAttribute(
    'data-theme',
    resolvedDark ? 'dark' : 'light'
  );
  return resolvedDark;
}

export function HawaSaathiApp({
  initialStatus,
  initialActions,
  initialEmissions,
  initialDataMode = 'live',
  officialHealthGuidance,
}: HawaSaathiAppProps) {
  const [lang, setLang] = useState<Language>('en');
  const [themePref, setThemePref] = useState<ThemePreference>('system');
  const [resolvedDark, setResolvedDark] = useState<boolean>(false);
  const [reduceGlass, setReduceGlass] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [showRoutineFields, setShowRoutineFields] = useState<boolean>(false);

  const [localityId, setLocalityId] = useState<string>(initialStatus.localityId);
  const [dataMode, setDataMode] = useState<DataMode>(initialDataMode);
  const [aqiStatus, setAqiStatus] = useState<AqiStatus>(initialStatus);
  const [dailyPlan, setDailyPlan] = useState<ActionItem[]>(initialActions);
  const [emissions, setEmissions] =
    useState<TravelEmissionsEstimate>(initialEmissions);
  const [loadingAqi, setLoadingAqi] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);
  const [locationUiState, setLocationUiState] = useState<LocationUiState>({
    kind: 'idle',
  });
  const planRequestSeq = useRef<number>(0);
  const assistantRequestSeq = useRef<number>(0);
  const cityInputRef = useRef<HTMLInputElement | null>(null);
  const selectedCity = useMemo(
    () => getCityForLocalityId(localityId),
    [localityId]
  );
  const cityLocalities = useMemo(
    () => getLocalitiesForCity(selectedCity.id),
    [selectedCity.id]
  );

  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [distanceInput, setDistanceInput] = useState<string>('12');
  const [selectedAction, setSelectedAction] = useState<ActionItem | null>(null);

  // Bounded GenAI Assistant state (ephemeral, not retained across sessions)
  const [question, setQuestion] = useState<string>('');
  const [assistantLoading, setAssistantLoading] = useState<boolean>(false);
  const [assistantReply, setAssistantReply] =
    useState<AssistantResponse | null>(null);
  const [assistantResetNotice, setAssistantResetNotice] = useState<string | null>(
    null
  );

  // P1: Local-only weekly progress & opt-in sample-only community
  const [progressEntries, setProgressEntries] = useState<ProgressEntryV1[]>([]);
  const weeklyEntries = useMemo(
    () => getWeeklyProgressEntries(progressEntries),
    [progressEntries]
  );
  const completedTodayIds = useMemo(() => {
    const today = getLocalCalendarDate();
    return Array.from(
      new Set(
        progressEntries
          .filter((e) => e.completedOn === today)
          .map((e) => e.actionId)
      )
    );
  }, [progressEntries]);
  const completedIds = useMemo(
    () => Array.from(new Set(weeklyEntries.map((e) => e.actionId))),
    [weeklyEntries]
  );
  const actionsById = useMemo(
    () => new Map(ACTION_CATALOGUE.map((a) => [a.id, a])),
    []
  );
  const [communityOptIn, setCommunityOptIn] = useState<boolean>(false);

  // Screen-reader live announcement
  const [announcement, setAnnouncement] = useState<string>('');

  const ui = getUi(lang);

  const markUnavailableForLocality = (targetLocalityId: string) => {
    const targetLoc = getLocalityById(targetLocalityId);
    const targetCity = getCityForLocalityId(targetLocalityId);
    const fetchedAtIso = new Date().toISOString();
    const fallbackStatus: AqiStatus = {
      localityId: targetLoc.id,
      localityName: targetLoc.name,
      cityId: targetCity.id,
      cityName: targetCity.name,
      resolutionLevel: targetCity.resolutionLevel,
      primaryIndexScale: 'UNAVAILABLE',
      indianAqi: {
        scale: 'INDIA_CPCB_NAQI',
        scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
        confirmedBySourceMetadata: false,
        available: false,
        value: null,
        category: 'unknown',
        providerName: 'Official CPCB NAQI (Unavailable / Not Integrated)',
        sourceUrl: 'https://airquality.cpcb.gov.in/AQI_India/',
        granularity: {
          en: 'Station-level (requires verified CPCB source feed)',
          hi: 'स्टेशन-स्तरीय (सत्यापित CPCB स्रोत फ़ीड आवश्यक)',
        },
        observedAt: null,
        fetchedAt: fetchedAtIso,
        freshness: 'unavailable',
        pollutants: [],
      },
      usAqi: {
        scale: 'US_EPA_AQI',
        scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
        confirmedBySourceMetadata: false,
        available: false,
        value: null,
        category: 'unknown',
        providerName: 'Live AQI Provider Unavailable',
        granularity: {
          en:
            targetCity.resolutionLevel === 'city_grid'
              ? 'City-level (~45 km CAMS regional grid)'
              : 'Locality-level (~45 km CAMS regional grid near locality)',
          hi:
            targetCity.resolutionLevel === 'city_grid'
              ? 'शहर-स्तरीय (~45 किमी CAMS क्षेत्रीय ग्रिड)'
              : 'क्षेत्र-स्तरीय (क्षेत्र के पास ~45 किमी CAMS क्षेत्रीय ग्रिड)',
        },
        observedAt: null,
        fetchedAt: fetchedAtIso,
        freshness: 'unavailable',
        pollutants: [],
      },
      aqi: null,
      scaleLabel: { en: 'Unavailable', hi: 'उपलब्ध नहीं' },
      pm25: null,
      pm10: null,
      category: 'unknown',
      providerName: 'Live AQI Provider Unavailable',
      observedAt: null,
      fetchedAt: fetchedAtIso,
      updatedAt: null,
      freshness: 'unavailable',
      statusNote: {
        en: 'Live air-quality data could not be reached right now. Showing safe general guidance without fabricating a reading.',
        hi: 'इस समय लाइव वायु-गुणवत्ता डेटा उपलब्ध नहीं हो सका। बिना कोई नकली रीडिंग बनाए सुरक्षित सामान्य मार्गदर्शन दिखाया जा रहा है।',
      },
      hasValidForecast: false,
    };

    // Synchronize daily plan safely by suppressing forecast timing steps when unavailable
    const safeFallbackPlan = ACTION_CATALOGUE.filter((action) => {
      if (action.requiresForecast || action.id === 'forecast-outdoor-window') {
        return false;
      }
      if (prefs.budget === 'low_cost' && action.costCue === 'standard') {
        return false;
      }
      if (
        action.id === 'commute-metro-bus' &&
        (prefs.commuteMode === 'metro' ||
          prefs.commuteMode === 'walk_cycle' ||
          (prefs.commuteMode === 'none' && prefs.profileId !== 'commuter'))
      ) {
        return false;
      }
      return true;
    }).slice(0, 5);

    setAqiStatus(fallbackStatus);
    setDailyPlan(safeFallbackPlan);
    setAnnouncement(
      `${ui.aqiTitle}: ${targetLoc.name[lang]} — ${ui.freshness.unavailable}`
    );
  };

  const syncPlanFromServer = async (
    nextLocality: string,
    nextMode: DataMode,
    nextPrefs: UserPreferences,
    announceStatus = false
  ) => {
    const seq = ++planRequestSeq.current;
    if (announceStatus) setLoadingAqi(true);
    try {
      const res = await fetch('/api/daily-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          localityId: nextLocality,
          profile: nextPrefs.profileId,
          preferences: nextPrefs,
          language: lang,
          dataMode: nextMode,
        }),
      });
      if (res.ok && seq === planRequestSeq.current) {
        const data = (await res.json()) as DailyPlanApiResponse;
        setAqiStatus(data.status);
        setDailyPlan(data.actions);
        setEmissions(data.emissions);
        if (announceStatus) {
          setAnnouncement(
            `${ui.aqiTitle}: ${data.status.localityName[lang]} — ${ui.freshness[data.status.freshness]}`
          );
        }
      } else if (announceStatus && seq === planRequestSeq.current) {
        markUnavailableForLocality(nextLocality);
      }
    } catch {
      if (announceStatus && seq === planRequestSeq.current) {
        markUnavailableForLocality(nextLocality);
      }
    } finally {
      if (announceStatus && seq === planRequestSeq.current) {
        setLoadingAqi(false);
      }
    }
  };

  useEffect(() => {
    const id = window.setTimeout(() => {
      const saved = loadLocalPreferences();
      if (saved) {
        setLang(saved.language);
        document.documentElement.lang = saved.language;
        setThemePref(saved.theme);
        setResolvedDark(applyThemeToDom(saved.theme));
        if (saved.reduceGlass) {
          setReduceGlass(true);
          document.documentElement.classList.add('reduce-glass');
        }
        const restoredLocality = saved.localityId ?? initialStatus.localityId;
        if (saved.localityId) {
          setLocalityId(saved.localityId);
        }
        if (saved.profile || saved.preferences || saved.localityId) {
          const mergedPrefs: UserPreferences = {
            ...DEFAULT_USER_PREFERENCES,
            profileId: saved.profile ?? DEFAULT_USER_PREFERENCES.profileId,
            commuteMode:
              saved.preferences?.commuteMode ??
              DEFAULT_USER_PREFERENCES.commuteMode,
            commuteDistanceKm:
              saved.preferences?.approximateDistanceKm !== undefined
                ? saved.preferences.approximateDistanceKm
                : DEFAULT_USER_PREFERENCES.commuteDistanceKm,
            schedule:
              saved.preferences?.scheduleWindow ??
              DEFAULT_USER_PREFERENCES.schedule,
            budget:
              saved.preferences?.budgetPreference ??
              DEFAULT_USER_PREFERENCES.budget,
            hasHouseholdChildren:
              saved.preferences?.hasHouseholdChildren ??
              DEFAULT_USER_PREFERENCES.hasHouseholdChildren,
          };
          setPrefs(mergedPrefs);
          if (saved.preferences?.approximateDistanceKm) {
            setDistanceInput(String(saved.preferences.approximateDistanceKm));
          }
          // Re-sync authoritative server plan when restored preferences/locality differ from SSR default
          void syncPlanFromServer(restoredLocality, initialDataMode, mergedPrefs, false);
        }
      } else {
        setResolvedDark(applyThemeToDom('system'));
      }

      const progress = loadLocalProgress();
      if (progress.entries.length > 0) {
        setProgressEntries(progress.entries);
      }

      try {
        const savedOptIn = localStorage.getItem(COMMUNITY_OPTIN_KEY);
        if (savedOptIn === 'true') setCommunityOptIn(true);
      } catch {
        // Ignore storage errors in restricted environments
      }
    }, 0);
    return () => window.clearTimeout(id);
    // Run once on mount to hydrate local preferences & progress
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (themePref !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedDark(applyThemeToDom('system'));
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [themePref]);

  const updateThemePreference = (next: ThemePreference) => {
    setThemePref(next);
    setResolvedDark(applyThemeToDom(next));
    saveLocalPreferences({
      language: lang,
      theme: next,
      reduceGlass,
      localityId,
      prefs,
    });
  };

  const cycleThemeQuick = () => {
    updateThemePreference(resolvedDark ? 'light' : 'dark');
  };

  const toggleReduceGlass = () => {
    const next = !reduceGlass;
    setReduceGlass(next);
    document.documentElement.classList.toggle('reduce-glass', next);
    saveLocalPreferences({
      language: lang,
      theme: themePref,
      reduceGlass: next,
      localityId,
      prefs,
    });
  };

  const updatePreferences = (nextPrefs: UserPreferences) => {
    setPrefs(nextPrefs);
    saveLocalPreferences({
      language: lang,
      theme: themePref,
      reduceGlass,
      localityId,
      prefs: nextPrefs,
    });
    void syncPlanFromServer(localityId, dataMode, nextPrefs, false);
  };

  const applyLocalityChange = (nextId: string) => {
    const hadChatContext =
      assistantReply !== null ||
      assistantLoading ||
      question.trim().length > 0;
    assistantRequestSeq.current += 1;
    setAssistantLoading(false);
    setAssistantReply(null);
    setQuestion('');
    setSelectedAction(null);

    const targetLoc = getLocalityById(nextId);
    const targetCity = getCityForLocalityId(nextId);
    const targetDisplay = targetCity.hasLocalities
      ? `${targetCity.name[lang]} — ${targetLoc.name[lang]}`
      : targetCity.name[lang];

    setAssistantResetNotice(
      hadChatContext
        ? ui.chatResetNotice.replace('{city}', targetDisplay)
        : null
    );

    setLocalityId(nextId);
    saveLocalPreferences({
      language: lang,
      theme: themePref,
      reduceGlass,
      localityId: nextId,
      prefs,
    });
    void syncPlanFromServer(nextId, dataMode, prefs, true);
  };

  const handleLocalityChange = (nextId: string) => {
    setLocationUiState({ kind: 'idle' });
    applyLocalityChange(nextId);
  };

  const handleCitySelect = (nextCityId: string) => {
    const city = getCityById(nextCityId);
    handleLocalityChange(city.defaultLocalityId);
  };

  const handleUseMyLocation = async () => {
    if (locating) return;
    setLocating(true);
    try {
      const result = await requestOneTimeBrowserLocation();
      if (result.status === 'matched') {
        const matchedLoc = getLocalityById(result.localityId);
        const matchedCity = getCityById(result.cityId);
        const displayName = matchedCity.hasLocalities
          ? `${matchedCity.name[lang]} — ${matchedLoc.name[lang]}`
          : matchedCity.name[lang];
        setLocationUiState({
          kind: 'matched',
          confirmed: false,
          localityId: result.localityId,
          cityId: result.cityId,
          distanceKm: result.distanceKm,
          accuracyKm: result.accuracyKm,
        });
        setAnnouncement(`${ui.locationMatchTitle}: ${displayName}`);
      } else {
        setLocationUiState({ kind: 'error', result });
        setAnnouncement(ui.locationErrorTitle);
      }
    } finally {
      setLocating(false);
    }
  };

  const confirmLocationMatch = () => {
    if (locationUiState.kind !== 'matched') return;
    const { localityId: matchedLocalityId, cityId, distanceKm, accuracyKm } =
      locationUiState;
    applyLocalityChange(matchedLocalityId);
    setLocationUiState({
      kind: 'matched',
      confirmed: true,
      localityId: matchedLocalityId,
      cityId,
      distanceKm,
      accuracyKm,
    });
  };

  const dismissOrChangeLocation = () => {
    setLocationUiState({ kind: 'idle' });
    focusCitySelector();
  };

  const focusCitySelector = () => {
    setActiveTab('today');
    window.setTimeout(() => {
      cityInputRef.current?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'center',
      });
      cityInputRef.current?.focus();
    }, 0);
  };

  const handleDataModeChange = (nextMode: DataMode) => {
    setDataMode(nextMode);
    setAssistantReply(null);
    void syncPlanFromServer(localityId, nextMode, prefs, true);
  };

  const handleDistanceChange = (raw: string) => {
    setDistanceInput(raw);
    const parsed = Number(raw);
    const nextDist =
      raw.trim() === '' ||
      Number.isNaN(parsed) ||
      parsed <= 0 ||
      parsed > 200
        ? null
        : parsed;
    updatePreferences({ ...prefs, commuteDistanceKm: nextDist });
  };

  const switchLanguage = (nextLang: Language) => {
    setLang(nextLang);
    setAssistantReply(null);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = nextLang;
    }
    saveLocalPreferences({
      language: nextLang,
      theme: themePref,
      reduceGlass,
      localityId,
      prefs,
    });
  };

  const resetPreferences = () => {
    setPrefs(DEFAULT_USER_PREFERENCES);
    setDistanceInput(String(DEFAULT_USER_PREFERENCES.commuteDistanceKm ?? ''));
    setProgressEntries([]);
    setCommunityOptIn(false);
    setQuestion('');
    setAssistantReply(null);
    setSelectedAction(null);
    setLocationUiState({ kind: 'idle' });
    setReduceGlass(false);
    setThemePref('system');
    setResolvedDark(applyThemeToDom('system'));
    document.documentElement.classList.remove('reduce-glass');
    clearLocalPreferences();
    clearLocalProgress();
    try {
      localStorage.removeItem(COMMUNITY_OPTIN_KEY);
    } catch {
      // Ignore
    }
    setAnnouncement(ui.resetPrefsBtn);
    void syncPlanFromServer(
      localityId,
      dataMode,
      DEFAULT_USER_PREFERENCES,
      false
    );
  };

  const toggleActionDone = (action: ActionItem) => {
    const today = getLocalCalendarDate();
    setProgressEntries((prev) => {
      const alreadyDoneToday = prev.some(
        (e) => e.actionId === action.id && e.completedOn === today
      );
      const next = alreadyDoneToday
        ? prev.filter(
            (e) => !(e.actionId === action.id && e.completedOn === today)
          )
        : [...prev, { actionId: action.id, completedOn: today }];
      setAnnouncement(
        alreadyDoneToday
          ? `${action.title[lang]} — ${ui.undoDone}`
          : `${action.title[lang]} — ${ui.markedDone}`
      );
      saveLocalProgress(next);
      return next;
    });
  };

  const clearProgress = () => {
    setProgressEntries([]);
    clearLocalProgress();
  };

  const toggleCommunityOptIn = () => {
    const next = !communityOptIn;
    setCommunityOptIn(next);
    try {
      localStorage.setItem(COMMUNITY_OPTIN_KEY, String(next));
    } catch {
      // Ignore
    }
  };

  const askAssistant = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    if (promptText) setQuestion(promptText);
    const seq = ++assistantRequestSeq.current;
    setAssistantResetNotice(null);
    setAssistantLoading(true);
    try {
      const res = await fetch('/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          localityId,
          profile: prefs.profileId,
          language: lang,
          question: q,
          currentActionIds: dailyPlan.map((a) => a.id),
          dataMode,
          preferences: prefs,
        }),
      });
      if (seq !== assistantRequestSeq.current) return;
      if (res.ok) {
        const data = (await res.json()) as AssistantAskResponse;
        if (seq !== assistantRequestSeq.current) return;
        const mappedMode: AssistantResponse['mode'] =
          data.mode ??
          (data.category === 'answered'
            ? 'gemini'
            : data.category === 'fallback'
              ? 'fallback'
              : 'refusal');
        setAssistantReply({
          answer: data.answer,
          mode: mappedMode,
          citations: data.citations,
          sources: data.sources,
          disclaimer: data.disclaimer,
        });
      } else {
        setAssistantReply({
          answer:
            res.status === 429
              ? lang === 'hi'
                ? 'बहुत अधिक अनुरोध भेजे गए हैं। कृपया थोड़ी देर बाद पुनः प्रयास करें या ऊपर दी गई योजना देखें।'
                : 'Too many assistant questions sent right now. Please wait briefly or refer to the validated status and daily plan above.'
              : lang === 'hi'
                ? 'सहायक अभी उत्तर नहीं दे सका। कृपया ऊपर दी गई सत्यापित रीडिंग और कार्य योजना देखें।'
                : 'Assistant could not answer right now. Please refer to the validated status and daily plan above.',
          mode: 'fallback',
          citations: [aqiStatus.providerName],
          disclaimer: ui.footerDisclaimer,
        });
      }
    } catch {
      if (seq !== assistantRequestSeq.current) return;
      setAssistantReply({
        answer:
          lang === 'hi'
            ? 'सहायक अभी उपलब्ध नहीं है। कृपया ऊपर दी गई सत्यापित रीडिंग और कार्य योजना देखें।'
            : 'Assistant is temporarily unavailable. Please refer to the validated status and daily plan above.',
        mode: 'fallback',
        citations: [aqiStatus.providerName],
        disclaimer: ui.footerDisclaimer,
      });
    } finally {
      if (seq === assistantRequestSeq.current) {
        setAssistantLoading(false);
      }
    }
  };

  const { indianReading, usReading } = useMemo(
    () => deriveDualReadings(aqiStatus),
    [aqiStatus]
  );

  const indianConfirmedAvailable =
    indianReading.available && indianReading.confirmedBySourceMetadata;

  const formattedObservedAt = useMemo(() => {
    const rawObserved =
      aqiStatus.freshness === 'sample' || aqiStatus.freshness === 'unavailable'
        ? null
        : aqiStatus.observedAt ?? aqiStatus.updatedAt;
    return formatIstDateTime(rawObserved, lang, ui.timestampUnavailable);
  }, [
    aqiStatus.freshness,
    aqiStatus.observedAt,
    aqiStatus.updatedAt,
    lang,
    ui.timestampUnavailable,
  ]);

  const formattedIndianObservedAt = useMemo(
    () =>
      formatIstDateTime(
        indianReading.freshness === 'sample' ||
          indianReading.freshness === 'unavailable'
          ? null
          : indianReading.observedAt,
        lang,
        ui.timestampUnavailable
      ),
    [indianReading.freshness, indianReading.observedAt, lang, ui.timestampUnavailable]
  );

  const formattedIndianFetchedAt = useMemo(
    () =>
      formatIstDateTime(
        indianReading.fetchedAt,
        lang,
        ui.timestampUnavailable
      ),
    [indianReading.fetchedAt, lang, ui.timestampUnavailable]
  );

  const formattedUsObservedAt = useMemo(
    () =>
      formatIstDateTime(
        usReading.freshness === 'sample' || usReading.freshness === 'unavailable'
          ? null
          : usReading.observedAt,
        lang,
        ui.timestampUnavailable
      ),
    [usReading.freshness, usReading.observedAt, lang, ui.timestampUnavailable]
  );

  const formattedUsFetchedAt = useMemo(
    () =>
      formatIstDateTime(
        usReading.fetchedAt ??
          (usReading.freshness === 'sample' ? aqiStatus.updatedAt : null),
        lang,
        ui.timestampUnavailable
      ),
    [
      aqiStatus.updatedAt,
      lang,
      ui.timestampUnavailable,
      usReading.fetchedAt,
      usReading.freshness,
    ]
  );

  const formattedForecastTime = useMemo(
    () =>
      formatIstDateTime(
        aqiStatus.forecastTimestamp ??
          aqiStatus.observedAt ??
          aqiStatus.fetchedAt,
        lang,
        ui.timestampUnavailable
      ),
    [
      aqiStatus.fetchedAt,
      aqiStatus.forecastTimestamp,
      aqiStatus.observedAt,
      lang,
      ui.timestampUnavailable,
    ]
  );

  const isSampleMode = aqiStatus.freshness === 'sample';

  const navItems: Array<{ id: NavTab; label: string; icon: typeof ShieldCheck }> =
    [
      { id: 'today', label: ui.navPlan, icon: ShieldCheck },
      { id: 'progress', label: ui.navProgress, icon: BarChart3 },
      { id: 'community', label: ui.navCommunity, icon: Users },
      { id: 'settings', label: ui.navSettings, icon: Settings },
    ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--text-primary)]">
      {/* Skip to main content link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--brand-racing-orange)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--cta-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
      >
        {lang === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>

      {/* Screen-reader polite status announcement */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Compact Floating Glass Header (sticky on sm+ viewports; scrolls naturally on narrow mobile so bottom nav stays unobstructed) */}
      <header className="z-30 px-3 pt-3 sm:sticky sm:top-0 sm:px-4">
        <div className="glass-panel mx-auto max-w-4xl px-4 py-2.5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)] shadow-sm">
                <Wind className="h-5 w-5" aria-hidden="true" />
              </div>
              <h1 className="text-lg font-bold tracking-tight leading-none">
                {ui.brand}
              </h1>
              {(() => {
                const activeLoc = getLocalityById(localityId);
                const granularitySummary = selectedCity.hasLocalities
                  ? `${activeLoc.name[lang]} · ${ui.headerLocalityShort}`
                  : ui.headerCityLevelShort;
                const badgeText = `${selectedCity.name[lang]} · ${granularitySummary}`;
                return (
                  <button
                    type="button"
                    id="header-city-badge"
                    data-testid="header-city-badge"
                    onClick={focusCitySelector}
                    aria-label={`${ui.headerCityPrefix} ${badgeText}`}
                    className="inline-flex max-w-[240px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] sm:max-w-none"
                  >
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0 text-[var(--brand-racing-orange)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">{badgeText}</span>
                  </button>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="data-mode-select">
                {ui.dataModeLabel}
              </label>
              <select
                id="data-mode-select"
                value={dataMode}
                onChange={(e) =>
                  handleDataModeChange(e.target.value as DataMode)
                }
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {(Object.keys(ui.dataModes) as DataMode[]).map((m) => (
                  <option key={m} value={m}>
                    {ui.dataModes[m]}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => switchLanguage(lang === 'en' ? 'hi' : 'en')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                <Languages className="h-4 w-4" aria-hidden="true" />
                {ui.langToggle}
              </button>

              <button
                type="button"
                onClick={cycleThemeQuick}
                aria-label={
                  resolvedDark ? ui.themeLight : ui.themeDark
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {resolvedDark ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {resolvedDark ? ui.themeLight : ui.themeDark}
                </span>
              </button>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary"
            className="mt-2.5 hidden gap-2 border-t border-[var(--border)] pt-2.5 sm:flex"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                    isActive
                      ? 'bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)]'
                      : 'bg-[var(--surface)]/75 text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                  {item.id === 'progress' && completedIds.length > 0 && (
                    <span className="rounded-full bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-primary)]">
                      {completedIds.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Centered Reading Column (720–900 px range per Design Spec) */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pt-5 pb-24 focus:outline-none sm:pb-8"
      >
        {/* Persistent Sample Demo Mode Banner */}
        {isSampleMode && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[var(--warning)]/50 bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--warning)] shadow-sm"
          >
            <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ui.sampleBannerText}</span>
          </div>
        )}

        {activeTab === 'today' && (
          <>
            {/* Compact Locality & Profile Bar (progressive disclosure for routine) */}
            <section
              aria-labelledby="setup-heading"
              className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2
                    id="setup-heading"
                    className="flex items-center gap-2 text-base font-bold"
                  >
                    <UserCheck
                      className="h-4 w-4 text-[var(--brand-racing-orange)]"
                      aria-hidden="true"
                    />
                    {ui.setupTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {ui.setupSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRoutineFields((v) => !v)}
                    aria-expanded={showRoutineFields}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                  >
                    <SlidersHorizontal
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    {showRoutineFields
                      ? ui.skipOptional
                      : ui.showRoutineOptions}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void syncPlanFromServer(localityId, dataMode, prefs, true)
                    }
                    disabled={loadingAqi}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-racing-orange)] px-3 py-1.5 text-xs font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingAqi ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {ui.refreshBtn}
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CitySelector
                  selectedCityId={selectedCity.id}
                  lang={lang}
                  onSelectCity={handleCitySelect}
                  focusInputRef={cityInputRef}
                />

                {cityLocalities.length > 0 ? (
                  <div>
                    <label
                      htmlFor="locality-select"
                      className="mb-1 flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {ui.localityLabel}
                    </label>
                    <select
                      id="locality-select"
                      value={localityId}
                      onChange={(e) => handleLocalityChange(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                    >
                      {cityLocalities.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name[lang]} ({loc.zone[lang]})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div
                    data-testid="city-level-resolution-box"
                    className="flex flex-col justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                  >
                    <span className="inline-flex w-fit items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                      {ui.cityLevelBadge}
                    </span>
                    <p className="mt-1">
                      {ui.cityNoStationsNote.replace(
                        '{city}',
                        selectedCity.name[lang]
                      )}
                    </p>
                  </div>
                )}

                <div className="sm:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]/60 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <p
                      id="location-prepermission-note"
                      className="min-w-0 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]"
                    >
                      {ui.locationPrePermissionNote}
                    </p>
                    <button
                      type="button"
                      id="use-location-btn"
                      onClick={() => void handleUseMyLocation()}
                      disabled={locating}
                      aria-describedby="location-prepermission-note"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
                    >
                      <Navigation
                        className={`h-3.5 w-3.5 text-[var(--brand-racing-orange)] ${locating ? 'animate-pulse' : ''}`}
                        aria-hidden="true"
                      />
                      {locating ? ui.useLocationLoading : ui.useLocationBtn}
                    </button>
                  </div>

                  {locationUiState.kind === 'matched' && (() => {
                    const matchedLoc = getLocalityById(locationUiState.localityId);
                    const matchedCity = getCityById(locationUiState.cityId);
                    const displayName = matchedCity.hasLocalities
                      ? `${matchedCity.name[lang]} — ${matchedLoc.name[lang]}`
                      : matchedCity.name[lang];

                    return (
                      <div
                        role="status"
                        data-testid="location-match-card"
                        className="mt-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
                      >
                        {!locationUiState.confirmed ? (
                          <>
                            <div className="font-bold text-[var(--text-primary)]">
                              {ui.locationMatchTitle}
                            </div>
                            <p className="mt-1 text-[var(--text-secondary)]">
                              {ui.locationMatchBody
                                .replace('{name}', displayName)
                                .replace(
                                  '{distance}',
                                  String(locationUiState.distanceKm)
                                )}
                              {locationUiState.accuracyKm !== null &&
                                locationUiState.accuracyKm > 2 &&
                                ` ${ui.locationAccuracyCaveat.replace(
                                  '{accuracy}',
                                  String(locationUiState.accuracyKm)
                                )}`}
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              <button
                                type="button"
                                data-testid="confirm-location-match"
                                onClick={confirmLocationMatch}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-racing-orange)] px-3 py-1.5 text-xs font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {ui.locationConfirmBtn.replace(
                                  '{name}',
                                  displayName
                                )}
                              </button>
                              <button
                                type="button"
                                data-testid="change-location-match"
                                onClick={dismissOrChangeLocation}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                              >
                                {ui.locationChangeBtn}
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-bold text-[var(--success)]">
                              {ui.locationConfirmedTitle.replace(
                                '{name}',
                                displayName
                              )}
                            </div>
                            <p className="mt-1 text-[var(--text-secondary)]">
                              {ui.locationConfirmedCaveat.replace(
                                '{distance}',
                                String(locationUiState.distanceKm)
                              )}
                            </p>
                            {!loadingAqi &&
                              aqiStatus.freshness === 'unavailable' && (
                                <p
                                  data-testid="location-provider-outage-note"
                                  className="mt-1.5 rounded-lg border border-[var(--danger)]/40 bg-[var(--surface-raised)] px-2.5 py-1.5 text-[var(--text-primary)]"
                                >
                                  {ui.locationOutageNote}
                                </p>
                              )}
                            <div className="mt-2">
                              <button
                                type="button"
                                data-testid="change-location-match"
                                onClick={dismissOrChangeLocation}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                              >
                                {ui.locationChangeBtn}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {locationUiState.kind === 'error' && (() => {
                    const errResult = locationUiState.result;
                    let errMsg = '';
                    if (errResult.status === 'no_nearby_city') {
                      const closest = getCityById(errResult.closestCityId);
                      errMsg = ui.locationErrors.no_nearby_city
                        .replace('{closest}', closest.name[lang])
                        .replace('{distance}', String(errResult.distanceKm));
                    } else {
                      errMsg = ui.locationErrors[errResult.status];
                    }

                    return (
                      <div
                        role="status"
                        data-testid="location-error-card"
                        className="mt-2.5 rounded-xl border border-[var(--warning)]/50 bg-[var(--surface)] p-3 text-xs"
                      >
                        <div className="flex items-start gap-2">
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-bold text-[var(--text-primary)]">
                              {ui.locationErrorTitle}
                            </div>
                            <p className="mt-0.5 text-[var(--text-secondary)]">
                              {errMsg}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            data-testid="location-manual-fallback-btn"
                            onClick={dismissOrChangeLocation}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                          >
                            {ui.locationPickManualBtn}
                          </button>
                          {(errResult.status === 'timeout' ||
                            errResult.status === 'position_unavailable') && (
                            <button
                              type="button"
                              data-testid="location-retry-btn"
                              onClick={() => void handleUseMyLocation()}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                            >
                              {ui.locationRetryBtn}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="profile-select"
                    className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {ui.profileLabel}
                  </label>
                  <select
                    id="profile-select"
                    value={prefs.profileId}
                    onChange={(e) =>
                      updatePreferences({
                        ...prefs,
                        profileId: e.target.value as ProfileId,
                      })
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                  >
                    {(Object.keys(ui.profiles) as ProfileId[]).map((pid) => (
                      <option key={pid} value={pid}>
                        {ui.profiles[pid]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {showRoutineFields && (
                <div className="mt-4 space-y-4 border-t border-[var(--border)] pt-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="commute-select"
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {ui.commuteModeLabel}
                      </label>
                      <select
                        id="commute-select"
                        value={prefs.commuteMode}
                        onChange={(e) =>
                          updatePreferences({
                            ...prefs,
                            commuteMode: e.target.value as CommuteMode,
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                      >
                        {(Object.keys(ui.commuteModes) as CommuteMode[]).map(
                          (cm) => (
                            <option key={cm} value={cm}>
                              {ui.commuteModes[cm]}
                            </option>
                          )
                        )}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="distance-input"
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {ui.commuteDistanceLabel}
                      </label>
                      <input
                        id="distance-input"
                        type="number"
                        min={1}
                        max={200}
                        inputMode="decimal"
                        value={distanceInput}
                        onChange={(e) => handleDistanceChange(e.target.value)}
                        placeholder={ui.commuteDistancePlaceholder}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="schedule-select"
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {ui.scheduleLabel}
                      </label>
                      <select
                        id="schedule-select"
                        value={prefs.schedule}
                        onChange={(e) =>
                          updatePreferences({
                            ...prefs,
                            schedule: e.target.value as ScheduleConstraint,
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                      >
                        {(
                          Object.keys(ui.schedules) as ScheduleConstraint[]
                        ).map((sc) => (
                          <option key={sc} value={sc}>
                            {ui.schedules[sc]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="budget-select"
                        className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]"
                      >
                        {ui.budgetLabel}
                      </label>
                      <select
                        id="budget-select"
                        value={prefs.budget}
                        onChange={(e) =>
                          updatePreferences({
                            ...prefs,
                            budget: e.target.value as BudgetPreference,
                          })
                        }
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                      >
                        {(Object.keys(ui.budgets) as BudgetPreference[]).map(
                          (b) => (
                            <option key={b} value={b}>
                              {ui.budgets[b]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="children-checkbox"
                      type="checkbox"
                      checked={prefs.hasHouseholdChildren}
                      onChange={(e) =>
                        updatePreferences({
                          ...prefs,
                          hasHouseholdChildren: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-[var(--border)] accent-[var(--brand-racing-orange)]"
                    />
                    <label
                      htmlFor="children-checkbox"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {ui.householdChildrenLabel}
                    </label>
                  </div>
                </div>
              )}
            </section>

            {/* Primary Air Status Card (Solid surface for maximum contrast & clarity) */}
            <section
              aria-labelledby="aqi-status-heading"
              className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
            >
              {loadingAqi ? (
                <div className="space-y-3" aria-busy="true">
                  <div className="h-5 w-48 rounded bg-[var(--surface-raised)]" />
                  <div className="h-4 w-full max-w-md rounded bg-[var(--surface-raised)]" />
                  <div className="h-16 w-full rounded-2xl bg-[var(--surface-raised)]" />
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ui.loadingAqi}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id="aqi-status-heading"
                        className="text-base font-bold"
                      >
                        {ui.aqiTitle}:{' '}
                        {selectedCity.hasLocalities &&
                        aqiStatus.localityId !== selectedCity.id
                          ? `${selectedCity.name[lang]} — ${aqiStatus.localityName[lang]}`
                          : selectedCity.name[lang]}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${freshnessBadgeStyle(
                          aqiStatus.freshness
                        )}`}
                      >
                        <FreshnessIcon freshness={aqiStatus.freshness} />
                        {ui.freshness[aqiStatus.freshness]}
                      </span>
                      <span
                        data-testid="status-resolution-badge"
                        className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]"
                      >
                        {(aqiStatus.resolutionLevel ??
                          selectedCity.resolutionLevel) === 'city_grid'
                          ? ui.cityLevelBadge
                          : ui.localityGridBadge}
                      </span>
                    </div>

                    <p className="text-sm text-[var(--text-secondary)]">
                      {aqiStatus.statusNote[lang]}
                    </p>

                    {(aqiStatus.freshness === 'partial' ||
                      indianReading.isPartial ||
                      usReading.isPartial) && (
                      <div
                        role="status"
                        data-testid="partial-index-warning"
                        className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/50 bg-[var(--surface-raised)] p-3 text-xs text-[var(--text-primary)]"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                          aria-hidden="true"
                        />
                        <div>
                          <div className="font-bold text-[var(--warning)]">
                            {ui.partialWarningTitle}
                          </div>
                          <p className="mt-0.5 text-[var(--text-secondary)]">
                            {ui.partialWarningBody}
                          </p>
                        </div>
                      </div>
                    )}

                    {aqiStatus.freshness === 'stale' && (
                      <div
                        role="status"
                        className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/50 bg-[var(--surface-raised)] p-3 text-xs text-[var(--text-primary)]"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                          aria-hidden="true"
                        />
                        <div>
                          <div className="font-bold text-[var(--warning)]">
                            {ui.staleWarningTitle}
                          </div>
                          <p className="mt-0.5 text-[var(--text-secondary)]">
                            {ui.staleWarningBody.replace('{time}', formattedObservedAt)}
                          </p>
                        </div>
                      </div>
                    )}

                    {aqiStatus.freshness === 'unavailable' && (
                      <div
                        role="status"
                        className="flex flex-col gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--surface-raised)] p-3 text-xs text-[var(--text-primary)]"
                      >
                        <div className="flex items-start gap-2">
                          <WifiOff
                            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]"
                            aria-hidden="true"
                          />
                          <p className="text-[var(--text-secondary)]">
                            {ui.unavailableWarningBody}
                          </p>
                        </div>
                        <div>
                          <button
                            type="button"
                            onClick={focusCitySelector}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                          >
                            <MapPin
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {ui.citySwitchAnother}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Primary Card: India CPCB NAQI (confirmed metadata only) */}
                  <div
                    data-testid="indian-aqi-primary-card"
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4"
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[var(--text-primary)]">
                            {ui.indianCardTitle}
                          </h3>
                          {indianConfirmedAvailable ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${freshnessBadgeStyle(
                                indianReading.freshness
                              )}`}
                            >
                              {ui.freshness[indianReading.freshness]}
                            </span>
                          ) : (
                            <span
                              data-testid="indian-aqi-unavailable-badge"
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                            >
                              {ui.indianUnavailableBadge}
                            </span>
                          )}
                        </div>

                        {indianConfirmedAvailable ? (
                          <>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                              <span>
                                <strong>{ui.sourceLabel}:</strong>{' '}
                                {indianReading.sourceUrl ? (
                                  <a
                                    href={indianReading.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)]"
                                  >
                                    {indianReading.providerName}
                                  </a>
                                ) : (
                                  indianReading.providerName
                                )}
                              </span>
                              <span>
                                <strong>{ui.granularityLabel}:</strong>{' '}
                                {indianReading.granularity[lang]}
                              </span>
                              <span>
                                <strong>{ui.observedLabel}:</strong>{' '}
                                <span className="tabular-nums">
                                  {formattedIndianObservedAt}
                                </span>
                              </span>
                              <span>
                                <strong>{ui.fetchedLabel}:</strong>{' '}
                                <span className="tabular-nums">
                                  {formattedIndianFetchedAt}
                                </span>
                              </span>
                            </div>
                            {indianReading.attribution && (
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                {indianReading.attribution}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                            {indianReading.note?.[lang] ?? ui.indianUnavailableHint}{' '}
                            <a
                              href="https://airquality.cpcb.gov.in/AQI_India/"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold underline underline-offset-2 hover:text-[var(--text-primary)]"
                            >
                              CPCB
                            </a>
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                        <div className="text-center">
                          <div className="text-3xl font-extrabold tabular-nums">
                            {indianConfirmedAvailable &&
                            indianReading.value !== null
                              ? indianReading.value
                              : '—'}
                          </div>
                          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                            {indianReading.scaleLabel[lang]}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${categoryBadgeStyle(
                              indianConfirmedAvailable
                                ? indianReading.category
                                : 'unknown'
                            )}`}
                          >
                            {ui.indianCategories[
                              indianConfirmedAvailable
                                ? indianReading.category
                                : 'unknown'
                            ]}
                          </span>
                          {indianConfirmedAvailable &&
                            indianReading.pollutants.length > 0 && (
                              <div className="flex flex-wrap gap-2.5 text-xs text-[var(--text-secondary)]">
                                {indianReading.pollutants.map((p) => (
                                  <span key={p.pollutant}>
                                    {p.pollutant}:{' '}
                                    <strong className="tabular-nums text-[var(--text-primary)]">
                                      {p.value} {p.unit}
                                    </strong>
                                  </span>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Separate Secondary Card: US EPA AQI (independent provider/source/scale/time/freshness) */}
                  <div
                    data-testid="us-aqi-secondary-card"
                    className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">
                          {ui.usSecondaryTitle}
                        </h3>
                        <span
                          data-testid="us-aqi-freshness"
                          className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                        >
                          {`${ui.usAqiFreshnessLabel}: ${ui.freshness[usReading.freshness]}`}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span>
                          <strong>{ui.sourceLabel}:</strong>{' '}
                          {usReading.sourceUrl ? (
                            <a
                              href={usReading.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)]"
                            >
                              {usReading.providerName}
                            </a>
                          ) : (
                            usReading.providerName
                          )}
                        </span>
                        <span>
                          <strong>{ui.granularityLabel}:</strong>{' '}
                          {usReading.granularity[lang]}
                        </span>
                        {usReading.freshness === 'sample' ? (
                          <span>
                            <strong>{ui.sampleTimeLabel}:</strong>{' '}
                            <span className="tabular-nums">
                              {formattedUsFetchedAt}
                            </span>
                          </span>
                        ) : (
                          <>
                            <span>
                              <strong>
                                {indianConfirmedAvailable
                                  ? ui.usAqiObservedLabel
                                  : ui.observedLabel}
                                :
                              </strong>{' '}
                              <span className="tabular-nums">
                                {formattedUsObservedAt}
                              </span>
                            </span>
                            <span>
                              <strong>
                                {indianConfirmedAvailable
                                  ? ui.usAqiFetchedLabel
                                  : usReading.freshness === 'unavailable'
                                    ? ui.lastCheckedLabel
                                    : ui.fetchedLabel}
                                :
                              </strong>{' '}
                              <span className="tabular-nums">
                                {formattedUsFetchedAt}
                              </span>
                            </span>
                          </>
                        )}
                      </div>

                      {usReading.attribution && (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {usReading.attribution.includes('CC BY 4.0') ? (
                            <>
                              {usReading.attribution.split('CC BY 4.0')[0]}
                              <a
                                href="https://creativecommons.org/licenses/by/4.0/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)]"
                              >
                                CC BY 4.0
                              </a>
                              {usReading.attribution.split('CC BY 4.0')[1]}
                            </>
                          ) : (
                            usReading.attribution
                          )}
                        </p>
                      )}
                    </div>

                    {/* Numeric US AQI + Category Box */}
                    <div className="flex flex-wrap shrink-0 items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                      <div className="text-center">
                        <div className="text-4xl font-extrabold tabular-nums">
                          {usReading.value !== null ? usReading.value : '—'}
                        </div>
                        <div className="text-xs font-medium text-[var(--text-secondary)]">
                          {usReading.scaleLabel[lang]}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${categoryBadgeStyle(
                            usReading.category
                          )}`}
                        >
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {ui.categories[usReading.category]}
                        </span>

                        <div className="flex gap-3 text-xs text-[var(--text-secondary)]">
                          {(() => {
                            const pm25Val =
                              usReading.pollutants.find((p) => p.pollutant === 'PM2.5')
                                ?.value ?? aqiStatus.pm25;
                            const pm10Val =
                              usReading.pollutants.find((p) => p.pollutant === 'PM10')
                                ?.value ?? aqiStatus.pm10;
                            return (
                              <>
                                <span>
                                  {ui.pm25Label}:{' '}
                                  <strong className="tabular-nums text-[var(--text-primary)]">
                                    {pm25Val !== null ? `${pm25Val} µg/m³` : '—'}
                                  </strong>
                                </span>
                                <span>
                                  {ui.pm10Label}:{' '}
                                  <strong className="tabular-nums text-[var(--text-primary)]">
                                    {pm10Val !== null ? `${pm10Val} µg/m³` : '—'}
                                  </strong>
                                </span>
                              </>
                            );
                          })()}
                        </div>
                        {usReading.value !== null && (
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {ui.scaleNotNaqi}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {aqiStatus.hasValidForecast &&
                    aqiStatus.forecastWindow &&
                    aqiStatus.freshness !== 'stale' &&
                    aqiStatus.freshness !== 'unavailable' && (
                      <div
                        data-testid="forecast-card"
                        className="space-y-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3 text-xs"
                      >
                        <div className="font-bold text-[var(--text-primary)]">
                          {ui.forecastHeading}
                        </div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          <strong>{ui.forecastLabel}:</strong>{' '}
                          {aqiStatus.forecastWindow[lang]}
                        </p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                          <span>
                            <strong>{ui.forecastSourceLabel}:</strong>{' '}
                            {aqiStatus.forecastSource ?? usReading.providerName}
                          </span>
                          <span>
                            <strong>{ui.forecastScaleLabel}:</strong>{' '}
                            {aqiStatus.forecastScaleLabel?.[lang] ??
                              usReading.scaleLabel[lang]}
                          </span>
                          <span>
                            <strong>{ui.forecastTimestampLabel}:</strong>{' '}
                            <span className="tabular-nums">
                              {formattedForecastTime}
                            </span>
                          </span>
                          <span>
                            <strong>{ui.forecastFreshnessLabel}:</strong>{' '}
                            {ui.freshness[aqiStatus.freshness]}
                          </span>
                        </div>
                      </div>
                    )}

                  <p className="flex items-start gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Info
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    {ui.indoorCaveat}
                  </p>
                </div>
              )}
            </section>

            {/* Daily Action Plan */}
            <section aria-labelledby="plan-heading" className="space-y-3">
              <div>
                <h2 id="plan-heading" className="text-lg font-bold">
                  {ui.planTitle}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {ui.planSubtitle}
                </p>
              </div>

              {loadingAqi ? (
                <div
                  data-testid="daily-plan-loading"
                  aria-busy="true"
                  className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 text-xs text-[var(--text-secondary)] shadow-sm"
                >
                  {ui.loadingPlan}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {dailyPlan.map((action) => {
                  const isExposure = action.impactType === 'exposure_conscious';
                  const isEmissions =
                    action.impactType === 'estimated_travel_emissions';
                  const isDone = completedTodayIds.includes(action.id);
                  return (
                    <article
                      key={action.id}
                      className="flex flex-col justify-between rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] ${
                              isExposure
                                ? 'bg-[var(--brand-powder-blue)]/35'
                                : isEmissions
                                  ? 'bg-[var(--surface-raised)]'
                                  : 'bg-[var(--background)]'
                            }`}
                          >
                            {isExposure ? (
                              <ShieldCheck
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            ) : isEmissions ? (
                              <Leaf className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Info className="h-3 w-3" aria-hidden="true" />
                            )}
                            {ui.impactTypes[action.impactType]}
                          </span>

                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            <span className="rounded-md bg-[var(--surface-raised)] px-2 py-0.5">
                              {ui.actionCategories[action.category]}
                            </span>
                            <span className="rounded-md bg-[var(--surface-raised)] px-2 py-0.5">
                              {ui.costCues[action.costCue]}
                            </span>
                          </div>
                        </div>

                        <h3 className="text-base font-bold leading-snug">
                          {action.title[lang]}
                        </h3>

                        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                          {action.summary[lang]}
                        </p>

                        <p className="text-xs text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">
                            {ui.detailWhy}:
                          </strong>{' '}
                          {action.reason[lang]}
                        </p>

                        {action.conditionalNote && (
                          <p className="rounded-xl bg-[var(--surface-raised)] px-3 py-2 text-xs text-[var(--text-secondary)]">
                            {action.conditionalNote[lang]}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                        <button
                          type="button"
                          onClick={() => toggleActionDone(action)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                            isDone
                              ? 'border border-[var(--success)]/40 bg-[var(--surface-raised)] text-[var(--success)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle className="h-4 w-4" aria-hidden="true" />
                          )}
                          {isDone ? `${ui.markedDone} (${ui.undoDone})` : ui.markDone}
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedAction(action)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                        >
                          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          {ui.whyAndLimits}
                        </button>
                      </div>
                    </article>
                  );
                })}
                </div>
              )}
            </section>

            {/* Travel Emissions Estimator */}
            <section
              aria-labelledby="emissions-heading"
              className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="emissions-heading"
                  className="flex items-center gap-2 text-base font-bold"
                >
                  <Leaf
                    className="h-4 w-4 text-[var(--brand-racing-orange)]"
                    aria-hidden="true"
                  />
                  {ui.emissionsTitle}
                </h2>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-0.5 text-[11px] font-semibold">
                  {ui.impactTypes.estimated_travel_emissions}
                </span>
              </div>

              {!emissions.available ? (
                <p className="mt-3 rounded-xl bg-[var(--surface-raised)] p-3 text-sm text-[var(--text-secondary)]">
                  {emissions.reasonUnavailable?.[lang]}
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl bg-[var(--surface-raised)] p-3">
                    <div className="text-xs text-[var(--text-secondary)]">
                      {ui.emissionsRoundTrip}
                    </div>
                    <div className="mt-1 text-lg font-bold tabular-nums">
                      {emissions.roundTripKm} km
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-raised)] p-3">
                    <div className="text-xs text-[var(--text-secondary)]">
                      {ui.emissionsCurrent} (
                      {ui.commuteModes[emissions.currentMode]})
                    </div>
                    <div className="mt-1 text-lg font-bold tabular-nums">
                      {emissions.currentCo2Kg}{' '}
                      <span className="text-xs font-normal">
                        {emissions.unit}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-raised)] p-3">
                    <div className="text-xs text-[var(--text-secondary)]">
                      {ui.emissionsAlt} (
                      {ui.commuteModes[emissions.alternativeMode]})
                    </div>
                    <div className="mt-1 text-lg font-bold tabular-nums">
                      {emissions.alternativeCo2Kg}{' '}
                      <span className="text-xs font-normal">
                        {emissions.unit}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--brand-powder-blue)]/30 p-3">
                    <div className="text-xs text-[var(--text-primary)]">
                      {ui.emissionsSaved}
                    </div>
                    <div className="mt-1 text-lg font-bold tabular-nums">
                      {emissions.estimatedSavedCo2Kg}{' '}
                      <span className="text-xs font-normal">
                        {emissions.unit}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-3 space-y-1 text-xs text-[var(--text-secondary)]">
                <p>
                  <strong>{ui.emissionsSource}:</strong>{' '}
                  {emissions.factorSource[lang]}
                </p>
                <p>
                  <strong>{ui.emissionsScope}:</strong> {emissions.scope[lang]}
                </p>
                <p>
                  <strong>{ui.emissionsMethod}:</strong>{' '}
                  {emissions.methodology[lang]}
                </p>
                <p>
                  <strong>{ui.emissionsAssumptions}:</strong>{' '}
                  {emissions.assumptions[lang]}
                </p>
                <p className="font-semibold text-[var(--warning)]">
                  {emissions.disclaimer[lang]}
                </p>
              </div>
            </section>

            {/* Bounded GenAI Assistant (Solid surface per Design Spec 8.4) */}
            <section
              aria-labelledby="assistant-heading"
              className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
            >
              <h2
                id="assistant-heading"
                className="flex items-center gap-2 text-base font-bold"
              >
                <MessageSquare
                  className="h-4 w-4 text-[var(--brand-racing-orange)]"
                  aria-hidden="true"
                />
                {ui.assistantTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {ui.assistantSubtitle}
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {ui.assistantQuickPrompts.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    disabled={assistantLoading}
                    onClick={() => void askAssistant(qp)}
                    className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askAssistant();
                }}
                className="mt-3 flex gap-2"
              >
                <label htmlFor="assistant-input" className="sr-only">
                  {ui.assistantTitle}
                </label>
                <input
                  id="assistant-input"
                  type="text"
                  maxLength={400}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={ui.assistantPlaceholder}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                />
                <button
                  type="submit"
                  disabled={assistantLoading || !question.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand-racing-orange)] px-4 py-2 text-sm font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {assistantLoading ? ui.assistantSending : ui.assistantSend}
                </button>
              </form>

              {assistantResetNotice && !assistantReply && (
                <p
                  role="status"
                  data-testid="assistant-reset-notice"
                  className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-xs text-[var(--text-secondary)]"
                >
                  {assistantResetNotice}
                </p>
              )}

              {assistantReply && (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold">
                      {ui.assistantModes[assistantReply.mode]}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed">
                    {assistantReply.answer}
                  </p>
                  {assistantReply.citations.length > 0 && (
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">
                      <strong>{ui.assistantCitations}:</strong>{' '}
                      {assistantReply.citations.join(' • ')}
                    </p>
                  )}
                  {assistantReply.sources &&
                    assistantReply.sources.some((s) => Boolean(s.url)) && (
                      <div
                        data-testid="assistant-source-links"
                        className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs"
                      >
                        {assistantReply.sources
                          .filter((s) => Boolean(s.url))
                          .map((s) => (
                            <a
                              key={s.id}
                              href={s.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)]"
                            >
                              {s.title}
                            </a>
                          ))}
                      </div>
                    )}
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    {assistantReply.disclaimer}
                  </p>
                </div>
              )}
            </section>

            {/* Collapsed-by-default Official Health Guidance */}
            <OfficialHealthGuidanceSection
              lang={lang}
              items={officialHealthGuidance}
            />
          </>
        )}

        {/* Progress Tab */}
        {activeTab === 'progress' && (
          <section
            aria-labelledby="progress-heading"
            className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="progress-heading" className="text-lg font-bold">
                  {ui.progressTitle}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {ui.progressSubtitle}
                </p>
              </div>
              {completedIds.length > 0 && (
                <button
                  type="button"
                  onClick={clearProgress}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {ui.progressClear}
                </button>
              )}
            </div>

            <div className="mt-4 rounded-2xl bg-[var(--surface-raised)] p-4">
              <div className="text-xs text-[var(--text-secondary)]">
                {ui.progressCompletedCount}
              </div>
              <div className="mt-1 text-3xl font-extrabold tabular-nums">
                {weeklyEntries.length}
              </div>
            </div>

            {weeklyEntries.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--text-secondary)]">
                {ui.progressEmpty}
              </p>
            ) : (
              <>
                {/* Mobile card list (no horizontal table scroll on narrow screens) */}
                <ul className="mt-4 space-y-2.5 sm:hidden">
                  {weeklyEntries.map((entry) => {
                    const action = actionsById.get(entry.actionId);
                    if (!action) return null;
                    return (
                      <li
                        key={`${entry.actionId}-${entry.completedOn}`}
                        className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-3.5"
                      >
                        <div className="text-sm font-semibold">
                          {action.title[lang]}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[var(--text-secondary)]">
                            {ui.impactTypes[action.impactType]}
                          </span>
                          <span className="tabular-nums text-[var(--text-secondary)]">
                            {entry.completedOn}
                          </span>
                          <span className="font-semibold text-[var(--success)]">
                            {ui.markedDone}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop accessible table */}
                <div className="mt-4 hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-xs text-[var(--text-secondary)]">
                        <th className="py-2 pr-3 font-semibold">
                          {ui.progressTableAction}
                        </th>
                        <th className="py-2 pr-3 font-semibold">
                          {ui.progressTableType}
                        </th>
                        <th className="py-2 pr-3 font-semibold">
                          {ui.progressTableDate}
                        </th>
                        <th className="py-2 font-semibold">
                          {ui.progressTableStatus}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {weeklyEntries.map((entry) => {
                        const action = actionsById.get(entry.actionId);
                        if (!action) return null;
                        return (
                          <tr key={`${entry.actionId}-${entry.completedOn}`}>
                            <td className="py-2.5 pr-3 font-medium">
                              {action.title[lang]}
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-[var(--text-secondary)]">
                              {ui.impactTypes[action.impactType]}
                            </td>
                            <td className="py-2.5 pr-3 text-xs tabular-nums text-[var(--text-secondary)]">
                              {entry.completedOn}
                            </td>
                            <td className="py-2.5 text-xs font-semibold text-[var(--success)]">
                              {ui.markedDone}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {/* Community Tab */}
        {activeTab === 'community' && (
          <section
            aria-labelledby="community-heading"
            className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="community-heading" className="text-lg font-bold">
                  {ui.communityTitle}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {ui.communitySubtitle}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--warning)]/50 bg-[var(--surface-raised)] px-3 py-1 text-xs font-semibold text-[var(--warning)]">
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                {ui.communitySampleBadge}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-[var(--surface-raised)] p-3.5">
              <input
                id="community-optin"
                type="checkbox"
                checked={communityOptIn}
                onChange={toggleCommunityOptIn}
                className="h-4 w-4 accent-[var(--brand-racing-orange)]"
              />
              <label htmlFor="community-optin" className="text-sm font-medium">
                {ui.communityOptInLabel}
              </label>
            </div>

            <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {ui.communityScopeLabel}
              </strong>{' '}
              {ui.communityScopeValue}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <div className="text-xs text-[var(--text-secondary)]">
                  {ui.communityParticipants}
                </div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums">
                  {142 + (communityOptIn ? 1 : 0)}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <div className="text-xs text-[var(--text-secondary)]">
                  {ui.communityTransitShifts}
                </div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums">
                  {318 +
                    (communityOptIn &&
                    completedIds.includes('commute-metro-bus')
                      ? 1
                      : 0)}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <div className="text-xs text-[var(--text-secondary)]">
                  {ui.communityIndoorActions}
                </div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums">
                  {504 +
                    (communityOptIn &&
                    completedIds.includes('reduce-indoor-smoke-sources')
                      ? 1
                      : 0)}
                </div>
              </div>
            </div>

            <p className="mt-4 text-xs text-[var(--text-secondary)]">
              {ui.communityPrivacyNote}
            </p>
          </section>
        )}

        {/* Settings Tab (Section 8.7 of Design Spec) */}
        {activeTab === 'settings' && (
          <section
            aria-labelledby="settings-heading"
            className="space-y-5 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
          >
            <div>
              <h2 id="settings-heading" className="text-lg font-bold">
                {ui.settingsTitle}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {ui.settingsSubtitle}
              </p>
            </div>

            {/* Language & Appearance */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-[var(--surface-raised)] p-4">
                <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                  {ui.languageLabel}
                </div>
                <div className="flex gap-2">
                  {(['en', 'hi'] as Language[]).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => switchLanguage(code)}
                      className={`rounded-xl px-3.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                        lang === code
                          ? 'bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)]'
                          : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {code === 'en' ? 'English' : 'हिन्दी'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--surface-raised)] p-4">
                <div className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">
                  {ui.themePreferenceLabel}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'system', label: ui.themeSystem, icon: Monitor },
                      { id: 'light', label: ui.themeLight, icon: Sun },
                      { id: 'dark', label: ui.themeDark, icon: Moon },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => updateThemePreference(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                          themePref === item.id
                            ? 'bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)]'
                            : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Reduced Transparency Option */}
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface-raised)] p-4">
              <label
                htmlFor="reduce-glass-toggle"
                className="text-sm font-medium"
              >
                {ui.reduceGlassLabel}
              </label>
              <input
                id="reduce-glass-toggle"
                type="checkbox"
                checked={reduceGlass}
                onChange={toggleReduceGlass}
                className="h-4 w-4 accent-[var(--brand-racing-orange)]"
              />
            </div>

            {/* Profile & Reset */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] p-4">
              <div className="text-sm">
                <span className="font-semibold">{ui.profileLabel}:</span>{' '}
                <span>{ui.profiles[prefs.profileId]}</span>
              </div>
              <button
                type="button"
                onClick={resetPreferences}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {ui.resetPrefsBtn}
              </button>
            </div>

            {/* Data & Privacy Explanation */}
            <div className="rounded-2xl bg-[var(--surface-raised)] p-4">
              <h3 className="text-sm font-bold">{ui.privacySectionTitle}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {ui.privacyExplanation}
              </p>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Section 7 & 10 of Design Spec) */}
      <nav
        aria-label="Mobile Primary"
        className="glass-panel fixed inset-x-3 bottom-3 z-40 flex items-center justify-around gap-0.5 px-2 py-2 sm:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-bold focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                isActive
                  ? 'bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer Disclaimer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] py-4 pb-24 sm:pb-4">
        <div className="mx-auto max-w-4xl space-y-2 px-4 text-xs leading-relaxed text-[var(--text-secondary)]">
          <p>{ui.footerDisclaimer}</p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <a
              href="https://airquality.cpcb.gov.in/AQI_India/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline underline-offset-2 hover:text-[var(--text-primary)]"
            >
              {lang === 'hi' ? 'CPCB आधिकारिक वायु गुणवत्ता पोर्टल' : 'CPCB Official Air Quality Portal'}
            </a>
            <a
              href="https://www.mohfw.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline underline-offset-2 hover:text-[var(--text-primary)]"
            >
              {lang === 'hi' ? 'MoHFW आधिकारिक जन-स्वास्थ्य पोर्टल' : 'MoHFW Official Public Health Portal'}
            </a>
          </p>
        </div>
      </footer>

      <ActionDetailModal
        action={selectedAction}
        lang={lang}
        isSampleMode={isSampleMode}
        onClose={() => setSelectedAction(null)}
      />
    </div>
  );
}
