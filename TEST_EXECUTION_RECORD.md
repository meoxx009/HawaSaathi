# HawaSaathi Test Execution Record

Based on `TEST_PLAN.md` Section 12. Only actually executed commands and directly observed results are recorded below.

```text
Commit/build identifier: Local workspace build (Next.js 16.4.6 Turbopack + TypeScript 5, Vitest 5.1.2)
Date and reviewer: 2026-11-29 (Updated after Official health guidance section, full security/privacy hardenings, and TEST_PLAN + AI_PROMPT_EVAL suite verification)
Environment / deployment URL: Local production server http://localhost:3012 (stopped cleanly after browser QA)
AQI provider and data mode: Open-Meteo Air Quality API (live US EPA AQI on ~45 km CAMS Global grid across 10 verified India cities / 8 Delhi NCR localities, PM2.5, PM10, future-filtered hourly forecast; CPCB NAQI shown strictly Unavailable unless source metadata confirms INDIA_CPCB_NAQI), plus Sample, Stale, and Unavailable demo modes
GenAI provider/model or fallback mode: @google/genai (gemini-2.5-flash) mocked in unit/eval tests; deterministic source-aware fallback & greeting/refusal routing active locally (GENAI_API_KEY/GEMINI_API_KEY/GOOGLE_API_KEY unset -> assistantConfigured=false)
Commands actually run (after final code edit):
  1. npm run lint
  2. npx tsc --noEmit
  3. npm test
  4. npm audit --omit=dev
  5. npm run build
  6. Bundle/source/source-map secret & XSS scan across src/ and .next/static/
  7. npx next start -p 3012 (live Chromium E2E across 1280x900, 360x800, 320x640, plus /api/health HTTP header inspection)
Unit/integration/UI results:
  - Test Files: 10 passed (10)
  - Tests: 112 passed (112)
    * src/lib/__tests__/location.test.ts (6 tests — Mumbai/South Delhi GPS matching, accuracy/out-of-range checks, one-time getCurrentPosition without watchPosition, permission_denied/position_unavailable/timeout/unsupported, all 10 VERIFIED_CITIES + 8 DELHI_NCR_LOCALITIES station-vs-city resolution, unsupported IDs, CONSOLE_LOGS=0)
    * src/lib/__tests__/storage.test.ts (5 tests — LocalPreferencesV1 schema/bounds, LocalProgressV1 rolling cap/7-day filter, respiratory_sensitive exclusion, invalid JSON resilience)
    * src/lib/__tests__/rules.test.ts (10 tests — profile contrast, schedule adaptation, Good-air fallback, catalogue claim/source traceability, I-001 to I-006 deterministic emissions factor/version/boundary validation)
    * src/lib/__tests__/aqi.test.ts (19 tests — CPCB-only/US-only/both/neither/partial/stale/outage/sample states, bounds, units, wrong-locality, 429 cooldown without unlimited retries, javascript: sourceUrl sanitization, CC BY 4.0 attribution, multi-city cache partitioning, future forecast validation, IST rollover, observedAt vs fetchedAt separation)
    * src/lib/__tests__/env.test.ts (4 tests — placeholder normalization, invalid/secret-bearing URL warnings, canary secret & URL exclusion from getSafeConfigStatus, GET /api/health, /api/air-status & /api/daily-plan)
    * src/lib/__tests__/assistant.test.ts (13 tests — safety, medical refusal, prompt injection, timeout + timer cleanup, malformed JSON, unknown ID & disabled/placeholder fallback, "hiii" greeting regression, SRC-CAQM NCR vs Mumbai sync)
    * src/lib/__tests__/ai-eval.test.ts (20 tests — E-001 to E-020 coverage, Mumbai E-004 non-Delhi status, multi-action wet-mop-dust specificity, prominent STALE warning, secondaryNumbers allowlist, greeting/narrow-question scoping, Official health guidance EN/HI summaries + start/stop treatment & risk-prediction refusals, serialized payload privacy, CONSOLE_LOGS=0, SDK error canary non-leakage)
    * src/components/__tests__/OfficialHealthGuidanceSection.test.tsx (4 tests — default collapsed aria-expanded/aria-controls/region toggle, verified WHO & MoHFW/NCDC document metadata & links, generic-homepage/unverified/unsafe claim rejection + "Guidance source not verified", EN/HI parity)
    * src/lib/__tests__/api-routes.test.ts (17 tests — /api/air-status, /api/aqi, /api/daily-plan, /api/assistant/ask, /api/assistant spoof/unknown-ID rejection, unavailable observedAt null contract, greeting AQI short-circuit, cross-origin 403 rejection, Cache-Control: no-store, API_RATE_LIMIT_PER_WINDOW + 2,000-bucket eviction cap, next.config.ts headers & productionBrowserSourceMaps=false)
    * src/components/__tests__/HawaSaathiApp.test.tsx (14 tests — UI accessibility, profile contrast, SEC-006/007/009/010 sample-only community & reset, US EPA AQI non-NAQI scale clarification, separated IST timestamps, multi-city search/unsupported city, GPS grant/deny/timeout/inaccurate/no-nearby-city/outage + manual fallback, dual-scale CPCB/US cards, mid-plan/mid-chat city synchronization, Official health guidance collapsed/expanded & unverified state, dark/light theme, reduce-glass, semantic landmarks, keyboard Skip link)
  - ESLint (`npm run lint`): 0 errors, 0 warnings
  - TypeScript (`npx tsc --noEmit`): 0 errors
  - Dependency Audit (`npm audit --omit=dev`): 0 vulnerabilities
  - Next.js Production Build (`npm run build`): compiled cleanly (/, /_not-found, /api/air-status, /api/aqi, /api/assistant, /api/assistant/ask, /api/daily-plan, /api/health)
Security/privacy checks:
  - Client build & source scans: SourceMapsInStatic=0, BundleSecretOrPromptHits=0, CONSOLE_LOGS=0, XSS_SINKS=0, NEXT_PUBLIC_/VITE_ secrets=0
  - Live /api/health HTTP check on built Next.js server: 200 OK, Cache-Control: no-store, Permissions-Policy: geolocation=(self), camera=(), microphone=(), X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Content-Security-Policy present, zero secret values in JSON
  - City-switch mid-chat request cancellation verified (aborting stale Delhi request before Mumbai assistant reply renders)
Accessibility & browser checks (`http://localhost:3012/`):
  - Desktop (1280x900) & narrow mobile (360x800, 320x640): 0 console errors, 0 HTTP >=500 responses, 0 overlaps, 0 horizontal overflows
  - Tab Skip-to-main-content focus visibility & #main-content jump verified; Official health guidance Enter/Space toggle verified; Why & Limits Escape focus return verified; Dark/Light class toggle & हिन्दी <html lang="hi"> toggle verified
Unrun checks & known limitations (do NOT infer pass where unrun):
  - Dedicated standalone Playwright/Cypress/axe CLI script: Not configured in package.json (E2E verified via HawaSaathiApp.test.tsx/api-routes.test.ts + live Chromium QA pass instead)
  - Live external Google Gemini API call & paid/commercial Open-Meteo/CPCB/OGD keys: Unconfigured locally (assistantConfigured=false, aqiCommercialKeyPresent=false)
  - Real hardware screen-reader audio pass (NVDA/JAWS/VoiceOver) & external bilingual/clinician human sign-off: Pending manual release review prior to public launch
```
