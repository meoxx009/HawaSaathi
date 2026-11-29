'use client';

import {
  BarChart3,
  Languages,
  MapPin,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wind,
} from 'lucide-react';
import { getLocalityById } from '@/data/localities';
import { getUi } from '@/lib/i18n';
import { DataMode, Language, SupportedCity } from '@/types/hawasaathi';
import { NavTab } from '@/components/hawasaathi/airStatusHelpers';

interface AppHeaderProps {
  lang: Language;
  selectedCity: SupportedCity;
  localityId: string;
  dataMode: DataMode;
  resolvedDark: boolean;
  activeTab: NavTab;
  completedIdsCount: number;
  onFocusCitySelector: () => void;
  onDataModeChange: (mode: DataMode) => void;
  onSwitchLanguage: (lang: Language) => void;
  onCycleTheme: () => void;
  onSelectTab: (tab: NavTab) => void;
}

export function buildNavItems(ui: ReturnType<typeof getUi>): Array<{
  id: NavTab;
  label: string;
  icon: typeof ShieldCheck;
}> {
  return [
    { id: 'today', label: ui.navPlan, icon: ShieldCheck },
    { id: 'progress', label: ui.navProgress, icon: BarChart3 },
    { id: 'community', label: ui.navCommunity, icon: Users },
    { id: 'settings', label: ui.navSettings, icon: Settings },
  ];
}

export function AppHeader({
  lang,
  selectedCity,
  localityId,
  dataMode,
  resolvedDark,
  activeTab,
  completedIdsCount,
  onFocusCitySelector,
  onDataModeChange,
  onSwitchLanguage,
  onCycleTheme,
  onSelectTab,
}: AppHeaderProps) {
  const ui = getUi(lang);
  const navItems = buildNavItems(ui);
  const activeLoc = getLocalityById(localityId);
  const granularitySummary = selectedCity.hasLocalities
    ? `${activeLoc.name[lang]} · ${ui.headerLocalityShort}`
    : ui.headerCityLevelShort;
  const badgeText = `${selectedCity.name[lang]} · ${granularitySummary}`;

  return (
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
            <button
              type="button"
              id="header-city-badge"
              data-testid="header-city-badge"
              onClick={onFocusCitySelector}
              aria-label={`${ui.headerCityPrefix} ${badgeText}`}
              className="inline-flex max-w-[240px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)] sm:max-w-none"
            >
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-[var(--brand-racing-orange)]"
                aria-hidden="true"
              />
              <span className="truncate">{badgeText}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="data-mode-select">
              {ui.dataModeLabel}
            </label>
            <select
              id="data-mode-select"
              value={dataMode}
              onChange={(e) => onDataModeChange(e.target.value as DataMode)}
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
              onClick={() => onSwitchLanguage(lang === 'en' ? 'hi' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
            >
              <Languages className="h-4 w-4" aria-hidden="true" />
              {ui.langToggle}
            </button>

            <button
              type="button"
              onClick={onCycleTheme}
              aria-label={resolvedDark ? ui.themeLight : ui.themeDark}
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
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-[var(--focus)] ${
                  isActive
                    ? 'bg-[var(--brand-racing-orange)] text-[var(--cta-foreground)]'
                    : 'bg-[var(--surface)]/75 text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {item.id === 'progress' && completedIdsCount > 0 && (
                  <span className="rounded-full bg-[var(--surface)]/90 px-1.5 py-0.5 text-[10px] tabular-nums text-[var(--text-primary)]">
                    {completedIdsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  lang: Language;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

export function MobileBottomNav({
  lang,
  activeTab,
  onSelectTab,
}: MobileBottomNavProps) {
  const ui = getUi(lang);
  const navItems = buildNavItems(ui);

  return (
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
            onClick={() => onSelectTab(item.id)}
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
  );
}
