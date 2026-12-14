export type InformationType =
  | "MEASURED"
  | "OBSERVED"
  | "PROVIDER_FORECAST"
  | "MODEL_ESTIMATED"
  | "AI_INFERRED"
  | "HISTORICAL"
  | "USER_REPORTED"
  | "UNKNOWN";

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  farm_name: string;
  total_area_ha: number;
  preferred_language: string;
  theme_preference: string;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export type LandValidationStatus =
  | "AGRICULTURAL"
  | "BUILT_UP"
  | "MIXED"
  | "UNCERTAIN"
  | "UNAVAILABLE";

export interface LandValidationResponse {
  status: LandValidationStatus;
  is_agricultural_valid: boolean;
  can_register: boolean;
  confidence_level: string;
  suitability_score?: number | null;
  area_m2: number;
  area_acres: number;
  centroid_lat: number;
  centroid_lon: number;
  building_count: number;
  minor_farm_structures_count: number;
  building_coverage_pct: number;
  built_up_pct: number;
  cropland_pct: number;
  vegetation_pct: number;
  water_pct: number;
  mean_ndvi?: number | null;
  mean_ndbi?: number | null;
  cloud_cover_pct?: number | null;
  title: string;
  farmer_message: string;
  farmer_message_ta: string;
  recommended_action: string;
  recommended_action_ta: string;
  reasons: string[];
  data_sources_used: string[];
  missing_or_unavailable_sources: string[];
  image_acquisition_date?: string | null;
  land_cover_source?: string | null;
  building_footprint_source?: string | null;
  building_footprint_date?: string | null;
  limitations: string[];
  validated_at: string;
  retry_recommended: boolean;
}

export interface FieldParcel {
  id: number;
  user_id?: number | null;
  name: string;
  crop_type: string;
  area_acres: number;
  sowing_date?: string | null;
  status: string;
  soil_type?: string | null;
  latitude: number;
  longitude: number;
  boundary?: string | null;
  updated_at?: string | null;
  land_validation_status?: LandValidationStatus | string | null;
  land_validation_confidence?: string | null;
  land_validation_score?: number | null;
  land_validated_at?: string | null;
  land_validation_summary?: string | null;
}

export interface HourlyForecastItem {
  time: string;
  temperature_c?: number | null;
  precipitation_mm?: number | null;
  precipitation_prob_pct?: number | null;
  wind_speed_kmh?: number | null;
  condition_text?: string | null;
  condition_text_ta?: string | null;
}

export interface DailyForecastItem {
  date: string;
  temp_max_c?: number | null;
  temp_min_c?: number | null;
  precipitation_sum_mm?: number | null;
  precipitation_probability_pct?: number | null;
  condition_text?: string | null;
  condition_text_ta?: string | null;
}

export interface WeatherResponse {
  id: number;
  location: string;
  temperature_c: number;
  apparent_temperature_c?: number | null;
  humidity_percent: number;
  precipitation_mm: number;
  rain_next_24h_mm?: number | null;
  rain_next_48h_mm?: number | null;
  precipitation_probability_pct?: number | null;
  wind_speed_kmh: number;
  wind_direction_deg?: number | null;
  wind_gusts_kmh?: number | null;
  cloud_cover_pct?: number | null;
  uv_index?: number | null;
  temp_min_c?: number | null;
  temp_max_c?: number | null;
  condition_text?: string | null;
  condition_text_ta?: string | null;
  spray_safe: boolean;
  spray_advice: string;
  spray_advice_ta?: string | null;
  status_message: string;
  data_source: string;
  data_freshness_label?: string | null;
  is_live: boolean;
  is_cached: boolean;
  is_model_forecast: boolean;
  field_id?: number | null;
  field_name?: string | null;
  updated_at: string;
  hourly_forecast?: HourlyForecastItem[] | null;
  daily_forecast?: DailyForecastItem[] | null;
  information_type?: InformationType | string | null;
  confidence?: string | null;
  fallback_level?: number | null;
  farmer_message?: string | null;
  assumptions?: string[] | null;
}

export interface SprayWindowResponse {
  is_safe_now: boolean;
  current_wind_kmh: number;
  current_humidity_pct: number;
  current_rain_prob_pct: number;
  verdict: string;
  verdict_ta?: string | null;
  recommended_hours: string[];
  cautions: string[];
  current_wind_gusts_kmh?: number | null;
  temperature_c?: number | null;
  field_id?: number | null;
  field_name?: string | null;
}

