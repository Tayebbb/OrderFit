# OrderFit Web

Next.js client running entirely on local mock data. No backend, database, API key, or environment variable is required.

## Run

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. The demo account is pre-authorized; protected routes are reachable without a server login. Forms and mutations update local in-memory mock data for the current session.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
npm test
```
