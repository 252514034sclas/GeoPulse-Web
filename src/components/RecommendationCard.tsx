import React from "react";
import type { StructuredRecommendation } from "../types/api";
import { InfoBadge } from "./InfoBadge";

interface Props {
  title: string;
  fieldLabel?: string | null;
  urgent?: boolean;
  rec: StructuredRecommendation;
}

export const RecommendationCard: React.FC<Props> = ({
  title,
  fieldLabel,
  urgent = false,
  rec,
}) => {
  return (
    <div
      className={`gp-card p-5 space-y-3 ${
        urgent ? "border-l-4 border-l-amber-500" : ""
      }`}
      data-testid={`recommendation-${rec.domain}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-pine dark:text-white">{title}</h3>
          {fieldLabel && (
            <div className="text-xs text-[#606860] dark:text-[#9EAFA0]">
              Field: {fieldLabel}
            </div>
          )}
        </div>
        <InfoBadge
          informationType={rec.information_type}
          confidence={rec.confidence_level}
        />
      </div>

      <div className="rounded-xl bg-mist/60 px-3.5 py-2.5 dark:bg-[#223022]">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-[#606860] dark:text-[#9EAFA0]">
          What should I do?
        </div>
        <p className="text-sm font-bold text-pine dark:text-limegp mt-0.5">{rec.action}</p>
      </div>

      <p className="text-sm text-[#394239] dark:text-[#D5E0D6] leading-relaxed">
        {rec.farmer_message}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-surfacebg p-3.5 text-xs dark:bg-[#101510]">
        <div>
          <span className="font-semibold text-[#606860] dark:text-[#9EAFA0]">When to do it: </span>
          <span className="text-pine dark:text-white font-medium">{rec.timing}</span>
        </div>
        <div>
          <span className="font-semibold text-[#606860] dark:text-[#9EAFA0]">How much to use: </span>
          <span className="text-pine dark:text-white font-medium">
            {rec.estimated_quantity ?? "Needs field size or soil test first"}
          </span>
        </div>
        <div>
          <span className="font-semibold text-[#606860] dark:text-[#9EAFA0]">Why this helps: </span>
          <span className="text-pine dark:text-white">{rec.reason}</span>
        </div>
        <div>
          <span className="font-semibold text-[#606860] dark:text-[#9EAFA0]">Expected result: </span>
          <span className="text-pine dark:text-white">{rec.expected_benefit}</span>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        <strong>If delayed or risky conditions:</strong> {rec.risks_and_conditions}
      </div>

      {rec.minimum_info_needed.length > 0 && (
        <div className="text-xs text-sky-800 dark:text-sky-300">
          <strong>Improve accuracy by adding:</strong> {rec.minimum_info_needed.join(" · ")}
        </div>
      )}

      {(rec.sources_used.length > 0 || (rec.assumptions && rec.assumptions.length > 0)) && (
        <details className="rounded-xl border border-surfaceborder bg-surfacebg/70 px-3 py-2 text-[11px] text-[#606860] dark:border-[#2B3D2B] dark:bg-[#101510]/70 dark:text-[#9EAFA0]">
          <summary className="cursor-pointer font-semibold text-pine dark:text-[#D5E0D6]">
            How was this advice calculated?
          </summary>
          <div className="mt-1.5 space-y-1">
            {rec.sources_used.length > 0 && (
              <div>
                <strong>Sources:</strong> {rec.sources_used.join(", ")}
              </div>
            )}
            {rec.assumptions && rec.assumptions.length > 0 && (
              <div>
                <strong>Assumptions:</strong> {rec.assumptions.join(" · ")}
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
};