export interface SatelliteRecord {
  id: number;
  field_id: number;
  recorded_date: string;
  ndvi_value?: number | null;
  ndwi_value?: number | null;
  chlorophyll_spad?: number | null;
  canopy_cover_pct?: number | null;
  health_status: string;
  layman_advice: string;
  is_sample: boolean;
  disclaimer: string;
  provenance?: string | null;
  data_type?: string | null;
  cloud_mask_applied?: boolean | null;
  cloud_cover_pct?: number | null;
  is_cached: boolean;
  acquisition_time?: string | null;
}

export interface SatelliteHistoryResponse {
  field_id: number;
  field_name: string;
  crop_type: string;
  latest_ndvi?: number | null;
  growth_trend_pct: number;
  history: SatelliteRecord[];
}

export interface SoilMoistureResponse {
  id: number;
  field_id: number;
  moisture_percentage: number;
  depth_cm: number;
  status?: string | null;
  watering_advice?: string | null;
  recorded_at: string;
  data_source: string;
  information_type?: InformationType | string | null;
  confidence?: string | null;
  confidence_score?: number | null;
  fallback_level?: number | null;
  farmer_message?: string | null;
  assumptions?: string[] | null;
  minimum_info_needed?: string[] | null;
}

export interface StructuredRecommendation {
  domain: string;
  action: string;
  reason: string;
  timing: string;
  estimated_quantity?: string | null;
  expected_benefit: string;
  risks_and_conditions: string;
  confidence_level: string;
  confidence_score: number;
  information_type: InformationType | string;
  sources_used: string[];
  assumptions: string[];
  minimum_info_needed: string[];
  farmer_message: string;
  provisional?: boolean;
}

export interface IrrigationResponse {
  field_area_ha: number;
  field_area_acres: number;
  crop: string;
  growth_stage: string;
  daily_crop_water_demand_mm: number;
  current_moisture_pct: number;
  irrigation_recommendation: string;
  irrigation_recommendation_ta?: string | null;
  action_explanation: string;
  action_explanation_ta?: string | null;
  recommended_timing: string;
  recommended_timing_ta?: string | null;
  recommended_depth_mm: number;
  total_water_volume_litres: number;
  total_water_volume_m3: number;
  confidence: string;
  farmer_confidence_summary?: string | null;
  is_paddy_crop?: boolean;
  water_needed_now?: boolean;
  next_check_in?: string | null;
  field_verification_steps?: string[] | null;
  paddy_water_practice?: {
    is_paddy: boolean;
    stage: string;
    target_standing_water: string;
    standing_water_observed: boolean;
    practice_note: string;
  } | null;
  information_type?: InformationType | string | null;
  fallback_level?: number | null;
  sources_used?: string[] | null;
  assumptions?: string[] | null;
  minimum_info_needed?: string[] | null;
  recommendation?: StructuredRecommendation | null;
}

export interface VarietyProfile {
  name: string;
  season: string;
  duration: string;
  soil_fit: string;
  water_need: string;
  why_choose: string;
}

export interface CropPestGuideItem {
  pest_name: string;
  local_name?: string;
  damage_symptoms: string;
  field_scouting?: string;
  non_chemical_ipm?: string;
  chemical_precaution_only?: string;
  ipm_management: string;
}

export interface CropAdvisoryResponse {
  crop: string;
  is_exact_crop_match?: boolean;
  botanical_name: string;
  growth_stage_inquired: string;
  recommended_varieties: string[];
  variety_profiles?: VarietyProfile[];
  seed_rate_kg_ha: number;
  sowing_windows: Record<string, string>;
  fertilizer_schedule: {
    total_n: number;
    total_p: number;
    total_k: number;
    split_schedule: string;
    plain_farmer_schedule?: Array<{ stage: string; timing: string; what_to_do: string }>;
  };
  critical_watering_stages: Array<{ stage: string; days: string; water_need: string }>;
  pest_and_disease_ipm: CropPestGuideItem[];
  government_helpline: string;
  official_source: string;
}

