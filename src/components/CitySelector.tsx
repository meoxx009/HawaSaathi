'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { ChevronDown, MapPin, Search, X } from 'lucide-react';
import { Language } from '@/types/hawasaathi';
import {
  getAlphabeticalCities,
  getCityById,
  searchVerifiedCities,
} from '@/data/localities';
import { getUi } from '@/lib/i18n';

interface CitySelectorProps {
  selectedCityId: string;
  lang: Language;
  onSelectCity: (cityId: string) => void;
  focusInputRef?: RefObject<HTMLInputElement | null>;
}

export function CitySelector({
  selectedCityId,
  lang,
  onSelectCity,
  focusInputRef,
}: CitySelectorProps) {
  const ui = getUi(lang);
  const selectedCity = useMemo(
    () => getCityById(selectedCityId),
    [selectedCityId]
  );
  const allCities = useMemo(() => getAlphabeticalCities(lang), [lang]);
  const quickPickCities = useMemo(() => {
    const pickIds = ['bengaluru', 'chennai', 'delhi', 'mumbai'];
    return allCities.filter((city) => pickIds.includes(city.id));
  }, [allCities]);

  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftQuery, setDraftQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = focusInputRef ?? internalInputRef;

  const displayedCities = useMemo(() => {
    if (!isEditing) {
      return allCities;
    }
    return searchVerifiedCities(draftQuery, lang);
  }, [allCities, draftQuery, isEditing, lang]);

  const inputValue = isEditing ? draftQuery : selectedCity.name[lang];

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setIsEditing(false);
        setDraftQuery('');
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const commitCity = (cityId: string) => {
    setIsOpen(false);
    setIsEditing(false);
    setDraftQuery('');
    if (cityId !== selectedCityId) {
      onSelectCity(cityId);
    }
  };

  const openFullList = (focusInput = true) => {
    const selectedIdx = allCities.findIndex((c) => c.id === selectedCityId);
    setIsEditing(false);
    setDraftQuery('');
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
    setIsOpen(true);
    if (focusInput) {
      inputRef.current?.focus();
    }
  };

  const clearSearch = () => {
    setIsEditing(true);
    setDraftQuery('');
    setActiveIndex(0);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        openFullList(false);
        return;
      }
      if (displayedCities.length > 0) {
        setActiveIndex((prev) => (prev + 1) % displayedCities.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openFullList(false);
        return;
      }
      if (displayedCities.length > 0) {
        setActiveIndex(
          (prev) => (prev - 1 + displayedCities.length) % displayedCities.length
        );
      }
      return;
    }

    if (event.key === 'Home' && isOpen && displayedCities.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === 'End' && isOpen && displayedCities.length > 0) {
      event.preventDefault();
      setActiveIndex(displayedCities.length - 1);
      return;
    }

    if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      const targetCity = displayedCities[activeIndex] ?? displayedCities[0];
      if (targetCity) {
        commitCity(targetCity.id);
      }
      return;
    }

    if (event.key === 'Escape') {
      if (isOpen || isEditing) {
        event.preventDefault();
        setIsOpen(false);
        setIsEditing(false);
        setDraftQuery('');
      }
      return;
    }

    if (event.key === 'Tab') {
      setIsOpen(false);
      setIsEditing(false);
      setDraftQuery('');
    }
  };

  const activeCity =
    isOpen && displayedCities.length > 0
      ? displayedCities[Math.min(activeIndex, displayedCities.length - 1)]
      : undefined;

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
        <label
          htmlFor="city-search-input"
          className="flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]"
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{ui.cityLabel}</span>
        </label>
        <span className="text-[11px] text-[var(--text-secondary)]">
          {ui.cityAlphabeticalNote}
        </span>
      </div>

      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id="city-search-input"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls="city-search-listbox"
          aria-activedescendant={
            activeCity ? `city-option-${activeCity.id}` : undefined
          }
          aria-label={ui.citySearchAriaLabel}
          autoComplete="off"
          spellCheck={false}
          value={inputValue}
          placeholder={ui.citySearchPlaceholder}
          onFocus={(e) => {
            if (!isOpen) {
              const selectedIdx = allCities.findIndex(
                (c) => c.id === selectedCityId
              );
              setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
              setIsOpen(true);
            }
            if (!isEditing) {
              e.currentTarget.select();
            }
          }}
          onClick={() => {
            if (!isOpen) {
              const selectedIdx = allCities.findIndex(
                (c) => c.id === selectedCityId
              );
              setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);
              setIsOpen(true);
            }
          }}
          onChange={(e) => {
            setIsEditing(true);
            setDraftQuery(e.target.value);
            setIsOpen(true);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] py-2 pl-9 pr-16 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {(isOpen || (isEditing && draftQuery.length > 0)) && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label={ui.cityClearSearchLabel}
              className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isOpen) {
                setIsOpen(false);
                setIsEditing(false);
                setDraftQuery('');
              } else {
                openFullList(true);
              }
            }}
            aria-label={ui.cityListToggleLabel}
            aria-expanded={isOpen}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id="city-search-listbox"
          className="absolute z-40 mt-1.5 max-h-72 w-full overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg"
        >
          {displayedCities.length > 0 ? (
            <ul role="listbox" aria-label={ui.cityLabel} className="space-y-0.5">
              {displayedCities.map((city, idx) => {
                const isSelected = city.id === selectedCityId;
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={city.id}
                    id={`city-option-${city.id}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitCity(city.id);
                    }}
                    onClick={() => commitCity(city.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm transition-colors ${
                      isHighlighted
                        ? 'bg-[var(--brand-racing-orange)]/15 text-[var(--text-primary)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-raised)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {city.name[lang]}
                      </div>
                      <div className="truncate text-xs text-[var(--text-secondary)]">
                        {city.region[lang]}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                      {city.hasLocalities
                        ? ui.localityGridBadge
                        : ui.cityLevelBadge}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div role="status" className="space-y-2.5 p-2.5 text-xs">
              <p className="text-[var(--text-secondary)]">
                {ui.cityUnsupportedQuery.replace(
                  '{query}',
                  draftQuery.trim()
                )}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {quickPickCities.map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => commitCity(city.id)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
                  >
                    {city.name[lang]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openFullList(true)}
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand-racing-orange)] underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-[var(--focus)]"
              >
                {ui.citySwitchAnother}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
