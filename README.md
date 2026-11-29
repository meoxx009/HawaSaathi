# HawaSaathi — Bilingual Air-Quality Daily Action Companion

HawaSaathi translates verified air-quality readings into a concise, bilingual (Hindi and English) daily action plan tailored to resident routines without requiring accounts, names, exact addresses, or medical diagnoses.

## Key Features & Safety Boundaries

- **Multi-City Verified Coverage (Not a Ranking):** Supports an alphabetical curated list of 10 Indian cities (`Bengaluru`, `Bhopal`, `Chennai`, `Delhi NCR` across `8` localities, `Hyderabad`, `Indore`, `Jaipur`, `Kolkata`, `Lucknow`, `Mumbai`) with clear `Locality` vs `City-level (~45 km grid)` granularity and optional one-time `"Use my location"` lookup that discards raw coordinates immediately and falls back cleanly to manual search.
- **Dual-Scale Clarity & Honest Fallbacks:** Explicitly distinguishes **India CPCB NAQI** (kept `Unavailable` unless confirmed by verified source metadata; never scraped or converted from US AQI) from the separate [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (`US EPA AQI`, `PM2.5`, `PM10`, CC BY 4.0 attribution, `Asia/Kolkata` `IST` timestamps). Includes a 5-minute fresh cache, 60-minute stale cache fallback (suppressing forecast timing windows when stale), and explicit `Sample Data` and `Unavailable` states.
- **Separated Impact Types:** Keeps **Exposure-conscious actions**, **Estimated travel emissions** (`IN-GHGP-v1.0`, `kg CO2e / day` with explicit factors and `"Estimate unavailable"` when inputs are missing), and **General practical steps** separate.
- **Expandable Official Health Guidance:** Default-collapsed section displaying only specifically reviewed, HTTP-`200` verified WHO (`2021`, `2024`) and MoHFW/NCDC (`2017`, `2022`) documents with exact links, publication/review dates, limitations, and informational-not-medical disclaimers (rejecting bare generic homepages or unverified content).
- **Bounded GenAI Assistant:** Server-side `POST /api/assistant/ask` validates locality and authorizes action IDs server-side, strips profile, routine, GPS, and `respiratory_sensitive` preferences before calling `@google/genai` (`gemini-2.5-flash`), enforces strict JSON allowlists and numeric integrity, declines medical/diagnosis/prompt-injection queries, and falls back deterministically when `GENAI_API_KEY` / `GEMINI_API_KEY` is absent or times out.
- **Bilingual, Theme-Aware & Accessible UI:** Full English and Hindi (`हिन्दी`) UI, System / Light / Dark themes, solid-surface fallback (`reduce-glass` / `prefers-reduced-transparency`), keyboard Skip link, mobile bottom navigation, and `320px`/`360px` zero-overflow support.
- **Privacy by Design:** Core usage requires no sign-in; `respiratory_sensitive` stays in session memory only; optional **Progress** stays device-local; optional **Community** uses explicitly labeled sample aggregate data with zero backend writes.

## Known Limitations & Assumptions

- **Informational only, not medical advice:** HawaSaathi does not diagnose, predict personal risk, prescribe medication/dosage changes, or replace a qualified clinician or public-health authority.
- **Regional grid & indoor air caveats:** Open-Meteo models a `~45 km` CAMS regional grid, not street-level CPCB stations; outdoor readings never measure indoor air quality without an indoor sensor.
- **Emissions estimates are planning approximations:** Default per-passenger-km CO2e factors (`car_petrol: 0.192`, `car_diesel: 0.171`, `two_wheeler: 0.072`, `bus: 0.045`, `metro: 0.029`, `walk_cycle: 0`) are deterministic estimates, not measurements of neighborhood AQI change.

## Getting Started

```bash
npm install
npm run dev
```

Copy `.env.example` to an ignored `.env.local` file and optionally set server-only environment variables (`GENAI_API_KEY` or `GEMINI_API_KEY`) for live Gemini bounded follow-up answers; without a key, the assistant uses its deterministic source-aware fallback. Never prefix server keys with `NEXT_PUBLIC_` or `VITE_`.

## Verification Commands

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Licensed under the MIT License ([LICENSE](LICENSE)).
