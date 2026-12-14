import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { CropAdviceSubNav, Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard, StaleNotice } from "../components/InfoBadge";
import { usePrefersReducedMotion } from "../components/MotionPrimitives";
import type {
  FieldParcel,
  SatelliteHistoryResponse,
  SatelliteRecord,
} from "../types/api";

interface YieldEstimateResponse {
  display_value: string;
  information_type: string;
  confidence_level: string;
  confidence_score: number;
  source: string;
  farmer_message: string;
  assumptions: string[];
  caveats: string[];
  minimum_info_needed: string[];
  per_ha_low?: number;
  per_ha_expected?: number;
  per_ha_high?: number;
  field_total_low_tonnes?: number | null;
  field_total_high_tonnes?: number | null;
  ml_prediction?: {
    ml_used?: boolean;
    fallback_used?: boolean;
    reference_district?: { dist_name?: string; state_name?: string };
    conformal_90_halfwidth_t_ha?: number;
    prior_parcel_yield_supplied?: boolean;
  } | null;
}

export const SatelliteYieldPage: React.FC = () => {
  const { selectedFieldId, t } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });
  const fields = fieldsQuery.data || [];
  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  const healthQuery = useQuery({
    queryKey: ["sat-health", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<SatelliteRecord>(`/api/v1/satellite/health/${activeField!.id}`)).data,
  });

  const historyQuery = useQuery({
    queryKey: ["sat-history", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<SatelliteHistoryResponse>(`/api/v1/satellite/history/${activeField!.id}`)).data,
  });

  const multiQuery = useQuery({
    queryKey: ["sat-multisource", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<{ selected_observation: Record<string, unknown>; candidates_summary: Array<Record<string, unknown>>; selection_reasoning: string }>(`/api/v1/satellite/multi-source/${activeField!.id}`)).data,
  });

  const yieldQuery = useQuery({
    queryKey: ["yield-est", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<YieldEstimateResponse>(`/api/v1/intelligence/yield-estimate/${activeField!.id}`)).data,
  });

  const chartData = (historyQuery.data?.history || [])
    .filter((r) => r.ndvi_value !== null && r.ndvi_value !== undefined)
    .map((r) => ({
      date: r.recorded_date,
      ndvi: Number(r.ndvi_value?.toFixed(2)),
      ndwi: r.ndwi_value !== null && r.ndwi_value !== undefined ? Number(r.ndwi_value.toFixed(2)) : null,
    }));

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <CropAdviceSubNav />

        <div>
          <h1 className="text-2xl font-extrabold">{t("Crop Health from Satellite Images & Expected Harvest", "பயிர் நலம் & எதிர்பார்க்கப்படும் மகசூல்")}</h1>
          <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
            Recent satellite photos of your field paired with a realistic harvest range estimate.
          </p>
        </div>

        {healthQuery.isError && (
          <QueryErrorCard
            title="Satellite vegetation request failed"
            error={healthQuery.error}
            onRetry={() => {
              void healthQuery.refetch();
              void historyQuery.refetch();
            }}
          />
        )}

        <StaleNotice
          isCached={Boolean(healthQuery.data?.is_cached)}
          timestamp={healthQuery.data?.recorded_date}
          maxAgeHours={240}
          label="Satellite optical imagery"
        />

        {!activeField ? (
          <div className="gp-card p-6 text-sm text-[#606860]">
            Select or create a parcel under Fields to view satellite imagery and yield scenarios.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Optical Health Card */}
              <div className="gp-card-interactive gp-stagger p-5 space-y-3" style={{ "--gp-idx": 0 } as React.CSSProperties}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">Latest crop-health assessment</h2>
                  <InfoBadge
                    informationType={healthQuery.data?.data_type || "CANOPY_SCREENING_FALLBACK"}
                    timestamp={healthQuery.data?.recorded_date}
                  />
                </div>
                {healthQuery.isLoading ? (
                  <div className="h-24 rounded-xl gp-shimmer" />
                ) : (
                  <>
                    <div className="flex items-baseline gap-3">
                      <span className="text-2xl font-extrabold text-emeraldgp dark:text-limegp">
                        {healthQuery.data?.health_status || "Canopy Screening Active (Weather & Stage)"}
                      </span>
                    </div>
                    <p className="text-sm text-[#394239] dark:text-[#D5E0D6]">
                      {healthQuery.data?.layman_advice ||
                        "Cloud cover obstructed recent optical passes; monitoring canopy condition using crop growth stage, weather, and soil water balance."}
                    </p>
                    <details className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                      <summary className="cursor-pointer font-semibold">How was this greenness view checked?</summary>
                      <p className="mt-1">
                        Greenness index (NDVI):{" "}
                        {healthQuery.data?.ndvi_value !== null && healthQuery.data?.ndvi_value !== undefined
                          ? healthQuery.data.ndvi_value.toFixed(2)
                          : "Cloud-screened (no raw pixel fabricated)"}
                        {" · "}
                        {healthQuery.data?.provenance || healthQuery.data?.disclaimer || "Agro-climatic GDD screening"}
                      </p>
                    </details>
                  </>
                )}
              </div>

              {/* Yield Outlook Card */}
              <div className="gp-card-interactive gp-stagger p-5 space-y-3" style={{ "--gp-idx": 1 } as React.CSSProperties}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">Expected Crop Production</h2>
                  {yieldQuery.data && (
                    <InfoBadge
                      informationType={yieldQuery.data.information_type}
                      confidence={yieldQuery.data.confidence_level}
                    />
                  )}
                </div>
                {yieldQuery.data ? (
                  <>
                    <div className="text-2xl font-extrabold text-pine dark:text-white">
                      {yieldQuery.data.display_value}
                    </div>
                    <p className="text-sm text-[#394239] dark:text-[#D5E0D6]">
                      {yieldQuery.data.farmer_message}
                    </p>
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0] space-y-1">
                      <div><strong>Source:</strong> {yieldQuery.data.source}</div>
                      {yieldQuery.data.ml_prediction?.ml_used && !yieldQuery.data.ml_prediction.fallback_used && (
                        <div className="text-emerald-700 dark:text-limegp">
                          <strong>District-Scale Benchmark (Not Field Harvest):</strong> {yieldQuery.data.ml_prediction.reference_district?.dist_name} ({yieldQuery.data.ml_prediction.reference_district?.state_name}) · ±{yieldQuery.data.ml_prediction.conformal_90_halfwidth_t_ha} t/ha expected range
                        </div>
                      )}
                      {yieldQuery.data.caveats.length > 0 && (
                        <div className="text-amber-700 dark:text-amber-300">
                          <strong>Caveat:</strong> {yieldQuery.data.caveats.join(" ")}
                        </div>
                      )}
                      {yieldQuery.data.minimum_info_needed.length > 0 && (
                        <div className="text-sky-700 dark:text-sky-300">
                          <strong>Needed to refine:</strong> {yieldQuery.data.minimum_info_needed.join(", ")}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[#606860]">Loading scenario benchmark...</p>
                )}
              </div>
            </div>

            {/* NDVI Time Series Chart */}
            <div className="gp-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base">Crop Greenness Over Past Weeks</h2>
                <span className="text-xs text-[#606860]">
                  Change: {historyQuery.data?.growth_trend_pct?.toFixed(1) ?? "0.0"}%
                </span>
              </div>
              {chartData.length > 0 ? (
                <>
                  <div className="h-60 sm:h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E7DF" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                        <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} width={40} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: "12px",
                            border: "1px solid rgba(46,125,50,0.3)",
                            background: "rgba(255,255,255,0.92)",
                            fontSize: "12px",
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="ndvi"
                          stroke="#2E7D32"
                          strokeWidth={2.5}
                          name="Greenness (NDVI)"
                          isAnimationActive={!reducedMotion}
                          animationDuration={650}
                        />
                        <Line
                          type="monotone"
                          dataKey="ndwi"
                          stroke="#0288D1"
                          strokeWidth={2}
                          name="Leaf Water (NDWI)"
                          isAnimationActive={!reducedMotion}
                          animationDuration={750}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {chartData.slice(-4).map((pt) => (
                      <div key={pt.date} className="rounded-xl bg-surfacebg px-2.5 py-2 text-xs dark:bg-[#101510]">
                        <div className="font-semibold text-[#606860] truncate">{pt.date}</div>
                        <div className="font-bold text-emeraldgp mt-0.5">NDVI {pt.ndvi.toFixed(2)}</div>
                        <div className="text-[#0277BD]">
                          Water {pt.ndwi != null ? pt.ndwi.toFixed(2) : "—"}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-[#394239] space-y-1.5 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-[#D5E0D6]">
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    Canopy Growth Context (Cloud-Obstructed Orbit Fallback)
                  </div>
                  <p>
                    {healthQuery.data?.layman_advice ||
                      "Clouds blocked multi-date optical Sentinel-2 scenes, so GeoPulse is screening canopy vigor from GDD crop stage and soil water balance (no NDVI pixels fabricated)."}
                  </p>
                  <p className="text-[11px] text-[#606860] dark:text-[#9EAFA0]">
                    Source: {healthQuery.data?.provenance || "Agro-Climatic GDD & Hydrology Screening"} · Action: Check 5 field spots with Leaf Color Chart before urea top-dressing.
                  </p>
                </div>
              )}
            </div>

            {multiQuery.data && (
              <div className="gp-card p-5 space-y-3">
                <h2 className="font-bold text-base">Satellite Photos Checked for Your Field</h2>
                <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                  {multiQuery.data.selection_reasoning}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {(multiQuery.data.candidates_summary || []).map((c, idx) => {
                    const missionLabel = String(c.mission || c.satellite_mission || c.provider || "Candidate");
                    const providerLabel = c.provider && c.mission ? ` · ${String(c.provider)}` : "";
                    const sceneLabel = c.scene_id ? String(c.scene_id) : null;
                    const dateLabel = c.date ? String(c.date) : null;
                    const cloudVal = c.cloud_pct ?? c.cloud_cover_pct;
                    const cloudLabel = cloudVal !== null && cloudVal !== undefined ? `${cloudVal}%` : "N/A";
                    return (
                      <div key={idx} className="rounded-xl bg-surfacebg p-3 space-y-1 dark:bg-[#101510]">
                        <div className="font-bold truncate" title={missionLabel}>
                          {missionLabel}{providerLabel}
                        </div>
                        <div className="text-[#606860] dark:text-[#9EAFA0]">
                          Status: {String(c.status || c.data_type || "EVALUATED")}
                          {dateLabel ? ` · Date: ${dateLabel}` : ""}
                          {` · Cloud: ${cloudLabel}`}
                        </div>
                        {sceneLabel && (
                          <div className="text-[11px] text-[#606860] dark:text-[#9EAFA0] truncate" title={sceneLabel}>
                            Scene: {sceneLabel}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
};
