# Running Spendly on Replit

## Start the app

Use the Replit **Run** button. It starts the Vite **dev server** on port 5000 (`.replit` workflow "Start application"), so the preview shows the current source, including `/app.html` and the other pages.

**Deploy/publish** uses `npm run build` then `npm start`: the Express server on port 5000 (binds to `0.0.0.0`) serves the built pages and `GET /health`. To run those steps from a shell:

```sh
npm ci
npm run build
npm start
```

For a local check on a different port:

```sh
npm run build
PORT=3000 npm start
```

## After a dependency change (or any `git pull` that changes `package.json` / `package-lock.json`)

Replit only runs what is merged on `main`. Never edit or commit inside Replit; fix things through a task card and PR.

1. In the Shell: `git pull`
2. `npm ci` (clean install from the lockfile). If Replit's package security filter blocks a package, **do not bypass it**: stop and open a task card to update that package.
3. Check: `sh scripts/check-lockfile.sh`, `npm run typecheck`, `npm test --workspace apps/web`, `npm run build`.
4. Click **Stop**, then **Run**, and open `/` and `/app.html` in the preview. The browser console should have no errors.

**Incident, 2026-12-15 (#113):** after the app shell merged, Replit's installed packages were stale, so Vite could not resolve `lucide` and `/app.html` failed. A clean `npm ci` was then blocked because the security filter rejected Vitest 3.2.4 (known advisories). Fix: Vitest updated to 4.1.12, then `git pull` + `npm ci` + Stop/Run.

## Runtime

The repository pins Node.js `26.13.0` in `.nvmrc`. Replit's available Node.js modules were checked during setup; the newest supported module was Node.js `24.22.3`, so `.replit` selects `nodejs-24` without changing the repository pin.

The current landing page is static. Account creation, login, database access, and gameplay services are not implemented by this setup.
