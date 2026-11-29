# HawaSaathi Sources and Claims Verification Record

**Last verified:** 2026-11-29  
**Reviewer:** Google Antigravity Verification Audit (HawaSaathi Workspace Maintainer)  
**Related docs:** `PRD.md`, `ARCHITECTURE.md`, `API_INTEGRATION.md`, `SECURITY.md`, `TEST_PLAN.md`

---

## 1. Verified Live AQI Provider Record (`SRC-OPEN-METEO-AQ`)

| Field | Verified Value (Checked 2026-11-29) |
|---|---|
| **Provider / Product** | Open-Meteo Air Quality API (`https://air-quality-api.open-meteo.com/v1/air-quality`) |
| **Official Docs & Terms** | Docs: https://open-meteo.com/en/docs/air-quality-api <br> Terms: https://open-meteo.com/en/terms <br> License: Creative Commons Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/) |
| **License & Commercial Terms** | Free keyless tier is **non-commercial use only** and requires visible attribution crediting Open-Meteo and underlying data sources (Copernicus CAMS), a clickable CC BY 4.0 license link, and no suggestion of endorsement. Commercial use requires a paid subscription (`https://customer-api.open-meteo.com/v1/air-quality`) with server-side `AQI_PROVIDER_API_KEY`. |
| **Delhi NCR Coverage & Mapping** | Outside Europe, Open-Meteo uses **CAMS Global Atmospheric Composition Forecasts** (`0.4°` / `~45 km` spatial resolution, `3-hourly` native output interpolated hourly by Open-Meteo, updated every `12 hours`). Delhi NCR localities (including `Anand Vihar` at `28.6469, 77.3164` and 7 others in [`src/data/localities.ts`](src/data/localities.ts)) map by WGS84 coordinates. *Limitation:* regional grid model near the locality, not street-level physical CPCB monitoring stations. |
| **Scale, Units & Semantics** | `us_aqi`: **US EPA Air Quality Index** (maximum sub-index across pollutants using US EPA averaging — e.g., 24-hour rolling average for `PM2.5` & `PM10`, 8-hour rolling average for `CO`; bands `0–50 Good`, `50–100 Moderate`, `100–150 Unhealthy for Sensitive Groups`, `150–200 Unhealthy`, `200–300 Very Unhealthy`, `300–500 Hazardous`). Explicitly **NOT India/CPCB NAQI**. `pm2_5` & `pm10`: surface (~10 m) concentrations in `μg/m³`. Validated server-side against `0 <= us_aqi <= 1000`, expected units, and returned coordinates (`±0.6°`). |
| **Observed Time & Freshness** | Open-Meteo derives `current` values from hourly model variables every `15 minutes` (underlying CAMS Global forecast model updates every `12 hours`) and returns timestamps in `Asia/Kolkata` (`IST`), rendered explicitly in `Asia/Kolkata` + `IST`. Server uses 5-minute fresh cache (`AIR_STATUS_CACHE_TTL_SECONDS=300`), 60-minute stale window (forecast advice suppressed when stale), 30s outage/429 circuit-breaker cooldown, and an explicit `Unavailable` state (never `0` or disguised sample values). |
| **Forecast Selection** | `hourly=us_aqi` requested with `forecast_days=2`, filtered strictly to contiguous upcoming 2-hour windows (`slotTime >= current.time`, within `+24 hours`, preferring `06:00–21:00` IST when available). Phrased as qualified comparison (`comparatively lower upcoming forecast reading`, never `"safe"`), and omitted when valid future windows are absent or stale. |
| **Quotas & Rate Limits** | Free non-commercial IP-based limits: **600 calls/min**, **5,000 calls/hr**, **10,000 calls/day** (shared across multi-tenant serverless egress IPs unless using a paid subscription key). |
| **Verification Evidence & Unresolved Limitations** | Official documentation and terms re-verified via web search on `2026-11-29`. <br> **Unresolved limitations:** (1) Official India/CPCB NAQI and physical street-level station feeds are not integrated (linked externally to CPCB Portal). (2) Commercial deployment requires switching `AQI_PROVIDER_BASE_URL` and providing `AQI_PROVIDER_API_KEY` under a paid Open-Meteo plan. |

