'use client';

import { FlaskConical, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { getUi } from '@/lib/i18n';
import { ProgressEntryV1, ThemePreference } from '@/lib/storage';
import { ActionItem, Language, ProfileId } from '@/types/hawasaathi';

interface ProgressTabProps {
  lang: Language;
  completedIds: string[];
  weeklyEntries: ProgressEntryV1[];
  actionsById: Map<string, ActionItem>;
  onClearProgress: () => void;
}

export function ProgressTab({
  lang,
  completedIds,
  weeklyEntries,
  actionsById,
  onClearProgress,
}: ProgressTabProps) {
  const ui = getUi(lang);

  return (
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
            onClick={onClearProgress}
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
  );
}

interface CommunityTabProps {
  lang: Language;
  communityOptIn: boolean;
  completedIds: string[];
  onToggleOptIn: () => void;
}

export function CommunityTab({
  lang,
  communityOptIn,
  completedIds,
  onToggleOptIn,
}: CommunityTabProps) {
  const ui = getUi(lang);

  return (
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
          onChange={onToggleOptIn}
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
              (communityOptIn && completedIds.includes('commute-metro-bus')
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
  );
}

interface SettingsTabProps {
  lang: Language;
  themePref: ThemePreference;
  reduceGlass: boolean;
  profileId: ProfileId;
  onSwitchLanguage: (lang: Language) => void;
  onUpdateTheme: (pref: ThemePreference) => void;
  onToggleReduceGlass: () => void;
  onResetPreferences: () => void;
}

export function SettingsTab({
  lang,
  themePref,
  reduceGlass,
  profileId,
  onSwitchLanguage,
  onUpdateTheme,
  onToggleReduceGlass,
  onResetPreferences,
}: SettingsTabProps) {
  const ui = getUi(lang);

  return (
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
                onClick={() => onSwitchLanguage(code)}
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
                  onClick={() => onUpdateTheme(item.id)}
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

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--surface-raised)] p-4">
        <label htmlFor="reduce-glass-toggle" className="text-sm font-medium">
          {ui.reduceGlassLabel}
        </label>
        <input
          id="reduce-glass-toggle"
          type="checkbox"
          checked={reduceGlass}
          onChange={onToggleReduceGlass}
          className="h-4 w-4 accent-[var(--brand-racing-orange)]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] p-4">
        <div className="text-sm">
          <span className="font-semibold">{ui.profileLabel}:</span>{' '}
          <span>{ui.profiles[profileId]}</span>
        </div>
        <button
          type="button"
          onClick={onResetPreferences}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-1.5 text-xs font-semibold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {ui.resetPrefsBtn}
        </button>
      </div>

      <div className="rounded-2xl bg-[var(--surface-raised)] p-4">
        <h3 className="text-sm font-bold">{ui.privacySectionTitle}</h3>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
          {ui.privacyExplanation}
        </p>
      </div>
    </section>
  );
}

export function AppFooter({ lang }: { lang: Language }) {
  const ui = getUi(lang);

  return (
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
            {lang === 'hi'
              ? 'CPCB आधिकारिक वायु गुणवत्ता पोर्टल'
              : 'CPCB Official Air Quality Portal'}
          </a>
          <a
            href="https://www.mohfw.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline underline-offset-2 hover:text-[var(--text-primary)]"
          >
            {lang === 'hi'
              ? 'MoHFW आधिकारिक जन-स्वास्थ्य पोर्टल'
              : 'MoHFW Official Public Health Portal'}
          </a>
        </p>
      </div>
    </footer>
  );
}
