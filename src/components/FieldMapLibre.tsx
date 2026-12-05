import React, { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Crosshair, Hand, LocateFixed, Minus, Plus } from "lucide-react";
import type { FieldParcel, GeoJsonFeatureCollection } from "../types/api";

interface FieldMapLibreProps {
  fields: FieldParcel[];
  geoJson?: GeoJsonFeatureCollection | null;
  selectedFieldId: number | null;
  drawingMode?: boolean;
  drawnPoints?: Array<[number, number]>; // [lon, lat]
  onMapClickAddVertex?: (lon: number, lat: number) => void;
  onSelectField?: (id: number) => void;
}

const ESRI_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© Esri World Imagery | © OpenStreetMap contributors",
    },
  },
  layers: [{ id: "esri-layer", type: "raster", source: "esri", minzoom: 0, maxzoom: 20 }],
};

const HYBRID_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© Esri World Imagery, Boundaries & Transportation",
    },
    "esri-roads": {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
    },
    "esri-labels": {
      type: "raster",
      tiles: [
        "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: "esri-layer", type: "raster", source: "esri", minzoom: 0, maxzoom: 20 },
    { id: "esri-roads-layer", type: "raster", source: "esri-roads", minzoom: 0, maxzoom: 20 },
    { id: "esri-labels-layer", type: "raster", source: "esri-labels", minzoom: 0, maxzoom: 20 },
  ],
};

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm-layer", type: "raster", source: "osm", minzoom: 0, maxzoom: 20 }],
};

type BasemapMode = "satellite" | "hybrid" | "osm";

function getBasemapStyle(mode: BasemapMode): maplibregl.StyleSpecification {
  if (mode === "hybrid") return HYBRID_STYLE;
  if (mode === "osm") return OSM_STYLE;
  return ESRI_STYLE;
}

