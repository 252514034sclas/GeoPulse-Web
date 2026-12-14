import React, { useEffect, useState } from "react";
import {
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Sun,
  Wind,
} from "lucide-react";

/**
 * Safely checks whether the user prefers reduced motion without crashing in SSR/JSDOM.
 */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (ev: MediaQueryListEvent) => setReduced(ev.matches);
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }
    return undefined;
  }, []);

  return reduced;
}

interface AnimatedNumberProps {
  value: number | null | undefined;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  useGrouping?: boolean;
  className?: string;
}

/**
 * Smoothly animates displayed metrics on first mount/update with tabular figures,
 * while rendering the exact target value immediately if reduced motion is enabled.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  useGrouping = false,
  className = "",
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const safeTarget = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const [shown, setShown] = useState<number>(safeTarget);

  useEffect(() => {
    if (reducedMotion || typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      setShown(safeTarget);
      return;
    }
    let rafId = 0;
    const durationMs = 460;
    const startVal = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(startVal + (safeTarget - startVal) * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeTarget, reducedMotion]);

  const formatted = useGrouping
    ? Math.round(shown).toLocaleString()
    : shown.toFixed(decimals);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface WeatherIconProps {
  rainMm?: number;
  windKmh?: number;
  tempC?: number;
  className?: string;
}

/**
 * Renders a contextual weather icon with restrained atmospheric animation.
 */
export const ContextualWeatherIcon: React.FC<WeatherIconProps> = ({
  rainMm = 0,
  windKmh = 0,
  tempC = 28,
  className = "h-5 w-5",
}) => {
  if (rainMm >= 15) {
    return <CloudLightning className={`${className} text-sky-500 gp-weather-float`} />;
  }
  if (rainMm >= 1.5) {
    return <CloudRain className={`${className} text-sky-500 gp-weather-float`} />;
  }
  if (windKmh >= 18) {
    return <Wind className={`${className} text-amber-500 gp-weather-float`} />;
  }
  if (tempC >= 31) {
    return <Sun className={`${className} text-amber-500 gp-weather-float`} />;
  }
  if (rainMm > 0) {
    return <Cloud className={`${className} text-sky-400 gp-weather-float`} />;
  }
  return <CloudSun className={`${className} text-amber-500 gp-weather-float`} />;
};

interface CropTheme {
  gradient: string;
  accent: string;
  tag: string;
}

function resolveCropTheme(cropType: string): CropTheme {
  const c = (cropType || "").toLowerCase();
  if (c.includes("paddy") || c.includes("rice")) {
    return {
      gradient: "from-emerald-900 via-emerald-700 to-lime-700",
      accent: "text-emerald-100",
      tag: "Wetland Paddy",
    };
  }
  if (c.includes("cotton")) {
    return {
      gradient: "from-slate-800 via-emerald-900 to-teal-700",
      accent: "text-teal-100",
      tag: "Fiber Crop",
    };
  }
  if (c.includes("corn") || c.includes("maize") || c.includes("wheat")) {
    return {
      gradient: "from-amber-800 via-emerald-800 to-lime-700",
      accent: "text-amber-100",
      tag: "Cereal Grain",
    };
  }
  if (c.includes("sugar")) {
    return {
      gradient: "from-green-950 via-emerald-800 to-green-600",
      accent: "text-lime-100",
      tag: "Perennial Cane",
    };
  }
  return {
    gradient: "from-forest via-emeraldgp to-teal-700",
    accent: "text-mist",
    tag: "Cultivated Plot",
  };
}

interface CropArtBannerProps {
  cropType: string;
  areaAcres: number;
  selected?: boolean;
}

/**
 * Glossy botanical visual header for field cards using crisp inline SVG patterns
 * so cards feel rich and responsive offline without external broken stock photos.
 */
export const CropArtBanner: React.FC<CropArtBannerProps> = ({
  cropType,
  areaAcres,
  selected = false,
}) => {
  const theme = resolveCropTheme(cropType);
  return (
    <div
      className={`relative h-20 -mx-5 -mt-5 mb-3 px-4 py-3 overflow-hidden rounded-t-2xl bg-gradient-to-br ${theme.gradient} text-white`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 240 80"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        preserveAspectRatio="none"
      >
        <path
          d="M0 62 Q 55 34, 120 56 T 240 42 L 240 80 L 0 80 Z"
          fill="rgba(255,255,255,0.22)"
        />
        <path
          d="M0 72 Q 70 46, 150 66 T 240 58 L 240 80 L 0 80 Z"
          fill="rgba(255,255,255,0.16)"
        />
        <circle cx="205" cy="18" r="14" fill="rgba(255,255,255,0.18)" />
      </svg>
      <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center rounded-full bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-0.5 font-semibold tracking-wide">
          {theme.tag}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/25 backdrop-blur-sm px-2.5 py-0.5 font-bold tabular-nums">
          {selected && <span className="h-1.5 w-1.5 rounded-full bg-lime-300" />}
          {areaAcres.toFixed(2)} ac
        </span>
      </div>
      <div className={`relative z-10 mt-1.5 text-[11px] font-medium ${theme.accent} truncate`}>
        {cropType}
      </div>
    </div>
  );
};

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-5" aria-label="Loading farm summary">
    <div className="h-32 rounded-2xl gp-shimmer" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-32 rounded-2xl gp-shimmer" />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="h-52 rounded-2xl gp-shimmer" />
      <div className="h-52 rounded-2xl gp-shimmer" />
    </div>
  </div>
);
