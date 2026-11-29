<div align="center">

# HawaSaathi

**Privacy-First, Bilingual Air-Quality Daily Action Companion for Indian Cities**

[![Live App](https://img.shields.io/badge/Live_App-Vercel-187447?style=flat-square&logo=vercel&logoColor=white)](https://hawasaathi-one.vercel.app/)
[![Next.js 16.4.6](https://img.shields.io/badge/Next.js-16.4.6-182123?style=flat-square&logo=nextdotjs&logoColor=white)](package.json)
[![React 19.3.0](https://img.shields.io/badge/React-19.3.0-182123?style=flat-square&logo=react&logoColor=61DAFB)](package.json)
[![TypeScript 5.9.3](https://img.shields.io/badge/TypeScript-5.9.3-315f60?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-f45b0b?style=flat-square)](LICENSE)

Translate verified regional air-quality readings into a calm, bilingual daily action plan — without user accounts, stored GPS coordinates, merged AQI scales, or medical claims.

**[Live App](https://hawasaathi-one.vercel.app/)** •
[Walkthrough](#live-product-walkthrough) •
[How It Works](#how-it-works) •
[Capabilities](#key-capabilities) •
[City Coverage](#verified-city-coverage--granularity) •
[Architecture](#architecture--api-routes) •
[Privacy & Safety](#privacy--security-architecture) •
[Setup](#getting-started) •
[Verification](#verification--testing) •
[Limitations](#known-limitations--disclaimers)

</div>

---

## Overview & Problem Statement

Urban air-quality portals often leave residents with two weak choices: raw index numbers with little context for daily routines, or unconstrained chatbots that blend incompatible AQI scales, invent missing metrics, or cross into medical advice.

**HawaSaathi** solves this by combining a **deterministic, safety-reviewed action planner** with **server-authoritative air-quality fetching** and a **strictly bounded assistant**:

- **Actionable, not abstract:** Converts validated regional air-quality severity, upcoming hourly forecast windows (only when live and fresh), and resident routine constraints into `3–5` tailored daily actions from a reviewed `11`-item catalogue.
- **Truthful by default:** Keeps **India CPCB NAQI (`0–500`)** strictly separate from **Open-Meteo `US EPA AQI`** — marking CPCB NAQI **Unavailable** unless verified official source metadata is present, never converting scales or fabricating numbers.
- **Privacy by design:** Runs without logins, names, or addresses; discards raw browser GPS coordinates immediately in memory; excludes sensitive respiratory preferences from `localStorage` and AI prompts; and isolates server secrets behind Next.js Route Handlers.

---

## How It Works

1. **Select City or Resolve One-Time Location:** Pick one of `10` verified Indian cities (plus `8` Delhi NCR localities) using the alphabetical selector, or opt in to one-time browser geolocation that matches the nearest supported city within `60 km` (`<= 50 km` accuracy) and immediately discards raw coordinates.
2. **Inspect Separated Dual-Scale Status:** HawaSaathi fetches Open-Meteo `US EPA AQI`, `PM2.5`, `PM10`, and upcoming forecast slots (`Asia/Kolkata` `IST`), displays **India CPCB NAQI (`Unavailable`)** separately, and clearly tags regional grid granularity, `Observed` vs `Server fetched` timestamps, or degraded `Stale` / `Unavailable` / `Sample` modes.
3. **Tailor Routine Without Altering Facts:** Choose from `5` resident presets, commute mode and round-trip distance, schedule window, budget preference, and household-children setting to adapt action ordering and optional `IN-GHGP-v1.0` emissions calculations — keeping underlying AQI metrics unchanged.
4. **Act, Verify & Explore Safely:** Check `3–5` separated **Exposure-conscious actions** vs **Estimated travel emissions**, open per-action `Why & Limits` details, expand reviewed WHO & MoHFW/NCDC documents under **Official health guidance**, ask bounded Q&A in English or Hindi, or log optional device-local 7-day completions.

---

## Live Product Walkthrough

**Live Deployed App:** [https://hawasaathi-one.vercel.app/](https://hawasaathi-one.vercel.app/)

The animation below is captured directly from a local production build (`next start`) running against the verified endpoints and deterministic fallback assistant:

<p align="center">
  <img
    src="public/demo.gif"
    alt="HawaSaathi live UI walkthrough demonstrating Delhi NCR dual-scale CPCB NAQI and US EPA AQI cards, alphabetical multi-city selector, switching to city-level Mumbai status, Commuter profile action plan, expanded Official health guidance documents, grounded assistant Q&A, and Hindi Dark mode"
    width="920"
  />
</p>

**What the walkthrough demonstrates (in order):**
1. **Verified Locality Context (`Delhi NCR — Anand Vihar`)** with explicit `Locality` granularity badge, data-mode switcher, and one-time privacy-preserving geolocation option.
2. **Dual-Scale Index Separation** showing **India CPCB NAQI** clearly marked `Unavailable` alongside **US EPA AQI** (`Open-Meteo Air Quality API`, `CC BY 4.0`, `PM2.5`, `PM10`, separate `Observed` and `Server fetched` `Asia/Kolkata` timestamps, plus upcoming lower-reading forecast estimate and indoor air caveat).
3. **Alphabetical Multi-City Search** comparing `Locality grid` (`Delhi NCR`) and `City-level (~45 km grid)` coverage without ranking cities.
4. **Synchronized City Switch (`Mumbai`)** updating header granularity, hiding sub-localities automatically for city-grid locations, partitioning cache keys, and refreshing status and actions cleanly.
5. **Routine-Adapted Plan (`Daily commuter`)** distinguishing **Exposure-conscious actions** from **Estimated travel emissions** and exposing per-action reasoning via `Why & Limits`.
6. **Collapsed-by-Default Official Health Guidance** expanded to show `4` specifically reviewed WHO (`2021`, `2024`) and MoHFW/NCDC (`2017`, `2022`) documents with direct links, dates, limitations, and non-medical disclaimers.
7. **Bounded HawaSaathi Assistant** answering an approved action question (`"Why is indoor smoke reduction in my plan?"`) via deterministic fallback with cited verified sources and zero profile/secret leakage.
8. **Bilingual & Theme Parity** switching seamlessly to **Hindi** and **Dark** surface styling while preserving the active synced city state.

---

## Key Capabilities

| Area | Implemented Behavior | Source Reference |
|---|---|---|
| **Multi-City Sync** | Switching cities updates the header badge, AQI status, forecast card, daily plan, emissions estimate, cache partitions (`provider:cityId:localityId:indexType:dataType`), and aborts/resets stale assistant context. | [`src/lib/aqi.ts`](src/lib/aqi.ts), [`src/components/CitySelector.tsx`](src/components/CitySelector.tsx) |
| **Dual-Scale AQI Clarity** | Distinguishes official `India CPCB NAQI` (`0–500`, marked `Unavailable` unless verified `INDIA_CPCB_NAQI` metadata is supplied) from secondary `US EPA AQI` (`PM2.5`, `PM10` in `µg/m³`). | [`src/lib/aqi.ts`](src/lib/aqi.ts), [`SOURCES_AND_CLAIMS_VERIFIED.md`](SOURCES_AND_CLAIMS_VERIFIED.md) |
| **Resilience & Cache** | Server cache with `300s` fresh TTL (`AIR_STATUS_CACHE_TTL_SECONDS`), `60 min` stale cache fallback (automatically suppressing forecast windows when stale), `5000ms` upstream abort timeout, `30s` 429/5xx cooldown, and explicit `Sample Data` / `Unavailable` modes. | [`src/lib/aqi.ts`](src/lib/aqi.ts) |
| **Privacy-Safe GPS Opt-In** | Uses one-time `navigator.geolocation.getCurrentPosition` (never `watchPosition`), enforces `<= 50 km` reported accuracy and `<= 60 km` radius matching via Haversine distance, discards raw coordinates immediately, and falls back to manual city search on denial, timeout, or out-of-range locations. | [`src/lib/location.ts`](src/lib/location.ts) |
| **Profile-Driven Planning** | Adapts `3–5` ranked actions across `5` resident presets (`general`, `commuter`, `family_child`, `senior`, `respiratory_sensitive`), schedule windows (`flexible`, `morning_rush`, `evening_rush`, `midday`), and budget (`low_cost`, `standard`) without altering underlying AQI values. | [`src/lib/rules.ts`](src/lib/rules.ts), [`src/data/actions.ts`](src/data/actions.ts) |
| **Deterministic Emissions** | Computes daily round-trip operational `kg CO2e / day` under `IN-GHGP-v1.0` benchmarks (`car_petrol: 0.192`, `car_diesel: 0.171`, `two_wheeler: 0.072`, `bus: 0.045`, `metro: 0.029`, `walk_cycle: 0` `kg CO2e/pkm`); returns `"Estimate unavailable"` when inputs are missing. | [`src/lib/rules.ts`](src/lib/rules.ts) |
| **Official Health Guidance** | Default-collapsed expandable section verified with `isGenericHomepageUrl()` to reject bare homepages and unverified items, rendering only reviewed HTTP-`200` WHO & MoHFW/NCDC links with scope limits and disclaimers. | [`src/components/OfficialHealthGuidanceSection.tsx`](src/components/OfficialHealthGuidanceSection.tsx), [`src/data/healthGuidance.ts`](src/data/healthGuidance.ts) |
| **Bounded AI Assistant** | Pre-filters greetings, medical/dosage/risk-prediction requests, prompt injections, and off-topic asks before any model call; validates Gemini (`@google/genai` `gemini-2.5-flash`) JSON output against strict 5-key allowlists, `<= 600` character plain-text checks, and context numbers, with deterministic intent fallback. | [`src/lib/assistant.ts`](src/lib/assistant.ts), [`AI_EVAL_RECORD.md`](AI_EVAL_RECORD.md) |
| **Accessibility & UI** | Bilingual English and Hindi UI (`<html lang>` synchronization), `System` / `Light` / `Dark` modes, solid-surface fallback (`reduce-glass` / `prefers-reduced-transparency`), keyboard skip link, `Escape`-restored modal focus, and verified `320px`/`360px` responsive layout. | [`src/components/HawaSaathiApp.tsx`](src/components/HawaSaathiApp.tsx), [`src/lib/i18n.ts`](src/lib/i18n.ts) |

---

## Verified City Coverage & Granularity

All `10` supported Indian cities in [`src/data/localities.ts`](src/data/localities.ts) are ordered **alphabetically** — this list is a verified coverage directory, **not a pollution or city ranking**.

**Spatial Precision (`Station` vs `Locality` vs `City-Level`):**
- **Station-level (`0 / 10`):** Physical CPCB ground-monitoring station telemetry is **not** integrated locally (`India CPCB NAQI` displays `Unavailable` unless verified source metadata is supplied).
- **Locality-level (`Delhi NCR`):** Maps `8` named NCR localities onto their coordinates against Open-Meteo's CAMS Global `~45 km` atmospheric grid (`locality_grid`).
- **City-level (`9` other cities):** Uses each city's representative center coordinate against the same `~45 km` CAMS Global regional grid (`city_grid`) and hides sub-locality pickers.

| City | State / Region | Granularity | Sub-Localities Supported | Active Data Provider & Scale |
|---|---|---|---|---|
| **Bengaluru** | Karnataka | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Bhopal** | Madhya Pradesh | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Chennai** | Tamil Nadu | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Delhi NCR** | National Capital Region | `locality_grid` (`~45 km` CAMS regional grid mapped per coordinate) | `8` localities: Anand Vihar, ITO / Central Delhi, R.K. Puram, Dwarka Sec 8, Rohini Sec 16, Gurugram Sec 51, Noida Sec 62, Faridabad Sec 16A | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Hyderabad** | Telangana | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Indore** | Madhya Pradesh | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Jaipur** | Rajasthan | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Kolkata** | West Bengal | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Lucknow** | Uttar Pradesh | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |
| **Mumbai** | Maharashtra | `city_grid` (`~45 km` CAMS regional grid) | City-level | Open-Meteo `US EPA AQI` + 48h forecast (India CPCB NAQI: `Unavailable`) |

*(See [`SOURCES_AND_CLAIMS_VERIFIED.md`](SOURCES_AND_CLAIMS_VERIFIED.md) for live API verification records and third-party provider evaluations including Open-Meteo non-commercial CC BY 4.0 terms vs OGD/OpenAQ/Google Air Quality blockers.)*

---

## Architecture & API Routes

HawaSaathi uses **Next.js 16.4.6 App Router** (`cacheComponents: true`, `partialPrefetching: true`) where client views render state locally and all upstream fetching, validation, plan generation, and AI calls execute inside server Route Handlers.

```mermaid
flowchart LR
  UI["Browser UI (EN / HI, Light / Dark)"] -->|"Transient GPS only in memory"| LOC["Location Matcher (<=50km acc, <=60km radius)"]
  LOC -->|"Resolved city / localityId only"| UI
  UI -->|"GET /api/air-status"| AIR["Server AQI Engine + Partitioned Cache"]
  UI -->|"POST /api/daily-plan (Same-Origin)"| PLAN["Deterministic Rules & IN-GHGP-v1.0 Emissions"]
  UI -->|"POST /api/assistant/ask (Same-Origin)"| GUARD["Pre-Model Intent, Medical & Injection Gate"]
  AIR <-->|"HTTPS 5s Timeout + 30s Cooldown"| OM["Open-Meteo Air Quality API (US EPA AQI)"]
  PLAN --> AIR
  GUARD -->|"Sanitized Status + Approved IDs Only"| GEM["Optional Server @google/genai (gemini-2.5-flash)"]
  GUARD -->|"No Key / Timeout / Invalid JSON"| FB["Deterministic Source-Grounded Fallback"]
```

### Server Endpoints

| Route | Method | Validation & Security Controls | Purpose |
|---|---|---|---|
| `/api/health` | `GET` | Per-IP rate limit, `Cache-Control: no-store` | Returns strictly safe boolean integration status (`ok`, `aqiConfigured`, `aqiCommercialKeyPresent`, `assistantConfigured`, `assistantProvider`, `sampleDataDefaultEnabled`, `configWarnings`) — never secrets or URLs. |
| `/api/air-status` | `GET` | Supported `localityId` validation (`400` otherwise), rate limit, `no-store` | Returns normalized `AqiStatus` (`observedAt` kept `null` when unavailable, `fetchedAt`, `primaryIndexScale`, separated `indianAqi` and `usAqi`, attribution, and `pollutantBreakdown`). |
| `/api/aqi` | `GET` | Supported `localityId` validation (`400`), rate limit, `no-store` | Returns core `AqiStatus` object for a validated city/locality and mode (`live`, `sample_severe`, `sample_moderate`, `stale`, `unavailable`). |
| `/api/daily-plan` | `POST` | Same-origin check (`403`), JSON & `16 KB` body limit (`415`/`413`), rate limit | Computes server-authoritative `aqiStatus`, ranked `actions`, and `emissions` (`IN-GHGP-v1.0`) for validated preferences (`distance <= 200 km`). |
| `/api/assistant/ask` | `POST` | Same-origin check (`403`), JSON & `16 KB` cap, `0.5x` stricter rate limit | Strips profile/routine/GPS preferences via `buildMinimalModelContext()`, authorizes IDs server-side, runs gatekeepers + optional Gemini (`temperature: 0.1`), and returns validated plain-text structured JSON or fallback. |
| `/api/assistant` | `POST` | Same-origin + `/api/assistant/ask` handler | Legacy compatibility wrapper delegating directly to `/api/assistant/ask` so client-supplied AQI or action definitions cannot be injected. |

---

## Privacy & Security Architecture

Security and privacy guarantees implemented in the current codebase (detailed further in [`DEPLOYMENT_READINESS.md`](DEPLOYMENT_READINESS.md) and [`TEST_EXECUTION_RECORD.md`](TEST_EXECUTION_RECORD.md)):

- **Browser Storage Boundaries ([`src/lib/storage.ts`](src/lib/storage.ts)):**
  - `hawasaathi.preferences.v1` stores only language, theme, `reduceGlass`, resolved coarse `localityId`, non-sensitive `profile`, commute mode/rounded distance, schedule window, budget preference, and household-children flag.
  - **`respiratory_sensitive` is explicitly excluded** from `localStorage` persistence and remains in React session state only.
  - `hawasaathi.progress.v1` stores up to `30` local completion entries over a 7-day rolling view (`Clear Progress` and full local reset supported).
  - The optional **Community** tab renders explicitly labeled **Sample Aggregate Data** with a device-local opt-in toggle (`hawasaathi_community_optin_v1`) and performs zero backend writes.
- **Zero Coordinate Retention:** `resolveNearestSupportedLocation()` returns only `localityId`, `cityId`, `resolutionLevel`, rounded `distanceKm`, and `accuracyKm` — discarding raw `latitude` and `longitude`.
- **Minimal AI Context:** [`buildMinimalModelContext()`](src/lib/assistant.ts) omits user profile presets, commute routines, household children flags, `respiratory_sensitive`, and coordinates from both prompts and server logs (`CONSOLE_LOGS=0` verified across API routes and location helpers).
- **Hardened HTTP & Bundle Config ([`next.config.ts`](next.config.ts)):**
  - `productionBrowserSourceMaps: false` (`0` `.js.map` files emitted in `.next/static/`).
  - Response security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(), microphone=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security`, and `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`).
  - Rate limiter ([`src/lib/rateLimit.ts`](src/lib/rateLimit.ts)) enforces a `2,000`-bucket eviction cap against header-spoof memory growth; [`src/lib/requestValidation.ts`](src/lib/requestValidation.ts) enforces `isSameOriginRequest()` and `16 KB` body size caps.

---

## Getting Started

### Prerequisites

- **Node.js** (LTS `20+` recommended for Next.js `16.4.6` & React `19.3.0`) and **npm**
- No API key is required to run locally: Open-Meteo's non-commercial endpoint works keylessly, and the assistant runs its deterministic source-grounded fallback when Gemini credentials are unset.

### 1. Install Dependencies

```bash
npm install
```

*(For reproducible lockfile installs in CI or hosting builds, use `npm ci`.)*

### 2. Optional Environment Configuration

Create an ignored local environment file from the template:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Example `.env.local` layout using fake placeholders only (leave optional keys unset or commented out to use keyless Open-Meteo and deterministic assistant fallback):

```env
# Server-only variables (replace placeholders with real values only locally or in your host secret store)
AQI_PROVIDER_BASE_URL=https://air-quality-api.open-meteo.com/v1/air-quality
AQI_PROVIDER_API_KEY=replace-with-commercial-key-only-if-applicable
GENAI_PROVIDER=gemini
GENAI_API_KEY=replace-with-your-server-genai-key
APP_PUBLIC_BASE_URL=https://your-app-domain.example
SAMPLE_DATA_ENABLED=false
```

> **Security note:** Keep secrets strictly server-side in `.env.local` (ignored by [`.gitignore`](.gitignore)) or your host secret manager. Never commit `.env*` files other than [`.env.example`](.env.example), never put credentials inside URL query parameters, and never prefix server keys with `NEXT_PUBLIC_` or `VITE_`.

### 3. Run Locally

**Development mode:**

```bash
npm run dev
```

Open `http://localhost:3000` in your browser. Use the `localhost` origin (not `127.0.0.1` unless `APP_PUBLIC_BASE_URL` matches) so browser same-origin checks pass on `POST /api/daily-plan` and `POST /api/assistant/ask`.

**Production build & start:**

```bash
npm run build
npm run start
```

> **Hosting compatibility:** HawaSaathi requires a **Node.js / Next.js SSR-capable host** supporting App Router Route Handlers and server environment variables (e.g., Vercel, Firebase App Hosting, Google Cloud Run, Render, Railway). Static-only CDN export (`output: 'export'`) is incompatible with server-side AQI validation, rate limiting, and optional server GenAI calls.

---

## Server Environment Variables Reference

Validated server-side in [`src/lib/env.ts`](src/lib/env.ts). Invalid or secret-bearing URLs emit non-sensitive machine-readable warning codes on `GET /api/health` and fail closed or fall back safely.

| Variable | Required | Default / Validation Behavior |
|---|---|---|
| `AQI_PROVIDER_BASE_URL` | Optional | Defaults to `https://air-quality-api.open-meteo.com/v1/air-quality`. Rejects URLs with embedded credentials, query strings, hashes, or non-HTTPS remote origins (`INVALID_AQI_PROVIDER_BASE_URL`). |
| `AQI_PROVIDER_API_KEY` | Optional | Empty or placeholder (`replace-with-...`) runs in keyless non-commercial tier. Commercial deployments using Open-Meteo must set a commercial subscription endpoint + server key. |
| `GENAI_PROVIDER` | Optional | Defaults to `gemini`; set `disabled` to force deterministic fallback without calling Gemini. |
| `GENAI_API_KEY` | Optional | Preferred server credential for `@google/genai` (`gemini-2.5-flash`). Placeholder values leave `assistantConfigured: false` and keep deterministic fallback active. |
| `GEMINI_API_KEY` | Optional | Secondary fallback env var checked by `getServerConfig()` (alongside `GOOGLE_API_KEY`) when `GENAI_API_KEY` is unset. |
| `AIR_STATUS_CACHE_TTL_SECONDS` | Optional | Clamped integer `1–3600` (default `300`). |
| `GENAI_TIMEOUT_MS` | Optional | Clamped integer `10–30000` ms (default `8000`). |
| `GENAI_MAX_OUTPUT_TOKENS` | Optional | Clamped integer `64–1024` tokens (default `300`). |
| `API_RATE_LIMIT_PER_WINDOW` | Optional | Clamped integer `1–600` requests/min (default `60`; `/api/assistant/ask` enforces `max(1, floor(limit / 2))`). |
| `APP_PUBLIC_BASE_URL` | Prod recommended | Public origin (e.g., `https://your-app-domain.example`) added to the same-origin `POST` allowlist. Query strings, hashes, and credentials are rejected. |
| `SAMPLE_DATA_ENABLED` | Optional | Set `"true"` to start SSR renders in explicitly bannered `Sample: Severe Smog` mode (default `"false"`). |

---

## Verification & Testing

All scripts below come directly from [`package.json`](package.json) and TypeScript config ([`tsconfig.json`](tsconfig.json)):

```bash
npm run lint        # ESLint check across the codebase
npx tsc --noEmit    # Strict TypeScript type-checking
npm test            # Vitest single run (all unit, integration, API, AI eval, and UI suites)
npm run build       # Production Next.js Turbopack build
```

For interactive test development:

```bash
npm run test:watch
```

### Observed Local Test & Build Status

As recorded in [`TEST_EXECUTION_RECORD.md`](TEST_EXECUTION_RECORD.md) and [`AI_EVAL_RECORD.md`](AI_EVAL_RECORD.md) and verified in this repository:
- **`npm run lint`:** `0` errors / `0` warnings.
- **`npx tsc --noEmit`:** `0` TypeScript errors.
- **`npm test`:** **`10` test files / `116` tests passing** (`location`, `storage`, `rules`, `aqi`, `env`, `assistant`, `ai-eval` `E-001`–`E-021`, `OfficialHealthGuidanceSection`, `api-routes`, and `HawaSaathiApp` accessibility/city-sync tests). Automated via [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on pull requests and pushes to `main`.
- **`npm run build`:** Clean production compilation for `/`, `/_not-found`, `/api/air-status`, `/api/aqi`, `/api/assistant`, `/api/assistant/ask`, `/api/daily-plan`, and `/api/health`, with `0` source maps and `0` secrets/canaries in `.next/static/`.

---

## Known Limitations & Disclaimers

- **Informational only — not medical advice:** HawaSaathi does not diagnose illness, predict personal risk, recommend stopping/starting medication, alter prescribed inhalers/dosages, guarantee protection, or replace a clinician or public-health authority.
- **No integrated live CPCB station feed:** Official India CPCB NAQI remains `Unavailable` because direct portal scraping is avoided and no `DATA_GOV_IN_API_KEY` or paid Google Air Quality API key is configured. External portal links are provided instead.
- **Regional grid vs. street-level & indoor air:** Open-Meteo reflects `~45 km` CAMS Global regional grid estimates interpolated hourly, not street-level roadside sensors. Outdoor AQI readings never measure indoor air quality without an indoor monitor.
- **Travel emissions are planning approximations:** `IN-GHGP-v1.0` operational tailpipe/grid factors represent deterministic per-trip estimates, not measured reductions in neighborhood PM2.5 or city AQI.
- **Sample Community tab & offline/mocked external AI note:** The **Community** view uses sample aggregate numbers only. Live Google Gemini API calls require setting a real `GENAI_API_KEY` (or `GEMINI_API_KEY`) on the server; automated CI/local tests mock the `@google/genai` SDK and exercise deterministic fallbacks with zero live spend.
- **Third-party provider strings:** Open-Meteo source/attribution text and `US EPA AQI` technical descriptors remain in English when viewing the UI in Hindi.
- **Human & hardware accessibility reviews:** A standalone external hardware screen-reader audio pass (`NVDA`/`JAWS`/`VoiceOver`) and external clinical/bilingual editorial review remain recommended prior to any public production launch.

---

## Documentation Index

| Document | Contents |
|---|---|
| [`AGENTS.md`](AGENTS.md) | Next.js `16.4.6` framework notice directing contributors to `node_modules/next/dist/docs/`. |
| [`SOURCES_AND_CLAIMS.md`](SOURCES_AND_CLAIMS.md) | Authoritative claim IDs (`CLM-*`), external citations (`SRC-*`), and Open-Meteo attribution/terms verification. |
| [`SOURCES_AND_CLAIMS_VERIFIED.md`](SOURCES_AND_CLAIMS_VERIFIED.md) | Verified multi-city Open-Meteo response checks and evaluation of alternative CPCB/India data sources. |
| [`AI_EVAL_RECORD.md`](AI_EVAL_RECORD.md) | Safety, schema, prompt-injection, numeric-integrity, and `E-001`–`E-020` assistant evaluation log. |
| [`TEST_EXECUTION_RECORD.md`](TEST_EXECUTION_RECORD.md) | Executed test suites, header/bundle security scans, and browser responsive QA record. |
| [`DEPLOYMENT_READINESS.md`](DEPLOYMENT_READINESS.md) | SSR host requirements, server env handling, security headers, smoke-test checklist, and rollback guidance. |
| [`DEMO_AND_SUBMISSION.md`](DEMO_AND_SUBMISSION.md) | Demo script, verified vs. pending submission items, and explicit disclosure summary. |

---

## Contributing, Security & License

- **Contributing:**
  - Read [`AGENTS.md`](AGENTS.md) (and `node_modules/next/dist/docs/` where relevant) before modifying Next.js `16.4.6` App Router code, and align claim/source changes with [`SOURCES_AND_CLAIMS.md`](SOURCES_AND_CLAIMS.md).
  - Preserve hard product boundaries: never mix or convert CPCB NAQI and US EPA AQI scales, never persist raw GPS coordinates or `respiratory_sensitive` profiles, and keep health copy strictly educational and non-clinical.
  - Run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` locally before submitting changes.
- **Security Practices:** Never commit real `.env` files, API keys, tokens, or personal logs, and never report active credentials in public GitHub issues or pull requests. Keep secrets server-side and rotate any exposed key immediately.
- **Attribution Note:** Live regional US EPA AQI & PM data is provided by the [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) (Copernicus CAMS Global) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for **non-commercial use** unless switched to a paid commercial Open-Meteo subscription (`AQI_PROVIDER_BASE_URL` + `AQI_PROVIDER_API_KEY`).
- **License:** Licensed under the [MIT License](LICENSE).
