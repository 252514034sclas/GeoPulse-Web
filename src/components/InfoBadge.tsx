import React from "react";

const BADGE_CONFIG: Record<string, { label: string; cls: string }> = {
  MEASURED: {
    label: "Measured",
    cls: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700",
  },
  MEASURED_FROM_DOWNLOADED_PIXELS: {
    label: "Measured from satellite",
    cls: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-700",
  },
  OBSERVED: {
    label: "Observed",
    cls: "bg-green-100 text-green-900 border-green-300 dark:bg-green-950 dark:text-green-200 dark:border-green-700",
  },
  METADATA_ONLY: {
    label: "Recent satellite pass",
    cls: "bg-green-100 text-green-900 border-green-300 dark:bg-green-950 dark:text-green-200 dark:border-green-700",
  },
  PROVIDER_FORECAST: {
    label: "Weather forecast",
    cls: "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950 dark:text-sky-200 dark:border-sky-700",
  },
  MODEL_ESTIMATED: {
    label: "Calculated estimate",
    cls: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700",
  },
  AI_INFERRED: {
    label: "Farm guide estimate",
    cls: "bg-teal-100 text-teal-900 border-teal-300 dark:bg-teal-950 dark:text-teal-200 dark:border-teal-700",
  },
  HISTORICAL: {
    label: "Past seasonal record",
    cls: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700",
  },
  USER_REPORTED: {
    label: "From your field note",
    cls: "bg-indigo-100 text-indigo-900 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-200 dark:border-indigo-700",
  },
  RULE_BASED_SCREENING: {
    label: "Weather & stage screening",
    cls: "bg-purple-100 text-purple-900 border-purple-300 dark:bg-purple-950 dark:text-purple-200 dark:border-purple-700",
  },
  CANOPY_SCREENING_FALLBACK: {
    label: "Canopy screening estimate",
    cls: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700",
  },
  HISTORICAL_ARCHIVE: {
    label: "Verified historical archive",
    cls: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700",
  },
  UNKNOWN: {
    label: "Not available yet",
    cls: "bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-200 dark:border-rose-700",
  },
  UNAVAILABLE: {
    label: "Seasonal / regional baseline",
    cls: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-700",
  },
};

function formatConfidenceLabel(confidence: string, typeKey: string): string {
  // Never expose arbitrary percentages like "(70%)" on farmer-facing interfaces
  const cleaned = confidence
    .replace(/\(\s*\d+(?:\.\d+)?%\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  const upper = cleaned.toUpperCase();
  if (upper === "HIGH") {
    return typeKey === "MEASURED"
      ? "Confirmed by your field reading"
      : "Strong local & weather evidence";
  }
  if (upper === "MODERATE") {
    return "Based on weather & soil type";
  }
  if (upper === "LOW" || upper === "VERY_LOW") {
    return "Early guide — check your field first";
  }
  return cleaned
    .replace(/\bHIGH\b/g, "High")
    .replace(/\bMODERATE\b/g, "Moderate")
    .replace(/\bLOW\b/g, "Low")
    .replace(/\bVERY_LOW\b/g, "Limited data");
}

interface InfoBadgeProps {
  informationType?: string | null;
  confidence?: string | null;
  timestamp?: string | null;
}

export const InfoBadge: React.FC<InfoBadgeProps> = ({
  informationType,
  confidence,
  timestamp,
}) => {
  const typeKey = (informationType || "MODEL_ESTIMATED").toUpperCase();
  const entry = BADGE_CONFIG[typeKey] || BADGE_CONFIG.MODEL_ESTIMATED;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] ${entry.cls}`}>
        {entry.label}
      </span>
      {confidence && (
        <span className="inline-flex items-center rounded-full border border-surfaceborder bg-white/75 px-2.5 py-0.5 font-medium text-[#556356] backdrop-blur-sm dark:border-[#2B3D2B] dark:bg-[#1E2E20]/80 dark:text-[#9EAFA0]">
          {formatConfidenceLabel(confidence, typeKey)}
        </span>
      )}
      {timestamp && (
        <span className="text-[#606860] dark:text-[#9EAFA0]">
          Updated: {timestamp.slice(0, 16).replace("T", " ")}
        </span>
      )}
    </div>
  );
};

export function hoursSinceTimestamp(timestamp?: string | null): number | null {
  if (!timestamp) return null;
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, (Date.now() - parsed) / 3_600_000);
}

interface StaleNoticeProps {
  isCached?: boolean;
  timestamp?: string | null;
  maxAgeHours?: number;
  label?: string;
  actionHint?: string;
}

export const StaleNotice: React.FC<StaleNoticeProps> = ({
  isCached = false,
  timestamp,
  maxAgeHours = 24,
  label = "Older update",
  actionHint = "Check your field directly before spraying or watering.",
}) => {
  const ageHours = hoursSinceTimestamp(timestamp);
  const isStaleByAge = ageHours !== null && ageHours > maxAgeHours;
  if (!isCached && !isStaleByAge) return null;

  const ageText =
    ageHours !== null
      ? ageHours >= 48
        ? `${Math.round(ageHours / 24)} days old`
        : `${Math.round(ageHours)} hours old`
      : "saved copy";

  return (
    <div
      role="status"
      className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200"
    >
      <strong>Older information:</strong> {label} ({ageText}). {actionHint}
    </div>
  );
};

interface QueryErrorCardProps {
  title: string;
  error: unknown;
  onRetry: () => void;
}

export const QueryErrorCard: React.FC<QueryErrorCardProps> = ({
  title,
  error,
  onRetry,
}) => {
  const message =
    error instanceof Error && error.message
      ? error.message
      : "Could not load the latest update right now. Check your network and try again.";
  return (
    <div role="alert" className="gp-card gp-modal-enter p-5 space-y-2.5 border-l-4 border-l-rose-500">
      <div className="font-bold text-sm text-rose-700 dark:text-rose-300">{title}</div>
      <p className="text-xs text-[#606860] dark:text-[#9EAFA0]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="gp-btn-primary px-4 py-2 text-xs min-h-[40px]"
      >
        Try Again
      </button>
    </div>
  );
};
