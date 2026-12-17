import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Compass, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { apiClient, extractApiError, extractLandValidation } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Layout } from "../components/Layout";
import { QueryErrorCard } from "../components/InfoBadge";
import { LandValidationCard } from "../components/LandValidationCard";
import { FieldMapLibre } from "../components/FieldMapLibre";
import { CropArtBanner } from "../components/MotionPrimitives";
import type { FieldParcel, GeoJsonFeatureCollection, LandValidationResponse } from "../types/api";

export const FieldsPage: React.FC = () => {
  const { user, selectedFieldId, setSelectedFieldId, t } = useAuth();
  const qc = useQueryClient();

  const [drawingMode, setDrawingMode] = useState(false);
  const [drawnPoints, setDrawnPoints] = useState<Array<[number, number]>>([]);
  const [pendingDraft, setPendingDraft] = useState<Array<[number, number]> | null>(null);
  const [newName, setNewName] = useState("");
  const [newCrop, setNewCrop] = useState("Paddy (Rice)");
  const [newSoil, setNewSoil] = useState("Loam");
  const [newSowing, setNewSowing] = useState(new Date().toISOString().slice(0, 10));
  const [editingField, setEditingField] = useState<FieldParcel | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [manualLat, setManualLat] = useState("10.8155");
  const [manualLon, setManualLon] = useState("79.1645");
  const [probeLat, setProbeLat] = useState("10.8155");
  const [probeLon, setProbeLon] = useState("79.1645");
  const [spatialResult, setSpatialResult] = useState<string | null>(null);
  const [draftValidation, setDraftValidation] = useState<LandValidationResponse | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const draftStorageKey = user?.id ? `geopulse_field_draft_${user.id}` : "geopulse_field_draft_anon";

  useEffect(() => {
    try {
      if (typeof sessionStorage === "undefined") return;
      const raw = sessionStorage.getItem(draftStorageKey);
      if (!raw) {
        setPendingDraft(null);
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && drawnPoints.length === 0) {
        setPendingDraft(parsed);
      }
    } catch {
      setPendingDraft(null);
    }
  }, [draftStorageKey]);

  const persistDraft = (points: Array<[number, number]>) => {
    try {
      if (typeof sessionStorage === "undefined") return;
      if (points.length > 0) {
        sessionStorage.setItem(draftStorageKey, JSON.stringify(points));
      } else {
        sessionStorage.removeItem(draftStorageKey);
      }
    } catch {
      // ignore storage errors
    }
  };

  const clearSavedDraft = () => {
    setPendingDraft(null);
    persistDraft([]);
  };

  const fieldsQuery = useQuery({
    queryKey: ["fields"],
    queryFn: async () => (await apiClient.get<FieldParcel[]>("/api/v1/fields")).data,
  });

  const geoJsonQuery = useQuery({
    queryKey: ["fields-geojson"],
    queryFn: async () => (await apiClient.get<GeoJsonFeatureCollection>("/api/v1/fields/geojson")).data,
  });

  const validateDraftMutation = useMutation({
    mutationFn: async () => {
      if (drawnPoints.length < 3) throw new Error("Mark at least 3 corners on the map first.");
      const closed = [...drawnPoints, drawnPoints[0]];
      const wkt = `POLYGON((${closed.map(([lon, lat]) => `${lon} ${lat}`).join(", ")}))`;
      const res = await apiClient.post<LandValidationResponse>("/api/v1/fields/validate-land", {
        boundary_wkt: wkt,
      });
      return res.data;
    },
    onSuccess: (val) => {
      setDraftValidation(val);
      setErrorMsg(null);
    },
    onError: (err) => setErrorMsg(extractApiError(err, "Unable to verify this land boundary.")),
  });

  const revalidateFieldMutation = useMutation({
    mutationFn: async (fieldId: number) =>
      (await apiClient.post<LandValidationResponse>(`/api/v1/fields/${fieldId}/validate-land`)).data,
    onSuccess: (val) => {
      setDraftValidation(val);
      setFeedback(`Land check updated: ${val.title}`);
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setErrorMsg(extractApiError(err, "Unable to re-check this field.")),
  });

  const drawMutation = useMutation({
    mutationFn: async () => {
      if (drawnPoints.length < 3) throw new Error("Place at least 3 boundary corners on the map.");
      const closed = [...drawnPoints, drawnPoints[0]];
      const wkt = `POLYGON((${closed.map(([lon, lat]) => `${lon} ${lat}`).join(", ")}))`;

      const valRes = await apiClient.post<LandValidationResponse>("/api/v1/fields/validate-land", {
        boundary_wkt: wkt,
      });
      setDraftValidation(valRes.data);
      if (!valRes.data.is_agricultural_valid) {
        throw new Error(valRes.data.farmer_message);
      }

      const res = await apiClient.post<FieldParcel>("/api/v1/fields/draw", null, {
        params: {
          name: newName.trim(),
          crop_type: newCrop,
          boundary_wkt: wkt,
          sowing_date: newSowing,
          soil_type: newSoil,
        },
      });
      return res.data;
    },
    onSuccess: (created) => {
      setFeedback(`Verified farmland & registered '${created.name}' (${created.area_acres.toFixed(2)} acres).`);
      setErrorMsg(null);
      setDraftValidation(null);
      setDrawingMode(false);
      setDrawnPoints([]);
      clearSavedDraft();
      setNewName("");
      setSelectedFieldId(created.id);
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["fields-geojson"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      const val = extractLandValidation(err);
      if (val) setDraftValidation(val);
      setErrorMsg(extractApiError(err, "Unable to save drawn parcel."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (f: FieldParcel) =>
      (
        await apiClient.put<FieldParcel>(`/api/v1/fields/${f.id}`, {
          name: f.name,
          crop_type: f.crop_type,
          soil_type: f.soil_type,
          area_acres: f.area_acres,
          sowing_date: f.sowing_date || undefined,
          status: f.status,
        })
      ).data,
    onSuccess: (updated) => {
      setFeedback(`Updated '${updated.name}'.`);
      setEditingField(null);
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["fields-geojson"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setErrorMsg(extractApiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => (await apiClient.delete(`/api/v1/fields/${id}`)).data,
    onSuccess: (_data, deletedId) => {
      setFeedback("Parcel removed cleanly.");
      setConfirmDeleteId(null);
      if (selectedFieldId === deletedId) setSelectedFieldId(null);
      qc.invalidateQueries({ queryKey: ["fields"] });
      qc.invalidateQueries({ queryKey: ["fields-geojson"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => setErrorMsg(extractApiError(err)),
  });

  const spatialMutation = useMutation({
    mutationFn: async () =>
      (
        await apiClient.post<FieldParcel[]>("/api/v1/fields/spatial-query", null, {
          params: { lat: Number(probeLat), lon: Number(probeLon) },
        })
      ).data,
    onSuccess: (matches) => {
      setErrorMsg(null);
      if (matches.length === 0) {
        setSpatialResult(`Point (${probeLat}, ${probeLon}) is outside your registered parcel polygons.`);
      } else {
        setSpatialResult(
          `Point falls inside ${matches.length} parcel(s): ${matches.map((m) => m.name).join(", ")}.`
        );
        setSelectedFieldId(matches[0].id);
      }
    },
    onError: (err) => setErrorMsg(extractApiError(err, "Spatial coordinate lookup failed.")),
  });

  const applyManualParcelCorners = () => {
    const lat = Number(manualLat);
    const lon = Number(manualLon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setErrorMsg("Enter valid latitude and longitude values.");
      return;
    }
    const d = 0.0007;
    setDrawnPoints([
      [Number((lon - d).toFixed(6)), Number((lat - d).toFixed(6))],
      [Number((lon + d).toFixed(6)), Number((lat - d).toFixed(6))],
      [Number((lon + d).toFixed(6)), Number((lat + d).toFixed(6))],
      [Number((lon - d).toFixed(6)), Number((lat + d).toFixed(6))],
    ]);
    setErrorMsg(null);
    setFeedback("Placed 4 boundary corners (~2.5 ac plot) around GPS coordinates.");
  };

  const handleExportGeoJson = async () => {
    setErrorMsg(null);
    try {
      const res = await apiClient.get<GeoJsonFeatureCollection>("/api/v1/fields/geojson");
      const data = res.data;
      if (!data.features || data.features.length === 0) {
        setFeedback("No registered fields available to export yet.");
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/geo+json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "geopulse-fields.geojson";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setFeedback(`Exported ${data.features.length} parcel(s) to geopulse-fields.geojson.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, "GeoJSON export failed."));
    }
  };

  const fields = fieldsQuery.data || [];

  return (
    <Layout fields={fields}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">{t("My Fields", "என் வயல்கள்")}</h1>
            <p className="text-sm text-[#606860] dark:text-[#9EAFA0]">
              Mark your field border on the map, update crop or sowing dates, and download your saved field map.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setDrawingMode((prev) => !prev);
                setDrawnPoints([]);
                persistDraft([]);
              }}
              className="gp-btn-primary px-4 py-2.5 text-xs min-h-[42px]"
            >
              <Plus className="h-4 w-4" />
              {drawingMode ? t("Cancel Marking", "வரைவதை ரத்து செய்") : t("Add New Field", "புதிய வயல் சேர்க்க")}
            </button>
            <button
              type="button"
              onClick={() => void handleExportGeoJson()}
              className="gp-btn-secondary px-4 py-2.5 text-xs font-bold text-pine min-h-[42px] dark:text-white"
            >
              <Download className="h-4 w-4 text-emeraldgp dark:text-limegp" />
              {t("Download Field Map", "வயல் வரைபடம் பதிவிறக்கு")}
            </button>
          </div>
        </div>

        {pendingDraft && !drawingMode && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
            <span>
              {t(
                `Saved polygon corner draft found (${pendingDraft.length} points).`,
                `சேமிக்கப்பட்ட வயல் எல்லை வரைவு (${pendingDraft.length} புள்ளிகள்) உள்ளது.`
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawingMode(true);
                  setDrawnPoints(pendingDraft);
                  setPendingDraft(null);
                }}
                className="rounded-lg bg-emeraldgp px-3 py-1.5 font-bold text-white"
              >
                {t("Restore Draft", "வரைவை மீட்டெடு")}
              </button>
              <button
                type="button"
                onClick={clearSavedDraft}
                className="rounded-lg border border-amber-400 px-3 py-1.5 font-semibold"
              >
                {t("Discard", "நிராகரி")}
              </button>
            </div>
          </div>
        )}

        {feedback && <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">{feedback}</div>}
        {errorMsg && <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">{errorMsg}</div>}
        {fieldsQuery.isError && (
          <QueryErrorCard
            title="Unable to load registered fields"
            error={fieldsQuery.error}
            onRetry={() => void fieldsQuery.refetch()}
          />
        )}

        <FieldMapLibre
          fields={fields}
          geoJson={geoJsonQuery.data}
          selectedFieldId={selectedFieldId}
          drawingMode={drawingMode}
          drawnPoints={drawnPoints}
          onMapClickAddVertex={(lon, lat) => {
            setDraftValidation(null);
            setPendingDraft(null);
            setDrawnPoints((prev) => {
              const next: Array<[number, number]> = [...prev, [lon, lat]];
              persistDraft(next);
              return next;
            });
          }}
          onSelectField={(id) => setSelectedFieldId(id)}
        />

        {drawingMode && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              drawMutation.mutate();
            }}
            className="gp-card p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">
                {t(`Save Field Border (${drawnPoints.length} points placed)`, `வயல் எல்லையைச் சேமி (${drawnPoints.length} புள்ளிகள்)`)}
              </h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={drawnPoints.length === 0}
                  onClick={() =>
                    setDrawnPoints((prev) => {
                      const next = prev.slice(0, -1);
                      persistDraft(next);
                      return next;
                    })
                  }
                  className="text-xs font-semibold text-[#606860] hover:underline disabled:opacity-40"
                >
                  {t("Undo Point", "கடைசி புள்ளியை நீக்கு")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawnPoints([]);
                    clearSavedDraft();
                  }}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  {t("Clear All", "அனைத்தையும் அழி")}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Parcel Name (e.g. East Samba)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
              <select
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value)}
                className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
              >
                <option>Paddy (Rice)</option>
                <option>Corn (Maize)</option>
                <option>Cotton</option>
                <option>Sugarcane</option>
                <option>Groundnut</option>
                <option>Soybean</option>
                <option>Wheat</option>
              </select>
              <select
                value={newSoil}
                onChange={(e) => setNewSoil(e.target.value)}
                className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
              >
                <option>Loam</option>
                <option>Clay Loam</option>
                <option>Sandy Loam</option>
                <option>Black Cotton</option>
                <option>Red Loamy</option>
              </select>
              <input
                type="date"
                value={newSowing}
                onChange={(e) => setNewSowing(e.target.value)}
                className="w-full rounded-xl border border-surfaceborder px-3 py-2.5 text-sm min-h-[44px] dark:border-[#2B3D2B] dark:bg-[#101510]"
              />
            </div>
            <div className="space-y-2 rounded-xl bg-surfacebg p-3 text-xs dark:bg-[#101510]">
              <div className="font-semibold text-[#606860] dark:text-[#9EAFA0]">
                Or enter village/field coordinates directly:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  aria-label="Manual parcel center latitude"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  className="w-full rounded-lg border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#182218]"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  aria-label="Manual parcel center longitude"
                  value={manualLon}
                  onChange={(e) => setManualLon(e.target.value)}
                  className="w-full rounded-lg border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#182218]"
                />
                <button
                  type="button"
                  onClick={applyManualParcelCorners}
                  className="w-full rounded-lg border border-emeraldgp px-3 py-2 font-semibold text-emeraldgp min-h-[42px] hover:bg-mist"
                >
                  Create Plot at Location
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => validateDraftMutation.mutate()}
                disabled={validateDraftMutation.isPending || drawnPoints.length < 3}
                className="rounded-xl border border-emeraldgp px-4 py-2.5 text-sm font-bold text-emeraldgp hover:bg-mist disabled:opacity-50"
              >
                {validateDraftMutation.isPending ? "Checking Satellite & Maps..." : "Check Land Type First"}
              </button>
              <button
                type="submit"
                disabled={drawMutation.isPending || validateDraftMutation.isPending || drawnPoints.length < 3 || !newName.trim()}
                className="rounded-xl bg-emeraldgp px-5 py-2.5 text-sm font-bold text-white min-h-[42px] disabled:opacity-50"
              >
                {drawMutation.isPending ? "Verifying & Saving..." : "Calculate Size & Save Field"}
              </button>
            </div>
            {draftValidation && (
              <LandValidationCard
                validation={draftValidation}
                retrying={validateDraftMutation.isPending}
                onRetry={() => validateDraftMutation.mutate()}
                onClearBoundary={() => {
                  setDrawnPoints([]);
                  setDraftValidation(null);
                  setErrorMsg(null);
                }}
              />
            )}
          </form>
        )}

        {!drawingMode && draftValidation && (
          <LandValidationCard
            validation={draftValidation}
            retrying={validateDraftMutation.isPending}
            onClearBoundary={() => setDraftValidation(null)}
          />
        )}

        {/* Spatial Point-in-Polygon Verification */}
        <div className="gp-card p-4 space-y-2.5 md:space-y-0 md:flex md:items-center md:justify-between md:gap-3">
          <div className="flex items-start gap-2 text-xs min-w-0">
            <Compass className="h-4 w-4 text-emeraldgp shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Find Which Field Matches a Location:</span>
              {spatialResult && <span className="block sm:inline sm:ml-1.5 text-emerald-800 dark:text-limegp">{spatialResult}</span>}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 shrink-0">
            <input
              type="number"
              inputMode="decimal"
              step="0.0001"
              aria-label="Probe latitude"
              value={probeLat}
              onChange={(e) => setProbeLat(e.target.value)}
              className="w-full sm:w-28 rounded-xl border border-surfaceborder px-2.5 py-2 text-xs min-h-[40px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <input
              type="number"
              inputMode="decimal"
              step="0.0001"
              aria-label="Probe longitude"
              value={probeLon}
              onChange={(e) => setProbeLon(e.target.value)}
              className="w-full sm:w-28 rounded-xl border border-surfaceborder px-2.5 py-2 text-xs min-h-[40px] dark:border-[#2B3D2B] dark:bg-[#101510]"
            />
            <button
              type="button"
              onClick={() => spatialMutation.mutate()}
              disabled={spatialMutation.isPending}
              className="w-full rounded-xl border border-surfaceborder px-3 py-2 text-xs font-bold min-h-[40px] hover:bg-mist dark:border-[#2B3D2B]"
            >
              {spatialMutation.isPending ? "Checking..." : "Check Location"}
            </button>
          </div>
        </div>

        {/* Saved Fields Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {fields.map((field, idx) => (
            <div
              key={field.id}
              style={{ "--gp-idx": Math.min(idx, 6) } as React.CSSProperties}
              className={`gp-card-interactive gp-stagger p-5 space-y-3 overflow-hidden ${
                selectedFieldId === field.id
                  ? "ring-2 ring-emeraldgp shadow-gp-glow border-emeraldgp/60"
                  : ""
              }`}
            >
              <CropArtBanner
                cropType={field.crop_type}
                areaAcres={field.area_acres}
                selected={selectedFieldId === field.id}
              />
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedFieldId(field.id)}
                  className="text-left group"
                >
                  <h3 className="font-bold text-base text-pine dark:text-white group-hover:text-emeraldgp dark:group-hover:text-limegp transition-colors">
                    {field.name}
                  </h3>
                  <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                    {field.crop_type} · {field.soil_type || "Loam"} · {field.area_acres.toFixed(2)} ac
                  </p>
                </button>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      field.land_validation_status === "AGRICULTURAL"
                        ? "bg-mist text-emeraldgp border-emerald-200 dark:bg-emerald-950/60 dark:text-limegp dark:border-emerald-800"
                        : field.land_validation_status === "BUILT_UP" || field.land_validation_status === "MIXED"
                          ? "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
                          : "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800"
                    }`}
                  >
                    {field.land_validation_status === "AGRICULTURAL"
                      ? "Verified Farmland"
                      : field.land_validation_status || field.status}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
                Center: {field.latitude.toFixed(4)}, {field.longitude.toFixed(4)}
                {field.sowing_date ? ` · Sown: ${field.sowing_date}` : ""}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-surfaceborder dark:border-[#2B3D2B]">
                <button
                  type="button"
                  onClick={() => revalidateFieldMutation.mutate(field.id)}
                  disabled={revalidateFieldMutation.isPending}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emeraldgp hover:bg-mist dark:hover:bg-[#223022]"
                >
                  Verify Land
                </button>
                <button
                  type="button"
                  onClick={() => setEditingField(field)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold hover:bg-mist dark:hover:bg-[#223022]"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                {confirmDeleteId === field.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(field.id)}
                      disabled={deleteMutation.isPending}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-lg border border-surfaceborder px-2 py-1 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(field.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Edit Field Modal */}
        {editingField && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3 sm:p-4">
            <div className="gp-card gp-modal-enter w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-3 shadow-2xl">
              <h2 className="text-lg font-bold">Edit Field Parcel</h2>
              <label className="block text-xs font-semibold">
                Parcel Name
                <input
                  type="text"
                  value={editingField.name}
                  onChange={(e) => setEditingField({ ...editingField, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                />
              </label>
              <label className="block text-xs font-semibold">
                Crop Type
                <input
                  type="text"
                  value={editingField.crop_type}
                  onChange={(e) => setEditingField({ ...editingField, crop_type: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold">
                  Soil Type
                  <input
                    type="text"
                    value={editingField.soil_type || "Loam"}
                    onChange={(e) => setEditingField({ ...editingField, soil_type: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Area (acres)
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={editingField.area_acres}
                    onChange={(e) =>
                      setEditingField({ ...editingField, area_acres: Number(e.target.value) || 0 })
                    }
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm min-h-[42px] dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block text-xs font-semibold">
                  Sowing Date
                  <input
                    type="date"
                    value={(editingField.sowing_date || "").slice(0, 10)}
                    onChange={(e) => setEditingField({ ...editingField, sowing_date: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  Crop Status
                  <select
                    value={editingField.status}
                    onChange={(e) => setEditingField({ ...editingField, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-surfaceborder px-3 py-2 text-sm dark:border-[#2B3D2B] dark:bg-[#101510]"
                  >
                    <option value="Active">Active</option>
                    <option value="Preparing">Preparing</option>
                    <option value="Harvested">Harvested</option>
                    <option value="Fallow">Fallow</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingField(null)}
                  className="rounded-xl border border-surfaceborder px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => updateMutation.mutate(editingField)}
                  className="rounded-xl bg-emeraldgp px-4 py-2 text-xs font-bold text-white"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};
