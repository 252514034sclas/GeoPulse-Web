# Support & Setup Troubleshooting (GeoPulse-Web)

1. **API calls fail or return 404 in local dev:** Ensure the shared [GeoPulse FastAPI backend](https://github.com/252514034sclas/GeoPulse) is running on port `8000` (`http://127.0.0.1:8000/health` returns `200`).
2. **CORS blocked in split-origin testing:** Add your exact frontend origin (for example `http://localhost:5173`) to `CORS_ALLOWED_ORIGINS` in the backend `.env` rather than using `*`.
3. **PowerShell blocks `npm` scripts on Windows:** Use `npm.cmd ci`, `npm.cmd run dev`, `npm.cmd test`, and `npm.cmd run build`.
4. **Still stuck?** Check [open issues](https://github.com/252514034sclas/GeoPulse-Web/issues) or open one without pasting `.env` contents or JWT tokens.
