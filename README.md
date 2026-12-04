# OrderFit Frontend

Standalone public extraction of the OrderFit mobile and web clients. Both packages run entirely on local mock data: no OrderFit backend, database, API key, or environment variable is required.

## Packages

- `mobile/` — Expo Router app for iOS, Android, and web.
- `web/` — Next.js dashboard and workflow UI.

Each package owns its `package.json` and lockfile. Install and run them independently; see the package README files for commands and demo behavior.

## Demo behavior

Use **Open demo** on the web sign-in screen or choose a demo role on mobile. The web workspace has a role selector and stores edits in browser storage. Mobile orders and consultations are session-local. Financial outcomes, AI extraction, and payment confirmation use sample data. The web app uses a Next.js frontend process, while mobile can be exported as static browser files.

The demo covers the primary order, cash, and settings flows. Live-only integrations such as WebAuthn, email delivery, and some approval and negotiation actions have limited or unavailable simulations.

This repository intentionally contains no `.env` files and makes no requests to the original backend or exchange-rate services.

## Verification

```bash
cd mobile && npm ci && npm run typecheck && npm run lint && npm test
cd ../web && npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

The web lint command may report non-blocking warnings inherited from the source UI; it has no errors. Generated build output and dependency directories are ignored.

