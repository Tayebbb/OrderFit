# OrderFit Frontend

Standalone public extraction of the OrderFit mobile and web clients. Both packages run entirely on local mock data: no OrderFit backend, database, API key, or environment variable is required.

## Packages

- `mobile/` — Expo Router app for iOS, Android, and web.
- `web/` — Next.js dashboard and workflow UI.

Each package owns its `package.json` and lockfile. Install and run them independently; see the package README files for commands and demo behavior.

## Demo behavior

Authentication is local and pre-authorized. Any non-empty email/password reaches the demo app, with an owner/admin role available for protected screens. Orders, customers, cash flow, apparel packaging, What-If scenarios, consultations, currency rates, documents, exports, and subscription actions are represented by fixtures and local in-memory state shaped like the original API contracts.

This repository intentionally contains no `.env` files and makes no requests to the original backend or exchange-rate services.

## Verification

```bash
cd mobile && npm ci && npm run typecheck && npm run lint && npm test
cd ../web && npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

The web lint command may report non-blocking warnings inherited from the source UI; it has no errors. Generated build output and dependency directories are ignored.

