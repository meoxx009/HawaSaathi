# HawaSaathi Verified Sources & Claims Mapping

Operational record complementing `SOURCES_AND_CLAIMS.md` with verified implementation details as of `2026-11-28`.

## 1. Live AQI Provider Verification Record

| Field | Verified Value |
|---|---|
| **Provider / product** | Open-Meteo Air Quality API (`air-quality-api.open-meteo.com/v1/air-quality`) |
| **Official docs & attribution** | Docs: https://open-meteo.com/en/docs/air-quality-api · Terms: https://open-meteo.com/en/terms · License: https://creativecommons.org/licenses/by/4.0/ — Attribution displayed in UI & `/api/air-status`: *"Air quality data by Open-Meteo (open-meteo.com), CC BY 4.0 (non-commercial free tier)"* |
| **Delhi NCR coverage** | Global CAMS air-quality model (~45 km resolution, 3-hourly native output interpolated to hourly) coordinate-mapped across 8 Delhi NCR localities in [`localities.ts`](src/data/localities.ts). Regional grid estimate, not street-level CPCB stations. |
| **Data semantics** | `US AQI` index scale (`us_aqi`, 24h rolling avg for PM per US EPA categories `Good`..`Hazardous`), `PM2.5` (`μg/m³`), `PM10` (`μg/m³`); bounds (`0..1000`), units, and coordinates (`±0.6°`) validated server-side. |
| **Freshness** | `Asia/Kolkata` observation timestamp preserved; `5 min` fresh TTL (`AIR_STATUS_CACHE_TTL_SECONDS=300`), `60 min` stale cache window (forecast suppressed when stale), explicit `Unavailable` state on failure |
| **Forecast** | Hourly `us_aqi` (`forecast_days=1`) used only when valid and fresh; suppressed automatically when `freshness !== 'live'` or `'sample'` |
| **App behavior** | Server-side fetch + cache in [`aqi.ts`](src/lib/aqi.ts), exposed via `GET /api/air-status` and `POST /api/daily-plan` |
| **Verification evidence** | Live response observed in browser preview (`Anand Vihar`: `254 US AQI`, `PM2.5: 189.5 µg/m³`, `PM10: 191.4 µg/m³`) on `2026-11-28` |

## 2. Claim-ID Mapping in Action Catalogue

| Claim ID | Implementation Target | Safeguard |
|---|---|---|
| `CLM-DATA-001` | [`aqi.ts`](src/lib/aqi.ts), [`HawaSaathiApp.tsx`](src/components/HawaSaathiApp.tsx) | Displays provider name, attribution, scale (`US AQI`), `PM2.5`/`PM10` units, observed timestamp, and freshness badge |
| `CLM-DATA-002` | `buildSampleStatus` + persistent banner | Explicitly labeled `Sample Data` across Today, Progress, Community, and Action Detail Modal |
| `CLM-DATA-003` | `forecast-outdoor-window` (`requiresForecast: true`) | Shown only when `hasValidForecast` is true; uses "comparatively lower-reading window", never "safe" |
| `CLM-HEALTH-002` | All actions + [`assistant.ts`](src/lib/assistant.ts) | No guaranteed prevention or medical claims; medical questions routed to `medical-boundary` refusal |
| `CLM-INDOOR-001` | `indoorCaveat` + indoor actions | Explicitly notes outdoor readings do not measure indoor air quality |
| `CLM-EXPOSURE-001` | `exposure_conscious` action badge | Qualitative practical guidance only; no invented personal exposure delta |
| `CLM-EMISSIONS-001` | `calculateTravelEmissions` in [`rules.ts`](src/lib/rules.ts) | Deterministic formula with units (`kg CO2e / day`), factors, assumptions, and `"Estimate unavailable"` when inputs missing |
| `CLM-CITY-001` | `batch-errands-low-emission`, `commute-metro-bus` | Explicitly states individual trip changes do not measurably alter city-wide AQI |
| `CLM-PROGRESS-001` | Progress tab (`My Week`) | Tracks device-local self-reported completions only; no health or exposure score |
| `CLM-COMMUNITY-001` | Community tab | Explicitly labeled **Sample Aggregate Data** with opt-in consent; zero individual records |
