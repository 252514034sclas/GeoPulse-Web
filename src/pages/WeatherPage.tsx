import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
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
import { Layout } from "../components/Layout";
import { InfoBadge, QueryErrorCard, StaleNotice } from "../components/InfoBadge";
import {
  AnimatedNumber,
  ContextualWeatherIcon,
  usePrefersReducedMotion,
} from "../components/MotionPrimitives";
import type {
  FieldParcel,
  SowingResponse,
  SprayWindowResponse,
  WeatherResponse,
} from "../types/api";

export const WeatherPage: React.FC = () => {
  const { selectedFieldId, t } = useAuth();
  const reducedMotion = usePrefersReducedMotion();

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });
  const fields = fieldsQuery.data || [];
  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  const weatherQuery = useQuery({
    queryKey: ["weather", activeField?.id],
    queryFn: async () =>
      (
        await apiClient.get<WeatherResponse>("/api/v1/weather/current", {
          params: activeField ? { field_id: activeField.id } : undefined,
        })
      ).data,
  });

  const sprayQuery = useQuery({
    queryKey: ["spray-window", activeField?.id],
    queryFn: async () =>
      (
        await apiClient.get<SprayWindowResponse>("/api/v1/weather/spray-window", {
          params: activeField ? { field_id: activeField.id } : undefined,
        })
      ).data,
  });

  const sowingQuery = useQuery({
    queryKey: ["sowing", activeField?.id],
    enabled: Boolean(activeField?.id),
    queryFn: async () =>
      (await apiClient.get<SowingResponse>(`/api/v1/fields/${activeField!.id}/sowing-recommendation`)).data,
  });

  const w = weatherQuery.data;
  const hourly = (w?.hourly_forecast || []).slice(0, 12).map((h) => ({
    time: h.time.slice(11, 16) || h.time,
    temp: h.temperature_c ?? null,
    wind: h.wind_speed_kmh ?? null,
  }));
  const daily = (w?.daily_forecast || []).slice(0, 7).map((d) => ({
    date: d.date.slice(5),
    rain: d.precipitation_sum_mm ?? (d as unknown as { precipitation_mm?: number }).precipitation_mm ?? 0,
    tmax: d.temp_max_c ?? (d as unknown as { temp_max?: number }).temp_max ?? null,
  }));

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">{t("Weather & Best Time to Spray", "வானிலை & தெளிக்க சிறந்த நேரம்")}</h1>
          <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
            Local weather forecast, upcoming rain, wind speed, safe spraying hours, and seed sowing times.
          </p>
        </div>

        {weatherQuery.isError && (
          <QueryErrorCard
            title="Unable to fetch weather forecast"
            error={weatherQuery.error}
            onRetry={() => {
              void weatherQuery.refetch();
              void sprayQuery.refetch();
            }}
          />
        )}

        {w && (
          <StaleNotice
            isCached={Boolean(w.is_cached)}
            timestamp={w.updated_at}
            maxAgeHours={6}
            label="Weather forecast"
          />
        )}

        {w && (
          <div className="gp-card gp-stagger p-5 space-y-4" style={{ "--gp-idx": 0 } as React.CSSProperties}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl gp-gloss-inset flex items-center justify-center shrink-0">
                  <ContextualWeatherIcon
                    rainMm={w.rain_next_24h_mm ?? w.precipitation_mm}
                    windKmh={w.wind_speed_kmh}
                    tempC={w.temperature_c}
                    className="h-6 w-6"
                  />
                </div>
                <div>
                  <h2 className="text-lg font-bold">{w.location}</h2>
                  <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">{w.data_source}</p>
                </div>
              </div>
              <InfoBadge
                informationType={w.information_type || "PROVIDER_FORECAST"}
                confidence={w.confidence || (w.is_live ? "HIGH" : "LOW")}
                timestamp={w.updated_at}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="gp-gloss-inset p-3.5">
                <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Temperature</div>
                <div className="text-2xl font-extrabold tabular-nums">
                  <AnimatedNumber value={w.temperature_c} decimals={1} suffix="°C" />
                </div>
              </div>
              <div className="gp-gloss-inset p-3.5">
                <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Humidity</div>
                <div className="text-2xl font-extrabold tabular-nums">
                  <AnimatedNumber value={w.humidity_percent} suffix="%" />
                </div>
              </div>
              <div className="gp-gloss-inset p-3.5">
                <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">Wind / Gusts</div>
                <div className="text-2xl font-extrabold tabular-nums">
                  <AnimatedNumber value={w.wind_speed_kmh} decimals={1} suffix=" km/h" />
                </div>
              </div>
              <div className="gp-gloss-inset p-3.5">
                <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">24h Rainfall</div>
                <div className="text-2xl font-extrabold tabular-nums">
                  <AnimatedNumber value={w.rain_next_24h_mm ?? w.precipitation_mm} decimals={1} suffix=" mm" />
                </div>
              </div>
            </div>

            <p className="text-sm text-[#394239] dark:text-[#D5E0D6]">
              {w.farmer_message || w.status_message}
            </p>
          </div>
        )}

        {sprayQuery.data && (
          <div
            className={`gp-card gp-stagger p-5 space-y-2 border-l-4 ${
              sprayQuery.data.is_safe_now ? "border-l-emeraldgp" : "border-l-amber-500"
            }`}
            style={{ "--gp-idx": 1 } as React.CSSProperties}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base">Farm weather risk — Best Time to Spray</h2>
              <span className={`rounded-full border px-3 py-1 text-xs font-bold ${
                sprayQuery.data.is_safe_now
                  ? "bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
                  : "bg-rose-100 text-rose-900 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
              }`}>
                {sprayQuery.data.is_safe_now ? "SAFE TO SPRAY NOW" : "HOLD SPRAYING NOW"}
              </span>
            </div>
            <p className="text-sm">{sprayQuery.data.verdict}</p>
            <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
              Recommended hours: {sprayQuery.data.recommended_hours.join(" · ")}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="gp-card p-5 space-y-3">
            <h2 className="font-bold text-sm">Hourly Temperature &amp; Wind Trend</h2>
            {hourly.length > 0 ? (
              <>
                <div className="h-52 sm:h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={hourly} margin={{ left: 0, right: 8, top: 6, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E7DF" />
                      <XAxis dataKey="time" interval="preserveStartEnd" tick={{ fontSize: 10 }} />
                      <YAxis width={42} tick={{ fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(46,125,50,0.28)",
                          background: "rgba(255,255,255,0.92)",
                          fontSize: "12px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="temp"
                        stroke="#2E7D32"
                        name="Temp (°C)"
                        strokeWidth={2.5}
                        dot={false}
                        isAnimationActive={!reducedMotion}
                        animationDuration={650}
                      />
                      <Line
                        type="monotone"
                        dataKey="wind"
                        stroke="#F57C00"
                        name="Wind (km/h)"
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={!reducedMotion}
                        animationDuration={750}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] text-[#606860] dark:text-[#9EAFA0]">
                  <span className="font-semibold text-emeraldgp">Green: Temp (°C)</span>
                  <span className="font-semibold text-amber-600">Orange: Wind (km/h)</span>
                  {hourly.slice(0, 4).map((h) => (
                    <span key={h.time} className="rounded-lg bg-surfacebg px-2 py-0.5 dark:bg-[#101510]">
                      {h.time}: {h.temp ?? "-"}°C / {h.wind ?? "-"} km/h
                    </span>
                  ))}
                </div>
              </>
            ) : (
            <p className="text-xs text-[#606860]">Based on seasonal weather history right now.</p>
            )}
          </div>

          <div className="gp-card p-5 space-y-3">
            <h2 className="font-bold text-sm">7-Day Rainfall Forecast (mm)</h2>
            {daily.length > 0 ? (
              <>
                <div className="h-52 sm:h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={daily} margin={{ left: 0, right: 8, top: 6, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E7DF" />
                      <XAxis dataKey="date" interval="preserveStartEnd" tick={{ fontSize: 10 }} />
                      <YAxis width={44} tick={{ fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(2,136,209,0.28)",
                          background: "rgba(255,255,255,0.92)",
                          fontSize: "12px",
                        }}
                      />
                      <Bar
                        dataKey="rain"
                        fill="#0288D1"
                        name="Rain (mm)"
                        radius={[8, 8, 0, 0]}
                        isAnimationActive={!reducedMotion}
                        animationDuration={650}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px] text-[#606860] dark:text-[#9EAFA0]">
                  {daily.slice(0, 5).map((d) => (
                    <span key={d.date} className="rounded-lg bg-surfacebg px-2 py-0.5 dark:bg-[#101510]">
                      {d.date}: {d.rain.toFixed(1)} mm
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5 text-xs text-[#394239] space-y-1 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-[#D5E0D6]">
                <div className="font-bold text-amber-900 dark:text-amber-200">
                  Seasonal Historical Rainfall Reference Active
                </div>
                <p>
                  {w?.farmer_message || "Live 7-day rain bars are offline; check local cloud buildup and soil drainage before irrigating or spraying."}
                </p>
              </div>
            )}
          </div>
        </div>

        {sowingQuery.data && (
          <div className="gp-card p-5 space-y-2">
            <h2 className="font-bold text-base">Sowing &amp; Seed Rate Guidance ({sowingQuery.data.crop_name})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div><strong>Variety:</strong> {sowingQuery.data.recommended_variety}</div>
              <div><strong>Seed Needed:</strong> {sowingQuery.data.total_seed_required_kg} kg ({sowingQuery.data.approx_bags_needed})</div>
              <div><strong>Window:</strong> {sowingQuery.data.recommended_sowing_window}</div>
            </div>
            <p className="text-xs text-[#606860]">Source: {sowingQuery.data.authoritative_source}</p>
          </div>
        )}
      </div>
    </Layout>
  );
};
