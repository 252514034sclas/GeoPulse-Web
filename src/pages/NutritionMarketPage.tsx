import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { apiClient, extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard, StaleNotice } from "../components/InfoBadge";
import { AnimatedNumber, usePrefersReducedMotion } from "../components/MotionPrimitives";
import { RecommendationCard } from "../components/RecommendationCard";
import type {
  BudgetSummaryResponse,
  FertilizerResponse,
  FieldParcel,
  MandiPriceRow,
  MarketGuidanceResponse,
} from "../types/api";

export const NutritionMarketPage: React.FC = () => {
  const { selectedFieldId, t } = useAuth();
  const qc = useQueryClient();
  const reducedMotion = usePrefersReducedMotion();

  const [soilN, setSoilN] = useState("");
  const [soilP, setSoilP] = useState("");
  const [soilK, setSoilK] = useState("");
  const [expCategory, setExpCategory] = useState("Fertilizer");
  const [expAmount, setExpAmount] = useState("");
  const [expNotes, setExpNotes] = useState("");
  const [expFeedback, setExpFeedback] = useState<string | null>(null);

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });
  const fields = fieldsQuery.data || [];
  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  const fertQuery = useQuery({
    queryKey: ["fertilizer", activeField?.id, soilN, soilP, soilK],
    queryFn: async () =>
      (
        await apiClient.post<FertilizerResponse>("/api/v1/fertilizer/calculate", {
          crop_type: activeField?.crop_type || "Paddy",
          area_acres: activeField?.area_acres || 0,
          soil_texture: activeField?.soil_type || "loam",
          field_id: activeField?.id,
          soil_test_n_kg_ha: soilN ? Number(soilN) : null,
          soil_test_p_kg_ha: soilP ? Number(soilP) : null,
          soil_test_k_kg_ha: soilK ? Number(soilK) : null,
        })
      ).data,
  });

  const marketGuidanceQuery = useQuery({
    queryKey: ["market-guidance", activeField?.crop_type, activeField?.id],
    queryFn: async () =>
      (
        await apiClient.get<MarketGuidanceResponse>("/api/v1/intelligence/market-guidance", {
          params: { commodity: activeField?.crop_type || "Paddy", field_id: activeField?.id },
        })
      ).data,
  });

  const mandiRatesQuery = useQuery({
    queryKey: ["mandi-rates"],
    queryFn: async () => (await apiClient.get<MandiPriceRow[]>("/api/v1/mandi/rates")).data,
  });

  const budgetQuery = useQuery({
    queryKey: ["budget-summary"],
    queryFn: async () => (await apiClient.get<BudgetSummaryResponse>("/api/v1/budget/summary")).data,
  });

  const addExpenseMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post("/api/v1/budget/expenses", {
        field_id: activeField?.id,
        category: expCategory,
        amount: Number(expAmount),
        notes: expNotes.trim() || null,
      });
      return res.data;
    },
    onSuccess: () => {
      setExpFeedback("Expense saved cleanly.");
      setExpAmount("");
      setExpNotes("");
      qc.invalidateQueries({ queryKey: ["budget-summary"] });
    },
    onError: (err) => setExpFeedback(extractApiError(err)),
  });

  const fert = fertQuery.data;
  const mkt = marketGuidanceQuery.data;

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">{t("Market Prices, Fertilizer & Expenses", "சந்தை விலை, உரம் & செலவு")}</h1>
          <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
            {t(
              "Local mandi crop prices, urea/DAP/MOP doses for your field, and your farm expense book.",
              "உள்ளூர் மண்டி பயிர் விலைகள், உங்கள் வயலுக்கான யூரியா/டிஏபி/பொட்டாஷ் அளவுகள் மற்றும் பண்ணை செலவுப் புத்தகம்."
            )}
          </p>
        </div>

        {(fertQuery.isError || marketGuidanceQuery.isError) && (
          <QueryErrorCard
            title={t("Could not load market prices or fertilizer advice", "சந்தை விலை அல்லது உர ஆலோசனையைப் பெற முடியவில்லை")}
            error={fertQuery.error || marketGuidanceQuery.error}
            onRetry={() => {
              void fertQuery.refetch();
              void marketGuidanceQuery.refetch();
            }}
          />
        )}

        <StaleNotice
          isCached={Boolean(mkt?.information_type === "HISTORICAL")}
          maxAgeHours={72}
          label="Market price guide"
          actionHint="Verify local APMC mandi quotes before selling today."
        />

        {/* Local Market Prices (Top Priority on Market Page) */}
        <div className="gp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base">{t("Latest verified market trend", "சமீபத்திய சரிபார்க்கப்பட்ட சந்தை நிலவரம்")}</h2>
            {mkt && (
              <InfoBadge
                informationType={mkt.information_type}
                confidence={mkt.confidence_level}
                timestamp={mkt.timestamp}
              />
            )}
          </div>
          {mkt && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm space-y-1.5 dark:border-emerald-800 dark:bg-emerald-950/40">
              {mkt.is_stale_archive && (
                <div className="rounded-lg border border-amber-300 bg-amber-100/80 px-2.5 py-1.5 text-xs font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
                  {mkt.stale_warning || `Historical reference (${mkt.observation_date || "archive"}) — verify live local mandi clearing quotes before selling.`}
                </div>
              )}
              <div className="font-bold">{mkt.farmer_message}</div>
              <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                Typical range: Rs {mkt.min_price.toFixed(0)} – Rs {mkt.max_price.toFixed(0)} per Quintal · {mkt.trend_summary} · Based on: {mkt.source}
              </div>
              {mkt.ml_prediction?.ml_used && !mkt.ml_prediction.fallback_used && (
                <div className="pt-1 text-xs text-emerald-800 dark:text-limegp">
                  <strong>7-Day Outlook ({mkt.ml_prediction.predicted_direction_7d}):</strong> Est. Rs{" "}
                  {mkt.ml_prediction.forecast_low_7d?.toFixed(0)}–{mkt.ml_prediction.forecast_high_7d?.toFixed(0)}/q{" "}
                  <span className="text-[#606860] dark:text-[#9EAFA0]">
                    ({mkt.ml_prediction.disclaimer || "Historical pattern estimate; not a guaranteed mandi price."})
                  </span>
                </div>
              )}
            </div>
          )}

          {(mandiRatesQuery.data || []).length > 0 && (
            <>
              <div className="gp-gloss-inset p-3.5 space-y-2">
                <div className="text-xs font-bold text-pine dark:text-white">
                  Regional Modal Price Comparison (Rs / Quintal)
                </div>
                <div className="h-44 sm:h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={mandiRatesQuery.data!.slice(0, 6).map((r) => ({
                        name: `${r.commodity} (${r.mandi_name})`.slice(0, 22),
                        price: r.modal_price,
                      }))}
                      margin={{ left: -8, right: 8, top: 6, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DA" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis width={44} tick={{ fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(46,125,50,0.3)",
                          background: "rgba(255,255,255,0.92)",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="price"
                        name="Price (Rs/q)"
                        fill="#2E7D32"
                        radius={[8, 8, 0, 0]}
                        isAnimationActive={!reducedMotion}
                        animationDuration={650}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Mobile Card List (320px–767px) */}
              <div className="grid grid-cols-1 gap-2.5 md:hidden">
                {mandiRatesQuery.data!.map((row, idx) => (
                  <div
                    key={`m-${row.id ?? idx}`}
                    className="gp-gloss-inset p-3.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{row.commodity}</div>
                      <div className="text-[#606860] dark:text-[#9EAFA0] truncate">
                        {row.mandi_name}, {row.state}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-extrabold text-sm text-emeraldgp dark:text-limegp">Rs {row.modal_price}/q</div>
                      <div className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${row.trend_pct >= 0 ? "text-emerald-700 dark:text-limegp" : "text-amber-700 dark:text-amber-300"}`}>
                        {row.trend_pct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {row.trend_pct >= 0 ? `+${row.trend_pct}%` : `${row.trend_pct}%`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table (768px+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-surfaceborder text-[#606860] dark:border-[#2B3D2B] dark:text-[#9EAFA0]">
                      <th className="py-2.5 pr-4">Crop</th>
                      <th className="py-2.5 pr-4">Market</th>
                      <th className="py-2.5 pr-4">Price (Rs/q)</th>
                      <th className="py-2.5">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mandiRatesQuery.data!.map((row, idx) => (
                      <tr key={row.id ?? idx} className="border-b border-surfaceborder/50 hover:bg-mist/35 dark:border-[#2B3D2B]/60 dark:hover:bg-[#1E2E20]/50 transition-colors">
                        <td className="py-2.5 pr-4 font-semibold">{row.commodity}</td>
                        <td className="py-2.5 pr-4">{row.mandi_name}, {row.state}</td>
                        <td className="py-2.5 pr-4 font-bold tabular-nums">Rs {row.modal_price}</td>
                        <td className="py-2.5 tabular-nums">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            row.trend_pct >= 0
                              ? "bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-limegp"
                              : "bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                          }`}>
                            {row.trend_pct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {row.trend_pct >= 0 ? `+${row.trend_pct}%` : `${row.trend_pct}%`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Fertilizer Amounts + Optional Soil Health Card Numbers */}
        <div className="gp-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base">{t("Recommended nutrient management", "பரிந்துரைக்கப்பட்ட ஊட்டச்சத்து மேலாண்மை")}</h2>
            {fert && (
              <InfoBadge
                informationType={fert.information_type || "MODEL_ESTIMATED"}
                confidence={fert.confidence}
              />
            )}
          </div>
          {fert?.soil_assumptions && (
            <div className="rounded-xl border border-slate-200 bg-surfacebg p-3 text-xs text-[#606860] dark:border-[#2B3D2B] dark:bg-[#101510] dark:text-[#9EAFA0]">
              <strong>Baseline soil assumptions:</strong> pH {fert.soil_assumptions.assumed_ph_range || "6.5 - 7.5"} · SOC {fert.soil_assumptions.assumed_organic_carbon || "Medium (~0.5%)"} — {fert.soil_assumptions.ml_status || "Enter Soil Health Card NPK above for lab calibration."}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="number"
              inputMode="decimal"
              placeholder="Soil Health Card N (kg/ha, optional)"
              value={soilN}
              onChange={(e) => setSoilN(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder="Soil Health Card P (kg/ha, optional)"
              value={soilP}
              onChange={(e) => setSoilP(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <input
              type="number"
              inputMode="decimal"
              placeholder="Soil Health Card K (kg/ha, optional)"
              value={soilK}
              onChange={(e) => setSoilK(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
          </div>

          {fert && (
            <>
              {fert.area_acres <= 0 ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  Field area is missing — bulk Urea, DAP, and Potash quantities are withheld until parcel size is saved.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="gp-gloss-inset p-3.5">
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Urea</div>
                    <div className="text-xl font-extrabold text-emeraldgp dark:text-limegp tabular-nums">
                      <AnimatedNumber value={fert.urea_total_kg} suffix=" kg" />
                    </div>
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">{fert.urea_per_acre_kg} kg/acre</div>
                  </div>
                  <div className="gp-gloss-inset p-3.5">
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">DAP</div>
                    <div className="text-xl font-extrabold tabular-nums">
                      <AnimatedNumber value={fert.dap_total_kg} suffix=" kg" />
                    </div>
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">{fert.dap_per_acre_kg} kg/acre</div>
                  </div>
                  <div className="gp-gloss-inset p-3.5">
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">MOP (Potash)</div>
                    <div className="text-xl font-extrabold tabular-nums">
                      <AnimatedNumber value={fert.mop_total_kg} suffix=" kg" />
                    </div>
                    <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">{fert.mop_per_acre_kg} kg/acre</div>
                  </div>
                </div>
              )}
              {fert.recommendation && (
                <RecommendationCard
                  title="Fertilizer Application Guide"
                  fieldLabel={activeField ? `${activeField.name} (${activeField.crop_type})` : null}
                  rec={fert.recommendation}
                />
              )}
            </>
          )}
        </div>

        {/* Budget & Expense Ledger */}
        <div className="gp-card p-5 space-y-4">
          <h2 className="font-bold text-base">{t("Farm Expense Book", "பண்ணை செலவுப் புத்தகம்")}</h2>
          {budgetQuery.data && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Total Logged Expenses</div>
                <div className="text-xl font-extrabold">Rs {budgetQuery.data.total_expenses.toLocaleString()}</div>
              </div>
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Recent Entries</div>
                <div className="text-xl font-extrabold">{budgetQuery.data.recent_expenses.length}</div>
              </div>
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Primary Parcel</div>
                <div className="text-base font-bold truncate">{activeField?.name || "All Parcels"}</div>
              </div>
            </div>
          )}

          {expFeedback && <div className="text-xs text-emeraldgp font-semibold">{expFeedback}</div>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (Number(expAmount) > 0) addExpenseMutation.mutate();
            }}
            className="grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            >
              <option>Fertilizer</option>
              <option>Seeds</option>
              <option>Pesticides</option>
              <option>Labor</option>
              <option>Machinery</option>
              <option>Fuel</option>
            </select>
            <input
              type="number"
              inputMode="decimal"
              required
              min="1"
              placeholder="Amount (INR)"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <input
              type="text"
              placeholder="Notes (e.g. Basal DAP)"
              value={expNotes}
              onChange={(e) => setExpNotes(e.target.value)}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <button
              type="submit"
              disabled={addExpenseMutation.isPending}
              className="gp-btn-primary px-4 py-2 text-sm min-h-[44px]"
            >
              {addExpenseMutation.isPending ? t("Saving...", "சேமிக்கிறது...") : t("Add Expense", "செலவைச் சேர்")}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
};