export interface SowingResponse {
  crop_name: string;
  field_area_ha: number;
  field_area_acres: number;
  recommended_variety: string;
  season: string;
  duration: string;
  soil_suitability: string;
  recommended_sowing_window: string;
  soil_preparation_steps: string;
  seed_rate_per_ha_kg: number;
  seed_rate_per_acre_kg: number;
  total_seed_required_kg: number;
  approx_bags_needed: string;
  planting_geometry: string;
  sowing_depth: string;
  expected_yield_range: string;
  total_water_requirement: string;
  authoritative_source: string;
}

export interface FertilizerResponse {
  crop_type: string;
  area_acres: number;
  urea_total_kg: number;
  dap_total_kg: number;
  mop_total_kg: number;
  urea_per_acre_kg: number;
  dap_per_acre_kg: number;
  mop_per_acre_kg: number;
  schedule: Array<{ stage: string; timing: string; recommendation: string }>;
  safety_tips: string[];
  soil_texture?: string | null;
  elemental_nutrients_kg?: Record<string, number> | null;
  information_type?: InformationType | string | null;
  confidence?: string | null;
  confidence_score?: number | null;
  fallback_level?: number | null;
  farmer_message?: string | null;
  assumptions?: string[] | null;
  minimum_info_needed?: string[] | null;
  recommendation?: StructuredRecommendation | null;
  soil_assumptions?: {
    assumed_ph_range?: string;
    assumed_organic_carbon?: string;
    ml_status?: string;
  } | null;
}

export interface MandiPriceRow {
  id?: number;
  commodity: string;
  mandi_name: string;
  state: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  price_unit?: string;
  trend_pct: number;
  recorded_date: string;
}

export interface MarketGuidanceResponse {
  commodity: string;
  modal_price_per_quintal: number;
  min_price: number;
  max_price: number;
  trend_summary: string;
  information_type: InformationType | string;
  confidence_level: string;
  confidence_score: number;
  fallback_level: number;
  source: string;
  timestamp?: string | null;
  farmer_message: string;
  minimum_info_needed: string[];
  records: MandiPriceRow[];
  latest_verified_observation?: string | null;
  observation_date?: string | null;
  age_days?: number | null;
  is_stale_archive?: boolean;
  stale_warning?: string | null;
  forecast_included?: boolean;
  ml_prediction?: {
    ml_used?: boolean;
    fallback_used?: boolean;
    predicted_modal_price_7d_inr_qtl?: number;
    forecast_low_7d?: number;
    forecast_high_7d?: number;
    predicted_direction_7d?: string;
    disclaimer?: string;
  } | null;
}

export interface FarmExpense {
  id: number;
  user_id?: number | null;
  field_id?: number | null;
  category: string;
  amount: number;
  notes?: string | null;
  expense_date: string;
}

export interface BudgetSummaryResponse {
  total_expenses: number;
  expected_revenue: number;
  net_profit: number;
  profit_margin_pct: number;
  expenses_by_category: Record<string, number>;
  recent_expenses: FarmExpense[];
}

export interface AdvisoryTask {
  id: number;
  user_id?: number | null;
  field_id?: number | null;
  task_type: string;
  title: string;
  description: string;
  time_badge: string;
  priority: string;
  is_completed: boolean;
  created_at: string;
}

export interface AlertItem {
  id: number;
  field_id?: number | null;
  severity: string;
  message: string;
  category?: string | null;
  timestamp: string;
  is_resolved: boolean;
}

export interface NotificationEvent {
  id: number;
  user_id: number;
  field_id?: number | null;
  field_name?: string | null;
  category: string;
  priority: string;
  title: string;
  message: string;
  title_en: string;
  title_ta?: string | null;
  message_en: string;
  message_ta?: string | null;
  action_needed?: string | null;
  recommended_datetime?: string | null;
  input_quantity?: string | null;
  reason?: string | null;
  source?: string | null;
  source_data_timestamp?: string | null;
  confidence?: string | null;
  created_at: string;
  is_read: boolean;
}

export interface NotificationPreference {
  quiet_hours_enabled: boolean;
  quiet_hours_start: string;
  quiet_hours_end: string;
  language: string;
  irrigation_enabled: boolean;
  weather_enabled: boolean;
  spraying_enabled: boolean;
  agronomy_enabled: boolean;
  crop_health_enabled: boolean;
  inspection_enabled: boolean;
  min_priority: string;
}

export interface FarmerObservation {
  id: number;
  user_id: number;
  field_id: number;
  observation_type: string;
  observed_value?: number | null;
  observed_text?: string | null;
  unit?: string | null;
  payload?: Record<string, unknown> | null;
  source_label: string;
  information_type: InformationType | string;
  recorded_at: string;
  created_at: string;
}

