# OrderFit Mobile

Expo/React Native client running entirely on local mock data. No backend, database, API key, or environment variable is required.

## Run

```bash
npm ci
npm run start
```

Use `w` for web, `a` for Android, or `i` for iOS in the Expo terminal. Press Sign in to enter as the demo owner. The form starts with **demo@orderfit.local** and password **demo**. To switch roles, sign out from the Business tab and select another role. The app includes local Apparel order fitting, packaging, What-If, currency, consultation, cash, and role-aware flows. The report payment uses the on-screen demo code.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform web
```
