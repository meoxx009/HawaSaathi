'use client';

import type { RefObject } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  RefreshCw,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import { getCityById, getLocalityById } from '@/data/localities';
import { getUi } from '@/lib/i18n';
import { CitySelector } from '@/components/CitySelector';
import { LocationUiState } from '@/components/hawasaathi/airStatusHelpers';
import {
  AqiStatus,
  BudgetPreference,
  CommuteMode,
  Language,
  Locality,
  ProfileId,
  ScheduleConstraint,
  SupportedCity,
  UserPreferences,
} from '@/types/hawasaathi';

interface CityRoutineSectionProps {
  lang: Language;
  selectedCity: SupportedCity;
  cityLocalities: Locality[];
  localityId: string;
  aqiStatus: AqiStatus;
  prefs: UserPreferences;
  distanceInput: string;
  showRoutineFields: boolean;
  loadingAqi: boolean;
  locating: boolean;
  locationUiState: LocationUiState;
  cityInputRef: RefObject<HTMLInputElement | null>;
  onToggleRoutineFields: () => void;
  onRefresh: () => void;
  onSelectCity: (cityId: string) => void;
  onLocalityChange: (localityId: string) => void;
  onUseMyLocation: () => void;
  onConfirmLocationMatch: () => void;
  onDismissOrChangeLocation: () => void;
  onUpdatePreferences: (prefs: UserPreferences) => void;
  onDistanceChange: (raw: string) => void;
}

export function CityRoutineSection({
  lang,
  selectedCity,
  cityLocalities,
  localityId,
  aqiStatus,
  prefs,
  distanceInput,
  showRoutineFields,
  loadingAqi,
  locating,
  locationUiState,
  cityInputRef,
  onToggleRoutineFields,
  onRefresh,
  onSelectCity,
  onLocalityChange,
  onUseMyLocation,
  onConfirmLocationMatch,
  onDismissOrChangeLocation,
  onUpdatePreferences,
  onDistanceChange,
}: CityRoutineSectionProps) {
  const ui = getUi(lang);

  return (
    <section
      aria-labelledby="setup-heading"
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="setup-heading" className="flex items-center gap-2 text-base font-bold">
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
            onClick={onToggleRoutineFields}
            aria-expanded={showRoutineFields}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            {showRoutineFields ? ui.skipOptional : ui.showRoutineOptions}
          </button>

          <button
            type="button"
            onClick={onRefresh}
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
          onSelectCity={onSelectCity}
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
              onChange={(e) => onLocalityChange(e.target.value)}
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
              {ui.cityNoStationsNote.replace('{city}', selectedCity.name[lang])}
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
              onClick={onUseMyLocation}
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

          {locationUiState.kind === 'matched' &&
            (() => {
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
                          onClick={onConfirmLocationMatch}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-racing-orange)] px-3 py-1.5 text-xs font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {ui.locationConfirmBtn.replace('{name}', displayName)}
                        </button>
                        <button
                          type="button"
                          data-testid="change-location-match"
                          onClick={onDismissOrChangeLocation}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                        >
                          {ui.locationChangeBtn}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-bold text-[var(--success)]">
                        {ui.locationConfirmedTitle.replace('{name}', displayName)}
                      </div>
                      <p className="mt-1 text-[var(--text-secondary)]">
                        {ui.locationConfirmedCaveat.replace(
                          '{distance}',
                          String(locationUiState.distanceKm)
                        )}
                      </p>
                      {!loadingAqi && aqiStatus.freshness === 'unavailable' && (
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
                          onClick={onDismissOrChangeLocation}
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

          {locationUiState.kind === 'error' &&
            (() => {
              const errResult = locationUiState.result;
              const errMsg =
                errResult.status === 'no_nearby_city'
                  ? ui.locationErrors.no_nearby_city
                      .replace(
                        '{closest}',
                        getCityById(errResult.closestCityId).name[lang]
                      )
                      .replace('{distance}', String(errResult.distanceKm))
                  : ui.locationErrors[errResult.status];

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
                      onClick={onDismissOrChangeLocation}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                    >
                      {ui.locationPickManualBtn}
                    </button>
                    {(errResult.status === 'timeout' ||
                      errResult.status === 'position_unavailable') && (
                      <button
                        type="button"
                        data-testid="location-retry-btn"
                        onClick={onUseMyLocation}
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
              onUpdatePreferences({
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
                  onUpdatePreferences({
                    ...prefs,
                    commuteMode: e.target.value as CommuteMode,
                  })
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {(Object.keys(ui.commuteModes) as CommuteMode[]).map((cm) => (
                  <option key={cm} value={cm}>
                    {ui.commuteModes[cm]}
                  </option>
                ))}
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
                onChange={(e) => onDistanceChange(e.target.value)}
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
                  onUpdatePreferences({
                    ...prefs,
                    schedule: e.target.value as ScheduleConstraint,
                  })
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {(Object.keys(ui.schedules) as ScheduleConstraint[]).map(
                  (sc) => (
                    <option key={sc} value={sc}>
                      {ui.schedules[sc]}
                    </option>
                  )
                )}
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
                  onUpdatePreferences({
                    ...prefs,
                    budget: e.target.value as BudgetPreference,
                  })
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {(Object.keys(ui.budgets) as BudgetPreference[]).map((b) => (
                  <option key={b} value={b}>
                    {ui.budgets[b]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="children-checkbox"
              type="checkbox"
              checked={prefs.hasHouseholdChildren}
              onChange={(e) =>
                onUpdatePreferences({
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
  );
}
