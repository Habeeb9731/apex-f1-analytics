# APEX — F1 Analytics

Local historical Formula 1 analytics dashboard. The UI reads public historical session data from OpenF1 (2023 onward); no account, paid API, live timing, or server is required.

## Run locally

```sh
cd f1-analytics
npm install
npm run dev
```

Vite serves the app at `http://127.0.0.1:5173`. `npm run build` creates a local static bundle in `dist/`.

## Data behavior

- Season selection loads meetings and sessions by their API year and meeting keys.
- Historical requests are cached in TanStack Query and cancelled when abandoned.
- Telemetry loads two chosen drivers for a five-minute window at a time, filters at the API, then downsamples chart points.
- Championship standings use OpenF1's available snapshots. Missing snapshots remain empty.
- Track traces are reconstructed from approximate OpenF1 location coordinates; they are not surveyed circuit geometry.
- Weather and race-control views display source observations only.
- Favorites are stored in this browser's local storage. Season, race, and session selections are reflected in URL query parameters.

OpenF1 historical-data documentation: https://openf1.org/docs/

## Ask Apex (optional AI race analyst)

**Ask Apex** answers questions about the selected race, drivers, standings and Formula 1 in general. No sign-in is needed. The local Node server calls Claude Haiku with the project notes in `server/knowledge.md` and a snapshot of what the dashboard is showing, so the Anthropic key never reaches the browser.

Guardrails:

- Only requests from the site itself (Origin check), questions up to 300 characters, the last 4 turns of history.
- 5 questions per visitor per day (salted hash of the IP; the raw IP is never stored) and 40 a day overall, counted in SQLite.
- Haiku returns `on_topic`; off-topic answers are dropped by the server.
- The Anthropic key should live in a workspace with a monthly spend limit.
- An owner token skips the limits: open the site once with `?ask_owner=<ASK_OWNER_TOKEN>` (or `?ask_owner=off` to remove it). Owner questions aren't logged.
- Other questions are kept for 30 days without IPs in the `ask_log` table, to see what visitors ask.

### Configure

Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`, `IP_SALT` and `ASK_OWNER_TOKEN`. Without the key and salt, the dashboard works as usual and Ask Apex shows that it's offline.

### Deployment notes

Before deploying, use HTTPS and set `APP_ORIGIN` to the final public origin, set `NODE_ENV=production`, provide a persistent `SQLITE_PATH`, and keep all keys in the server environment. Behind Cloudflare, visitor limits use the `CF-Connecting-IP` header. The burst limit is in-process, so run one server instance unless it moves to shared storage.
