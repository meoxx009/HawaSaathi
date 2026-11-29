'use client';

import React, { useId, useState } from 'react';
import { AlertTriangle, BookOpenCheck, ChevronDown, ExternalLink, ShieldAlert } from 'lucide-react';
import {
  OFFICIAL_HEALTH_GUIDANCE,
  resolveOfficialHealthGuidance,
} from '@/data/healthGuidance';
import { Language, OfficialHealthGuidanceItem } from '@/types/hawasaathi';

interface OfficialHealthGuidanceSectionProps {
  lang: Language;
  items?: OfficialHealthGuidanceItem[];
  defaultExpanded?: boolean;
}

const COPY = {
  en: {
    heading: 'Official health guidance',
    subtitle:
      'Collapsed by default. Educational summaries from specifically reviewed official WHO & MoHFW/NCDC documents — not personal medical advice.',
    unverifiedSubtitle:
      'Collapsed by default. Reviewed official health-guidance source metadata could not be verified.',
    reviewedBadge: (count: number) => `${count} reviewed documents`,
    unverifiedBadge: 'Guidance source not verified',
    expandLabel: 'Show',
    collapseLabel: 'Hide',
    medicalBoundaryNotice:
      'Educational information only — not a diagnosis, personal risk prediction, medication or dosage advice, or instruction to start or stop treatment. Does not guarantee protection or replace a qualified clinician or official public-health authority.',
    unverifiedTitle: 'Guidance source not verified',
    unverifiedBody:
      'No specifically verified official public-health guidance documents passed source checks. HawaSaathi does not display generic homepages or unverified AI-generated advice as official guidance.',
    excludedNotice: (count: number) =>
      `${count} unverified or generic-homepage candidate(s) omitted automatically.`,
    orgLabel: 'Source organization',
    documentLabel: 'Exact document / page',
    openDocumentSuffix: '(opens official source)',
    publishedLabel: 'Published',
    reviewedLabel: 'Reviewed',
    summaryLabel: 'General educational scope',
    limitationLabel: 'Applicability & limitations',
  },
  hi: {
    heading: 'आधिकारिक स्वास्थ्य मार्गदर्शन',
    subtitle:
      'डिफ़ॉल्ट रूप से बंद। केवल विशेष रूप से समीक्षित आधिकारिक WHO और MoHFW/NCDC दस्तावेज़ों के शैक्षिक सारांश — व्यक्तिगत चिकित्सीय सलाह नहीं।',
    unverifiedSubtitle:
      'डिफ़ॉल्ट रूप से बंद। आधिकारिक स्वास्थ्य मार्गदर्शन स्रोत की पुष्टि नहीं हो सकी।',
    reviewedBadge: (count: number) => `${count} समीक्षित दस्तावेज़`,
    unverifiedBadge: 'मार्गदर्शन स्रोत सत्यापित नहीं',
    expandLabel: 'देखें',
    collapseLabel: 'छिपाएं',
    medicalBoundaryNotice:
      'केवल शैक्षिक और सूचनात्मक जानकारी — यह रोग की पहचान, व्यक्तिगत जोखिम भविष्यवाणी, दवा/खुराक सलाह, या इलाज शुरू/बंद करने का निर्देश नहीं है। यह सुरक्षा की गारंटी नहीं देता और योग्य चिकित्सक या आधिकारिक जन-स्वास्थ्य प्राधिकरण का स्थान नहीं लेता।',
    unverifiedTitle: 'Guidance source not verified (मार्गदर्शन स्रोत सत्यापित नहीं है)',
    unverifiedBody:
      'कोई भी विशेष रूप से सत्यापित आधिकारिक जन-स्वास्थ्य दस्तावेज़ उपलब्ध नहीं हुआ। हवासाथी सामान्य होमपेज लिंक या असत्यापित AI सलाह को आधिकारिक मार्गदर्शन के रूप में नहीं दिखाता।',
    excludedNotice: (count: number) =>
      `${count} असत्यापित या सामान्य होमपेज प्रविष्टि स्वतः हटाई गई।`,
    orgLabel: 'स्रोत संस्था',
    documentLabel: 'सटीक दस्तावेज़ / पृष्ठ',
    openDocumentSuffix: '(आधिकारिक स्रोत खोलें)',
    publishedLabel: 'प्रकाशित',
    reviewedLabel: 'समीक्षित',
    summaryLabel: 'सामान्य शैक्षिक दायरा',
    limitationLabel: 'लागू होने का दायरा और सीमाएं',
  },
} as const;

