# GeoPulse-Web

**Farmer-First Browser Client for Precision Agriculture (`React 19 + TypeScript + Vite + MapLibre GL`)**

[![CI](https://img.shields.io/badge/CI-Typecheck%20%2B%20Vitest%20%2B%20Build-2E7D32)](.github/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MapLibre](https://img.shields.io/badge/Maps-MapLibre%20GL%205.1-396CB9?logo=maplibre&logoColor=white)](https://maplibre.org/)

GeoPulse-Web turns satellite observations, numerical weather forecasts, FAO-56 water balance calculations, and ICAR/TNAU agronomy rules into clear daily actions for farmers across desktop and mobile (`320px+`) browsers. It connects directly to the shared **[GeoPulse FastAPI Backend](https://github.com/252514034sclas/GeoPulse)**.

[Quick Start](#installation--local-development) · [Architecture](#architecture) · [Screenshots](#screenshots) · [AI vs Deterministic Logic](#actual-ai-vs-deterministic-logic) · [Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md)

---

## Screenshots

Verified captures from the running React UI (`1280×800` desktop and `390×844` mobile) connected to the local FastAPI + PostgreSQL backend:

| Farmer-First Daily Advice (Desktop) | Mobile Field Check-In & Watering (390×844) |
|:---:|:---:|
| ![Desktop Farm Advice](docs/screenshots/advisory_desktop.png) | ![Mobile Farm Advice](docs/screenshots/advisory_mobile.png) |
| *Prioritized actions, quick check-ins, and plain evidence labels* | *Touch-friendly mobile view with fixed bottom navigation* |

---

## Architecture

```mermaid
flowchart LR
    Browser["Farmer Browser (320px+ Mobile & Desktop)"]
    subgraph Web ["GeoPulse-Web (React 19 · TypeScript · Vite)"]
        UI["Lazy Routes (Advice, Fields, Weather, Market)"]
        Map["MapLibre GL Polygon & Hybrid Map"]
        Charts["Recharts Greenness Trends"]
        Client["Axios + TanStack Query (VITE_API_BASE_URL)"]
    end
    API["Shared GeoPulse FastAPI Backend (252514034sclas/GeoPulse)"]

    Browser --> UI
    UI --> Map
    UI --> Charts
    UI --> Client
    Client -- "HTTPS JSON + JWT" --> API
```

---

## Actual AI vs. Deterministic Logic

GeoPulse-Web displays deterministic agricultural calculations and template-synthesized summaries computed by the shared backend—there is **no generative LLM chatbot** inventing crop dosages:

- **Deterministic Hydrology & Weather:** FAO-56 crop water use ($K_c \times ET_0$), paddy bund standing-water vs. pre-harvest drainage rules, NRCS effective rainfall, and Stull (2011) spray drift windows.
- **Land Suitability Gate:** Validates drawn polygons via `POST /api/v1/fields/validate-land` before saving farmland so built-up residential or commercial properties cannot receive crop recommendations.
- **Honest Data Provenance:** `InfoBadge` explicitly separates physical sensors (`MEASURED`), farmer check-ins (`From your field note`), forecasts, and calculated estimates—never displaying arbitrary `%` confidence scores.

---

## Prerequisites

- **Node.js 20+ LTS** (with `npm`)
- Shared **[GeoPulse FastAPI backend](https://github.com/252514034sclas/GeoPulse)** running locally for live API development (optional for running `npm test` offline Vitest specs).

---

## Installation & Local Development

```bash
git clone https://github.com/252514034sclas/GeoPulse-Web.git
cd GeoPulse-Web
npm ci          # Windows PowerShell: npm.cmd ci
cp .env.example .env   # Optional; leave VITE_API_BASE_URL= empty for Vite /api proxy
npm run dev     # Opens http://localhost:5173
```

---

## Testing & Production Build

```bash
npm run typecheck   # tsc --noEmit (0 errors)
npm test            # Vitest suite (17 specs in src/test/GeoPulseWeb.test.tsx)
npm run build       # Production static bundle in dist/
npm run preview     # Verify production dist/ bundle locally
```

---

## Backend Requirements & Production Deployment

- **Same-Origin Production (Recommended):** Build `dist/`, configure [nginx.conf](nginx.conf) (`upstream geopulse_backend`, SPA `try_files $uri $uri/ /index.html;`), terminate HTTPS/TLS, and leave `VITE_API_BASE_URL` unset.
- **Split-Origin Production:** Copy [env.production.example](env.production.example) to git-ignored `.env.production`, set `VITE_API_BASE_URL=https://api.your-domain.example`, and configure `CORS_ALLOWED_ORIGINS=https://app.your-domain.example` on FastAPI.

---

## Current Limitations

- Requires a running **[GeoPulse FastAPI](https://github.com/252514034sclas/GeoPulse)** instance for live login, field saving, and telemetry (not a standalone backend).
- Not yet hosted on a public HTTPS URL (deployment artifacts and Nginx template are included).
- Closed-tab Web Push notifications (VAPID/`pywebpush`) are not yet supported by the shared backend; foreground desktop alerts work while open.
- Some secondary screens still have partial Tamil translation coverage (`help wanted` in [Issues](https://github.com/252514034sclas/GeoPulse-Web/issues)).

---

## Community & Contributing

- Start in <2 minutes with [CONTRIBUTING.md](CONTRIBUTING.md) and browse [open issues](https://github.com/252514034sclas/GeoPulse-Web/issues) tagged `good first issue` or `help wanted`.
- Check [SUPPORT.md](SUPPORT.md), [ROADMAP.md](ROADMAP.md), [Code of Conduct](CODE_OF_CONDUCT.md), and [Security Policy](SECURITY.md).
- *(License status: pending explicit owner selection alongside the parent GeoPulse repository.)*
