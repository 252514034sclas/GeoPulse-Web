# Contributing to GeoPulse-Web

Thank you for helping make **GeoPulse-Web** accessible, fast, and genuinely useful for smallholder farmers worldwide!

- **Language:** All code, PRs, issues, and documentation are in English. Tamil (`ta`) translation improvements or new locale contributions are very welcome.
- **No paid credentials required:** Run Vitest unit/component tests (`npm test`) and production builds (`npm run build`) 100% offline with zero backend keys.

## Quick Setup (< 2 Minutes)

```bash
git clone https://github.com/252514034sclas/GeoPulse-Web.git
cd GeoPulse-Web
npm ci          # Windows PowerShell: npm.cmd ci
npm test        # Vitest suite (GeoPulseWeb.test.tsx)
npm run typecheck
npm run build
```

To run interactively against a live local backend, follow the backend quick start in [GeoPulse](https://github.com/252514034sclas/GeoPulse) (`sqlite:///./geopulse.db` works out of the box), then start `npm run dev`.

## UI & Scientific Integrity Rules

1. **Farmer-First Clarity:** Never show raw ML jargon, arbitrary confidence percentages (`70%`), internal table names, or chatbot branding on primary farmer views. Keep scientific methodology inside *"How was this advice calculated?"* expanders.
2. **Honest Provenance:** Distinguish measured sensor readings, farmer check-ins, and model estimates explicitly via [InfoBadge.tsx](src/components/InfoBadge.tsx).
3. **Mobile-First Responsive Design:** Test layouts cleanly down to `320px` width without horizontal overflow or overlapping fixed bottom navigation.
4. **Zero Secrets in `VITE_*`:** Never store private keys, DB URLs, or tokens in `.env` templates or client source files—Vite inlines `VITE_*` variables into browser JavaScript bundles.

## Verification Checklist Before Opening a PR

- `npm run typecheck` (`tsc --noEmit`) passes with `0` errors
- `npm test` (`vitest run`) passes all specs
- `npm run build` (`vite build`) succeeds cleanly
- Fill out [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md) and attach desktop + mobile (`390px`/`320px`) screenshots for visual changes.

Please abide by our [Code of Conduct](CODE_OF_CONDUCT.md) and report security vulnerabilities privately via [SECURITY.md](SECURITY.md).
