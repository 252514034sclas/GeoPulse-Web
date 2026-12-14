import React from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, RefreshCw } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { LandValidationResponse } from "../types/api";

interface Props {
  validation: LandValidationResponse;
  onRetry?: () => void;
  onClearBoundary?: () => void;
  retrying?: boolean;
}

export const LandValidationCard: React.FC<Props> = ({
  validation,
  onRetry,
  onClearBoundary,
  retrying = false,
}) => {
  const { language } = useAuth();
  const isOk = validation.status === "AGRICULTURAL";
  const isBuilt = validation.status === "BUILT_UP";
  const isMixed = validation.status === "MIXED";

  const toneCls = isOk
    ? "border-emerald-300 bg-emerald-50/90 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-100"
    : isBuilt
      ? "border-rose-400 bg-rose-50 text-rose-950 dark:border-rose-700 dark:bg-rose-950/50 dark:text-rose-100"
      : isMixed
        ? "border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100"
        : "border-slate-300 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100";

  const rawMessage =
    language === "ta" && validation.farmer_message_ta
      ? validation.farmer_message_ta
      : validation.farmer_message;

  const message =
    validation.title && rawMessage.startsWith(validation.title)
      ? rawMessage.slice(validation.title.length).trimStart()
      : rawMessage;

  const actionText =
    language === "ta" && validation.recommended_action_ta
      ? validation.recommended_action_ta
      : validation.recommended_action;

  return (
    <div role="status" className={`gp-modal-enter rounded-2xl border-2 backdrop-blur-sm shadow-gp-card p-4 space-y-3 ${toneCls}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          {isOk ? (
            <CheckCircle2 className="h-5 w-5 text-emeraldgp shrink-0 mt-0.5" />
          ) : isBuilt || isMixed ? (
            <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-amber-300 shrink-0 mt-0.5" />
          ) : (
            <HelpCircle className="h-5 w-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-extrabold text-sm">{validation.title.replace(/^⚠️\s*/u, "")}</div>
            <div className="text-xs opacity-80">
              Result: {validation.status} · Reliability: {validation.confidence_level}
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs sm:text-sm whitespace-pre-line leading-relaxed">{message}</p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-xl bg-white/70 px-3 py-2 dark:bg-black/20">
          <div className="opacity-70">Cropland</div>
          <div className="font-bold">{validation.cropland_pct.toFixed(0)}%</div>
        </div>
        <div className="rounded-xl bg-white/70 px-3 py-2 dark:bg-black/20">
          <div className="opacity-70">Built-up Surface</div>
          <div className="font-bold">{validation.built_up_pct.toFixed(0)}%</div>
        </div>
        <div className="rounded-xl bg-white/70 px-3 py-2 dark:bg-black/20">
          <div className="opacity-70">Buildings Found</div>
          <div className="font-bold">
            {validation.building_count}
            {validation.minor_farm_structures_count > 0
              ? ` (${validation.minor_farm_structures_count} small shed)`
              : ""}
          </div>
        </div>
        <div className="rounded-xl bg-white/70 px-3 py-2 dark:bg-black/20">
          <div className="opacity-70">Greenness (NDVI)</div>
          <div className="font-bold">
            {validation.mean_ndvi !== null && validation.mean_ndvi !== undefined
              ? validation.mean_ndvi.toFixed(2)
              : "N/A"}
          </div>
        </div>
      </div>

      {validation.reasons.length > 0 && (
        <ul className="text-xs list-disc list-inside space-y-0.5 opacity-90">
          {validation.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      )}

      <div className="text-[11px] opacity-80 space-y-0.5">
        <div>
          <strong>Next step:</strong> {actionText}
        </div>
        {validation.data_sources_used.length > 0 && (
          <div>
            Checked: {validation.data_sources_used.map((s) => s.replace(/\s*\(S2[^)]*\)/g, "").trim()).join(" · ")}
            {validation.image_acquisition_date ? ` (${validation.image_acquisition_date})` : ""}
          </div>
        )}
        {validation.missing_or_unavailable_sources.length > 0 && (
          <div>Unavailable: {validation.missing_or_unavailable_sources.join(", ")}</div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {(validation.retry_recommended || onRetry) && onRetry && !isOk && (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 rounded-xl bg-pine px-3.5 py-2 text-xs font-bold text-white min-h-[38px] shadow-sm transition hover:bg-forest active:scale-[0.985]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Checking..." : "Retry Land Check"}
          </button>
        )}
        {onClearBoundary && !isOk && (
          <button
            type="button"
            onClick={onClearBoundary}
            className="rounded-xl border border-current bg-white/40 px-3.5 py-2 text-xs font-bold min-h-[38px] transition hover:bg-white/70 active:scale-[0.985]"
          >
            Clear &amp; Select Another Field
          </button>
        )}
      </div>
    </div>
  );
};
