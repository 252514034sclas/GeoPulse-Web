# Security Policy (GeoPulse-Web)

**Do not report security vulnerabilities, leaked credentials, or XSS/auth bypasses in public issues.**

Contact the maintainer via [github.com/252514034sclas/GeoPulse-Web/security](https://github.com/252514034sclas/GeoPulse-Web/security) or [github.com/252514034sclas](https://github.com/252514034sclas).

## Frontend Security Guardrails

- **Public Bundle Rule:** Every `VITE_*` build variable is embedded publicly in static JS bundles—never store passwords, JWT secrets, database strings, or Firebase Admin keys in `.env.production` or `src/`.
- **Production Origin Safety:** Never hardcode `localhost` or `127.0.0.1` inside `src/`. Configure `VITE_API_BASE_URL` or same-origin Nginx reverse proxy at deploy time, and restrict `CORS_ALLOWED_ORIGINS` on the FastAPI backend.
- **Session Handling:** Auth 401 responses clear stored JWTs automatically (`src/api/client.ts`).
