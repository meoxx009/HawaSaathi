'use client';

import {
  CheckCircle2,
  Circle,
  HelpCircle,
  Info,
  Leaf,
  ShieldCheck,
} from 'lucide-react';
import { getUi } from '@/lib/i18n';
import {
  ActionItem,
  Language,
  TravelEmissionsEstimate,
} from '@/types/hawasaathi';

interface DailyPlanSectionProps {
  lang: Language;
  loadingAqi: boolean;
  dailyPlan: ActionItem[];
  completedTodayIds: string[];
  emissions: TravelEmissionsEstimate;
  onToggleActionDone: (action: ActionItem) => void;
  onSelectAction: (action: ActionItem) => void;
}

export function DailyPlanSection({
  lang,
  loadingAqi,
  dailyPlan,
  completedTodayIds,
  emissions,
  onToggleActionDone,
  onSelectAction,
}: DailyPlanSectionProps) {
  const ui = getUi(lang);

  return (
    <>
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
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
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
                      onClick={() => onToggleActionDone(action)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                        isDone
                          ? 'border border-[var(--success)]/40 bg-[var(--surface-raised)] text-[var(--success)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Circle className="h-4 w-4" aria-hidden="true" />
                      )}
                      {isDone ? `${ui.markedDone} (${ui.undoDone})` : ui.markDone}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectAction(action)}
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
                {ui.emissionsCurrent} ({ui.commuteModes[emissions.currentMode]})
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {emissions.currentCo2Kg}{' '}
                <span className="text-xs font-normal">{emissions.unit}</span>
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--surface-raised)] p-3">
              <div className="text-xs text-[var(--text-secondary)]">
                {ui.emissionsAlt} ({ui.commuteModes[emissions.alternativeMode]})
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {emissions.alternativeCo2Kg}{' '}
                <span className="text-xs font-normal">{emissions.unit}</span>
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--brand-powder-blue)]/30 p-3">
              <div className="text-xs text-[var(--text-primary)]">
                {ui.emissionsSaved}
              </div>
              <div className="mt-1 text-lg font-bold tabular-nums">
                {emissions.estimatedSavedCo2Kg}{' '}
                <span className="text-xs font-normal">{emissions.unit}</span>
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
            <strong>{ui.emissionsMethod}:</strong> {emissions.methodology[lang]}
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
    </>
  );
}
