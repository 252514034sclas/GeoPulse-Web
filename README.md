# GeoPulse-Web

Farmer-first precision agriculture web client built with **React 19, TypeScript, Vite, Tailwind CSS, MapLibre GL, and Recharts**, connecting to the shared **[GeoPulse FastAPI Backend](https://github.com/252514034sclas/GeoPulse)**.

---

## Key Capabilities

- **Farmer Decision Dashboard & Daily Advice (`/dashboard`, `/advisory`):** Prioritized field tasks, one-tap physical field check-ins, paddy standing-water vs. upland irrigation schedules, stage-wise fertilizer care, IPM-first pest guidance, seed variety selection criteria, and an optional *"How was this advice calculated?"* explainer.
- **Interactive Parcel Mapping & Land Suitability Validation (`/fields`):** Draw field polygons over Street, Satellite, or Hybrid basemaps, verify parcel geometry and land suitability (`AGRICULTURAL` / `BUILT_UP` / `MIXED` / `UNCERTAIN`) via `POST /api/v1/fields/validate-land`, and download valid GeoJSON.
- **Weather, Soil Water & Market Outlooks (`/weather`, `/irrigation`, `/satellite`, `/nutrition-market`):** Forecast spray windows, FAO-56 water balance with paddy/upland checks, Soil Health Card adjustments, and honest saved vs. live market guidance.
- **Responsive Mobile-First UX:** Fixed bottom quick navigation for `320px+` phones and full sidebar navigation for tablets/desktops, with English & Tamil language switching and Light/Dark theme support.

---

## Prerequisites

- **Node.js 20+ LTS** (with `npm`)
- Running shared **[GeoPulse FastAPI backend](https://github.com/252514034sclas/GeoPulse)** (local dev on port `8000`, or HTTPS production API behind reverse proxy)

---

## Installation & Local Development

1. Clone this repository:
   ```bash
   git clone https://github.com/252514034sclas/GeoPulse-Web.git
   cd GeoPulse-Web
   ```
2. Install exact dependencies from `package-lock.json`:
   ```bash
   npm ci
   # Windows PowerShell (if npm.ps1 execution policy is restricted):
   npm.cmd ci
   ```
3. Optional local environment file (never commit `.env`):
   ```bash
   cp .env.example .env    # Windows: copy .env.example .env
   ```
   Leave `VITE_API_BASE_URL=` empty when using `vite.config.ts` dev proxy (`/api` and `/health` forward to `http://127.0.0.1:8000`), or point `VITE_API_BASE_URL` to your backend origin.
4. Start the local backend (from the main `GeoPulse/backend` repository) and launch Vite:
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173).

---

## Type Checking, Tests & Production Build

```bash
npm run typecheck   # tsc --noEmit
npm test            # Vitest suite (GeoPulseWeb.test.tsx)
npm run build       # Typecheck + optimized bundle in dist/ (lazy routes, MapLibre & Recharts split chunks)
npm run preview     # Preview built dist/ bundle locally
```

---

## Backend Requirements & Production Deployment

- **Repository Boundary:** This repository holds only the frontend client. Deploy the shared FastAPI API + PostgreSQL 18 database from [https://github.com/252514034sclas/GeoPulse](https://github.com/252514034sclas/GeoPulse).
- **Same-Origin Production (Recommended):** Build static assets (`npm run build`), serve `dist/` via [nginx.conf](nginx.conf) (which includes `try_files $uri $uri/ /index.html;` for SPA routes), and reverse-proxy `/api/` and `/health` to your FastAPI upstream over HTTPS. Leave `VITE_API_BASE_URL` empty so API calls use relative `/api/*` paths.
- **Split-Origin Production:** Copy [env.production.example](env.production.example) to `.env.production` (git-ignored), set `VITE_API_BASE_URL=https://api.your-domain.example` before running `npm run build`, and configure `CORS_ALLOWED_ORIGINS=https://app.your-domain.example` on the FastAPI backend (never `*`).
- **Environment Security:** Never place database URLs, `SECRET_KEY`, API secrets, or Firebase service-account JSON inside `VITE_*` variables—Vite inlines all `VITE_*` values into browser JavaScript bundles.
- **Push Notifications Note:** Closed-tab background Web Push (VAPID/`pywebpush`) is not configured on the shared backend (which delivers FCM HTTP v1 pushes to the Android app). Foreground browser desktop notifications (`Notification` API) work while GeoPulse-Web is open.
