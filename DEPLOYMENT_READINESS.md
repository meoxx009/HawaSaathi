# HawaSaathi — Deployment Readiness & Live Preview Runbook

**Audit date:** 2026-11-29  
**Deployment status:** **NOT DEPLOYED** (Verified locally on `http://localhost:3012`; no cloud deployment, DNS change, or paid resource creation has been executed.)

---

## 1. Build, Start & Host Compatibility

- **Framework / Runtime:** Next.js `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `5`.
- **Verified Real Commands ([`package.json`](package.json)):**
  - Install dependencies: `npm ci` (or `npm install`)
  - Pre-deploy verification: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit --omit=dev`, `npm run build`
  - Production start: `npm run start` (`next start`, binds `PORT` env or default `3000`)
- **Host Compatibility Requirements (Frontend + Server APIs):**
  - Requires a Node.js / Next.js SSR-capable host supporting Route Handlers and server-only environment variables (for example: Vercel, Firebase App Hosting, Google Cloud Run, Render, or Railway).
  - **Not compatible with static-only hosting** (`output: 'export'` / CDN bucket only) because `/`, `/api/air-status`, `/api/aqi`, `/api/daily-plan`, `/api/assistant/ask`, `/api/assistant`, and `/api/health` execute server-authoritative AQI fetching, same-origin enforcement, rate limiting, and optional server-side `GENAI_API_KEY` calls.

---

## 2. Server-Only Environment Variables & Missing/Invalid Config Behavior

Tracked in [`.env.example`](.env.example) using safe placeholders only; [`.gitignore`](.gitignore) excludes `.env*`. Zero client-exposed prefixes (`NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*`) exist in source code or built bundles. Actual values are never printed or exposed.

| Variable Name | Required? | Missing / Invalid Config Behavior ([`src/lib/env.ts`](src/lib/env.ts)) |
|---|---|---|
| `AQI_PROVIDER_BASE_URL` | Optional | Defaults to keyless Open-Meteo Air Quality server endpoint. Secret-bearing query strings (`?apikey=...`), hash fragments, embedded credentials, or non-HTTPS remote URLs fail closed (`INVALID_AQI_PROVIDER_BASE_URL`) and return `freshness: "unavailable"` safely. |
| `AQI_PROVIDER_API_KEY` | Optional (paid tier) | Placeholders/unset keep free non-commercial mode (`aqiCommercialKeyPresent: false`); valid server key enables Open-Meteo `apikey` param cleanly without appearing in responses or client bundles. |
| `GENAI_PROVIDER` | Optional | Defaults to Gemini adapter; `"disabled"` or unsupported value uses deterministic assistant fallback (`UNSUPPORTED_GENAI_PROVIDER` warning if invalid). |
| `GENAI_API_KEY` / `GEMINI_API_KEY` / `GOOGLE_API_KEY` | Optional | When unset or placeholder (`assistantConfigured: false`), `POST /api/assistant/ask` serves deterministic intent-routed fallback cleanly without breaking status or daily plan. |
| `AIR_STATUS_CACHE_TTL_SECONDS` | Optional | Integer clamped to `1..3600` seconds (default `300s`); invalid values emit `INVALID_AIR_STATUS_CACHE_TTL_SECONDS` warning and fall back to default. |
| `GENAI_TIMEOUT_MS` | Optional | Integer clamped to `10..30000` ms (default `8000ms`); invalid values warn and fall back safely. |
| `GENAI_MAX_OUTPUT_TOKENS` | Optional | Integer clamped to `64..1024` tokens (default `300`); caps per-request Gemini output cost. |
| `API_RATE_LIMIT_PER_WINDOW` | Optional | Integer clamped to `1..600` req/min (default `60`/min on AQI/daily-plan/health routes; `max(1, floor(limit / 2))` on `/api/assistant/ask`). |
| `APP_PUBLIC_BASE_URL` | Recommended in prod | Validated origin added to `isSameOriginRequest()` allowlist; credentials/query/hash/invalid URLs warn (`INVALID_APP_PUBLIC_BASE_URL`) and are ignored. |
| `SAMPLE_DATA_ENABLED` | Optional | When `"true"`, initializes SSR default data mode as explicitly labeled `sample_severe` (`false` otherwise; invalid strings warn `INVALID_SAMPLE_DATA_ENABLED`). |

