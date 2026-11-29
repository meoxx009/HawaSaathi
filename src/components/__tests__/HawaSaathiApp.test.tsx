import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { HawaSaathiApp } from '@/components/HawaSaathiApp';
import { buildSampleStatus } from '@/lib/aqi';
import { getLocalityById } from '@/data/localities';
import { buildDailyPlan, calculateTravelEmissions } from '@/lib/rules';
import { DEFAULT_USER_PREFERENCES } from '@/lib/defaults';
import { POST as postDailyPlan } from '@/app/api/daily-plan/route';
import { resetRateLimitsForTest } from '@/lib/rateLimit';

describe('HawaSaathiApp UI & accessibility', () => {
  const sampleStatus = buildSampleStatus(
    getLocalityById('anand-vihar'),
    'sample_severe'
  );
  const initialActions = buildDailyPlan(sampleStatus, DEFAULT_USER_PREFERENCES);
  const initialEmissions = calculateTravelEmissions(
    DEFAULT_USER_PREFERENCES.commuteMode,
    DEFAULT_USER_PREFERENCES.commuteDistanceKm
  );

  beforeEach(() => {
    resetRateLimitsForTest();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/daily-plan')) {
          const parsedBody = JSON.parse(String(init?.body ?? '{}'));
          // Force sample_severe in test so server-authoritative fetch is deterministic
          const req = new NextRequest('http://localhost:3000/api/daily-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...parsedBody,
              dataMode: 'sample_severe',
            }),
          });
          return postDailyPlan(req);
        }
        return new Response(JSON.stringify({}), { status: 404 });
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders sample banner, switches contrasting profiles via server /api/daily-plan without altering AQI, and preserves state across language toggle', async () => {
    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'HawaSaathi' })
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Delhi NCR daily air-quality action companion/i)
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Sample demo data — explicitly labeled/i)
    ).toBeInTheDocument();
    expect(screen.getByText('342')).toBeInTheDocument();

    // Switch profile to Family / child -> fetched from /api/daily-plan
    const profileSelect = screen.getByLabelText(/Resident Profile/i);
    fireEvent.change(profileSelect, { target: { value: 'family_child' } });
    await waitFor(() => {
      expect(
        screen.getByText(/Move children’s vigorous outdoor play indoors/i)
      ).toBeInTheDocument();
    });

    // Switch profile to Daily commuter -> fetched from /api/daily-plan
    fireEvent.change(profileSelect, { target: { value: 'commuter' } });
    await waitFor(() => {
      expect(
        screen.getByText(/Consider Metro or bus for today’s commute/i)
      ).toBeInTheDocument();
    });

    expect(screen.getByText('342')).toBeInTheDocument();

    // Switch to Hindi and confirm profile selection and <html lang="hi"> are updated
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(document.documentElement.lang).toBe('hi');
    expect(
      screen.queryByText(/दिल्ली एनसीआर दैनिक वायु-गुणवत्ता कार्य साथी/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText(/आज की व्यावहारिक कार्य योजना/i)).toBeInTheDocument();
    expect(
      (screen.getByLabelText(/निवासी प्रोफ़ाइल/i) as HTMLSelectElement).value
    ).toBe('commuter');
  });

  it('keeps respiratory_sensitive out of localStorage and clears local data on reset (SEC-006/007/010)', async () => {
    localStorage.clear();
    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    const profileSelect = screen.getByLabelText(/Resident Profile/i);
    fireEvent.change(profileSelect, {
      target: { value: 'respiratory_sensitive' },
    });

    // Mark an action complete locally
    const markBtns = screen.getAllByRole('button', { name: /Mark complete/i });
    fireEvent.click(markBtns[0]);
    expect(localStorage.getItem('hawasaathi.progress.v1')).toBeTruthy();

    // respiratory_sensitive must never be persisted in localStorage
    const allLocalStorage = JSON.stringify(localStorage);
    expect(allLocalStorage).not.toContain('respiratory_sensitive');

    // Open Settings and click Reset profile & preferences
    fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
    fireEvent.click(
      screen.getByRole('button', { name: /Reset profile & preferences/i })
    );

    await waitFor(() => {
      expect(localStorage.getItem('hawasaathi.progress.v1')).toBeNull();
    });
  });

  it('opens and closes action detail modal via button and Escape key with focus restoration', () => {
    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    const detailButtons = screen.getAllByRole('button', {
      name: /Why & Limits/i,
    });
    detailButtons[0].focus();
    fireEvent.click(detailButtons[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Why this fits your routine/i)
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(detailButtons[0]);
  });

  it('re-syncs server daily plan on mount when hawasaathi.preferences.v1 holds a non-default profile', async () => {
    localStorage.setItem(
      'hawasaathi.preferences.v1',
      JSON.stringify({
        schemaVersion: 1,
        language: 'en',
        theme: 'system',
        reduceGlass: false,
        localityId: 'anand-vihar',
        profile: 'family_child',
      })
    );

    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Move children’s vigorous outdoor play indoors/i)
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('link', { name: /Skip to main content/i })
    ).toBeInTheDocument();
  });

  it('keeps community tab sample-only without server writes and clears opt-in on reset (SEC-009/SEC-010)', async () => {
    localStorage.clear();
    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    const fetchMock = vi.mocked(globalThis.fetch);
    const callsBeforeCommunity = fetchMock.mock.calls.length;

    fireEvent.click(screen.getAllByRole('button', { name: /Community/i })[0]);
    expect(
      screen.getByText(/Explicitly Labeled Sample Aggregate Data/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Min group size ≥ 10/i)
    ).toBeInTheDocument();

    // Check Progress tab shows local completion count and date without health scoring
    fireEvent.click(screen.getAllByRole('button', { name: /Today/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Mark complete/i })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Progress/i })[0]);
    expect(screen.getByText(/Actions completed this week/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Not a health score or measured exposure reduction/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Community/i })[0]);

    const optInCheckbox = screen.getByLabelText(/Count my anonymous participation locally/i);
    fireEvent.click(optInCheckbox);
    expect(localStorage.getItem('hawasaathi_community_optin_v1')).toBe('true');
    // Community opt-in must not perform any network call
    expect(fetchMock.mock.calls.length).toBe(callsBeforeCommunity);

    // Reset clears community opt-in too
    fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
    fireEvent.click(
      screen.getByRole('button', { name: /Reset profile & preferences/i })
    );
    await waitFor(() => {
      expect(localStorage.getItem('hawasaathi_community_optin_v1')).toBeNull();
      expect(localStorage.getItem('hawasaathi.preferences.v1')).toBeNull();
    });
  });

  it('displays US EPA AQI scale clarification, separated IST observed/fetch times, forecast attribution, and zero raw ISO strings', () => {
    const liveStatus = {
      ...sampleStatus,
      freshness: 'live' as const,
      scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
      providerName: 'Open-Meteo Air Quality API',
      sourceUrl: 'https://open-meteo.com/en/docs/air-quality-api',
      attribution:
        'Air quality data by Open-Meteo (open-meteo.com) & Copernicus CAMS Global (~45 km grid), CC BY 4.0 (non-commercial free tier)',
      // 20:15Z -> 30 Nov 2026, 1:45 am IST (UTC rollover boundary)
      observedAt: '2026-11-29T20:15:00.000Z',
      fetchedAt: '2026-11-29T20:20:00.000Z',
      rawObservedTimestamp: '2026-11-30T01:45',
      updatedAt: '2026-11-29T20:15:00.000Z',
      forecastSource: 'Open-Meteo Hourly Forecast (CAMS Global ~45 km model)',
      statusNote: {
        en: 'Live regional air-quality model (~45 km CAMS Global grid) near this Delhi NCR locality — not a street-level CPCB station. Scale is US EPA AQI, not India CPCB NAQI.',
        hi: 'इस दिल्ली एनसीआर क्षेत्र के पास का लाइव क्षेत्रीय वायु-गुणवत्ता मॉडल (~45 किमी CAMS ग्लोबल ग्रिड) — यह सड़क-स्तरीय CPCB स्टेशन नहीं है। पैमाना US EPA AQI है, भारत का CPCB NAQI नहीं।',
      },
    };

    const { container } = render(
      <HawaSaathiApp
        initialStatus={liveStatus}
        initialActions={buildDailyPlan(liveStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
      />
    );

    expect(screen.getByText(/US EPA AQI scale \(not India CPCB NAQI\)/i)).toBeInTheDocument();
    expect(screen.getAllByText('Live (Current)').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Observed \(provider\):/i)).toBeInTheDocument();
    expect(screen.getByText(/Server fetched:/i)).toBeInTheDocument();
    expect(screen.getAllByText(/30 Nov 2026.*IST/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Upcoming Forecast Estimate \(Not current observation\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Open-Meteo Hourly Forecast/i)).toBeInTheDocument();
    expect(container.textContent).not.toContain('2026-11-29T20:15:00.000Z');
    expect(container.textContent).not.toContain('2026-11-29T20:20:00.000Z');
    const ccLink = screen.getByRole('link', { name: 'CC BY 4.0' });
    expect(ccLink).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');

    // Verify Hindi switch retains rolled-over IST date + forecast metadata cleanly
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getAllByText('लाइव (वर्तमान)').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/प्रदाता अवलोकन समय:/i)).toBeInTheDocument();
    expect(screen.getByText(/सर्वर द्वारा प्राप्त:/i)).toBeInTheDocument();
    expect(screen.getByText(/आगामी पूर्वानुमान अनुमान \(वर्तमान अवलोकन नहीं\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/30.*IST/).length).toBeGreaterThanOrEqual(2);
  });

  it('distinguishes sample, stale, and unavailable freshness states cleanly in English and Hindi', () => {
    const sampleRender = render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={buildDailyPlan(sampleStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
        initialDataMode="sample_severe"
      />
    );
    expect(screen.getAllByText('Sample Demo Data').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Sample generated:/i)).toBeInTheDocument();
    expect(screen.getByText(/Upcoming Forecast Estimate \(Not current observation\)/i)).toBeInTheDocument();
    expect(screen.getByText(/HawaSaathi Demo Scenario \(Sample Forecast\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getAllByText('नमूना डेमो डेटा').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/नमूना समय:/i)).toBeInTheDocument();
    sampleRender.unmount();

    const staleStatus = {
      ...sampleStatus,
      freshness: 'stale' as const,
      observedAt: '2026-11-29T09:00:00.000Z',
      fetchedAt: '2026-11-29T09:10:00.000Z',
      updatedAt: '2026-11-29T09:00:00.000Z',
      hasValidForecast: false,
      forecastWindow: undefined,
      forecastSource: undefined,
      providerName: 'Open-Meteo Air Quality API',
    };

    const { unmount } = render(
      <HawaSaathiApp
        initialStatus={staleStatus}
        initialActions={buildDailyPlan(staleStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
        initialDataMode="stale"
      />
    );

    expect(screen.getByText('Stale Cache')).toBeInTheDocument();
    expect(
      screen.getByText(/Stale cached reading — current conditions may differ/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Observed on .*IST.*suppressed/i)).toBeInTheDocument();
    expect(screen.queryByText(/Upcoming Forecast Estimate/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Shift outdoor errands to a comparatively lower-reading window/i)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText('पुरानी कैश (Stale)')).toBeInTheDocument();
    expect(
      screen.getByText(/पुरानी कैश \(Stale\) रीडिंग — वर्तमान स्थिति भिन्न हो सकती है/i)
    ).toBeInTheDocument();
    unmount();

    const unavailableStatus = {
      ...sampleStatus,
      aqi: null,
      pm25: null,
      pm10: null,
      category: 'unknown' as const,
      freshness: 'unavailable' as const,
      observedAt: null,
      fetchedAt: '2026-11-29T10:00:00.000Z',
      updatedAt: null,
      hasValidForecast: false,
      forecastWindow: undefined,
      forecastSource: undefined,
      scaleLabel: { en: 'Unavailable', hi: 'उपलब्ध नहीं' },
      providerName: 'Live AQI Provider Unavailable',
    };

    render(
      <HawaSaathiApp
        initialStatus={unavailableStatus}
        initialActions={buildDailyPlan(unavailableStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
        initialDataMode="unavailable"
      />
    );

    expect(screen.getByText('Data Unavailable')).toBeInTheDocument();
    expect(screen.getByText(/Observed \(provider\):/i)).toBeInTheDocument();
    expect(screen.getByText(/Last checked:/i)).toBeInTheDocument();
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/29 Nov 2026.*IST/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Upcoming Forecast Estimate/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText('डेटा उपलब्ध नहीं')).toBeInTheDocument();
    expect(screen.getAllByText('उपलब्ध नहीं').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/अंतिम जांच:/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /कोई अन्य सत्यापित शहर चुनें/i })
    ).toBeInTheDocument();
  });

  it('supports verified multi-city search in EN/HI/transliterations, hides localities for city-grid cities, and handles unsupported queries cleanly', async () => {
    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        initialDataMode="sample_severe"
      />
    );

    // Header and status context reflect initial city + Delhi NCR locality picker is visible
    expect(
      screen.getByRole('button', { name: /City: Delhi NCR/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Current Air-Quality Status: Delhi NCR — Anand Vihar/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Delhi NCR Locality/i)).toBeInTheDocument();

    // Open searchable combobox and verify alphabetical ordering (not pollution/population ranked)
    const cityInput = screen.getByRole('combobox', {
      name: /Search or select verified city/i,
    });
    fireEvent.focus(cityInput);
    const listbox = screen.getByRole('listbox');
    const optionTexts = within(listbox)
      .getAllByRole('option')
      .map((el) => el.textContent ?? '');
    expect(optionTexts).toHaveLength(10);
    expect(optionTexts[0]).toContain('Bengaluru');
    expect(optionTexts[1]).toContain('Bhopal');
    expect(optionTexts[9]).toContain('Mumbai');

    // Search an unsupported city -> clear notice + recovery actions
    fireEvent.change(cityInput, { target: { value: 'Pune' } });
    expect(
      screen.getByText(/“Pune” is not in HawaSaathi’s live verified coverage yet/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Switch to another supported city/i })
    ).toBeInTheDocument();

    // Search via transliteration ('bangalore') and pick via Enter keyboard shortcut
    fireEvent.change(cityInput, { target: { value: 'bangalore' } });
    expect(within(screen.getByRole('listbox')).getByText('Bengaluru')).toBeInTheDocument();
    fireEvent.keyDown(cityInput, { key: 'Enter' });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /City: Bengaluru/i })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', {
          level: 2,
          name: /Current Air-Quality Status: Bengaluru/i,
        })
      ).toBeInTheDocument();
    });

    // City-grid cities hide the Delhi NCR locality picker and clearly label City-level resolution
    expect(screen.queryByLabelText(/Delhi NCR Locality/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('city-level-resolution-box')).toHaveTextContent(
      /City-level \(~45 km grid\)/i
    );
    expect(screen.getByTestId('status-resolution-badge')).toHaveTextContent(
      /City-level \(~45 km grid\)/i
    );

    // Switch UI to Hindi and search Jaipur in Devanagari, then switch back to Delhi via ArrowDown + Enter
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    const hiCityInput = screen.getByRole('combobox', {
      name: /सत्यापित शहर खोजें या चुनें/i,
    });
    fireEvent.change(hiCityInput, { target: { value: 'जयपुर' } });
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option'));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /शहर: जयपुर/i })
      ).toBeInTheDocument();
    });

    // Switch back to Delhi NCR using English transliteration 'dilli' and Escape closes list without changing city
    fireEvent.change(hiCityInput, { target: { value: 'dilli' } });
    fireEvent.keyDown(hiCityInput, { key: 'ArrowDown' });
    fireEvent.keyDown(hiCityInput, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByLabelText(/दिल्ली एनसीआर क्षेत्र/i)).toBeInTheDocument();
    });
  });

  it('does not auto-prompt GPS on load, explains purpose before lookup, lets user confirm/change approximate match, and never persists or forwards raw coordinates', async () => {
    localStorage.clear();
    const sentPayloads: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const rawBody = String(init?.body ?? '{}');
        sentPayloads.push(rawBody);
        if (url.includes('/api/daily-plan')) {
          const parsedBody = JSON.parse(rawBody);
          const req = new NextRequest('http://localhost:3000/api/daily-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...parsedBody,
              dataMode: 'sample_severe',
            }),
          });
          return postDailyPlan(req);
        }
        if (url.includes('/api/assistant/ask')) {
          return new Response(
            JSON.stringify({
              category: 'answered',
              answer: 'Mumbai air guidance based on sample context.',
              citations: [],
              mode: 'fallback',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      })
    );

    const watchPosition = vi.fn();
    const getCurrentPosition = vi.fn((ok: PositionCallback) => {
      ok({
        coords: {
          latitude: 19.123456,
          longitude: 72.987654,
          accuracy: 3500,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });

    Object.defineProperty(window.navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition, watchPosition },
    });

    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        initialDataMode="sample_severe"
      />
    );

    // Zero automatic geolocation prompts on initial render
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(watchPosition).not.toHaveBeenCalled();

    // Short pre-permission explanation is linked and visible before clicking
    const locBtn = screen.getByRole('button', { name: /Use my location/i });
    expect(locBtn).toHaveAttribute('aria-describedby', 'location-prepermission-note');
    expect(
      screen.getByText(/One-time lookup only finds the nearest verified supported city\/station/i)
    ).toBeInTheDocument();

    // Tapping button performs one-time lookup and asks confirmation rather than auto-overwriting silently
    fireEvent.click(locBtn);
    await waitFor(() => {
      expect(screen.getByTestId('location-match-card')).toBeInTheDocument();
    });
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(watchPosition).not.toHaveBeenCalled();
    expect(screen.getByTestId('location-match-card')).toHaveTextContent(
      /not a personal exposure measurement/i
    );

    // Before confirmation, active city is still Delhi NCR and nothing is persisted yet
    expect(
      screen.getByRole('button', { name: /City: Delhi NCR/i })
    ).toBeInTheDocument();
    expect(localStorage.getItem('hawasaathi.preferences.v1')).toBeNull();

    // Confirm match -> updates city to Mumbai cleanly
    fireEvent.click(screen.getByTestId('confirm-location-match'));
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /City: Mumbai/i })
      ).toBeInTheDocument();
    });
    expect(screen.queryByLabelText(/Delhi NCR Locality/i)).not.toBeInTheDocument();

    // Send an assistant question to confirm raw GPS coordinates never enter API requests
    const assistantInput = screen.getByPlaceholderText(
      /Ask about today’s AQI source/i
    );
    fireEvent.change(assistantInput, {
      target: { value: 'What indoor steps apply in Mumbai today?' },
    });
    fireEvent.submit(assistantInput.closest('form')!);
    await waitFor(() => {
      expect(
        screen.getByText(/Mumbai air guidance based on sample context/i)
      ).toBeInTheDocument();
    });

    // Neither localStorage nor network payloads contain raw GPS coordinates
    const storedPrefs = localStorage.getItem('hawasaathi.preferences.v1') ?? '';
    expect(storedPrefs).toContain('"localityId":"mumbai"');
    const serializedAll = `${storedPrefs}\n${sentPayloads.join('\n')}`;
    expect(serializedAll).not.toContain('19.123456');
    expect(serializedAll).not.toContain('72.987654');
    expect(serializedAll).not.toContain('latitude');
    expect(serializedAll).not.toContain('longitude');
  });

  it('handles permission denied, timeout, unavailable, inaccurate, no nearby city, unsupported browser, and provider outage while keeping manual city selection available', async () => {
    const scenarios: Array<{
      label: string;
      geo:
        | { getCurrentPosition: ReturnType<typeof vi.fn>; watchPosition?: ReturnType<typeof vi.fn> }
        | undefined;
      expectedText: RegExp;
    }> = [
      {
        label: 'permission denied',
        geo: {
          getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 1 })),
        },
        expectedText: /Location permission was denied/i,
      },
      {
        label: 'unavailable',
        geo: {
          getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 2 })),
        },
        expectedText: /could not determine its position/i,
      },
      {
        label: 'timeout',
        geo: {
          getCurrentPosition: vi.fn((_ok, err) => err?.({ code: 3 })),
        },
        expectedText: /timed out before a fix arrived/i,
      },
      {
        label: 'inaccurate',
        geo: {
          getCurrentPosition: vi.fn((ok) =>
            ok({
              coords: { latitude: 19.076, longitude: 72.8777, accuracy: 85_000 },
            })
          ),
        },
        expectedText: /accuracy is too coarse/i,
      },
      {
        label: 'no nearby city',
        geo: {
          getCurrentPosition: vi.fn((ok) =>
            ok({
              coords: { latitude: 18.5204, longitude: 73.8567, accuracy: 100 },
            })
          ),
        },
        expectedText: /No verified supported city or station is within 60 km/i,
      },
      {
        label: 'unsupported browser',
        geo: undefined,
        expectedText: /Browser geolocation is unavailable/i,
      },
    ];

    const { unmount } = render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        initialDataMode="sample_severe"
      />
    );

    const locBtn = screen.getByRole('button', { name: /Use my location/i });
    for (const s of scenarios) {
      Object.defineProperty(window.navigator, 'geolocation', {
        configurable: true,
        value: s.geo,
      });
      fireEvent.click(locBtn);
      await waitFor(() => {
        expect(screen.getByTestId('location-error-card')).toHaveTextContent(
          s.expectedText
        );
      });
      // Manual city search remains accessible and focusable from fallback action
      const manualBtn = screen.getByTestId('location-manual-fallback-btn');
      expect(manualBtn).toBeInTheDocument();
      expect(
        screen.getByRole('combobox', { name: /Search or select verified city/i })
      ).toBeEnabled();
    }
    unmount();

    // Provider outage when confirming matched city shows clear outage note without fabricated AQI
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/api/daily-plan')) {
          const parsedBody = JSON.parse(String(init?.body ?? '{}'));
          const req = new NextRequest('http://localhost:3000/api/daily-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...parsedBody,
              dataMode: 'unavailable',
            }),
          });
          return postDailyPlan(req);
        }
        return new Response(JSON.stringify({}), { status: 404 });
      })
    );

    Object.defineProperty(window.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok) =>
          ok({ coords: { latitude: 12.9716, longitude: 77.5946, accuracy: 200 } })
        ),
      },
    });

    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        initialDataMode="unavailable"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByTestId('confirm-location-match')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('confirm-location-match'));

    await waitFor(() => {
      expect(screen.getByTestId('location-provider-outage-note')).toHaveTextContent(
        /Live AQI provider is unavailable right now/i
      );
    });
    expect(
      screen.getByRole('button', { name: /Switch to another supported city/i })
    ).toBeInTheDocument();
  });

  it('renders CPCB primary and separate US AQI secondary cards cleanly across US-only, both, partial-index, and forecast metadata', () => {
    // 1. US-only shows Indian CPCB NAQI explicitly unavailable & US AQI in separate card
    const usOnlyStatus = buildSampleStatus(
      getLocalityById('anand-vihar'),
      'sample_severe'
    );
    const usOnlyLive = {
      ...usOnlyStatus,
      freshness: 'live' as const,
      observedAt: '2026-11-29T18:45:00.000Z',
      fetchedAt: '2026-11-29T18:50:00.000Z',
      forecastTimestamp: '2026-11-29T18:45:00.000Z',
      forecastScaleLabel: { en: 'US EPA AQI (0–500)', hi: 'US EPA AQI (0–500)' },
      indianAqi: {
        ...usOnlyStatus.indianAqi!,
        freshness: 'unavailable' as const,
      },
      usAqi: {
        ...usOnlyStatus.usAqi!,
        scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
        freshness: 'live' as const,
        observedAt: '2026-11-29T18:45:00.000Z',
        fetchedAt: '2026-11-29T18:50:00.000Z',
      },
    };
    const r1 = render(
      <HawaSaathiApp
        initialStatus={usOnlyLive}
        initialActions={buildDailyPlan(usOnlyLive, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
      />
    );
    expect(screen.getByTestId('indian-aqi-primary-card')).toHaveTextContent(
      /Indian CPCB NAQI Unavailable/i
    );
    expect(screen.getByTestId('us-aqi-secondary-card')).toHaveTextContent(/342/);
    expect(screen.getByTestId('forecast-card')).toHaveTextContent(
      /Forecast time:.*30 Nov 2026.*IST/i
    );
    expect(screen.getByTestId('forecast-card').textContent?.toLowerCase()).not.toContain(
      'safe time'
    );
    r1.unmount();

    // 2. Both confirmed CPCB primary + separate US AQI secondary with independent freshness/timestamps
    const bothStatus = {
      ...usOnlyLive,
      primaryIndexScale: 'INDIA_CPCB_NAQI' as const,
      aqi: 165,
      scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
      category: 'moderate' as const,
      providerName: 'CPCB Official CAAQMS Feed',
      freshness: 'live' as const,
      observedAt: '2026-11-29T18:45:00.000Z', // 30 Nov 00:15 IST
      indianAqi: {
        scale: 'INDIA_CPCB_NAQI' as const,
        scaleLabel: { en: 'India CPCB NAQI', hi: 'भारत CPCB NAQI' },
        confirmedBySourceMetadata: true,
        available: true,
        value: 165,
        category: 'moderate' as const,
        providerName: 'CPCB Official CAAQMS Feed',
        granularity: {
          en: 'Station-level CPCB monitor (Anand Vihar DPCC)',
          hi: 'स्टेशन-स्तरीय CPCB मॉनिटर',
        },
        observedAt: '2026-11-29T18:45:00.000Z',
        fetchedAt: '2026-11-29T18:50:00.000Z',
        freshness: 'live' as const,
        pollutants: [
          { pollutant: 'PM2.5' as const, value: 82, unit: 'µg/m³' },
          { pollutant: 'PM10' as const, value: 145, unit: 'µg/m³' },
        ],
      },
      usAqi: {
        scale: 'US_EPA_AQI' as const,
        scaleLabel: { en: 'US EPA AQI', hi: 'US EPA AQI' },
        confirmedBySourceMetadata: true,
        available: true,
        value: 212,
        category: 'very_poor' as const,
        providerName: 'Open-Meteo Air Quality API',
        granularity: {
          en: 'Locality-level (~45 km CAMS regional grid near locality)',
          hi: 'क्षेत्र-स्तरीय (~45 किमी CAMS ग्रिड)',
        },
        observedAt: '2026-11-29T17:30:00.000Z', // 29 Nov 23:00 IST
        fetchedAt: '2026-11-29T18:50:00.000Z',
        freshness: 'stale' as const,
        pollutants: [
          { pollutant: 'PM2.5' as const, value: 128, unit: 'µg/m³' },
        ],
      },
    };
    const r2 = render(
      <HawaSaathiApp
        initialStatus={bothStatus}
        initialActions={buildDailyPlan(bothStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
      />
    );
    const primaryCard = screen.getByTestId('indian-aqi-primary-card');
    const secondaryCard = screen.getByTestId('us-aqi-secondary-card');
    expect(primaryCard).toHaveTextContent('165');
    expect(primaryCard).toHaveTextContent(/Moderately Polluted \(India NAQI 101–200\)/i);
    expect(primaryCard).toHaveTextContent(/CPCB Official CAAQMS Feed/i);
    expect(secondaryCard).toHaveTextContent('212');
    expect(secondaryCard).toHaveTextContent(/Open-Meteo Air Quality API/i);
    expect(secondaryCard).toHaveTextContent(/US AQI freshness: Stale Cache/i);
    expect(secondaryCard).toHaveTextContent(/US AQI observed:.*29 Nov 2026.*IST/i);
    r2.unmount();

    // 3. Partial-index state displays partial warning and '—' without defaulting missing index to 0
    const partialStatus = {
      ...usOnlyLive,
      aqi: null,
      pm25: 78.4,
      pm10: null,
      category: 'unknown' as const,
      freshness: 'partial' as const,
      hasValidForecast: false,
      forecastWindow: undefined,
      usAqi: {
        ...usOnlyLive.usAqi!,
        value: null,
        category: 'unknown' as const,
        freshness: 'partial' as const,
        isPartial: true,
        pollutants: [{ pollutant: 'PM2.5' as const, value: 78.4, unit: 'µg/m³' }],
      },
    };
    render(
      <HawaSaathiApp
        initialStatus={partialStatus}
        initialActions={buildDailyPlan(partialStatus, DEFAULT_USER_PREFERENCES)}
        initialEmissions={initialEmissions}
      />
    );
    expect(screen.getByTestId('partial-index-warning')).toHaveTextContent(
      /Partial index or pollutant data/i
    );
    expect(screen.getByTestId('us-aqi-secondary-card')).toHaveTextContent('78.4 µg/m³');
    expect(screen.getByTestId('us-aqi-secondary-card')).toHaveTextContent('—');
  });

  it('synchronizes AQI, forecast suppression, daily plan, header granularity, mid-plan modal, mid-chat cancellation, profile stability, and GPS-to-manual changes across cities', async () => {
    localStorage.clear();

    // Deferred promises to exercise mid-plan and mid-chat cancellation deterministically
    let resolveDelayedChat!: (res: Response) => void;
    const delayedChatPromise = new Promise<Response>((resolve) => {
      resolveDelayedChat = resolve;
    });
    let planCallCount = 0;
    const assistantRequestBodies: Array<{ localityId: string; currentActionIds: string[] }> = [];

    const mumbaiStatusNoForecast = {
      ...buildSampleStatus(getLocalityById('mumbai'), 'sample_moderate'),
      freshness: 'live' as const,
      aqi: 148,
      pm25: 55,
      pm10: 88,
      category: 'moderate' as const,
      providerName: 'Open-Meteo Air Quality API',
      observedAt: '2026-11-29T11:30:00.000Z',
      fetchedAt: '2026-11-29T11:32:00.000Z',
      hasValidForecast: false,
      forecastWindow: undefined,
      forecastSource: undefined,
      forecastTimestamp: undefined,
      usAqi: {
        ...buildSampleStatus(getLocalityById('mumbai'), 'sample_moderate').usAqi!,
        freshness: 'live' as const,
        value: 148,
        category: 'moderate' as const,
        providerName: 'Open-Meteo Air Quality API',
        observedAt: '2026-11-29T11:30:00.000Z',
        fetchedAt: '2026-11-29T11:32:00.000Z',
      },
    };

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (url.includes('/api/daily-plan')) {
          planCallCount += 1;
          if (body.localityId === 'mumbai') {
            return new Response(
              JSON.stringify({
                status: mumbaiStatusNoForecast,
                actions: buildDailyPlan(mumbaiStatusNoForecast, body.preferences),
                emissions: calculateTravelEmissions(
                  body.preferences?.commuteMode ?? 'none',
                  body.preferences?.commuteDistanceKm ?? null
                ),
                personalizationMode: 'rules',
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }
          const req = new NextRequest('http://localhost:3000/api/daily-plan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...body,
              dataMode: 'sample_severe',
            }),
          });
          return postDailyPlan(req);
        }
        if (url.includes('/api/assistant/ask')) {
          assistantRequestBodies.push({
            localityId: body.localityId,
            currentActionIds: body.currentActionIds ?? [],
          });
          if (body.localityId === 'anand-vihar') {
            return delayedChatPromise;
          }
          return new Response(
            JSON.stringify({
              category: 'answered',
              answer: `Verified reply strictly for ${body.localityId}.`,
              citations: ['Open-Meteo Air Quality API'],
              disclaimer: 'Informational only.',
              mode: 'fallback',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      })
    );

    Object.defineProperty(window.navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((ok: PositionCallback) =>
          ok({
            coords: {
              latitude: 12.9716,
              longitude: 77.5946,
              accuracy: 150,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({}),
            },
            timestamp: Date.now(),
            toJSON: () => ({}),
          })
        ),
      },
    });

    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        initialDataMode="sample_severe"
      />
    );

    // Header always displays selected city + granularity (Locality for Delhi NCR)
    expect(screen.getByTestId('header-city-badge')).toHaveTextContent(
      /Delhi NCR · Anand Vihar · Locality/i
    );

    // 1. Mid-plan & mid-chat setup on Delhi NCR: open action modal & fire slow chat request
    const whyBtns = screen.getAllByRole('button', { name: /Why & Limits/i });
    fireEvent.click(whyBtns[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const assistantInput = screen.getByPlaceholderText(
      /Ask about today’s AQI source/i
    );
    fireEvent.change(assistantInput, {
      target: { value: 'Why is this in my Delhi plan?' },
    });
    fireEvent.submit(assistantInput.closest('form')!);
    expect(screen.getByRole('button', { name: /Checking/i })).toBeDisabled();

    // Switch city to Mumbai MID-CHAT and MID-MODAL (no forecast on Mumbai!)
    const cityInput = screen.getByRole('combobox', {
      name: /Search or select verified city/i,
    });
    fireEvent.change(cityInput, { target: { value: 'mumbai' } });
    fireEvent.keyDown(cityInput, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByTestId('header-city-badge')).toHaveTextContent(
        /Mumbai · City-level/i
      );
      expect(screen.getByTestId('us-aqi-secondary-card')).toHaveTextContent('148');
    });

    // Old modal closed, conversation cleared with explicit notice, forecast timing action suppressed
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('assistant-reset-notice')).toHaveTextContent(
      /Context switched to Mumbai/i
    );
    expect(
      screen.queryByText(/Shift outdoor errands to a comparatively lower-reading window/i)
    ).not.toBeInTheDocument();

    // Late resolution of pre-switch Delhi NCR assistant request MUST NOT overwrite Mumbai UI
    resolveDelayedChat(
      new Response(
        JSON.stringify({
          category: 'answered',
          answer: 'STALE DELHI ANAND VIHAR ANSWER SHOULD NOT RENDER',
          citations: [],
          mode: 'fallback',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    await waitFor(() => {
      expect(
        screen.queryByText(/STALE DELHI ANAND VIHAR ANSWER SHOULD NOT RENDER/i)
      ).not.toBeInTheDocument();
    });

    // Ask fresh question on Mumbai -> uses Mumbai context and current Mumbai action IDs (excluding forecast action)
    fireEvent.change(assistantInput, { target: { value: 'What is Mumbai status?' } });
    fireEvent.submit(assistantInput.closest('form')!);
    await waitFor(() => {
      expect(
        screen.getByText(/Verified reply strictly for mumbai/i)
      ).toBeInTheDocument();
    });
    const lastAskPayload = assistantRequestBodies[assistantRequestBodies.length - 1];
    expect(lastAskPayload.localityId).toBe('mumbai');
    expect(lastAskPayload.currentActionIds).not.toContain('forecast-outdoor-window');

    // 2. Profile differences on Mumbai adapt recommendations without altering Mumbai AQI facts (148)
    const profileSelect = screen.getByLabelText(/Resident Profile/i);
    fireEvent.change(profileSelect, { target: { value: 'family_child' } });
    await waitFor(() => {
      expect(
        screen.getByText(/Move children’s vigorous outdoor play indoors/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId('us-aqi-secondary-card')).toHaveTextContent('148');

    // 3. GPS-to-manual change uses the exact same server flow and cleanly switches again manually
    fireEvent.click(screen.getByRole('button', { name: /Use my location/i }));
    await waitFor(() => {
      expect(screen.getByTestId('confirm-location-match')).toBeInTheDocument();
    });
    const beforeConfirmCalls = planCallCount;
    fireEvent.click(screen.getByTestId('confirm-location-match'));
    await waitFor(() => {
      expect(screen.getByTestId('header-city-badge')).toHaveTextContent(
        /Bengaluru · City-level/i
      );
    });
    expect(planCallCount).toBeGreaterThan(beforeConfirmCalls);

    // Click "Change city manually" after GPS -> switch to Chennai manually
    fireEvent.click(screen.getByTestId('change-location-match'));
    fireEvent.change(cityInput, { target: { value: 'chennai' } });
    fireEvent.keyDown(cityInput, { key: 'Enter' });
    await waitFor(() => {
      expect(screen.getByTestId('header-city-badge')).toHaveTextContent(
        /Chennai · City-level/i
      );
    });
    expect(screen.queryByTestId('location-match-card')).not.toBeInTheDocument();
  });

  it('renders Official health guidance collapsed by default, expands with verified EN/HI sources, and shows unverified state cleanly when empty', () => {
    const { rerender } = render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    const guidanceToggle = screen.getByRole('button', {
      name: /Official health guidance/i,
    });
    expect(guidanceToggle).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).not.toBeInTheDocument();

    fireEvent.click(guidanceToggle);
    expect(guidanceToggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('official-guidance-card-SRC-WHO-FACT-SHEET-2024')
    ).toBeInTheDocument();

    // Switch to Hindi and confirm guidance section updates cleanly with equivalent boundaries
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    const hiToggle = screen.getByRole('button', {
      name: /आधिकारिक स्वास्थ्य मार्गदर्शन/i,
    });
    expect(hiToggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByTestId('official-guidance-card-SRC-NCDC-NPCCHH-2022')
    ).toHaveTextContent(/सितंबर 2022/i);

    // Passing unverified/generic-only sources shows explicit unverified banner
    rerender(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
        officialHealthGuidance={[]}
      />
    );
    expect(
      screen.getByTestId('official-guidance-unverified')
    ).toHaveTextContent(/Guidance source not verified/i);
  });

  it('toggles dark/light themes, reduce-glass solid surfaces, and preserves accessible landmarks and keyboard skip link', () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark', 'reduce-glass');

    render(
      <HawaSaathiApp
        initialStatus={sampleStatus}
        initialActions={initialActions}
        initialEmissions={initialEmissions}
      />
    );

    // Semantic landmarks & skip link
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    const skipLink = screen.getByRole('link', { name: /Skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');
    skipLink.focus();
    expect(skipLink).toHaveFocus();

    // Open Settings and toggle Dark -> Light -> Reduce glass
    fireEvent.click(screen.getAllByRole('button', { name: /Settings/i })[0]);
    const settingsSection = screen
      .getByRole('heading', { name: /Settings, Preferences & Privacy/i })
      .closest('section')!;

    fireEvent.click(within(settingsSection).getByRole('button', { name: 'Dark' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    fireEvent.click(within(settingsSection).getByRole('button', { name: 'Light' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const reduceGlassCheckbox = within(settingsSection).getByLabelText(
      /High-contrast solid surfaces \(less glass\)/i
    );
    fireEvent.click(reduceGlassCheckbox);
    expect(document.documentElement.classList.contains('reduce-glass')).toBe(
      true
    );

    const storedPrefs = localStorage.getItem('hawasaathi.preferences.v1') ?? '';
    expect(storedPrefs).toContain('"theme":"light"');
    expect(storedPrefs).toContain('"reduceGlass":true');
  });
});
