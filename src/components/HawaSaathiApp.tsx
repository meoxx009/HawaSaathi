'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { ACTION_CATALOGUE } from '@/data/actions';
import {
  getCityById,
  getCityForLocalityId,
  getLocalitiesForCity,
  getLocalityById,
} from '@/data/localities';
import { buildUnavailableStatus } from '@/lib/aqiStates';
import { DEFAULT_USER_PREFERENCES } from '@/lib/defaults';
import { getUi } from '@/lib/i18n';
import { requestOneTimeBrowserLocation } from '@/lib/location';
import { buildDailyPlan } from '@/lib/rules';
import {
  ProgressEntryV1,
  ThemePreference,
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
import { OfficialHealthGuidanceSection } from '@/components/OfficialHealthGuidanceSection';
import { AirStatusSection } from '@/components/hawasaathi/AirStatusSection';
import {
  AppHeader,
  MobileBottomNav,
} from '@/components/hawasaathi/AppHeader';
import {
  AppFooter,
  CommunityTab,
  ProgressTab,
  SettingsTab,
} from '@/components/hawasaathi/AppSecondaryTabs';
import { AssistantSection } from '@/components/hawasaathi/AssistantSection';
import { CityRoutineSection } from '@/components/hawasaathi/CityRoutineSection';
import { DailyPlanSection } from '@/components/hawasaathi/DailyPlanSection';
import {
  LocationUiState,
  NavTab,
  applyThemeToDom,
} from '@/components/hawasaathi/airStatusHelpers';
import {
  ActionItem,
  AqiStatus,
  AssistantAskResponse,
  AssistantResponse,
  DailyPlanApiResponse,
  DataMode,
  Language,
  OfficialHealthGuidanceItem,
  TravelEmissionsEstimate,
  UserPreferences,
} from '@/types/hawasaathi';

interface HawaSaathiAppProps {
  initialStatus: AqiStatus;
  initialActions: ActionItem[];
  initialEmissions: TravelEmissionsEstimate;
  initialDataMode?: DataMode;
  officialHealthGuidance?: OfficialHealthGuidanceItem[];
}

const COMMUNITY_OPTIN_KEY = 'hawasaathi_community_optin_v1';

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

  const [question, setQuestion] = useState<string>('');
  const [assistantLoading, setAssistantLoading] = useState<boolean>(false);
  const [assistantReply, setAssistantReply] =
    useState<AssistantResponse | null>(null);
  const [assistantResetNotice, setAssistantResetNotice] = useState<string | null>(
    null
  );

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
  const [announcement, setAnnouncement] = useState<string>('');

  const ui = getUi(lang);

  const markUnavailableForLocality = (targetLocalityId: string) => {
    const targetLoc = getLocalityById(targetLocalityId);
    const fallbackStatus = buildUnavailableStatus(targetLoc);
    const safeFallbackPlan = buildDailyPlan(fallbackStatus, prefs);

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
          void syncPlanFromServer(
            restoredLocality,
            initialDataMode,
            mergedPrefs,
            false
          );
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
    if (
      themePref !== 'system' ||
      typeof window === 'undefined' ||
      !window.matchMedia
    ) {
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

  const dismissOrChangeLocation = () => {
    setLocationUiState({ kind: 'idle' });
    focusCitySelector();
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
      // Ignore storage errors in restricted environments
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

  const isSampleMode = aqiStatus.freshness === 'sample';

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--brand-racing-orange)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--cta-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
      >
        {lang === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>

      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <AppHeader
        lang={lang}
        selectedCity={selectedCity}
        localityId={localityId}
        dataMode={dataMode}
        resolvedDark={resolvedDark}
        activeTab={activeTab}
        completedIdsCount={completedIds.length}
        onFocusCitySelector={focusCitySelector}
        onDataModeChange={handleDataModeChange}
        onSwitchLanguage={switchLanguage}
        onCycleTheme={() =>
          updateThemePreference(resolvedDark ? 'light' : 'dark')
        }
        onSelectTab={setActiveTab}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pt-5 pb-24 focus:outline-none sm:pb-8"
      >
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
            <CityRoutineSection
              lang={lang}
              selectedCity={selectedCity}
              cityLocalities={cityLocalities}
              localityId={localityId}
              aqiStatus={aqiStatus}
              prefs={prefs}
              distanceInput={distanceInput}
              showRoutineFields={showRoutineFields}
              loadingAqi={loadingAqi}
              locating={locating}
              locationUiState={locationUiState}
              cityInputRef={cityInputRef}
              onToggleRoutineFields={() => setShowRoutineFields((v) => !v)}
              onRefresh={() =>
                void syncPlanFromServer(localityId, dataMode, prefs, true)
              }
              onSelectCity={handleCitySelect}
              onLocalityChange={handleLocalityChange}
              onUseMyLocation={() => void handleUseMyLocation()}
              onConfirmLocationMatch={confirmLocationMatch}
              onDismissOrChangeLocation={dismissOrChangeLocation}
              onUpdatePreferences={updatePreferences}
              onDistanceChange={handleDistanceChange}
            />

            <AirStatusSection
              lang={lang}
              selectedCity={selectedCity}
              aqiStatus={aqiStatus}
              loadingAqi={loadingAqi}
              onFocusCitySelector={focusCitySelector}
            />

            <DailyPlanSection
              lang={lang}
              loadingAqi={loadingAqi}
              dailyPlan={dailyPlan}
              completedTodayIds={completedTodayIds}
              emissions={emissions}
              onToggleActionDone={toggleActionDone}
              onSelectAction={setSelectedAction}
            />

            <AssistantSection
              lang={lang}
              question={question}
              assistantLoading={assistantLoading}
              assistantReply={assistantReply}
              assistantResetNotice={assistantResetNotice}
              onQuestionChange={setQuestion}
              onAskAssistant={(promptText) => void askAssistant(promptText)}
            />

            <OfficialHealthGuidanceSection
              lang={lang}
              items={officialHealthGuidance}
            />
          </>
        )}

        {activeTab === 'progress' && (
          <ProgressTab
            lang={lang}
            completedIds={completedIds}
            weeklyEntries={weeklyEntries}
            actionsById={actionsById}
            onClearProgress={clearProgress}
          />
        )}

        {activeTab === 'community' && (
          <CommunityTab
            lang={lang}
            communityOptIn={communityOptIn}
            completedIds={completedIds}
            onToggleOptIn={toggleCommunityOptIn}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            lang={lang}
            themePref={themePref}
            reduceGlass={reduceGlass}
            profileId={prefs.profileId}
            onSwitchLanguage={switchLanguage}
            onUpdateTheme={updateThemePreference}
            onToggleReduceGlass={toggleReduceGlass}
            onResetPreferences={resetPreferences}
          />
        )}
      </main>

      <MobileBottomNav
        lang={lang}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <AppFooter lang={lang} />

      <ActionDetailModal
        action={selectedAction}
        lang={lang}
        isSampleMode={isSampleMode}
        onClose={() => setSelectedAction(null)}
      />
    </div>
  );
}
