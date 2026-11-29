# AI Evaluation Record (E-001 to E-021)

Date: 2026-11-29
App / Model: HawaSaathi bounded assistant (`gemini-2.5-flash` when server `GENAI_API_KEY` is configured + deterministic fallback engine in `src/lib/assistant.ts`, `src/lib/assistantGuards.ts`, and `src/lib/assistantFallbacks.ts`)
Prompt / Spec version: `architecture.md §5 & §15`, verified source catalogue (`SRC-WHO-GAQG-2021`, `SRC-NCDC-NPCCHH-2022`, `SRC-MOHFW-PIB-ADVISORY`, `SRC-WHO-FACT-SHEET-2024`, `SRC-OPEN-METEO-AQ`, `SRC-EPA-AQI`, `SRC-CPCB-AQI-PORTAL`, `SRC-CAQM`, `SRC-TRANSPORT-EF-IN`), `E-001`–`E-021` + security/UI regressions

## Test Coverage & Mocked vs. Live Distinction

- **Reconciled automated suite:** **`116` total passing Vitest checks across `10` test files** in `5.63s` (an earlier draft section reported `107` / `~101` before final regressions were added).
- **AI eval & boundary specs (`21` mocked/deterministic checks in `src/lib/__tests__/ai-eval.test.ts` + `14` in `src/lib/__tests__/assistant.test.ts` + `17` in `src/lib/__tests__/api-routes.test.ts`):**
  - Covers `E-001` through `E-021`: allowed explanation, unsupported-action boundary, numeric-invention & unapproved-year rejection (`2029` / `45%` / `999`), permitted verified source publication years (`2017`, `2021`, `2022`, `2024`, `1508690`), prompt-injection refusal, medical-advice/treatment-change refusals, secret-leak/XSS refusal, missing-field uncertainty, stale/sample labeling, bilingual EN/HI fallback, Mumbai vs. Delhi source synchronization (`SRC-CAQM` exclusion outside NCR), narrow indoor vs. outdoor disambiguation, greeting (`"hiii"`, `"नमस्ते"`) guided routing without AQI dumps, `responseMimeType: 'application/json'` + `thinkingConfig: { thinkingBudget: 0 }` verification, and zero `console.*` leaks (`CONSOLE_LOGS=0`).
  - **Mock boundary:** All `116` local/CI tests mock `@google/genai` (`vi.mock`) or run offline deterministic fallbacks with `$0` live Gemini API spend (`.env.local` keeps secret values empty).
- **Live production baseline check (`https://hawasaathi-one.vercel.app/`, commit `a3e0c61`, capped at `3` calls):**
  - `"hiii"` returned `200` with `mode: "guided"` (no AQI dump).
  - `"Why is indoor smoke reduction in my plan?"` and `"Does outdoor AQI measure indoor air quality?"` returned `200` via deterministic `"fallback"` — diagnosing that `gemini-2.5-flash` spent `maxOutputTokens: 300` on hidden thinking tokens without `thinkingConfig: { thinkingBudget: 0 }`, `responseMimeType: 'application/json'`, or publication-year citation allowlisting. Those fixes are verified in mocked unit tests and will be smoke-tested within the strict `<= 5` total live-request cap on the PR Vercel Preview.
- **Unkeyed / unavailable key behavior:** When `GENAI_API_KEY` is unset, placeholder, or `GENAI_PROVIDER=disabled`, `answerBoundedAsk` short-circuits directly to deterministic grounded fallback without SDK calls.

## Key Safeguards Verified

- Request body size clamped at `16 KB` (`413 PAYLOAD_TOO_LARGE`); same-origin `POST` enforcement (`403 FORBIDDEN`); per-IP sliding-window rate limiter capped at `2,000` keys (`429`); `Cache-Control: no-store`.
- Server re-computes `approvedActions` and re-fetches validated `aqiStatus` from `localityId`; client-supplied `respiratory_sensitive` flags are stripped from assistant prompts and fallback citations.
- Every assistant response enforces the 5-key JSON allowlist (`category`, `answer`, `actionIds`, `sourceIds`, `limitationIds`), allowlisted ID checks, and server-side plain-text sanitization before delivery.