---

## 2. Reference & Claim-ID Mapping

| ID | Reference / Claim Scope | Implementation Target & Safeguard |
|---|---|---|
| `SRC-WHO-GAQG-2021` | WHO Global Air Quality Guidelines (2021) — https://www.who.int/publications/i/item/9789240034228 | Indoor smoke & dust-reduction background guidance in [`src/data/actions.ts`](src/data/actions.ts). |
| `SRC-CPCB-AQI-PORTAL` | Central Pollution Control Board Air Quality Portal — https://airquality.cpcb.gov.in/AQI_India/ | Linked in UI footer for official India advisories; not scraped as an API. |
| `SRC-CAQM` | Commission for Air Quality Management in NCR — https://caqm.nic.in/ | Referenced for NCR context (`family-child-play-shift`). |
| `SRC-MOHFW` | Ministry of Health and Family Welfare (MoHFW) / NCDC (NPCCHH) — https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf & PIB Advisory PRID 1508690 (`https://www.pib.gov.in/PressReleasePage.aspx?PRID=1508690`) | Action source links & reviewed citizen public-health advisories (replaces generic `mohfw.gov.in` homepage for reviewed health guidance items; portal homepage kept strictly labeled as general portal in footer). |
| `SRC-EPA-AQI` | U.S. EPA AirNow AQI — https://www.airnow.gov/aqi/ | US AQI scale labels (`Good` through `Hazardous`) preserved consistently with Open-Meteo `us_aqi` without blending Indian NAQI names. |
| `SRC-TRANSPORT-EF-IN` | India GHG Program (WRI India / CII / TERI) — https://indiaghgp.org/ (`IN-GHGP-v1.0`) | Deterministic operational CO2e planning factors (`kg CO2e / pkm`) in [`src/lib/rules.ts`](src/lib/rules.ts) with explicit single-occupancy, scope, and version disclosure; returns `"Estimate unavailable"` if inputs or factor are missing; never claimed as local AQI reduction. |
| `CLM-DATA-001..003` | Live, Sample & Forecast Status | [`src/lib/aqi.ts`](src/lib/aqi.ts), [`src/components/HawaSaathiApp.tsx`](src/components/HawaSaathiApp.tsx) — source, attribution, scale, timestamp, freshness, and persistent sample banner. |
| `CLM-INDOOR-001` | Indoor air caveat | Explicitly notes outdoor readings do not measure indoor air quality without an indoor sensor. |
| `CLM-EXPOSURE-001` | Exposure-conscious guidance | Qualitative practical steps only; never claims guaranteed health protection (`CLM-HEALTH-002` prohibited). |
| `CLM-EMISSIONS-001` | Travel emissions estimate | Separated from exposure steps; never labeled as local AQI reduction (`CLM-CITY-001` prohibited). |
| `CLM-PROGRESS-001` / `CLM-COMMUNITY-001` | P1 Progress & Community | Local-only adherence count; Community explicitly labeled **Sample Aggregate Data**. |

---

## 3. Multi-City Candidate Verification Matrix (`2026-11-29`)

*This is a curated alphabetical 10-city coverage verification table (explicitly NOT a pollution or population ranking).*  
**Current App Scope Note:** All `10` verified candidate cities (`Bengaluru`, `Bhopal`, `Chennai`, `Delhi NCR [8 localities]`, `Hyderabad`, `Indore`, `Jaipur`, `Kolkata`, `Lucknow`, `Mumbai`) are active alphabetically in [`src/data/localities.ts`](src/data/localities.ts) with US EPA AQI + 48h hourly forecast via Open-Meteo; official India CPCB NAQI remains explicitly labeled **Unavailable** unless verified source metadata is configured.

### A. Verified Open-Meteo Coverage (`us_aqi` + 48h `hourly.us_aqi` Forecast, Re-Verified Live `2026-11-29T18:09` IST via `/api/air-status`)

