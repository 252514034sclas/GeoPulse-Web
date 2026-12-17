# GeoPulse-Web

**Farmer-First Browser Client for Precision Agriculture (`React 19 + TypeScript + Vite + MapLibre GL`)**

[![Web Quality CI](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/ci.yml/badge.svg)](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/ci.yml)
[![Selenium E2E](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/selenium-e2e.yml/badge.svg)](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/selenium-e2e.yml)
[![Security & CodeQL + ZAP](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/security-scan.yml/badge.svg)](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/security-scan.yml)
[![Dependency Scan](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/dependency-scan.yml/badge.svg)](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/dependency-scan.yml)
[![k6 Web Load](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/k6-load-test.yml/badge.svg)](https://github.com/252514034sclas/GeoPulse-Web/actions/workflows/k6-load-test.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MapLibre](https://img.shields.io/badge/Maps-MapLibre%20GL%205.1-396CB9?logo=maplibre&logoColor=white)](https://maplibre.org/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)

GeoPulse-Web translates satellite observations, real-data ML v2 predictions, numerical weather forecasts, FAO-56 water-balance models, and ICAR/TNAU agronomy guidance into clear daily farmer actions across desktop and mobile (`320px+`) browsers in English and Tamil (`EN` / `தமிழ்`). It connects cleanly to the shared **[GeoPulse FastAPI Backend](https://github.com/252514034sclas/GeoPulse)**.

[Quick Start](#installation--local-development) · [Architecture](#architecture) · [Screenshots](#screenshots) · [Hybrid ML & Honesty](#hybrid-ml--scientific-honesty) · [Testing & CI](#testing-selenium-security--load-verification) · [Deployment](#backend-requirements--production-deployment)

---

## Screenshots

Verified captures from the running React UI (`1280×800` desktop and `390×844` mobile) connected to the shared GeoPulse FastAPI backend:

| Farmer-First Daily Advice (Desktop) | Mobile Field Check-In & Watering (390×844) |
|:---:|:---:|
| ![Desktop Farm Advice](docs/screenshots/advisory_desktop.png) | ![Mobile Farm Advice](docs/screenshots/advisory_mobile.png) |
| *Prioritized actions, quick check-ins, and plain evidence labels* | *Touch-friendly mobile view with fixed bottom navigation* |

---

## Architecture

```mermaid
flowchart LR
    Browser["Farmer Browser (320px+ Mobile & Desktop · EN / தமிழ்)"]
    subgraph Web ["GeoPulse-Web (React 19 · TypeScript · Vite)"]
        UI["12 Routes (Auth, Dashboard, Fields, Advice, Water, Satellite, Weather, Market, Alerts, Settings)"]
        Map["MapLibre GL Polygon Tracer + LandValidationCard"]
        Charts["Recharts Greenness & Expense Trends"]
        Client["Axios + TanStack Query (/api Proxy or VITE_API_BASE_URL)"]
    end
    API["Shared GeoPulse FastAPI Backend (252514034sclas/GeoPulse · Port 8000)"]

    Browser --> UI
    UI --> Map
    UI --> Charts
    UI --> Client
    Client -- "HTTPS JSON + Bearer JWT" --> API
```

---

## Hybrid ML & Scientific Honesty

GeoPulse-Web uses **no generative LLM chatbot** to fabricate agronomic advice. All recommendations originate from the shared GeoPulse backend's **Real-Data ML v2 + Scientific Fallback Matrix**:

- **Approved ML + Scientific Guardrails:** Displays calibrated crop suitability, district-scale yield intervals (`lightgbm` + conformal bounds), ERA5-Land reanalysis soil moisture forecasts, weather stress alerts, FAO-56 watering volumes (`1 mm/ha = 10,000 Litres`), STCR fertilizer bag calculations, and safe chemical spray timing (`wind <= 15 km/h` safety checks).
- **Zero-Empty-Intelligence & Provenance UI:** `InfoBadge` and `RecommendationCard` distinguish measured sensor data, historical satellite pass dates, reanalysis models, historical market bulletins (`WFP` / `TN Cotton` / `AGMARKNET`), and scientific formulas transparently—never showing blank dead-end cards or misleading confidence scores.
- **Land Suitability Gate:** Validates drawn boundaries via `LandValidationCard` (`POST /api/v1/fields/validate-land`) using ESA WorldCover `10m`, OpenStreetMap building footprints, and Sentinel-2 indices before parcel registration.

---

## Prerequisites

- **Node.js 22+ LTS** (Node `20+` supported; `npm`)
- Shared **[GeoPulse FastAPI backend](https://github.com/252514034sclas/GeoPulse)** (`feature/latest-project-updates` branch for full ML v2 + QA parity) running on port `8000` (optional for offline `npm test` Vitest checks).

---

## Installation & Local Development

```bash
git clone https://github.com/252514034sclas/GeoPulse-Web.git
cd GeoPulse-Web
npm ci                 # Windows PowerShell: npm.cmd ci
cp .env.example .env   # Leave VITE_API_BASE_URL= unset to use local Vite /api proxy
npm run dev            # Opens http://127.0.0.1:5173
```

---

## Testing, Selenium, Security & Load Verification

All `5` GitHub Actions workflows (`ci.yml`, `selenium-e2e.yml`, `security-scan.yml`, `dependency-scan.yml`, `k6-load-test.yml`) run cleanly and pass on `main`:

```bash
# TypeScript, Unit Tests (20 specs), & Production Build
npm run typecheck   # tsc --noEmit (0 errors)
npm test            # Vitest suite (20 passed in src/test/GeoPulseWeb.test.tsx)
npm run build       # Production static bundle in dist/
npm run preview     # Verify production dist/ bundle on http://127.0.0.1:4173

# Dependency Vulnerability Check
npm audit --omit=dev   # 0 vulnerabilities across production packages
```

- **Chrome Selenium E2E (`web/qa/selenium/test_web_e2e.py`):** Tests authentication, redirects, parcel creation, land validation, all `8` authenticated routes (`1440×900` desktop & `390×844` mobile), `EN` ↔ `தமிழ்` toggle, dark theme, offline state, and enforces `0` `SEVERE` browser console errors (`5 / 5` passed).
- **Security Scanning (`security-scan.yml`):** GitHub **CodeQL (`javascript-typescript`)**, DOM XSS sink/static checks (`0` unsafe sinks), and **OWASP ZAP Baseline Web Scan** against staged Vite preview.
- **k6 Web Performance (`web/qa/k6/web_load_test.js`):** Verified `741` requests across `6` VUs with `0.00%` failures (`p95 = 6.87 ms`).

---

## Backend Requirements & Production Deployment

- **Same-Origin Production (Recommended):** Build `dist/`, configure [nginx.conf](nginx.conf) (`upstream geopulse_backend`, SPA `try_files $uri $uri/ /index.html;`), terminate HTTPS/TLS, and leave `VITE_API_BASE_URL` unset.
- **Split-Origin Production:** Copy [env.production.example](env.production.example) to gitignored `.env.production`, set `VITE_API_BASE_URL=https://api.your-domain.example`, and set `CORS_ALLOWED_ORIGINS=https://app.your-domain.example` on FastAPI.

---

## Current Limitations

- Requires the shared **[GeoPulse FastAPI](https://github.com/252514034sclas/GeoPulse)** backend for live login, parcel persistence, satellite/weather telemetry, and ML advisories.
- Not yet hosted on a public HTTPS endpoint (production Docker/Nginx templates are provided).
- Closed-tab Web Push notifications (`VAPID`/`pywebpush`) are not yet supported; foreground in-app notification evaluation and alert center syncing are active.

---

## Community & Contributing

- Start with [CONTRIBUTING.md](CONTRIBUTING.md) and review [open issues](https://github.com/252514034sclas/GeoPulse-Web/issues).
- See [SUPPORT.md](SUPPORT.md), [ROADMAP.md](ROADMAP.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md).

---

## License & Attribution

GeoPulse-Web is licensed under the **[Apache License, Version 2.0](LICENSE)** (`Apache-2.0`).

- **Custom Attribution (`NOTICE`):** Per **Section 4(d)** of the Apache License 2.0, any redistribution or derivative work must preserve the attribution notice in **[NOTICE](NOTICE)**, crediting **Nithish T** ([LinkedIn](https://www.linkedin.com/in/nithish101) · [GitHub](https://github.com/252514034sclas)) and the GeoPulse repositories, alongside `MapLibre GL` (`BSD-3-Clause`), `OpenStreetMap` (`ODbL`), `Open-Meteo` (`CC BY 4.0`), and `ESA WorldCover` (`CC BY 4.0`) attributions.
