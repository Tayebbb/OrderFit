# OrderFit Frontend

Standalone public extraction of the OrderFit mobile and web clients. Both packages run entirely on local mock data: no OrderFit backend, database, API key, or environment variable is required.

## Packages

- `mobile/` — Expo Router app for iOS, Android, and web.
- `web/` — Next.js dashboard and workflow UI.

Each package owns its `package.json` and lockfile. Install and run them independently; see the package README files for commands and demo behavior.

## Demo behavior

On both web and mobile, press the sign-in button. The form starts with **demo@orderfit.local** and password **demo** already filled in. The **Open demo** shortcut on web and the role shortcuts on mobile also work. The web workspace has a role selector and stores edits in browser storage. Mobile orders and consultations are session-local. Financial outcomes, AI extraction, and payment confirmation use sample data. The web app uses a Next.js frontend process, while mobile can be exported as static browser files.

## Judge walkthrough

| Try | Steps |
| --- | --- |
| Web order evaluation | Choose **Open demo**, open **Deals Pipeline**, and select **PO-2026-041**. Try **Re-evaluate** or create your own order. |
| Web negotiation and approval | Open the negotiation screen for **PO-2026-041**, choose **Use sample recipient**, and generate a draft. Enter a review note, approve the draft, prepare the send bundle, enter **demo** as the approval code, and execute in the sandbox. Use **Record incoming reply** and **Use sample reply** to try the counter-proposal. |
| Web document and preview | Choose a sample file on the order's Documents screen and extract it. In Negotiation, enter a typed What-If change or try “Payment delayed by 15 days.” |
| Mobile Apparel and finance | Choose **owner** at sign-in, then **New order → Use sample Apparel order**. Estimate packaging and use the consultant action to book a demo slot. Save the order to try a What-If. The **Business** tab opens currency conversion and consultation history. |
| Mobile payment | Open **Business → Your Plan**, link a sample number using the demo OTP, then open the report purchase and follow the displayed code. |

All outgoing messages and payment confirmations in the walkthrough are simulations. Use invented addresses and dates. Browser storage and demo state can be cleared to restart.

This repository intentionally contains no `.env` files and makes no requests to the original backend or exchange-rate services.

## Verification

```bash
cd mobile && npm ci && npm run typecheck && npm run lint && npm test
cd ../web && npm ci && npm run typecheck && npm run lint && npm test && npm run build
```

The web lint command may report non-blocking warnings inherited from the source UI; it has no errors. Generated build output and dependency directories are ignored.

