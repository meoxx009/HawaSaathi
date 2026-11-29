'use client';

import { AlertTriangle, Info, MapPin, WifiOff } from 'lucide-react';
import { formatIstDateTime } from '@/lib/datetime';
import { getUi } from '@/lib/i18n';
import {
  FreshnessIcon,
  categoryBadgeStyle,
  deriveDualReadings,
  freshnessBadgeStyle,
} from '@/components/hawasaathi/airStatusHelpers';
import { AqiStatus, Language, SupportedCity } from '@/types/hawasaathi';

interface AirStatusSectionProps {
  lang: Language;
  selectedCity: SupportedCity;
  aqiStatus: AqiStatus;
  loadingAqi: boolean;
  onFocusCitySelector: () => void;
}

export function AirStatusSection({
  lang,
  selectedCity,
  aqiStatus,
  loadingAqi,
  onFocusCitySelector,
}: AirStatusSectionProps) {
  const ui = getUi(lang);
  const { indianReading, usReading } = deriveDualReadings(aqiStatus);
  const indianConfirmedAvailable =
    indianReading.available && indianReading.confirmedBySourceMetadata;

  const formattedObservedAt = formatIstDateTime(
    aqiStatus.freshness === 'sample' || aqiStatus.freshness === 'unavailable'
      ? null
      : aqiStatus.observedAt ?? aqiStatus.updatedAt,
    lang,
    ui.timestampUnavailable
  );
  const formattedIndianObservedAt = formatIstDateTime(
    indianReading.freshness === 'sample' ||
      indianReading.freshness === 'unavailable'
      ? null
      : indianReading.observedAt,
    lang,
    ui.timestampUnavailable
  );
  const formattedIndianFetchedAt = formatIstDateTime(
    indianReading.fetchedAt,
    lang,
    ui.timestampUnavailable
  );
  const formattedUsObservedAt = formatIstDateTime(
    usReading.freshness === 'sample' || usReading.freshness === 'unavailable'
      ? null
      : usReading.observedAt,
    lang,
    ui.timestampUnavailable
  );
  const formattedUsFetchedAt = formatIstDateTime(
    usReading.fetchedAt ??
      (usReading.freshness === 'sample' ? aqiStatus.updatedAt : null),
    lang,
    ui.timestampUnavailable
  );
  const formattedForecastTime = formatIstDateTime(
    aqiStatus.forecastTimestamp ?? aqiStatus.observedAt ?? aqiStatus.fetchedAt,
    lang,
    ui.timestampUnavailable
  );

  const pm25Val =
    usReading.pollutants.find((p) => p.pollutant === 'PM2.5')?.value ??
    aqiStatus.pm25;
  const pm10Val =
    usReading.pollutants.find((p) => p.pollutant === 'PM10')?.value ??
    aqiStatus.pm10;

  return (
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
              <h2 id="aqi-status-heading" className="text-base font-bold">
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
                {(aqiStatus.resolutionLevel ?? selectedCity.resolutionLevel) ===
                'city_grid'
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
                    onClick={onFocusCitySelector}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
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
                    {indianConfirmedAvailable && indianReading.value !== null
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
                      indianConfirmedAvailable ? indianReading.category : 'unknown'
                    )}`}
                  >
                    {
                      ui.indianCategories[
                        indianConfirmedAvailable ? indianReading.category : 'unknown'
                      ]
                    }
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

          {/* Separate Secondary Card: US EPA AQI */}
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
                    <span className="tabular-nums">{formattedUsFetchedAt}</span>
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
                      <span className="tabular-nums">{formattedUsObservedAt}</span>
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
                      <span className="tabular-nums">{formattedUsFetchedAt}</span>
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
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {ui.categories[usReading.category]}
                </span>

                <div className="flex gap-3 text-xs text-[var(--text-secondary)]">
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
                    <span className="tabular-nums">{formattedForecastTime}</span>
                  </span>
                  <span>
                    <strong>{ui.forecastFreshnessLabel}:</strong>{' '}
                    {ui.freshness[aqiStatus.freshness]}
                  </span>
                </div>
              </div>
            )}

          <p className="flex items-start gap-1.5 text-xs text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {ui.indoorCaveat}
          </p>
        </div>
      )}
    </section>
  );
}
