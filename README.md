# spendly
Spendly, a money-life simulation web app (Global IT group project)

## How to run Spendly

### What you need
- **Node.js 26.13.0**, the version pinned in `.nvmrc` (with nvm: `nvm install && nvm use`).
- **npm**, which comes with Node.

### First time on a new computer
```sh
git clone https://github.com/KevinIbarra547/spendly
cd spendly
sh scripts/setup-hooks.sh   # turns on the loop guards (blocks commits and pushes to main)
npm ci                      # installs the exact packages from package-lock.json
```
Then set up your AI agent with [docs/harness/SETUP.md](docs/harness/SETUP.md).

Run `npm ci` again whenever `package.json` or `package-lock.json` changes after a `git pull`.
If you see `vite: command not found`, this step was skipped.

### Work on the web app
```sh
npm run dev
```
- Landing page: http://localhost:5173
- World preview (a separate preview page, not linked from the landing page): http://localhost:5173/world-dev.html

The dev server reloads when you save a file. Stop it with `Ctrl+C`.

### Check your work before a PR
```sh
npm run typecheck   # type-checks the web app and the server
npm run build       # builds the web app (apps/web/dist) and the server (apps/server/dist)
```

### Run the production server locally
This is what Replit runs. Build first, because the server serves the built web app.
```sh
npm run build
npm start                 # http://localhost:5000
PORT=3000 npm start       # use another port if 5000 is busy
```
- `GET /health` returns `{ "status": "ok", ... }`. It does not check the database yet.
- On macOS, port 5000 is often taken by AirPlay Receiver. Use `PORT=3000` if `npm start` fails.

Replit setup and its Node version are explained in [replit.md](replit.md).

### Coming later
These are in the spec (A.13) but do not exist yet, so they will fail if you run them today:
`npm run lint`, `npm run format:check`, `npm test` (and `test:unit`, `test:integration`, `test:e2e`),
`npm run db:migrate`, `npm run db:seed`. There is no database connection yet, and no `.env` is needed.