export const FieldMapLibre: React.FC<FieldMapLibreProps> = ({
  fields,
  geoJson,
  selectedFieldId,
  drawingMode = false,
  drawnPoints = [],
  onMapClickAddVertex,
  onSelectField,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [basemap, setBasemap] = useState<BasemapMode>("satellite");
  const [mapError, setMapError] = useState<string | null>(null);
  const [tapToMarkEnabled, setTapToMarkEnabled] = useState<boolean>(true);

  const drawingRef = useRef(drawingMode && tapToMarkEnabled);
  const clickCbRef = useRef(onMapClickAddVertex);
  const selectCbRef = useRef(onSelectField);
  const latestGeoRef = useRef(geoJson);
  const latestDrawnRef = useRef(drawnPoints);
  const prevBasemapRef = useRef<BasemapMode>(basemap);
  drawingRef.current = drawingMode && tapToMarkEnabled;
  clickCbRef.current = onMapClickAddVertex;
  selectCbRef.current = onSelectField;
  latestGeoRef.current = geoJson;
  latestDrawnRef.current = drawnPoints;

  const activeField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;
  const centerLon = activeField?.longitude || 79.1645;
  const centerLat = activeField?.latitude || 10.8155;

  const syncMapLayers = (map: maplibregl.Map) => {
    try {
      if (!map.getStyle()) return;
    } catch {
      return;
    }

    const featureList = (latestGeoRef.current?.features || []).filter((f) => f.geometry !== null);
    const collectionData = {
      type: "FeatureCollection" as const,
      features: featureList,
    };

    const existingSource = map.getSource("gp-fields") as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(collectionData as unknown as Parameters<maplibregl.GeoJSONSource["setData"]>[0]);
    } else {
      map.addSource("gp-fields", {
        type: "geojson",
        data: collectionData as unknown as maplibregl.GeoJSONSourceSpecification["data"],
      });
      map.addLayer({
        id: "gp-fields-fill",
        type: "fill",
        source: "gp-fields",
        paint: { "fill-color": "#2E7D32", "fill-opacity": 0.35 },
      });
      map.addLayer({
        id: "gp-fields-line",
        type: "line",
        source: "gp-fields",
        paint: { "line-color": "#4CAF50", "line-width": 2.5 },
      });
      map.on("click", "gp-fields-fill", (ev) => {
        if (!drawingRef.current && ev.features?.[0]?.properties?.id && selectCbRef.current) {
          selectCbRef.current(Number(ev.features[0].properties.id));
        }
      });
    }

    const pts = latestDrawnRef.current;
    const drawFeatures: Array<{ type: "Feature"; properties: Record<string, unknown>; geometry: Record<string, unknown> }> = [];
    if (pts.length >= 2) {
      drawFeatures.push({
        type: "Feature",
        properties: {},
        geometry:
          pts.length >= 3
            ? { type: "Polygon", coordinates: [[...pts, pts[0]]] }
            : { type: "LineString", coordinates: pts },
      });
    }
    pts.forEach((pt, idx) => {
      drawFeatures.push({
        type: "Feature",
        properties: { idx },
        geometry: { type: "Point", coordinates: pt },
      });
    });

    const drawSource = map.getSource("gp-draw") as maplibregl.GeoJSONSource | undefined;
    const drawData = { type: "FeatureCollection" as const, features: drawFeatures };
    if (drawSource) {
      drawSource.setData(drawData as unknown as Parameters<maplibregl.GeoJSONSource["setData"]>[0]);
    } else {
      map.addSource("gp-draw", {
        type: "geojson",
        data: drawData as unknown as maplibregl.GeoJSONSourceSpecification["data"],
      });
      map.addLayer({
        id: "gp-draw-fill",
        type: "fill",
        source: "gp-draw",
        filter: ["==", "$type", "Polygon"],
        paint: { "fill-color": "#FFB300", "fill-opacity": 0.35 },
      });
      map.addLayer({
        id: "gp-draw-line",
        type: "line",
        source: "gp-draw",
        paint: { "line-color": "#FFB300", "line-width": 2.5 },
      });
      map.addLayer({
        id: "gp-draw-pts",
        type: "circle",
        source: "gp-draw",
        filter: ["==", "$type", "Point"],
        paint: { "circle-radius": 6, "circle-color": "#FFFFFF", "circle-stroke-width": 2, "circle-stroke-color": "#2E7D32" },
      });
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: getBasemapStyle(basemap),
        center: [centerLon, centerLat],
        zoom: activeField ? 15 : 7,
      });
      map.addControl(new maplibregl.NavigationControl(), "top-right");

      map.on("load", () => syncMapLayers(map));
      map.on("style.load", () => syncMapLayers(map));
      map.on("click", (e) => {
        if (drawingRef.current && clickCbRef.current) {
          clickCbRef.current(
            Number(e.lngLat.lng.toFixed(6)),
            Number(e.lngLat.lat.toFixed(6))
          );
        }
      });

      mapRef.current = map;
      return () => {
        map.remove();
        mapRef.current = null;
      };
    } catch {
      setMapError("Interactive WebGL map preview unavailable in this browser environment.");
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevBasemapRef.current === basemap) return;
    prevBasemapRef.current = basemap;
    map.setStyle(getBasemapStyle(basemap));
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeField && activeField.latitude !== 0 && activeField.longitude !== 0) {
      map.flyTo({ center: [activeField.longitude, activeField.latitude], zoom: 15 });
    }
  }, [activeField?.id]);

  // Render parcel GeoJSON + drawn polygon layers whenever data updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    syncMapLayers(map);
  }, [geoJson, drawnPoints, basemap]);

  const zoomIn = () => mapRef.current?.zoomIn({ duration: 200 });
  const zoomOut = () => mapRef.current?.zoomOut({ duration: 200 });
  const recenterMap = () => {
    mapRef.current?.flyTo({ center: [centerLon, centerLat], zoom: activeField ? 15 : 8, duration: 400 });
  };

  return (
    <div className="space-y-2">
      {/* Touch-Friendly Map Toolbar Outside Map Canvas (never covers map area on small phones) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBasemap("satellite")}
            className={`rounded-xl px-3 py-2 text-xs font-bold min-h-[40px] border ${
              basemap === "satellite"
                ? "bg-emeraldgp text-white border-emeraldgp"
                : "bg-white text-pine border-surfaceborder dark:bg-[#182218] dark:text-white dark:border-[#2B3D2B]"
            }`}
          >
            Satellite View
          </button>
          <button
            type="button"
            onClick={() => setBasemap("hybrid")}
            className={`rounded-xl px-3 py-2 text-xs font-bold min-h-[40px] border ${
              basemap === "hybrid"
                ? "bg-emeraldgp text-white border-emeraldgp"
                : "bg-white text-pine border-surfaceborder dark:bg-[#182218] dark:text-white dark:border-[#2B3D2B]"
            }`}
          >
            Hybrid
          </button>
          <button
            type="button"
            onClick={() => setBasemap("osm")}
            className={`rounded-xl px-3 py-2 text-xs font-bold min-h-[40px] border ${
              basemap === "osm"
                ? "bg-emeraldgp text-white border-emeraldgp"
                : "bg-white text-pine border-surfaceborder dark:bg-[#182218] dark:text-white dark:border-[#2B3D2B]"
            }`}
          >
            Road Map
          </button>
          {drawingMode && (
            <button
              type="button"
              onClick={() => setTapToMarkEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold min-h-[40px] border ${
                tapToMarkEnabled
                  ? "bg-amber-500 text-pine border-amber-500"
                  : "bg-white text-pine border-emeraldgp dark:bg-[#182218] dark:text-white"
              }`}
            >
              {tapToMarkEnabled ? <Crosshair className="h-3.5 w-3.5" /> : <Hand className="h-3.5 w-3.5" />}
              {tapToMarkEnabled
                ? `Marking Corners (${drawnPoints.length})`
                : "Pan & Zoom Only"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={zoomIn}
            className="rounded-xl border border-surfaceborder bg-white p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center dark:border-[#2B3D2B] dark:bg-[#182218]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={zoomOut}
            className="rounded-xl border border-surfaceborder bg-white p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center dark:border-[#2B3D2B] dark:bg-[#182218]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Recenter map on field"
            onClick={recenterMap}
            className="rounded-xl border border-surfaceborder bg-white px-2.5 py-2 min-h-[40px] inline-flex items-center gap-1 text-xs font-semibold dark:border-[#2B3D2B] dark:bg-[#182218]"
          >
            <LocateFixed className="h-4 w-4 text-emeraldgp" />
            <span className="hidden sm:inline">Center</span>
          </button>
        </div>
      </div>

      {drawingMode && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-100">
          {tapToMarkEnabled
            ? "Tap corners around your field to draw its border. Switch to 'Pan & Zoom Only' anytime to move or zoom without adding extra points."
            : "Pan & Zoom mode active: drag or pinch safely to position the map, then tap 'Pan & Zoom Only' to switch back to marking corners."}
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden border border-surfaceborder dark:border-[#2B3D2B] bg-forest">
        {mapError ? (
          <div className="h-[300px] sm:h-[390px] lg:h-[460px] flex flex-col items-center justify-center p-6 text-center text-white text-sm">
            <p className="font-semibold">{mapError}</p>
            <p className="text-xs text-[#9EAFA0] mt-1">
              Center GPS: {centerLat.toFixed(4)}, {centerLon.toFixed(4)}
            </p>
          </div>
        ) : (
          <div
            ref={containerRef}
            aria-label="Interactive field satellite map"
            className="h-[300px] sm:h-[390px] lg:h-[460px] w-full"
          />
        )}
      </div>
    </div>
  );
};
