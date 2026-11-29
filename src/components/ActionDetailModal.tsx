'use client';

import { useEffect, useRef } from 'react';
import { X, ShieldAlert, Leaf, Info, BookOpen, FlaskConical } from 'lucide-react';
import { ActionItem, Language } from '@/types/hawasaathi';
import { getUi } from '@/lib/i18n';

interface ActionDetailModalProps {
  action: ActionItem | null;
  lang: Language;
  isSampleMode?: boolean;
  onClose: () => void;
}

export function ActionDetailModal({
  action,
  lang,
  isSampleMode = false,
  onClose,
}: ActionDetailModalProps) {
  const ui = getUi(lang);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!action) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [action, onClose]);

  if (!action) return null;

  const isExposure = action.impactType === 'exposure_conscious';
  const isEmissions = action.impactType === 'estimated_travel_emissions';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] ${
                  isExposure
                    ? 'bg-[var(--brand-powder-blue)]/40'
                    : isEmissions
                      ? 'bg-[var(--surface-raised)]'
                      : 'bg-[var(--surface)]'
                }`}
              >
                {isExposure ? (
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                ) : isEmissions ? (
                  <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {ui.impactTypes[action.impactType]}
              </span>
              {isSampleMode && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                  <FlaskConical className="h-3 w-3" aria-hidden="true" />
                  {ui.freshness.sample}
                </span>
              )}
            </div>
            <h2
              id="action-modal-title"
              className="text-lg font-bold leading-snug text-[var(--text-primary)]"
            >
              {action.title[lang]}
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={ui.closeModal}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-2 text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
          {action.summary[lang]}
        </p>

        <dl className="mt-5 space-y-3 text-sm">
          <div className="rounded-2xl bg-[var(--surface-raised)] p-3.5">
            <dt className="font-semibold text-[var(--text-primary)]">
              {ui.detailWhy}
            </dt>
            <dd className="mt-1 text-[var(--text-secondary)]">
              {action.reason[lang]}
            </dd>
          </div>

          <div className="rounded-2xl bg-[var(--surface-raised)] p-3.5">
            <dt className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Info className="h-4 w-4" aria-hidden="true" />
              {ui.detailAssumptions}
            </dt>
            <dd className="mt-1 text-[var(--text-secondary)]">
              {action.assumptions[lang]}
            </dd>
          </div>

          <div className="rounded-2xl border border-[var(--warning)]/40 bg-[var(--surface-raised)] p-3.5">
            <dt className="font-semibold text-[var(--warning)]">
              {ui.detailLimitations}
            </dt>
            <dd className="mt-1 text-[var(--text-primary)]">
              {action.limitations[lang]}
            </dd>
            <dd className="mt-2 text-xs text-[var(--text-secondary)]">
              {ui.unmeasuredNotice}
            </dd>
          </div>

          <div className="rounded-2xl bg-[var(--surface-raised)] p-3.5">
            <dt className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              {ui.detailSource}
            </dt>
            <dd className="mt-1 text-[var(--text-secondary)]">
              {action.sourceBasis[lang]}
            </dd>
            <dd className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span className="rounded bg-[var(--surface)] px-2 py-0.5 border border-[var(--border)]">
                v{action.safetyReviewVersion}
              </span>
              {action.sourceIds.map((sid) => (
                <span
                  key={sid}
                  className="rounded bg-[var(--surface)] px-2 py-0.5 border border-[var(--border)]"
                >
                  {sid}
                </span>
              ))}
              {action.claimIds.map((cid) => (
                <span
                  key={cid}
                  className="rounded bg-[var(--surface)] px-2 py-0.5 border border-[var(--border)]"
                >
                  {cid}
                </span>
              ))}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--brand-racing-orange)] px-5 py-2.5 text-sm font-bold text-[var(--cta-foreground)] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
          >
            {ui.closeModal}
          </button>
        </div>
      </div>
    </div>
  );
}
