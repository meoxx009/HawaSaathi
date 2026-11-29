# Deployment Readiness & Production Status

## Current Hosting Status

- **Production deployment status:** **DEPLOYED LIVE on Vercel** at [https://hawasaathi-one.vercel.app/](https://hawasaathi-one.vercel.app/)
- **GitHub integration & CI:** Connected to `https://github.com/meoxx009/HawaSaathi.git` (`Vercel – hawasaathi` and `Vercel – hawa-saathi` commit status checks observed passing on `a3e0c61`) plus GitHub Actions CI workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml).
- **Runtime capabilities active on Vercel:**
  - `GET /api/health` (`200`), `GET /api/air-status?localityId=<city>&mode=live` (`Open-Meteo` `US EPA AQI` + 48h hourly forecast active), `POST /api/daily-plan` (`IN-GHGP-v1.0` + profile rules), and `POST /api/assistant/ask` (`GENAI_API_KEY` configured in Vercel env; deterministic fallback guarantees availability if omitted or timed out).
  - **Known data-source limitation:** Official India **CPCB NAQI** remains explicitly `Unavailable` / not integrated because no official CPCB/OGD API key is configured; verified official CPCB/CAQM/MoHFW links are rendered instead.

## Production Environment & Security Configuration

- **Required hosting architecture:**
  - Node.js / Next.js SSR-capable host supporting App Router Route Handlers (`GET /api/health`, `GET /api/air-status`, `POST /api/daily-plan`, `POST /api/assistant/ask`) and server-only environment variables. Static-only export (`output: 'export'`) is incompatible.
- **Required / optional server environment variables:**
  - See [`.env.example`](.env.example). Keep secrets exclusively in server environment settings (never `NEXT_PUBLIC_*`, never committed, and keep local `.env.local` ignored by Git).
  - Verified behavior: placeholder values (`replace-with-your-local-value`), invalid `AQI_PROVIDER_URL` credentials/private hosts (`env.test.ts`), and `GENAI_PROVIDER=disabled` fail safely to Open-Meteo / deterministic assistant fallback without leaking secrets or throwing unhandled `500`s.
- **HTTP security headers (`next.config.ts`):**
  - `productionBrowserSourceMaps: false` (`STATIC_MAPS=0` verified across `.next/static`)
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(), microphone=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, and strict `Content-Security-Policy` (`default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`).
- **API hardening:**
  - `Cache-Control: no-store` on `/api/*`, same-origin `POST` enforcement (`403`), `16 KB` request body limit (`413`), and sliding-window per-IP rate limiting capped at `2,000` in-memory buckets (`429`).

## Pre-Release & Preview Verification Checklist

1. Run CI gates (`npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm audit --omit=dev`, `npm run build`).
2. Smoke-test `/api/health`, `/api/air-status?localityId=mumbai&mode=live`, `/api/daily-plan`, security headers, zero source maps in client assets, and zero console/secret leaks.
3. Verify responsive UI (`1280×900`, `360×800`, `320×640`), EN/HI toggle, Dark/Light/`reduce-glass`, manual & GPS-fallback city selection, collapsed Official health guidance accordion, and bounded assistant behavior.

## Rollback Plan

- In Vercel Deployments, promote the previous verified deployment revision immediately, or revert the commit/PR cleanly and verify `npm run lint && npx tsc --noEmit && npm test && npm run build`. There are no server database schemas or persistent backend migrations to roll back.
