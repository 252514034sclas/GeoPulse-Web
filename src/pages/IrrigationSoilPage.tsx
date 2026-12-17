import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { CropAdviceSubNav, Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard, StaleNotice } from "../components/InfoBadge";
import { AnimatedNumber } from "../components/MotionPrimitives";
import { RecommendationCard } from "../components/RecommendationCard";
import type {
  FarmerObservation,
  FieldParcel,
  IrrigationResponse,
  SoilMoistureResponse,
} from "../types/api";

export const IrrigationSoilPage: React.FC = () => {
  const { selectedFieldId, t } = useAuth();
  const qc = useQueryClient();
  const [method, setMethod] = useState("drip");
  const [obsType, setObsType] = useState("soil_moisture");
  const [obsValue, setObsValue] = useState("");
  const [obsNote, setObsNote] = useState("");
  const [obsMsg, setObsMsg] = useState<string | null>(null);

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });
  const fields = fieldsQuery.data || [];
  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  const moistureQuery = useQuery({
    queryKey: ["soil-moisture", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<SoilMoistureResponse>(`/api/v1/satellite/moisture/${activeField!.id}`)).data,
  });

  const irrigationQuery = useQuery({
    queryKey: ["irrigation", activeField?.id, method],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (
        await apiClient.get<IrrigationResponse>(`/api/v1/fields/${activeField!.id}/irrigation`, {
          params: { irrigation_method: method },
        })
      ).data,
  });

  const obsQuery = useQuery({
    queryKey: ["observations", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<FarmerObservation[]>(`/api/v1/fields/${activeField!.id}/observations`)).data,
  });

  const obsMutation = useMutation({
    mutationFn: async () => {
      if (!activeField) throw new Error("Select a field parcel first.");
      const res = await apiClient.post<FarmerObservation>(
        `/api/v1/fields/${activeField.id}/observations`,
        {
          field_id: activeField.id,
          observation_type: obsType,
          observed_value: obsValue ? Number(obsValue) : null,
          observed_text: obsNote.trim() || null,
          unit: obsType.includes("soil") ? "%" : undefined,
        }
      );
      return res.data;
    },
    onSuccess: () => {
      setObsMsg("Observation saved and integrated into irrigation & AI intelligence.");
      setObsValue("");
      setObsNote("");
      qc.invalidateQueries({ queryKey: ["observations", activeField?.id] });
      qc.invalidateQueries({ queryKey: ["soil-moisture", activeField?.id] });
      qc.invalidateQueries({ queryKey: ["irrigation", activeField?.id] });
      qc.invalidateQueries({ queryKey: ["unified-intel", activeField?.id] });
    },
    onError: (err) => setObsMsg(extractApiError(err)),
  });

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <CropAdviceSubNav />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{t("Does Your Field Need Water?", "உங்கள் வயலுக்கு நீர் தேவையா?")}</h1>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
              {t(
                "Soil wetness, crop water need, and exact irrigation amounts in litres for your active field.",
                "உங்கள் வயலுக்கான மண் ஈரப்பதம், பயிர் நீர் தேவை மற்றும் லிட்டரில் பாசன அளவுகள்."
              )}
            </p>
          </div>
          <select
            aria-label="Irrigation method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="rounded-xl border border-surfaceborder bg-white px-3 py-2 text-xs font-semibold dark:border-[#2B3D2B] dark:bg-[#182218]"
          >
            <option value="drip">{t("Drip Irrigation", "சொட்டு நீர் பாசனம்")}</option>
            <option value="sprinkler">{t("Sprinkler", "தெளிப்பு பாசனம்")}</option>
            <option value="pivot">{t("Center Pivot", "மைய சுழல் பாசனம்")}</option>
            <option value="flood">{t("Basin / Furrow Flood", "வாய்க்கால் / பாத்தி பாசனம்")}</option>
          </select>
        </div>

        {(moistureQuery.isError || irrigationQuery.isError) && (
          <QueryErrorCard
            title="Could not load soil water update"
            error={moistureQuery.error || irrigationQuery.error}
            onRetry={() => {
              void moistureQuery.refetch();
              void irrigationQuery.refetch();
            }}
          />
        )}

        <StaleNotice
          isCached={moistureQuery.data?.information_type === "HISTORICAL"}
          timestamp={moistureQuery.data?.recorded_at}
          maxAgeHours={24}
          label="Soil wetness check"
        />

        {!activeField ? (
          <div className="gp-card p-6 text-sm text-[#606860]">
            Add a field under My Fields first to see watering needs.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Soil Moisture Card */}
              <div className="gp-card-interactive gp-stagger p-5 space-y-3" style={{ "--gp-idx": 0 } as React.CSSProperties}>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">
                    {moistureQuery.data?.information_type === "MEASURED"
                      ? t("Measured Root-Zone Soil Moisture", "அளவிடப்பட்ட வேர் பகுதி மண் ஈரப்பதம்")
                      : t("Estimated root-zone moisture", "மதிப்பிடப்பட்ட வேர் பகுதி ஈரப்பதம்")}
                  </h2>
                  {moistureQuery.data && (
                    <InfoBadge
                      informationType={moistureQuery.data.information_type}
                      confidence={moistureQuery.data.confidence}
                      timestamp={moistureQuery.data.recorded_at}
                    />
                  )}
                </div>
                {moistureQuery.data && (
                  <>
                    <div className="flex items-baseline gap-3">
                      <span className="text-3xl font-extrabold text-sky-700 dark:text-sky-300 tabular-nums">
                        <AnimatedNumber value={moistureQuery.data.moisture_percentage} decimals={1} suffix="%" />
                      </span>
                      <span className="text-sm font-semibold">{moistureQuery.data.status}</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-surfacebg overflow-hidden dark:bg-[#101510]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emeraldgp transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, moistureQuery.data.moisture_percentage))}%` }}
                      />
                    </div>
                    <p className="text-sm text-[#394239] dark:text-[#D5E0D6]">
                      {moistureQuery.data.farmer_message || moistureQuery.data.watering_advice}
                    </p>
                    <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                      {moistureQuery.data.information_type === "MEASURED"
                        ? "From logged field moisture measurement"
                        : moistureQuery.data.information_type === "USER_REPORTED"
                          ? "From your latest field check"
                          : "Estimated from satellite, weather forecast & soil properties (no IoT hardware needed)"}
                    </p>
                  </>
                )}
              </div>

              {/* Irrigation Volume Summary */}
              <div className="gp-card-interactive gp-stagger p-5 space-y-3" style={{ "--gp-idx": 1 } as React.CSSProperties}>
                <h2 className="font-bold text-base">{t("Recommended Water Amount", "பரிந்துரைக்கப்பட்ட நீர் அளவு")} ({method})</h2>
                {irrigationQuery.data && (
                  <>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="gp-gloss-inset p-3.5">
                        <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Total Water Needed</div>
                        <div className="text-xl font-extrabold text-emeraldgp dark:text-limegp tabular-nums">
                          {irrigationQuery.data.field_area_acres > 0 ? (
                            <AnimatedNumber
                              value={irrigationQuery.data.total_water_volume_litres}
                              useGrouping
                              suffix=" L"
                            />
                          ) : (
                            "Needs field size"
                          )}
                        </div>
                        <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                          {irrigationQuery.data.field_area_acres > 0
                            ? `${irrigationQuery.data.total_water_volume_m3} m³`
                            : "Update field acres first"}
                        </div>
                      </div>
                      <div className="gp-gloss-inset p-3.5">
                        <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Water Depth &amp; Daily Use</div>
                        <div className="text-xl font-extrabold tabular-nums">
                          <AnimatedNumber value={irrigationQuery.data.recommended_depth_mm} suffix=" mm" />
                        </div>
                        <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                          Daily crop use: {irrigationQuery.data.daily_crop_water_demand_mm} mm/day
                        </div>
                      </div>
                    </div>
                    {irrigationQuery.data.paddy_water_practice && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                        <strong>Paddy target:</strong> {irrigationQuery.data.paddy_water_practice.target_standing_water}
                      </div>
                    )}
                    <div className="text-xs text-[#606860]">
                      <strong>Stage:</strong> {irrigationQuery.data.growth_stage.replace("_", " ")} ·{" "}
                      {irrigationQuery.data.next_check_in || irrigationQuery.data.recommended_timing}
                    </div>
                    {irrigationQuery.data.field_verification_steps && irrigationQuery.data.field_verification_steps.length > 0 && (
                      <ul className="list-disc pl-4 text-xs text-amber-800 dark:text-amber-300 space-y-0.5">
                        {irrigationQuery.data.field_verification_steps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </div>

            {irrigationQuery.data?.recommendation && (
              <RecommendationCard
                title={t("Watering Action Plan", "பாசன செயல் திட்டம்")}
                fieldLabel={`${activeField.name} (${activeField.crop_type} · ${Number(activeField.area_acres) > 0 ? `${activeField.area_acres.toFixed(1)} ac` : t("area not set", "பரப்பு அமைக்கப்படவில்லை")})`}
                rec={irrigationQuery.data.recommendation}
              />
            )}

            {/* Farmer Field Check Input */}
            <div className="gp-card p-5 space-y-4">
              <div>
                <h2 className="font-bold text-base">{t("Report What You See on the Field", "வயலில் நீங்கள் காண்பதைப் பதிவு செய்யுங்கள்")}</h2>
                <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                  {t(
                    "If your topsoil looks dry or rain just fell on your plot, record it here so watering advice updates immediately.",
                    "வயல் மேல் மண் காய்ந்திருந்தாலோ அல்லது மழை பெய்திருந்தாலோ இங்கே பதிவிடுங்கள்; பாசன ஆலோசனை உடனடியாக புதுப்பிக்கப்படும்."
                  )}
                </p>
              </div>
              {obsMsg && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">
                  {obsMsg}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  obsMutation.mutate();
                }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3"
              >
                <select
                  value={obsType}
                  onChange={(e) => setObsType(e.target.value)}
                  className="rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                >
                  <option value="soil_moisture">Manual Soil Feel (%)</option>
                  <option value="soil_sensor">Field Sensor Reading (%)</option>
                  <option value="weather">Local Weather / Rain Note</option>
                  <option value="crop_stage">Crop Growth Stage Correction</option>
                  <option value="yield_record">Prior Harvest Yield (t/ha)</option>
                  <option value="market_price">Local Mandi Offer (INR/q)</option>
                </select>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  placeholder={t("Numeric value (e.g. 32)", "எண் மதிப்பு (எ.கா. 32)")}
                  value={obsValue}
                  onChange={(e) => setObsValue(e.target.value)}
                  className="rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                />
                <input
                  type="text"
                  placeholder={t("Observation note (e.g. Topsoil cracked dry)", "கவனிப்புக் குறிப்பு (எ.கா. மேல் மண் காய்ந்துள்ளது)")}
                  value={obsNote}
                  onChange={(e) => setObsNote(e.target.value)}
                  className="rounded-xl border border-surfaceborder px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                />
                <button
                  type="submit"
                  disabled={obsMutation.isPending}
                  className="gp-btn-primary px-4 py-2.5 text-sm min-h-[44px]"
                >
                  {obsMutation.isPending ? t("Saving...", "சேமிக்கிறது...") : t("Log Observation", "பதிவு செய்க")}
                </button>
              </form>

              {(obsQuery.data || []).length > 0 && (
                <div className="pt-2 border-t border-surfaceborder dark:border-[#2B3D2B]">
                  <h3 className="text-xs font-bold mb-2">Recent Field Observations</h3>
                  <ul className="space-y-1.5 text-xs">
                    {obsQuery.data!.slice(0, 5).map((o) => (
                      <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surfacebg px-3 py-2 dark:bg-[#101510]">
                        <span>
                          <strong>{o.observation_type}</strong>: {o.observed_value ?? ""} {o.unit || ""} {o.observed_text ? `— ${o.observed_text}` : ""}
                        </span>
                        <span className="text-[#606860]">{o.information_type} · {o.recorded_at.slice(0, 10)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
};