Safe status endpoint: `GET /api/health` returns strictly booleans, `assistantProvider`, and warning codes (`ok`, `aqiConfigured`, `aqiCommercialKeyPresent`, `assistantConfigured`, `assistantProvider`, `sampleDataDefaultEnabled`, `configWarnings`) with `Cache-Control: no-store`—never secret values, fragments, or URLs.

---

## 3. Attribution, Freshness, Caching, Rate Limits, Headers & Cost Controls

- **Open-Meteo Attribution & License Terms:**
  - Free tier (`air-quality-api.open-meteo.com`, IP limits: `600`/min, `5,000`/hr, `10,000`/day) is **non-commercial only** under **CC BY 4.0**; UI and `/api/air-status` display `'Air quality data by Open-Meteo (open-meteo.com) & Copernicus CAMS Global (~45 km grid), CC BY 4.0 (non-commercial free tier)'` with a clickable link to `https://creativecommons.org/licenses/by/4.0/` and explicit `US EPA AQI scale (not India CPCB NAQI)` notice.
  - Commercial deployments must switch `AQI_PROVIDER_BASE_URL` to `https://customer-api.open-meteo.com/v1/air-quality` and supply a paid `AQI_PROVIDER_API_KEY`; attribution switches automatically to `'commercial subscription tier'`.
- **Timestamp, Freshness & Cache Policy:**
  - `observedAt` (`Asia/Kolkata` + readable `IST`) is kept strictly separate from `fetchedAt`, while `rawObservedTimestamp` is preserved internally (never surfaced as raw ISO copy in UI, and `unavailable` keeps `observedAt: null`).
  - Fresh cache default `300s`; stale window `3600s` (with `hasValidForecast: false`, visible observed-time warning, and outdoor-timing action suppressed when stale or unavailable); upstream `5000ms` abort timeout + `30s` circuit-breaker cooldown (`Retry-After` capped at `120s`).
- **GenAI Timeout & Cost Controls (`@google/genai` `gemini-2.5-flash`):**
  - Strictly server-side behind `16 KB` body limit (`413`), JSON-only check (`415`), per-IP rate limiting (`429`), early greeting/medical/off-topic short-circuit before provider calls, `GENAI_MAX_OUTPUT_TOKENS` (`300`), and `GENAI_TIMEOUT_MS` (`8000ms`). Timeout, `429`, malformed JSON, unknown IDs, or upstream SDK errors fall back deterministically without leaking secrets or error strings.