export function OfficialHealthGuidanceSection({
  lang,
  items = OFFICIAL_HEALTH_GUIDANCE,
  defaultExpanded = false,
}: OfficialHealthGuidanceSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const headingId = useId();
  const toggleId = useId();
  const panelId = useId();

  const copy = COPY[lang];
  const { verifiedItems, unverifiedCount, hasVerifiedGuidance } =
    resolveOfficialHealthGuidance(items);

  return (
    <div
      data-testid="official-health-guidance-section"
      className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
    >
      <h2 id={headingId} className="text-base font-bold leading-snug">
        <button
          id={toggleId}
          type="button"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full items-start justify-between gap-3 rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-[var(--focus)] focus:ring-offset-2 focus:ring-offset-[var(--surface)]"
        >
          <span className="min-w-0 flex-1 space-y-1">
            <span className="flex flex-wrap items-center gap-2">
              <BookOpenCheck
                className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>{copy.heading}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  hasVerifiedGuidance
                    ? 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-secondary)]'
                    : 'border-[var(--warning)]/40 bg-[var(--surface-raised)] text-[var(--warning)]'
                }`}
              >
                {hasVerifiedGuidance
                  ? copy.reviewedBadge(verifiedItems.length)
                  : copy.unverifiedBadge}
              </span>
            </span>
            <span className="block text-xs font-normal leading-relaxed text-[var(--text-secondary)]">
              {hasVerifiedGuidance ? copy.subtitle : copy.unverifiedSubtitle}
            </span>
          </span>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>{expanded ? copy.collapseLabel : copy.expandLabel}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>
      </h2>

      <div
        id={panelId}
        role="region"
        aria-labelledby={toggleId}
        hidden={!expanded}
        className="mt-4 space-y-3"
      >
        {expanded ? (
          <>
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-2xl border border-[var(--warning)]/40 bg-[var(--surface-raised)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)]"
            >
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]"
                aria-hidden="true"
              />
              <div>
                <p>{copy.medicalBoundaryNotice}</p>
                {unverifiedCount > 0 && hasVerifiedGuidance && (
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {copy.excludedNotice(unverifiedCount)}
                  </p>
                )}
              </div>
            </div>

            {!hasVerifiedGuidance ? (
              <div
                data-testid="official-guidance-unverified"
                className="rounded-2xl border border-[var(--warning)]/45 bg-[var(--surface-raised)] p-4 text-xs leading-relaxed"
              >
                <p className="flex items-center gap-1.5 font-bold text-[var(--warning)]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.unverifiedTitle}</span>
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  {copy.unverifiedBody}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {verifiedItems.map((item) => (
                  <article
                    key={item.id}
                    data-testid={`official-guidance-card-${item.id}`}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4 text-xs leading-relaxed"
                  >
                    <dl className="space-y-2">
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {copy.orgLabel}
                        </dt>
                        <dd className="font-semibold text-[var(--text-primary)]">
                          {item.organization[lang]}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {copy.documentLabel}
                        </dt>
                        <dd>
                          <a
                            href={item.documentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-wrap items-center gap-1 font-semibold underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                          >
                            <span>{item.documentTitle[lang]}</span>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="sr-only">
                              {copy.openDocumentSuffix}
                            </span>
                          </a>
                          <div className="mt-0.5 break-all text-[11px] text-[var(--text-secondary)]">
                            {item.documentUrl}
                          </div>
                        </dd>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                        <span>
                          <strong>{copy.publishedLabel}:</strong>{' '}
                          {item.publishedDate[lang]}
                        </span>
                        <span>
                          <strong>{copy.reviewedLabel}:</strong>{' '}
                          {item.reviewedDate}
                        </span>
                      </div>

                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                          {copy.summaryLabel}
                        </dt>
                        <dd className="mt-0.5 text-[var(--text-primary)]">
                          {item.educationalSummary[lang]}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--warning)]">
                          {copy.limitationLabel}
                        </dt>
                        <dd className="mt-0.5 text-[var(--text-secondary)]">
                          {item.applicabilityAndLimitation[lang]}
                        </dd>
                      </div>

                      <p className="border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-secondary)]">
                        {item.disclaimer[lang]}
                      </p>
                    </dl>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
