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
import type {
  FieldParcel,
  SowingResponse,
  SprayWindowResponse,
  WeatherResponse,
} from "../types/api";

export const WeatherPage: React.FC = () => {
  const { selectedFieldId, t } = useAuth();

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
    rain: d.precipitation_sum_mm ?? 0,
    tmax: d.temp_max_c ?? null,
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
          <div className="gp-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">{w.location}</h2>
                <p className="text-xs text-[#606860]">{w.data_source}</p>
              </div>
              <InfoBadge
                informationType={w.information_type || "PROVIDER_FORECAST"}
                confidence={w.confidence || (w.is_live ? "HIGH" : "LOW")}
                timestamp={w.updated_at}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Temperature</div>
                <div className="text-2xl font-extrabold">{w.temperature_c.toFixed(1)}°C</div>
              </div>
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Humidity</div>
                <div className="text-2xl font-extrabold">{w.humidity_percent.toFixed(0)}%</div>
              </div>
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">Wind / Gusts</div>
                <div className="text-2xl font-extrabold">
                  {w.wind_speed_kmh.toFixed(1)} km/h
                </div>
              </div>
              <div className="rounded-xl bg-surfacebg p-3 dark:bg-[#101510]">
                <div className="text-xs text-[#606860]">24h Rainfall</div>
                <div className="text-2xl font-extrabold">{(w.rain_next_24h_mm ?? w.precipitation_mm).toFixed(1)} mm</div>
              </div>
            </div>

            <p className="text-sm text-[#394239] dark:text-[#D5E0D6]">
              {w.farmer_message || w.status_message}
            </p>
          </div>
        )}

        {sprayQuery.data && (
          <div className="gp-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Best Time to Spray</h2>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                sprayQuery.data.is_safe_now
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-rose-100 text-rose-900"
              }`}>
                {sprayQuery.data.is_safe_now ? "SAFE TO SPRAY NOW" : "HOLD SPRAYING NOW"}
              </span>
            </div>
            <p className="text-sm">{sprayQuery.data.verdict}</p>
            <div className="text-xs text-[#606860]">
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
                    <LineChart data={hourly} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E7DF" />
                      <XAxis dataKey="time" interval="preserveStartEnd" tick={{ fontSize: 10 }} />
                      <YAxis width={36} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="temp" stroke="#2E7D32" name="Temp (°C)" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="wind" stroke="#F57C00" name="Wind (km/h)" strokeWidth={2} dot={false} />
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
                    <BarChart data={daily} margin={{ left: -12, right: 8, top: 4, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E7DF" />
                      <XAxis dataKey="date" interval="preserveStartEnd" tick={{ fontSize: 10 }} />
                      <YAxis width={36} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="rain" fill="#0288D1" name="Rain (mm)" radius={[6, 6, 0, 0]} />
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
              <p className="text-xs text-[#606860]">7-day rain bars are unavailable right now.</p>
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
