export type Language = 'en' | 'hi';

export type Theme = 'light' | 'dark';

export type ProfileId =
  | 'general'
  | 'commuter'
  | 'family_child'
  | 'senior'
  | 'respiratory_sensitive';

export type CommuteMode =
  | 'none'
  | 'car_petrol'
  | 'car_diesel'
  | 'two_wheeler'
  | 'bus'
  | 'metro'
  | 'walk_cycle';

export type ScheduleConstraint =
  | 'flexible'
  | 'morning_rush'
  | 'evening_rush'
  | 'midday';

export type BudgetPreference = 'low_cost' | 'standard';

export type AqiCategory =
  | 'good'
  | 'satisfactory'
  | 'moderate'
  | 'poor'
  | 'very_poor'
  | 'severe'
  | 'unknown';

export type FreshnessState = 'live' | 'stale' | 'partial' | 'sample' | 'unavailable';

export type IndexScaleCode = 'INDIA_CPCB_NAQI' | 'US_EPA_AQI' | 'UNAVAILABLE';

export interface PollutantReading {
  pollutant: 'PM2.5' | 'PM10' | 'NO2' | 'SO2' | 'CO' | 'O3';
  value: number;
  unit: string;
}

export interface IndexReading {
  scale: IndexScaleCode;
  scaleLabel: BilingualText;
  confirmedBySourceMetadata: boolean;
  available: boolean;
  isPartial?: boolean;
  value: number | null;
  category: AqiCategory;
  providerName: string;
  sourceUrl?: string;
  attribution?: string;
  granularity: BilingualText;
  observedAt: string | null;
  fetchedAt: string | null;
  rawObservedTimestamp?: string;
  freshness: FreshnessState;
  cacheAgeSeconds?: number;
  pollutants: PollutantReading[];
  note?: BilingualText;
}

export type DataMode = 'live' | 'sample_severe' | 'sample_moderate' | 'stale' | 'unavailable';

export interface BilingualText {
  en: string;
  hi: string;
}

export type ResolutionLevel = 'city_grid' | 'locality_grid';

export interface SupportedCity {
  id: string;
  name: BilingualText;
  region: BilingualText;
  searchTerms: string[];
  defaultLocalityId: string;
  resolutionLevel: ResolutionLevel;
  hasLocalities: boolean;
  lat: number;
  lon: number;
}

export interface Locality {
  id: string;
  cityId?: string;
  resolutionLevel?: ResolutionLevel;
  name: BilingualText;
  zone: BilingualText;
  lat: number;
  lon: number;
}

export interface AqiStatus {
  localityId: string;
  localityName: BilingualText;
  cityId?: string;
  cityName?: BilingualText;
  resolutionLevel?: ResolutionLevel;
  primaryIndexScale?: IndexScaleCode;
  indianAqi?: IndexReading;
  usAqi?: IndexReading;
  aqi: number | null;
  scaleLabel: BilingualText;
  pm25: number | null;
  pm10: number | null;
  category: AqiCategory;
  providerName: string;
  sourceUrl?: string;
  attribution?: string;
  cacheAgeSeconds?: number;
  observedAt: string | null;
  fetchedAt: string | null;
  rawObservedTimestamp?: string;
  updatedAt: string | null;
  freshness: FreshnessState;
  statusNote: BilingualText;
  hasValidForecast: boolean;
  forecastWindow?: BilingualText;
  forecastSource?: string;
  forecastTimestamp?: string | null;
  forecastScaleLabel?: BilingualText;
}

export interface UserPreferences {
  profileId: ProfileId;
  commuteMode: CommuteMode;
  commuteDistanceKm: number | null;
  schedule: ScheduleConstraint;
  budget: BudgetPreference;
  hasHouseholdChildren: boolean;
}

export type ImpactType =
  | 'exposure_conscious'
  | 'estimated_travel_emissions'
  | 'general_practical_step';

export type ActionCategory =
  | 'outdoor_timing'
  | 'indoor_sources'
  | 'commute'
  | 'planning';

export type CostCue = 'free' | 'low_cost' | 'standard';

export interface ActionItem {
  id: string;
  category: ActionCategory;
  impactType: ImpactType;
  costCue: CostCue;
  title: BilingualText;
  summary: BilingualText;
  reason: BilingualText;
  assumptions: BilingualText;
  limitations: BilingualText;
  sourceBasis: BilingualText;
  claimIds: string[];
  sourceIds: string[];
  safetyReviewVersion: string;
  conditionalNote?: BilingualText;
  requiresForecast?: boolean;
  minSeverityRank?: number;
  profiles?: ProfileId[];
}

export interface TravelEmissionsEstimate {
  available: boolean;
  reasonUnavailable?: BilingualText;
  currentMode: CommuteMode;
  alternativeMode: CommuteMode;
  distanceKm: number | null;
  roundTripKm: number | null;
  currentCo2Kg: number | null;
  alternativeCo2Kg: number | null;
  estimatedSavedCo2Kg: number | null;
  unit: 'kg CO2e / day';
  factorVersion: string;
  factorSource: BilingualText;
  scope: BilingualText;
  methodology: BilingualText;
  assumptions: BilingualText;
  disclaimer: BilingualText;
}

export interface ApprovedSourceContext {
  id: string;
  title: string;
  sectionOrScope: string;
  url?: string;
}

export interface SanitizedActionContext {
  id: string;
  title: string;
  summary: string;
  reason: string;
  impactType: ImpactType;
  assumptions: string;
  limitations: string;
  sourceBasis: string;
  sourceIds?: string[];
}

export interface AssistantRequest {
  question: string;
  language: Language;
  aqiStatus: AqiStatus;
  approvedActions: SanitizedActionContext[];
}

export type AssistantUiMode = 'gemini' | 'fallback' | 'refusal' | 'guided';

export interface AssistantResponse {
  answer: string;
  mode: AssistantUiMode;
  citations: string[];
  sources?: ApprovedSourceContext[];
  disclaimer: string;
}

export type AssistantCategory =
  | 'answered'
  | 'medical-boundary'
  | 'unsupported'
  | 'fallback';

export interface AssistantAskRequest {
  localityId: string;
  profile: ProfileId;
  language: Language;
  question: string;
  currentActionIds: string[];
  dataMode?: DataMode;
  preferences?: Partial<UserPreferences>;
}

export interface AssistantAskResponse {
  category: AssistantCategory;
  mode?: AssistantUiMode;
  answer: string;
  actionIds: string[];
  sourceIds: string[];
  limitationIds: string[];
  citations: string[];
  sources?: ApprovedSourceContext[];
  disclaimer: string;
}

export interface DailyPlanApiRequest {
  localityId: string;
  profile: ProfileId;
  preferences?: {
    commuteMode?: CommuteMode;
    commuteDistanceKm?: number | null;
    schedule?: ScheduleConstraint;
    budget?: BudgetPreference;
    hasHouseholdChildren?: boolean;
  };
  language?: Language;
  dataMode?: DataMode;
}

export interface DailyPlanApiResponse {
  status: AqiStatus;
  actions: ActionItem[];
  emissions: TravelEmissionsEstimate;
  personalizationMode: 'rules' | 'sample';
}

export interface OfficialHealthGuidanceItem {
  id: string;
  organization: BilingualText;
  documentTitle: BilingualText;
  documentUrl: string;
  publishedDate: BilingualText;
  reviewedDate: string;
  verified: boolean;
  educationalSummary: BilingualText;
  applicabilityAndLimitation: BilingualText;
  disclaimer: BilingualText;
}