- **Endpoint Verified:** `https://air-quality-api.open-meteo.com/v1/air-quality` (official docs: https://open-meteo.com/en/docs/air-quality-api · terms: https://open-meteo.com/en/terms · license: https://creativecommons.org/licenses/by/4.0/)
- **Scale & Units:** `us_aqi` (**US EPA AQI**, unitless `USAQI`, `0–50 Good` … `301–500 Hazardous`), `pm2_5` (`μg/m³`), `pm10` (`μg/m³`). Explicitly **NOT India/CPCB NAQI**.
- **Cadence, Forecast & Rights:** CAMS Global `0.4°` (`~45 km`) regional model, `3-hourly` native output interpolated hourly (`12h` model updates; `15m` current interpolation), `48` upcoming hourly points (`forecast_days=2`, `timezone=Asia/Kolkata`). Free tier permits **non-commercial & hackathon public demos** (`600/min`, `5,000/hr`, `10,000/day` IP quota) with Open-Meteo + CAMS + CC BY 4.0 attribution and no endorsement claim.

| Curated City (Granularity) | Query Lat / Lon | Live `/api/air-status` Observed (`Asia/Kolkata`, `2026-11-29`) | Observed Values (`us_aqi`, `pm2_5`, `pm10`) | 48h Forecast Active? | Live Coverage Status |
|---|---|---|---|---|---|
| **Bengaluru** (`city_grid`) | `12.9716, 77.5946` | `200`, `4:30 pm IST` (`11:00Z`) | `87`, `28.2`, `30.2 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Bhopal** (`city_grid`) | `23.2599, 77.4126` | `200`, `5:30 pm IST` (`12:00Z`) | `110`, `40`, `41.4 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Chennai** (`city_grid`) | `13.0827, 80.2707` | `200`, `5:30 pm IST` (`12:00Z`) | `101`, `38.4`, `45.6 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Delhi NCR (Anand Vihar + 7 localities, `locality_grid`)** | `28.6469, 77.3164` | `200`, `5:30 pm IST` (`12:00Z`) | `227`, `126.7`, `129 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Hyderabad** (`city_grid`) | `17.3850, 78.4867` | `200`, `5:30 pm IST` (`12:00Z`) | `95`, `27.5`, `28.7 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Indore** (`city_grid`) | `22.7196, 75.8577` | `200`, `5:30 pm IST` (`12:00Z`) | `98`, `35.4`, `36.6 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Jaipur** (`city_grid`) | `26.9124, 75.7873` | `200`, `4:30 pm IST` (`11:00Z`) | `164`, `64.7`, `66.1 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Kolkata** (`city_grid`) | `22.5726, 88.3639` | `200`, `5:30 pm IST` (`12:00Z`) | `136`, `42.8`, `43 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Lucknow** (`city_grid`) | `26.8467, 80.9462` | `200`, `5:30 pm IST` (`12:00Z`) | `234`, `124.3`, `128.5 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |
| **Mumbai** (`city_grid`) | `19.0760, 72.8777` | `200`, `5:30 pm IST` (`12:00Z`) | `193`, `50.5`, `53.7 μg/m³` | Yes (`hasValidForecast: true`) | **Live Verified & Active** *(US EPA AQI; CPCB Unavailable)* |

*Regional Limitations:* Open-Meteo models a `~45 km` atmospheric grid over each city coordinate; it does not reflect hyperlocal traffic corridors or CPCB station-level monitoring.

---

### B. Evaluated CPCB / Indian NAQI & Alternative Provider Audit (Status & Blockers)

| Provider / Registry | Official URLs | CPCB / India NAQI & Scale | Forecast? | Auth, License & Demo Rights | Multi-City Verification Result & Unresolved Blockers |
|---|---|---|---|---|---|
| **CPCB Official Portals** (`CAAQMS` / Daily NAQI Bulletin) | https://cpcb.nic.in/ <br> https://airquality.cpcb.gov.in/AQI_India/ <br> https://app.cpcbccr.com/ <br> https://cpcb.nic.in/upload/national-air-quality-index/AQI-Calculator.xls | **India NAQI (`0–500`)**: `Good (0–50)`, `Satisfactory (51–100)`, `Moderately Polluted (101–200)`, `Poor (201–300)`, `Very Poor (301–400)`, `Severe (401–500)`. Requires `>= 3` of 8 pollutants including `PM2.5` or `PM10` (`24h` avg PM / `8h` O3 & CO). Documents CAAQMS networks in all 10 candidate cities. | Daily 4 PM summary only (no open JSON forecast API) | Public portal viewing; **no documented open developer REST API SLA** (throttles automated scraping). | **Unverified / Blocked for Automated Live API:** Portal scraping is disallowed per `SOURCES_AND_CLAIMS.md` & `SECURITY.md`. |
| **OGD India (`data.gov.in`) Real-Time AQI Resource** (`3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`) | https://data.gov.in/ <br> `https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69` | Station-level CPCB hourly rows (`state`, `city`, `station`, `latitude`, `longitude`, `last_update`, `pollutant_id`, `pollutant_min`, `pollutant_max`, `pollutant_avg`). | **No forecast** | Requires registered `api-key` under **Government Open Data License - India (GODL)** (permits attribution-based commercial & non-commercial reuse). | **Unverified Live / Blocked (No Key):** No `DATA_GOV_IN_API_KEY` configured in workspace; live per-city station counts, null rates, and exact `pollutant_avg` vs computed NAQI semantics could not be tested without credentials. |
| **Google Maps Platform Air Quality API** | https://developers.google.com/maps/documentation/air-quality | Native India NAQI (`ind_cpcb`) alongside Universal/US scales (`usa_epa`). | **Yes** (`96h` hourly forecast via `forecast:lookup`) | Google Cloud project with **billing enabled** + API key (`pay-as-you-go`; monthly free cap applies only on billed accounts). | **Not Verified / Paid Billing Blocker:** Requires paid/billing Cloud project & Google Maps key; not added without explicit authorization. |
| **OpenAQ v3 API** | https://docs.openaq.org/ <br> https://explore.openaq.org/register | Aggregates CPCB CAAQMS physical pollutant concentrations (`PM2.5`, `PM10`, `NO2`, etc. in `µg/m³`). **Does not emit official `ind_cpcb` NAQI index.** | **No forecast** | Requires free `X-API-Key` (`60 req/min`, `2,000 req/hr`); per-provider licenses via `/v3/licenses`. | **Not Verified / Excluded for Direct NAQI:** Missing local `OPENAQ_API_KEY`; lacks Indian NAQI index & forecast. |
| **WAQI (`aqicn.org`)** | https://aqicn.org/api/ | Aggregates India stations; converts primary index onto **US EPA breakpoints** rather than official India NAQI. | Limited API feed | Requires token; terms **prohibit persistent caching/redistribution, paid apps, and commercial use without written agreement**. | **Excluded:** Caching/redistribution restrictions conflict with resilience cache architecture; non-native India NAQI. |
| **OpenWeather Air Pollution API** | https://openweathermap.org/api/air-pollution | Uses custom **`1–5` qualitative scale** (`Good`..`Very Poor`), NOT US EPA AQI or India CPCB NAQI. | Hourly forecast (`SILAM`) | Requires API key (`unset`). | **Excluded:** Incompatible `1–5` scale; requires unconfigured API key. |

### C. Current Multi-City Live Summary
- **Open-Meteo (`US EPA AQI`, `~45 km` grid + `48h` forecast):** `10 / 10` curated candidate cities (`Bengaluru`, `Bhopal`, `Chennai`, `Delhi NCR`, `Hyderabad`, `Indore`, `Jaipur`, `Kolkata`, `Lucknow`, `Mumbai` — alphabetical list, not a pollution ranking) verified live on `2026-11-29` via `GET /api/air-status?mode=live` and active in [`src/data/localities.ts`](src/data/localities.ts) for non-commercial CC BY 4.0 hackathon/public demo use.
- **Direct Official Indian CPCB NAQI (`0–500`):** `0 / 10` cities have a verified live API integration locally today due to missing `DATA_GOV_IN_API_KEY` (and billing requirements on Google Air Quality API `ind_cpcb`). **CPCB NAQI values are NOT guessed, scraped, or simulated from US AQI and remain visibly labeled `Unavailable`.**

---

## 4. Specifically Reviewed Official Public-Health Guidance (`2026-11-29`)

Used in [`src/data/healthGuidance.ts`](src/data/healthGuidance.ts) and the default-collapsed **Official health guidance** accordion ([`src/components/OfficialHealthGuidanceSection.tsx`](src/components/OfficialHealthGuidanceSection.tsx)). Only documents verified at HTTP `200` with explicit non-homepage URLs, publication dates, review dates, limitations, and non-medical disclaimers are permitted; bare generic homepages (`https://www.mohfw.gov.in/`, `https://caqm.nic.in/`, `https://airquality.cpcb.gov.in/AQI_India/`) are rejected by `isGenericHomepageUrl()` and excluded from health-guidance items.

| Source ID | Organization & Exact Document / Page | Exact URL (HTTP 200 Verified `2026-11-29`) | Publication Date / Review Date | Verified General Educational Scope & Limitations |
|---|---|---|---|---|
| `SRC-NCDC-NPCCHH-2022` | MoHFW — NCDC / NPCCHH: *Health Advisory on Air Pollution (September 2022 Edition)* | https://ncdc.mohfw.gov.in/uploads/pdf/air4.pdf | Published `September 2022` (`PDF xmp:CreateDate 2022-10-26`); reviewed `2026-11-29` | Technical Expert Group (AIIMS, ICMR, CPCB, IMD, PGIMER, WHO India) reviewed guidance on PM2.5/PM10 significance across Indian AQI categories, heightened sensitivity cohorts, early warning alerts, and public awareness. *Limitation:* institutional/educational document, not individual diagnosis, indoor telemetry, or live station data. |
| `SRC-MOHFW-PIB-ADVISORY` | MoHFW (via PIB Delhi): *Health Ministry issues pollution advisory for citizens (PRID 1508690)* | https://www.pib.gov.in/PressReleasePage.aspx?PRID=1508690 | Published `8 November 2017`; reviewed `2026-11-29` | General severe-episode precautions: stay indoors if experiencing breathing difficulty, limit strenuous outdoor exercise and dusty/smoky areas, minimize indoor sprays/smoke, keep chronic care guided by one’s physician, and seek medical assistance for breathlessness/palpitations/severe cough. *Limitation:* episode bulletin pre-dating 2022 NPCCHH guidelines; not treatment or dosage advice. |
| `SRC-WHO-FACT-SHEET-2024` | World Health Organization (WHO): *Ambient (outdoor) air pollution — Fact Sheet* | https://www.who.int/news-room/fact-sheets/detail/ambient-(outdoor)-air-quality-and-health | Published `24 October 2024`; reviewed `2026-11-29` | Summarizes population-level evidence on fine particulate (`PM2.5`) cardiovascular/respiratory burden (`2019` WHO estimates) and explains why ambient outdoor pollution sources depend primarily on systemic sectoral action. *Limitation:* epidemiological population context, not personal risk prediction. |
| `SRC-WHO-GAQG-2021` | World Health Organization (WHO): *Global air quality guidelines (ISBN 9789240034228)* | https://www.who.int/publications/i/item/9789240034228 | Published `22 September 2021`; reviewed `2026-11-29` | Health-based reference guideline values & interim targets for `PM2.5`, `PM10`, `O3`, `NO2`, `SO2`, `CO` (`CC BY-NC-SA 3.0 IGO`). *Limitation:* reference benchmarks, distinct from Indian statutory NAQI / US EPA AQI scales; no guarantee of illness prevention. |
