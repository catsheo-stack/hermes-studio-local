# Hermes Studio Local

This is the local reconstruction of the Base44 Hermes Studio export.

Goal: keep the Base44-created app UI and workflow as close as possible, but make it runnable in VS Code without Base44 cloud services.

## What has been changed

- Removed the Base44 Vite plugin from `vite.config.js`.
- Removed `@base44/sdk` and `@base44/vite-plugin` from `package.json`.
- Replaced `src/api/base44Client.js` with a local compatibility adapter.
- Replaced `src/lib/AuthContext.jsx` with a local always-signed-in auth provider.
- Added local seeded data for Dashboard, Contacts, Properties, Tasks, Workflows, Draft Approvals, Property Knowledge, and Writing DNA.
- Added a local mock `InvokeLLM` so Email Analysis can be tested without a cloud AI API.

## How to run

```bash
npm install
npm run dev
```

Then open the local Vite URL shown in your terminal, usually:

```bash
http://localhost:5173
```

## How local data works

The local database is browser `localStorage` under:

```txt
HERMES_STUDIO_LOCAL_DB
```

The local user is stored under:

```txt
HERMES_STUDIO_LOCAL_USER
```

To reset the app data, open browser DevTools Console and run:

```js
localStorage.removeItem('HERMES_STUDIO_LOCAL_DB')
localStorage.removeItem('HERMES_STUDIO_LOCAL_USER')
location.reload()
```

## Important limitation

The app runs locally, but the AI is currently a mock heuristic engine. It is only for UI/workflow testing.

Later replacement points:

- `src/api/base44Client.js` → connect `entities` to Hermes Cloud / PostgreSQL / Supabase.
- `base44.integrations.Core.InvokeLLM` → connect to Hermes Cloud Brain on DigitalOcean.
- `base44.integrations.Core.UploadFile` → connect to Hermes Pi file storage or cloud storage.
- Gmail / Telegram should remain outside this local UI first, then connect through Hermes Pi once the local app is stable.

## Suggested testing order

1. Open Dashboard.
2. Open Email Analysis.
3. Paste a sample email and click Analyse Email.
4. Save to Analysis Log.
5. Edit/approve the reply and check Writing DNA display.
6. Check Contacts, Properties, Workflows, Calendar, and Draft Approvals.

## Build test

This package has been build-tested with:

```bash
npm run build
```