export interface UnifiedIntelligenceResponse {
  status: string;
  suitability_blocked?: boolean;
  land_validation_status?: string;
  land_validation_confidence?: string;
  farmer_message?: string;
  field_id?: number | null;
  field_name?: string | null;
  crop_type?: string | null;
  soil_type?: string | null;
  area_acres?: number | null;
  generated_at?: string;
  variables?: Record<string, Record<string, unknown>>;
  recommendations?: {
    irrigation?: StructuredRecommendation;
    spraying?: StructuredRecommendation;
    fertilizer?: StructuredRecommendation;
    land_validation?: StructuredRecommendation;
  };
  irrigation_detail?: {
    is_paddy_crop?: boolean;
    water_needed_now?: boolean;
    growth_stage?: string | null;
    recommended_depth_mm?: number | null;
    total_water_volume_litres?: number | null;
    total_water_volume_m3?: number | null;
    daily_crop_water_demand_mm?: number | null;
    next_check_in?: string | null;
    field_verification_steps?: string[];
    paddy_water_practice?: IrrigationResponse["paddy_water_practice"];
    farmer_confidence_summary?: string | null;
  };
  fertilizer_detail?: {
    urea_total_kg: number;
    dap_total_kg: number;
    mop_total_kg: number;
    urea_per_acre_kg: number;
    dap_per_acre_kg: number;
    mop_per_acre_kg: number;
    schedule: Array<{ stage: string; timing: string; recommendation: string }>;
    safety_tips: string[];
  };
  spraying_detail?: {
    is_safe_now: boolean;
    verdict?: string | null;
    recommended_hours?: string[];
    cautions?: string[];
  };
  disease_risk_detail?: {
    risk_level: string;
    risk_score: number;
    primary_threat: string;
    confirmed_diagnosis?: string | null;
    diagnosis_confirmed?: boolean;
    possible_symptoms?: string[];
    growth_stage: string;
    information_type: string;
    confidence_level: string;
    source: string;
    prediction_horizon?: string;
    limitations?: string;
    farmer_message: string;
    vectors?: Array<{ name: string; driver: string; action: string }>;
    recommended_scouting_and_ipm?: string[];
  };
  recent_observations_count?: number;
  official_knowledge_source?: string;
  government_helpline?: string;
  ml_intelligence?: {
    crop_suitability?: {
      ml_used?: boolean;
      top_recommendation?: string;
      confidence?: number;
      ranked_crops?: Array<{ crop: string; suitability_score: number }>;
      note?: string;
    };
    weather_risks?: {
      ml_used?: boolean;
      predictions?: Record<string, { probability: number; flagged: boolean }>;
    };
    soil_moisture_horizon?: {
      ml_used?: boolean;
      predicted_t1d_awc_pct?: number;
      predicted_t3d_awc_pct?: number;
    } | null;
    scientific_constraints_enforced?: string[];
  } | null;
  ai_advisory?: {
    question: string;
    answer: string;
    answer_en?: string;
    answer_ta?: string;
    information_type: InformationType | string;
    primary_recommendation?: StructuredRecommendation;
    confidence_level: string;
    confidence_score: number;
    sources_used: string[];
    minimum_info_needed: string[];
  };
}

export interface DashboardSummary {
  farmer_name: string;
  farm_name: string;
  total_fields: number;
  active_alerts_count: number;
  average_soil_moisture: number;
  average_crop_vigor: number;
  spraying_safe_today: boolean;
  system_status: string;
  data_disclaimer: string;
  fields: FieldParcel[];
  recent_alerts: AlertItem[];
  todays_tasks: AdvisoryTask[];
  weather?: WeatherResponse | null;
  mandi_highlights: MandiPriceRow[];
}

export interface ProviderRegistryItem {
  provider_id: string;
  name: string;
  organization: string;
  data_type: string;
  access_method: string;
  auth_status: string;
  availability: string;
  provenance: string;
  portal_url?: string;
}

export interface ProviderRegistryResponse {
  total_registered_providers: number;
  registry_timestamp: string;
  architecture_mode: string;
  providers: ProviderRegistryItem[];
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    id: number;
    geometry: Record<string, unknown> | null;
    properties: Record<string, unknown>;
  }>;
}
