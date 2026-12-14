import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Check, CheckCheck, ChevronDown, ChevronUp, Download, RefreshCw } from "lucide-react";
import { apiClient, extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { QueryErrorCard } from "../components/InfoBadge";
import type {
  FieldParcel,
  GeoJsonFeatureCollection,
  NotificationEvent,
  NotificationPreference,
} from "../types/api";

export const NotificationsPage: React.FC = () => {
  const { selectedFieldId, language, t } = useAuth();
  const qc = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });

  const notifQuery = useQuery({
    queryKey: ["notifications", categoryFilter],
    queryFn: async () =>
      (
        await apiClient.get<NotificationEvent[]>("/api/v1/notifications", {
          params: categoryFilter !== "All" ? { category: categoryFilter } : undefined,
        })
      ).data,
  });

  const prefsQuery = useQuery({
    queryKey: ["notification-prefs"],
    queryFn: async () =>
      (await apiClient.get<NotificationPreference>("/api/v1/notifications/preferences")).data,
  });

  const evaluateMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post("/api/v1/notifications/evaluate", null, {
          params: selectedFieldId ? { field_id: selectedFieldId, bypass_quiet_hours: true } : { bypass_quiet_hours: true },
        })
      ).data,
    onSuccess: (d) => {
      const count = d.notifications_generated_count ?? 0;
      setNoticeMsg(`Evaluated ${d.evaluated_fields_count ?? 1} parcel(s), generated ${count} alert(s).`);
      if (count > 0 && typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("GeoPulse Field Alert", {
            body: `Generated ${count} agricultural advisory alert(s) for your field.`,
          });
        } catch {
          // Ignore environments that block Notification constructor (e.g. strict SW-only contexts)
        }
      }
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setNoticeMsg(extractApiError(err)),
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: number) => (await apiClient.post(`/api/v1/notifications/${id}/read`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setNoticeMsg(extractApiError(err)),
  });

  const readAllMutation = useMutation({
    mutationFn: async () => (await apiClient.post("/api/v1/notifications/read-all")).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const updatePrefMutation = useMutation({
    mutationFn: async (patch: Partial<NotificationPreference>) =>
      (await apiClient.put<NotificationPreference>("/api/v1/notifications/preferences", patch)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notification-prefs"] }),
    onError: (err) => setNoticeMsg(extractApiError(err)),
  });

  const requestBrowserPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setBrowserPerm("unsupported");
      return;
    }
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === "granted") {
      setNoticeMsg("Browser foreground alert notifications enabled while GeoPulse Web is open.");
    }
  };

  const list = notifQuery.data || [];
  const unreadCount = list.filter((n) => !n.is_read).length;

  return (
    <Layout fields={fieldsQuery.data || []} unreadAlertsCount={unreadCount}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{t("Notifications & Farm Warnings", "அறிவிப்புகள் & எச்சரிக்கைகள்")}</h1>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
              Watering, rain, wind, spraying, and crop health warnings for your fields.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => evaluateMutation.mutate()}
              className="gp-btn-primary px-4 py-2 text-xs min-h-[40px]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${evaluateMutation.isPending ? "animate-spin" : ""}`} /> Check My Fields Now
            </button>
            <button
              type="button"
              onClick={() => readAllMutation.mutate()}
              className="gp-btn-secondary px-3 py-2 text-xs min-h-[40px]"
            >
              <CheckCheck className="h-3.5 w-3.5 text-emeraldgp" /> Mark All Read
            </button>
          </div>
        </div>

        {noticeMsg && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{noticeMsg}</div>}
        {notifQuery.isError && (
          <QueryErrorCard
            title="Unable to load notifications"
            error={notifQuery.error}
            onRetry={() => void notifQuery.refetch()}
          />
        )}

        {/* Browser Alert Capability & Channel Preferences */}
        <div className="gp-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emeraldgp shrink-0" />
              <span>
                <strong>Browser Alerts:</strong>{" "}
                {browserPerm === "granted"
                  ? "Enabled (desktop notifications trigger during rule evaluations)."
                  : browserPerm === "denied"
                    ? "Blocked in browser settings."
                    : browserPerm === "unsupported"
                      ? "Not supported in this browser."
                      : "Permission not yet requested."}
              </span>
            </div>
            {browserPerm !== "granted" && browserPerm !== "unsupported" && (
              <button
                type="button"
                onClick={() => void requestBrowserPermission()}
                className="rounded-lg border border-emeraldgp px-2.5 py-1 font-semibold text-emeraldgp hover:bg-mist"
              >
                Enable Browser Alerts
              </button>
            )}
          </div>
          <p className="text-[11px] text-[#606860] dark:text-[#9EAFA0]">
            Note: Desktop browser alerts work while GeoPulse Web is open. Closed-screen push alerts currently require the GeoPulse mobile app.
          </p>

          {prefsQuery.data && (
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-surfaceborder text-xs dark:border-[#2B3D2B]">
              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsQuery.data.quiet_hours_enabled}
                  onChange={(e) => updatePrefMutation.mutate({ quiet_hours_enabled: e.target.checked })}
                  className="rounded accent-emeraldgp"
                />
                Quiet Hours ({prefsQuery.data.quiet_hours_start}–{prefsQuery.data.quiet_hours_end})
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsQuery.data.irrigation_enabled}
                  onChange={(e) => updatePrefMutation.mutate({ irrigation_enabled: e.target.checked })}
                  className="rounded accent-emeraldgp"
                />
                Irrigation
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsQuery.data.weather_enabled}
                  onChange={(e) => updatePrefMutation.mutate({ weather_enabled: e.target.checked })}
                  className="rounded accent-emeraldgp"
                />
                Weather
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsQuery.data.spraying_enabled}
                  onChange={(e) => updatePrefMutation.mutate({ spraying_enabled: e.target.checked })}
                  className="rounded accent-emeraldgp"
                />
                Spraying
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefsQuery.data.crop_health_enabled}
                  onChange={(e) => updatePrefMutation.mutate({ crop_health_enabled: e.target.checked })}
                  className="rounded accent-emeraldgp"
                />
                Crop Health
              </label>
            </div>
          )}
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {["All", "Irrigation", "Weather", "Spraying", "CropHealth", "Agronomy"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  categoryFilter === cat
                    ? "gp-btn-primary shadow-gp-glow"
                    : "gp-btn-secondary text-pine dark:text-white"
                }`}
              >
                {cat === "CropHealth" ? "Crop Health" : cat}
              </button>
            ))}
          </div>
        </div>

        {list.length === 0 ? (
          <div className="gp-card p-8 text-center text-sm text-[#606860] dark:text-[#9EAFA0] space-y-2">
            <BellRing className="h-8 w-8 text-emeraldgp mx-auto" />
            <div>No notifications in this category yet. Click &quot;Check My Fields Now&quot; to check your fields.</div>
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((n, idx) => {
              const isExpanded = expandedId === n.id;
              return (
                <div
                  key={n.id}
                  style={{ "--gp-idx": Math.min(idx, 8) } as React.CSSProperties}
                  className={`gp-card-interactive gp-stagger p-4 space-y-2 ${
                    !n.is_read
                      ? "border-l-4 border-l-emeraldgp ring-1 ring-emeraldgp/20"
                      : "opacity-80"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-bold uppercase tracking-wide text-emeraldgp dark:text-limegp">
                      {!n.is_read && (
                        <span className="h-2 w-2 rounded-full bg-amber-400 gp-badge-attention" aria-hidden="true" />
                      )}
                      {n.priority} · {n.category} {n.field_name ? `· ${n.field_name}` : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#606860] dark:text-[#9EAFA0] tabular-nums">{n.created_at.slice(0, 16).replace("T", " ")}</span>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(n.id)}
                          className="gp-btn-secondary border-emeraldgp/50 px-2.5 py-1.5 text-xs font-semibold text-emeraldgp dark:text-limegp min-h-[36px]"
                        >
                          <Check className="h-3.5 w-3.5" /> Mark Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : n.id)}
                        className="gp-btn-secondary px-2.5 py-1.5 text-xs min-h-[36px]"
                      >
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        {isExpanded ? "Hide Details" : "Details"}
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-sm">
                    {language === "ta" && n.title_ta ? n.title_ta : n.title_en}
                  </h3>
                  <p className="text-xs text-[#394239] dark:text-[#D5E0D6]">
                    {language === "ta" && n.message_ta ? n.message_ta : n.message_en}
                  </p>
                  {isExpanded && (
                    <div className="gp-modal-enter gp-gloss-inset p-3 text-xs space-y-1">
                      {n.action_needed && <div><strong>Action Needed:</strong> {n.action_needed}</div>}
                      {n.recommended_datetime && <div><strong>Recommended Time:</strong> {n.recommended_datetime}</div>}
                      {n.input_quantity && <div><strong>Input Quantity:</strong> {n.input_quantity}</div>}
                      {n.reason && <div><strong>Reason:</strong> {n.reason}</div>}
                      {n.source_data_timestamp && <div><strong>Telemetry Timestamp:</strong> {n.source_data_timestamp}</div>}
                      {!n.action_needed &&
                        !n.recommended_datetime &&
                        !n.input_quantity &&
                        !n.reason &&
                        !n.source_data_timestamp && (
                          <div className="text-[#606860] dark:text-[#9EAFA0]">
                            No extra telemetry details recorded for this notice.
                          </div>
                        )}
                    </div>
                  )}
                  {(n.source || n.confidence) && (
                    <div className="text-[11px] text-[#606860]">
                      Based on: {n.source || "GeoPulse Weather & Crop Guide"}
                      {n.confidence ? ` · ${n.confidence.replace(/\(\s*\d+(?:\.\d+)?%\s*\)/g, "").trim()}` : ""}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
};

export const SettingsPage: React.FC = () => {
  const { user, language, setLanguage, darkMode, toggleDarkMode, refreshProfile, logout, t } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [farmName, setFarmName] = useState(user?.farm_name || "");
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setFarmName(user.farm_name || "");
    }
  }, [user]);

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await apiClient.put("/api/v1/auth/me", {
        full_name: fullName.trim() || undefined,
        farm_name: farmName.trim() || undefined,
        preferred_language: language,
        theme_preference: darkMode ? "DARK" : "LIGHT",
      });
      await refreshProfile();
      setMsg("Profile preferences saved to backend.");
    } catch (err) {
      setErrMsg(extractApiError(err));
    }
  };

  const handleExport = async () => {
    setErrMsg(null);
    try {
      const res = await apiClient.get<GeoJsonFeatureCollection>("/api/v1/fields/geojson");
      if (!res.data.features || res.data.features.length === 0) {
        setMsg("No registered fields available to export yet.");
        return;
      }
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/geo+json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "geopulse-fields.geojson";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMsg(`Downloaded GeoJSON (${res.data.features.length} fields).`);
    } catch (err) {
      setErrMsg(extractApiError(err, "GeoJSON download failed."));
    }
  };

  return (
    <Layout fields={fieldsQuery.data || []}>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold">{t("Profile & Farm Settings", "சுயவிவரம் & அமைப்புகள்")}</h1>
          <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
            Manage your name, farm name, language (English or Tamil), display theme, and saved field map backup.
          </p>
        </div>

        {msg && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}
        {errMsg && <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">{errMsg}</div>}

        <form onSubmit={handleSaveProfile} className="gp-card gp-stagger p-6 space-y-4" style={{ "--gp-idx": 0 } as React.CSSProperties}>
          <div className="flex flex-wrap items-center gap-3 pb-3 border-b border-surfaceborder dark:border-[#2B3D2B]">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emeraldgp to-limegp text-white font-extrabold text-base flex items-center justify-center shadow-gp-glow ring-1 ring-white/25 shrink-0">
              {(user?.full_name || "F").trim().slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-base text-pine dark:text-white truncate">
                {user?.full_name || "Farmer"} · {user?.farm_name || "My Farm"}
              </div>
              <div className="text-xs text-[#606860] dark:text-[#9EAFA0] truncate">
                Account Email: <strong>{user?.email}</strong> · {(fieldsQuery.data || []).length} registered parcel(s)
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={user?.full_name}
              className="w-full rounded-xl border border-surfaceborder bg-white/80 px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Farm Name</label>
            <input
              type="text"
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              placeholder={user?.farm_name}
              className="w-full rounded-xl border border-surfaceborder bg-white/80 px-3 py-2.5 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
          </div>
          <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold">
            <button type="button" onClick={() => setLanguage(language === "en" ? "ta" : "en")} className="gp-btn-secondary px-3.5 py-2.5">
              Language: {language === "en" ? "English (Switch to Tamil)" : "தமிழ் (Switch to English)"}
            </button>
            <button type="button" onClick={toggleDarkMode} className="gp-btn-secondary px-3.5 py-2.5">
              Theme: {darkMode ? "Dark Mode" : "Light Mode"}
            </button>
          </div>
          <button type="submit" className="gp-btn-primary px-5 py-2.5 text-sm min-h-[42px]">
            Save Account Settings
          </button>
        </form>

        <div className="gp-card-interactive gp-stagger p-6 flex flex-wrap items-center justify-between gap-4" style={{ "--gp-idx": 1 } as React.CSSProperties}>
          <div>
            <h2 className="font-bold text-base">Download My Field Map</h2>
            <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">Save a copy of your registered fields and borders as a `.geojson` file.</p>
          </div>
          <button
            type="button"
            onClick={() => void handleExport()}
            className="gp-btn-primary px-4 py-2.5 text-xs min-h-[40px]"
          >
            <Download className="h-4 w-4" /> Download .geojson
          </button>
        </div>

        <div className="gp-card-interactive gp-stagger p-6 flex flex-wrap items-center justify-between gap-4" style={{ "--gp-idx": 2 } as React.CSSProperties}>
          <div>
            <h2 className="font-bold text-base">Farmer Helpline (Toll-Free)</h2>
            <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">Speak directly with an agricultural advisor daily from 6:00 AM to 10:00 PM.</p>
          </div>
          <a
            href="tel:18001801551"
            className="gp-btn-secondary border-emeraldgp/50 px-4 py-2.5 text-xs font-bold text-emeraldgp dark:text-limegp min-h-[40px]"
          >
            Call 1800-180-1551
          </a>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="gp-btn-secondary border-rose-300 px-5 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-50 hover:border-rose-400 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
        >
          Sign Out of GeoPulse Web
        </button>
      </div>
    </Layout>
  );
};
