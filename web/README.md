# OrderFit Web

Next.js client running entirely on local mock data. No backend, database, API key, or environment variable is required.

## Run

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`, go to Log In, and use **demo@orderfit.local** with password **demo**. Select **Fill demo credentials** to prefill the form or **Open demo** for one-click access. Change roles from the workspace header. Web demo orders and edits are saved in this browser. For a production preview, run `npm run build` followed by `npm start`. Next.js serves the frontend pages locally.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

`npm run test:mobile` runs the Expo browser smoke test after installing dependencies in both packages. Historical integration tests are retained separately. Some require the original application stack.