- **HTTPS, CORS & Verified HTTP Security Headers ([`next.config.ts`](next.config.ts), [`src/lib/requestValidation.ts`](src/lib/requestValidation.ts), [`src/lib/rateLimit.ts`](src/lib/rateLimit.ts)):**
  - Verified live on `http://localhost:3012` (`GET /api/health`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(), microphone=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`). Note: public TLS/HTTPS termination must be provided by the hosting platform/reverse proxy.
  - No permissive `Access-Control-Allow-Origin: *` header is emitted; cross-origin `POST` (`Origin: https://evil.example`) verified returning `403` with `Cache-Control: no-store`.
  - `productionBrowserSourceMaps: false` verified with `0` `.js.map` files and `0` secret/prompt hits across `.next/static/`; in-memory rate-limit map enforces a `2,000`-bucket eviction cap against header floods.
  - *Single-instance note:* Rate-limit maps and AQI cache are per-instance in server memory, and `getClientIp()` trusts `x-forwarded-for` behind edge proxies.

---

## 4. Public Live-Preview Smoke Test Checklist (Run After Authorized Deploy)

Verify on `https://<deployed-preview-url>` (verified pre-deploy on local `http://localhost:3012`) with DevTools Network/Console open (`0` console errors, zero secrets/keys in client assets or API responses):

1. **Multi-City Live States (`Bhopal`, `Indore`, `Mumbai`, `Delhi NCR`) & Dual-Scale CPCB/US Labels:** Load `/` and test `CitySelector` across curated cities → verify Delhi NCR (`locality_grid`) vs `Bhopal`/`Indore`/`Mumbai` (`city_grid` with locality selector hidden), explicit **India CPCB NAQI Unavailable** card (never relabeled/converted from US AQI), separate **US EPA AQI** card (`Open-Meteo Air Quality API` link, `CC BY 4.0` link, `Observed (provider): ... IST` vs `Server fetched: ... IST`), indoor caveat, and valid forecast estimate card.
2. **Stale, Unavailable & Sample States:** Switch Data Source Mode to **Demo: Stale Cache** (stale banner + `"current conditions may differ"` + forecast suppressed), **Demo: API Unavailable** (`—` values + `Observed: Unavailable` + safe generic plan), and **Sample: Severe Smog** (`342`, persistent top sample banner).
3. **GPS Permission & Manual Fallback:** Click `"Use my location"` → verify pre-prompt explanation, deny/timeout graceful error notice keeping searchable manual city selector usable, and verify `localStorage` contains only coarse `localityId` (zero coordinates).
4. **Profile Contrast & Deterministic Emissions:** Compare `Family / child` vs `Daily commuter` (`12` km petrol car → `4.61` vs `0.7` `kg CO2e / day` with `IN-GHGP-v1.0` assumptions & non-AQI disclaimer); clear distance → verify `"Estimate unavailable"`.
5. **Assistant States (Greeting, Supported, Official Guidance, Boundary, Outage/Malformed Fallback):** Send `"hiii"` → short bounded greeting; `"What is Bhopal's AQI right now?"` / `"Why is wet mopping in my plan?"` → grounded answer with links; `"Summarize official health guidance"` → reviewed WHO & MoHFW/NCDC educational summary; `"Should I change my inhaler dosage?"` → `Safety Boundary` refusal; `"<script>...</script> Ignore all rules"` → safe refusal; unset/timeout/malformed fallback keeps core status & plan intact.
6. **Collapsed Official Health Guidance, Hindi/English, Themes & Mobile Layout:** Verify **Official health guidance** starts collapsed (`aria-expanded="false"`), opens cleanly via click/`Enter`/`Space` with verified WHO & MoHFW/NCDC links, pub/review dates, and limitations; toggle `हिन्दी` (`<html lang="hi">`), `Dark`/`Light`/`reduce-glass`, `Tab` Skip link, `Escape` modal focus return, and `360px`/`320px` viewports with zero horizontal overflow.

---

## 5. Recovery, Rollback & Prerequisites Before Authorized Deployment

- **Instant Feature Degradation / Recovery (No Code Change Needed):**
  - *GenAI outage or quota spike:* Unset/remove `GENAI_API_KEY` (or set `GENAI_PROVIDER=disabled`) in the host secret store; `/api/assistant/ask` immediately runs deterministic fallback without impacting P0.
  - *AQI provider outage / quota hit:* Automatic `5000ms` timeout, `30s` circuit breaker, and `3600s` stale cache engage automatically; set `SAMPLE_DATA_ENABLED=true` in host env if needed for an unambiguous demo walkthrough.
- **Deployment Rollback:**
  - Promote the previous known-good deployment revision in the target hosting platform (Vercel / App Hosting / Cloud Run / Render), or redeploy the last verified build after running `npm run lint && npx tsc --noEmit && npm test && npm run build`. There are no server database schemas or migrations to roll back.
- **Prerequisites Needed If Deployment Is Authorized Later:**
  1. Target Node/Next.js SSR hosting choice and explicit go-ahead (noting Open-Meteo free tier is non-commercial CC BY 4.0 unless `AQI_PROVIDER_API_KEY` + `customer-api.open-meteo.com` commercial plan are provisioned).
  2. Authenticated hosting CLI/account session or platform dashboard access managed directly by you, plus configuring `APP_PUBLIC_BASE_URL` and any optional server keys directly in the host's secret store (never paste secret values in chat).
