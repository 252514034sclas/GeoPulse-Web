import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CloudRain,
  Droplets,
  Leaf,
  MapPin,
  ShoppingBag,
  Sprout,
} from "lucide-react";
import { apiClient, extractApiError, extractLandValidation } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard } from "../components/InfoBadge";
import { LandValidationCard } from "../components/LandValidationCard";
import {
  AnimatedNumber,
  ContextualWeatherIcon,
  DashboardSkeleton,
} from "../components/MotionPrimitives";
import { RecommendationCard } from "../components/RecommendationCard";
import type { DashboardSummary, FieldParcel, LandValidationResponse, UnifiedIntelligenceResponse } from "../types/api";

export const DashboardPage: React.FC = () => {
  const { selectedFieldId, setSelectedFieldId, t } = useAuth();
  const qc = useQueryClient();

  const [quickName, setQuickName] = useState("");
  const [quickCrop, setQuickCrop] = useState("Paddy (Rice)");
  const [quickSoil, setQuickSoil] = useState("Loam");
  const [quickSowing, setQuickSowing] = useState(new Date().toISOString().slice(0, 10));
  const [quickLat, setQuickLat] = useState("10.8155");
  const [quickLon, setQuickLon] = useState("79.1645");
  const [quickValidation, setQuickValidation] = useState<LandValidationResponse | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);

  const dashQuery = useQuery({
    queryKey: ["dashboard", selectedFieldId],
    queryFn: async () => {
      const res = await apiClient.get<DashboardSummary>("/api/v1/dashboard", {
        params: selectedFieldId ? { field_id: selectedFieldId } : undefined,
      });
      return res.data;
    },
  });

  const activeField =
    dashQuery.data?.fields.find((f) => f.id === selectedFieldId) ||
    dashQuery.data?.fields[0] ||
    null;

  const unifiedQuery = useQuery({
    queryKey: ["unified-intel", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () => {
      const res = await apiClient.get<UnifiedIntelligenceResponse>(
        `/api/v1/intelligence/unified/${activeField!.id}`
      );
      return res.data;
    },
  });

  const quickCreateMutation = useMutation({
    mutationFn: async () => {
      const lat = Number(quickLat);
      const lon = Number(quickLon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        throw new Error("Please enter valid village or field coordinates.");
      }
      const d = 0.0007;
      const wkt = `POLYGON((${(lon - d).toFixed(6)} ${(lat - d).toFixed(6)}, ${(lon + d).toFixed(6)} ${(lat - d).toFixed(6)}, ${(lon + d).toFixed(6)} ${(lat + d).toFixed(6)}, ${(lon - d).toFixed(6)} ${(lat + d).toFixed(6)}, ${(lon - d).toFixed(6)} ${(lat - d).toFixed(6)}))`;
      const res = await apiClient.post<FieldParcel>("/api/v1/fields/draw", null, {
        params: {
          name: quickName.trim(),
          crop_type: quickCrop,
          boundary_wkt: wkt,
          sowing_date: quickSowing,
          soil_type: quickSoil,
        },
      });
      return res.data;
    },
    onSuccess: (created) => {
      setQuickError(null);
      setQuickValidation(null);
      setQuickName("");
      setSelectedFieldId(created.id);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["fields"] });
    },
    onError: (err) => {
      const val = extractLandValidation(err);
      if (val) setQuickValidation(val);
      setQuickError(extractApiError(err, "Could not add this field. Please try again."));
    },
  });

  const summary = dashQuery.data;
  const fieldLabel = activeField
    ? `${activeField.name} (${activeField.crop_type} · ${activeField.area_acres.toFixed(1)} ac)`
    : null;

  const primaryAdvice =
    unifiedQuery.data?.recommendations?.irrigation ||
    unifiedQuery.data?.ai_advisory?.primary_recommendation;
  const hasUrgentSprayHold = Boolean(activeField && summary && !summary.spraying_safe_today);
  const hasUrgentAlerts = Boolean((summary?.active_alerts_count || 0) > 0);

  return (
    <Layout fields={summary?.fields || []} unreadAlertsCount={summary?.active_alerts_count || 0}>
      {dashQuery.isLoading ? (
        <DashboardSkeleton />
      ) : dashQuery.isError ? (
        <QueryErrorCard
          title="Could not load today's farm summary"
          error={dashQuery.error}
          onRetry={() => void dashQuery.refetch()}
        />
      ) : !activeField ? (
        /* Guided First-Time Farmer Onboarding */
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="gp-card gp-modal-enter p-6 sm:p-8 space-y-4 border-l-4 border-l-emeraldgp">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-mist to-emerald-100 border border-emerald-200 flex items-center justify-center shrink-0 dark:from-[#223022] dark:to-[#182519] dark:border-emerald-800">
                <Sprout className="h-6 w-6 text-emeraldgp dark:text-limegp" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-pine dark:text-white">
                  {t("Welcome,", "வரவேற்கிறோம்,")} {summary?.farmer_name}
                </h1>
                <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
                  {t(
                    "Step 2 of 2: Add your first field and crop to see watering needs, weather, and market prices.",
                    "படி 2: உங்கள் முதல் வயல் மற்றும் பயிரைச் சேர்க்கவும்."
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="gp-gloss-inset p-3.5">
                <div className="font-bold text-emeraldgp dark:text-limegp">1. Add your field</div>
                <div className="text-[#606860] dark:text-[#9EAFA0] mt-0.5">Name the field and enter your village GPS or mark it on the map.</div>
              </div>
              <div className="gp-gloss-inset p-3.5">
                <div className="font-bold text-emeraldgp dark:text-limegp">2. Pick crop &amp; date</div>
                <div className="text-[#606860] dark:text-[#9EAFA0] mt-0.5">Select your crop, soil type, and sowing date.</div>
              </div>
              <div className="gp-gloss-inset p-3.5">
                <div className="font-bold text-emeraldgp dark:text-limegp">3. Get daily care plan</div>
                <div className="text-[#606860] dark:text-[#9EAFA0] mt-0.5">See water needs, rain risks, crop health, and mandi prices.</div>
              </div>
            </div>

            {quickValidation && (
              <LandValidationCard
                validation={quickValidation}
                retrying={quickCreateMutation.isPending}
                onRetry={() => quickCreateMutation.mutate()}
                onClearBoundary={() => {
                  setQuickValidation(null);
                  setQuickError(null);
                }}
              />
            )}
            {quickError && !quickValidation && (
              <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                {quickError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (quickName.trim()) quickCreateMutation.mutate();
              }}
              className="space-y-3 pt-2 border-t border-surfaceborder dark:border-[#2B3D2B]"
            >
              <div className="text-sm font-bold">Quick Start: Register Your First Field</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold">
                  Field Name
                  <input
                    type="text"
                    required
                    placeholder="e.g. North Paddy Plot"
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Crop Growing
                  <select
                    value={quickCrop}
                    onChange={(e) => setQuickCrop(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  >
                    <option>Paddy (Rice)</option>
                    <option>Corn (Maize)</option>
                    <option>Cotton</option>
                    <option>Sugarcane</option>
                    <option>Groundnut</option>
                    <option>Soybean</option>
                    <option>Wheat</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Soil Type
                  <select
                    value={quickSoil}
                    onChange={(e) => setQuickSoil(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  >
                    <option>Loam</option>
                    <option>Clay Loam</option>
                    <option>Sandy Loam</option>
                    <option>Black Cotton</option>
                    <option>Red Loamy</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Sowing / Planting Date
                  <input
                    type="date"
                    value={quickSowing}
                    onChange={(e) => setQuickSowing(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Field Latitude
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.0001"
                    value={quickLat}
                    onChange={(e) => setQuickLat(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Field Longitude
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.0001"
                    value={quickLon}
                    onChange={(e) => setQuickLon(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={quickCreateMutation.isPending || !quickName.trim()}
                  className="gp-btn-primary px-5 py-3 text-sm min-h-[44px] disabled:opacity-50"
                >
                  {quickCreateMutation.isPending ? "Saving Field..." : "Save Field & Open Farm Home"}
                </button>
                <Link
                  to="/fields"
                  className="gp-btn-secondary border-emeraldgp/50 px-4 py-3 text-sm font-bold text-emeraldgp dark:text-limegp min-h-[44px]"
                >
                  <MapPin className="h-4 w-4" />
                  Or Mark Border on Satellite Map
                </Link>
              </div>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Active Farm & Selected Field Summary Strip */}
          <section className="gp-hero rounded-2xl p-5 sm:p-7 text-white gp-stagger" style={{ "--gp-idx": 0 } as React.CSSProperties}>
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 px-3 py-1 text-xs font-semibold text-mist">
                  <span className="h-2 w-2 rounded-full bg-lime-300" />
                  {summary?.farm_name || "My Farm"} · {activeField.name} ({activeField.crop_type} · {activeField.area_acres.toFixed(1)} acres)
                </p>
                <h1 className="text-2xl sm:text-3xl font-extrabold mt-2.5 tracking-tight">
                  {t("Today on Your Farm,", "இன்றைய பண்ணை நிலை,")} {summary?.farmer_name}
                </h1>
                <p className="text-sm text-mist/90 mt-1.5 max-w-2xl leading-relaxed">
                  {primaryAdvice
                    ? `Next step: ${primaryAdvice.action}`
                    : "Review today's weather, field water status, and crop care updates below."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/irrigation"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-pine shadow-md hover:bg-mist transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.985] min-h-[42px]"
                >
                  <Droplets className="h-4 w-4 text-emeraldgp" />
                  {t("Watering Check", "நீர் தேவை பார்க்க")}
                </Link>
                <Link
                  to="/advisory"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 backdrop-blur-md px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.985] min-h-[42px]"
                >
                  <Leaf className="h-4 w-4 text-limegp" />
                  {t("Ask Crop Advice", "பயிர் ஆலோசனை கேள்")}
                </Link>
              </div>
            </div>
          </section>

          {/* 2. Land Suitability Notice (if unverified/built-up) */}
          {(unifiedQuery.data?.suitability_blocked ||
            (activeField.land_validation_status && activeField.land_validation_status !== "AGRICULTURAL")) && (
            <div
              role="alert"
              className="gp-modal-enter rounded-2xl border-2 border-rose-400 bg-rose-50/95 backdrop-blur-sm p-4 text-rose-950 shadow-gp-card dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1 text-xs sm:text-sm">
                <div className="font-extrabold">
                  Field parcel needs agricultural verification ({activeField.land_validation_status || "UNVERIFIED"})
                </div>
                <p>
                  {activeField.land_validation_summary ||
                    "Verify that this boundary covers active farmland before relying on watering, fertilizer, or yield predictions."}
                </p>
              </div>
              <Link
                to="/fields"
                className="shrink-0 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-bold text-white min-h-[44px] inline-flex items-center justify-center shadow-sm hover:bg-rose-800 transition"
              >
                Re-check Parcel on Map
              </Link>
            </div>
          )}

          {/* 2b. Urgent Warnings Banner (Shown First When Needed) */}
          {(hasUrgentSprayHold || hasUrgentAlerts) && (
            <div
              role="region"
              aria-label="Urgent farm warnings"
              className="gp-stagger rounded-2xl border-2 border-amber-400/90 bg-gradient-to-r from-amber-50/95 to-orange-50/85 backdrop-blur-sm p-4 sm:p-5 text-amber-950 shadow-gp-card dark:border-amber-700 dark:from-amber-950/60 dark:to-amber-900/35 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              style={{ "--gp-idx": 1 } as React.CSSProperties}
            >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5 text-amber-700 dark:text-amber-300" />
                </div>
                <div className="space-y-1 text-sm">
                  <div className="font-extrabold">
                    {t("Attention Needed Today", "இன்று கவனம் தேவை")}
                  </div>
                  <div className="text-xs sm:text-sm">
                    {hasUrgentSprayHold && (
                      <span>
                        Do not spray pesticides right now ({summary?.weather?.spray_advice || "wind or rain risk"}).{" "}
                      </span>
                    )}
                    {hasUrgentAlerts && (
                      <span>
                        You have {summary?.active_alerts_count} unread farm alert(s) waiting for review.
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                {hasUrgentSprayHold && (
                  <Link
                    to="/weather"
                    className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white min-h-[38px] inline-flex items-center shadow-sm hover:bg-amber-700 transition"
                  >
                    See Safe Spray Hours
                  </Link>
                )}
                {hasUrgentAlerts && (
                  <Link
                    to="/notifications"
                    className="rounded-xl border border-amber-700/70 bg-white/60 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-white dark:bg-black/20 dark:text-amber-100 min-h-[38px] inline-flex items-center transition"
                  >
                    Open Notifications
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* 3. Key Farm Conditions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/irrigation"
              className="gp-card-interactive gp-stagger p-4 space-y-2"
              style={{ "--gp-idx": 2 } as React.CSSProperties}
            >
              <div className="flex items-center justify-between text-xs text-[#556356] dark:text-[#9EAFA0]">
                <span>{t("Does your field need water?", "வயலுக்கு நீர் தேவையா?")}</span>
                <span className="h-7 w-7 rounded-lg bg-sky-100/80 dark:bg-sky-950/60 flex items-center justify-center">
                  <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums">
                {unifiedQuery.data?.variables?.soil_moisture?.display_value ? (
                  String(unifiedQuery.data.variables.soil_moisture.display_value)
                ) : (
                  <AnimatedNumber value={summary?.average_soil_moisture ?? 0} decimals={1} suffix="%" />
                )}
              </div>
              <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                {unifiedQuery.data?.recommendations?.irrigation?.action || "Open water check →"}
              </div>
              <InfoBadge
                informationType={String(unifiedQuery.data?.variables?.soil_moisture?.information_type || "MODEL_ESTIMATED")}
                confidence={String(unifiedQuery.data?.variables?.soil_moisture?.confidence_level || "MODERATE")}
              />
            </Link>

            <Link
              to="/weather"
              className="gp-card-interactive gp-stagger p-4 space-y-2"
              style={{ "--gp-idx": 3 } as React.CSSProperties}
            >
              <div className="flex items-center justify-between text-xs text-[#556356] dark:text-[#9EAFA0]">
                <span>{t("Today's Weather & Rain", "இன்றைய வானிலை & மழை")}</span>
                <span className="h-7 w-7 rounded-lg bg-amber-100/80 dark:bg-amber-950/50 flex items-center justify-center">
                  {summary?.weather ? (
                    <ContextualWeatherIcon
                      rainMm={summary.weather.rain_next_24h_mm ?? summary.weather.precipitation_mm}
                      windKmh={summary.weather.wind_speed_kmh}
                      tempC={summary.weather.temperature_c}
                      className="h-4 w-4"
                    />
                  ) : (
                    <CloudRain className="h-4 w-4 text-amber-500" />
                  )}
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums">
                {summary?.weather ? (
                  <AnimatedNumber value={summary.weather.temperature_c} decimals={1} suffix="°C" />
                ) : (
                  "Seasonal guide"
                )}
              </div>
              <div className={`text-xs font-bold ${summary?.spraying_safe_today ? "text-emeraldgp dark:text-limegp" : "text-amber-700 dark:text-amber-300"}`}>
                {summary?.spraying_safe_today ? "Safe to spray today" : "Wait to spray"}
                {summary?.weather ? ` · Rain ${(summary.weather.rain_next_24h_mm ?? summary.weather.precipitation_mm).toFixed(1)} mm` : ""}
              </div>
              <InfoBadge
                informationType={summary?.weather?.information_type || "PROVIDER_FORECAST"}
              />
            </Link>

            <Link
              to="/satellite"
              className="gp-card-interactive gp-stagger p-4 space-y-2"
              style={{ "--gp-idx": 4 } as React.CSSProperties}
            >
              <div className="flex items-center justify-between text-xs text-[#556356] dark:text-[#9EAFA0]">
                <span>{t("Crop Health (Satellite)", "பயிர் நலம் (செயற்கைக்கோள்)")}</span>
                <span className="h-7 w-7 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/60 flex items-center justify-center">
                  <Leaf className="h-4 w-4 text-emeraldgp dark:text-limegp" />
                </span>
              </div>
              <div className="text-xl font-extrabold tabular-nums">
                {String(unifiedQuery.data?.variables?.crop_health?.display_value || (summary?.average_crop_vigor ? summary.average_crop_vigor.toFixed(2) : "Canopy Screening Active"))}
              </div>
              <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">See crop greenness &amp; harvest outlook →</div>
              <InfoBadge
                informationType={String(unifiedQuery.data?.variables?.crop_health?.information_type || "MODEL_ESTIMATED")}
                confidence={String(unifiedQuery.data?.variables?.crop_health?.confidence_level || "LOW")}
              />
            </Link>

            <Link
              to="/notifications"
              className="gp-card-interactive gp-stagger p-4 space-y-2"
              style={{ "--gp-idx": 5 } as React.CSSProperties}
            >
              <div className="flex items-center justify-between text-xs text-[#556356] dark:text-[#9EAFA0]">
                <span>{t("Alerts & Pending Tasks", "அறிவிப்புகள் & பணிகள்")}</span>
                <span className={`h-7 w-7 rounded-lg bg-rose-100/80 dark:bg-rose-950/60 flex items-center justify-center ${(summary?.active_alerts_count || 0) > 0 ? "gp-badge-attention" : ""}`}>
                  <Bell className="h-4 w-4 text-rose-500" />
                </span>
              </div>
              <div className="text-2xl font-extrabold tabular-nums">
                <AnimatedNumber value={summary?.active_alerts_count || 0} /> alerts ·{" "}
                <AnimatedNumber value={summary?.todays_tasks.length || 0} /> tasks
              </div>
              <div className="text-xs font-semibold text-emeraldgp dark:text-limegp">Check warnings &amp; daily to-do →</div>
            </Link>
          </div>

          {/* 4. Priority Actionable Recommendations (Water, Spray, Fertilizer) */}
          {unifiedQuery.data?.recommendations && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-pine dark:text-white">
                {t("Recommended Actions for This Field", "இந்த வயலுக்கான அடுத்த நடவடிக்கைகள்")}
              </h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {unifiedQuery.data.recommendations.irrigation && (
                  <RecommendationCard
                    title={t("Does your field need water?", "வயலுக்கு நீர் தேவையா?")}
                    fieldLabel={fieldLabel}
                    urgent={unifiedQuery.data.recommendations.irrigation.action.toLowerCase().includes("irrigate")}
                    rec={unifiedQuery.data.recommendations.irrigation}
                  />
                )}
                {unifiedQuery.data.recommendations.spraying && (
                  <RecommendationCard
                    title={t("Best time to spray", "மருந்து தெளிக்க சிறந்த நேரம்")}
                    fieldLabel={fieldLabel}
                    urgent={hasUrgentSprayHold}
                    rec={unifiedQuery.data.recommendations.spraying}
                  />
                )}
              </div>
              {unifiedQuery.data.recommendations.fertilizer && (
                <RecommendationCard
                  title={t("Fertilizer & Crop Nutrition Guidance", "உரம் மற்றும் பயிர் ஊட்டச்சத்து வழிகாட்டி")}
                  fieldLabel={fieldLabel}
                  rec={unifiedQuery.data.recommendations.fertilizer}
                />
              )}
            </div>
          )}

          {/* 5. Local Market Prices, Today's Activities & Recent Notices */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Local Market Prices */}
            <div className="gp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-1.5">
                  <ShoppingBag className="h-4 w-4 text-emeraldgp" />
                  {t("Local Market Prices", "உள்ளூர் சந்தை விலைகள்")}
                </h2>
                <Link to="/nutrition-market" className="text-xs font-semibold text-emeraldgp hover:underline">
                  See all
                </Link>
              </div>
              {summary?.mandi_highlights?.length ? (
                <ul className="space-y-2 text-xs">
                  {summary.mandi_highlights.slice(0, 3).map((m, idx) => (
                    <li key={m.id ?? idx} className="gp-gloss-inset flex items-center justify-between gap-2 p-3">
                      <div>
                        <div className="font-bold">{m.commodity}</div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">{m.mandi_name}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-extrabold text-emeraldgp dark:text-limegp">Rs {m.modal_price}/q</div>
                        <div className={`text-[11px] font-semibold ${m.trend_pct >= 0 ? "text-emerald-700 dark:text-limegp" : "text-amber-700 dark:text-amber-300"}`}>
                          {m.trend_pct >= 0 ? `+${m.trend_pct}%` : `${m.trend_pct}%`}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#606860]">
                  Open Market to view regional seasonal price ranges and fertilizer costs.
                </p>
              )}
            </div>

            {/* Today's Farm Activities */}
            <div className="gp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm">{t("Pending Farm Activities", "இன்றைய பண்ணை வேலைகள்")}</h2>
                <Link to="/advisory" className="text-xs font-semibold text-emeraldgp hover:underline">
                  Manage
                </Link>
              </div>
              {summary?.todays_tasks.length ? (
                <ul className="space-y-2 text-xs">
                  {summary.todays_tasks.slice(0, 4).map((task) => (
                    <li key={task.id} className="gp-gloss-inset p-3">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emeraldgp dark:text-limegp shrink-0" />
                        {task.title}
                      </div>
                      <p className="text-[#606860] dark:text-[#9EAFA0] mt-0.5">{task.description}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#606860]">No pending farm jobs today. Add reminders under Crop Advice.</p>
              )}
            </div>

            {/* Important Notices */}
            <div className="gp-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm">{t("Important Farm Notices", "முக்கிய அறிவிப்புகள்")}</h2>
                <Link to="/notifications" className="text-xs font-semibold text-emeraldgp hover:underline">
                  View all
                </Link>
              </div>
              {summary?.recent_alerts.length ? (
                <ul className="space-y-2 text-xs">
                  {summary.recent_alerts.slice(0, 4).map((al, i) => (
                    <li key={`${al.id}-${i}`} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800 dark:bg-amber-950/40">
                      <span className="font-bold">{al.severity}:</span> {al.message}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#606860]">No urgent field notices right now.</p>
              )}
            </div>
          </div>

          <div className="text-xs text-center text-[#606860] dark:text-[#9EAFA0] pt-2">
            Free Kisan Call Center Helpline: <a href="tel:18001801551" className="font-bold text-emeraldgp hover:underline">1800-180-1551</a>
          </div>
        </div>
      )}
    </Layout>
  );
};
