# Fall Line

**A terrain-aware ski journal for a working instructor.**

I teach skiing on lift-served days and tour in the backcountry on others. I already use Strava, Garmin, and Carv — so this isn't another activity tracker. It's the thing those tools don't hold: *which run works for which drill with which client, where I was taking each client next,* and — for backcountry days — the day's plan, observations, and avalanche forecast tied to the actual GPS track.

It runs entirely on Cloudflare's free tier, gated to a single user (me), with every API credential kept server-side.

> **Note on data:** This is a personal, single-user tool. It only ever displays my own data back to me — which is also what Strava's API terms require. It does not expose anyone else's data and does not use provider data for AI/ML.

---

## What it does

A ski day is tagged **resort** or **backcountry**, and that tag drives everything.

**Resort / teaching days**
- Pulls the day's Strava + Garmin + Carv data and reconstructs individual runs.
- Matches runs to named **teaching zones** (a stretch of terrain with a characteristic pitch) by GPS.
- Attaches **lesson notes** — client, drill(s), outcome, free text, and a **"where to next"** progression note — to a specific run or zone.
- Surfaces a **per-client progression view**, so before a lesson I see exactly where we left off.
- Over a season this becomes a **playbook**: *"which zones, at the right pitch, have a track record of this drill landing with clients at this level?"*

**Backcountry days**
- Pulls the day's Strava + Garmin track and the **CAIC** avalanche forecast for the zone.
- Records **partners** and attaches the daily **AM/PM plan-and-debrief form**.
- No teaching zones, no clients, no Carv — different context, different data.

## How it fits together

```mermaid
flowchart TD
    UI[Next.js UI] --> GATE[Cloudflare Access<br/>single-user gate]
    GATE --> API[Worker API<br/>holds all secrets]
    API <--> D1[(D1 · SQL)]
    API <--> KV[(KV · cache)]
    API <--> R2[(R2 · raw payloads)]
    CRON[Cron sync jobs] --> P[Strava · Garmin · Carv · CAIC]
    CRON --> D1
```

The browser only ever talks to my own Worker — never to a provider, never touching a secret.

## Data model (core)

```mermaid
erDiagram
    SKI_DAY ||--o{ RUN : contains
    SKI_DAY ||--o{ LESSON_NOTE : "resort"
    SKI_DAY ||--o| BACKCOUNTRY_FORM : "backcountry"
    RUN }o--o| TEACHING_ZONE : "matched by GPS"
    CLIENT ||--o{ LESSON_NOTE : "subject of"
    DRILL ||--o{ LESSON_NOTE : "used in"
    TEACHING_ZONE ||--o{ LESSON_NOTE : "tagged in"
    PARTNER ||--o{ BACKCOUNTRY_FORM : "on trip"
    SKI_DAY }o--o| CAIC_FORECAST : references
```

Full schema and field-level detail live in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Tech

- **Next.js** (App Router, TypeScript) on **Cloudflare Workers** via the **OpenNext** adapter
- **Cloudflare D1** (SQL) · **KV** (cache) · **R2** (raw payloads) · **Cron Triggers** (nightly sync)
- **Cloudflare Access** for single-user auth; **Wrangler secrets** for credentials
- **Rust → WASM** for FIT decoding and GPS-to-zone matching *(later phase, only where the geo math earns it)*

## Honest notes on the data sources

Part of the point of this project is handling messy, real-world integrations well:

- **Strava** — official OAuth2. The clean path.
- **Garmin** — no official individual API; accessed via the unofficial Connect auth flow. Isolated and parsed defensively.
- **Carv** — no documented public API; accessed through the app's own private backend using my authenticated session. Expect shape changes; every response is schema-validated before it touches the database.
- **CAIC** — public avalanche forecast data.

Because two of these are unofficial, ingestion writes the raw payload first and validates hard — a provider changing its response shape flags a row for review instead of corrupting data or crashing the sync.

## Status & roadmap

- **v1** — resort teaching day: ingest Strava + Carv, reconstruct runs, lesson notes with `where_to_next`, per-client progression. *(reuses my existing Carv→Strava script)*
- **v2** — teaching zones + GPS matching, Garmin ingestion, the zone-recommendation query.
- **v3** — backcountry: partners, CAIC ingestion, and AM/PM form integration with the existing `am-pm` repo — either by attaching the PDF it produces or wiring it as a direct integration.
- **Later** — a compact saved-JSON export from `am-pm` that round-trips into its own form page becomes the clean interchange format between the two apps, superseding PDF hand-off. Long-horizon; depends on that export shipping first.

## Local development

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in provider credentials locally
git config core.hooksPath .githooks   # one-time: run tests on every `git push`
npm run dev                       # Next.js dev server
npm run preview                   # run in the Workers runtime locally
npm test                          # vitest, real D1/KV/R2 via workerd
npm run test:e2e                  # playwright, drives a real browser against `next dev` (port 3000; refuses to start if it is taken; override with E2E_PORT)
npm run lint                      # eslint
npm run deploy                    # build via OpenNext + deploy to Cloudflare
```

Bindings (D1, KV, R2, cron) are configured in `wrangler.jsonc`. Secrets are set with `wrangler secret put`, never committed.

## Privacy

Client records use codes/initials — no client names live in this repo, in seed data, or in any screenshot.

## Contributing / dev notes

Setup details that go beyond the quick-start above, or that differ from what's implied elsewhere in these docs:

- **Config format**: `create-cloudflare` now scaffolds `wrangler.jsonc`, not `wrangler.toml` as earlier docs assumed. Same bindings, JSONC syntax.
- **Repo layout**: `app/` and `lib/` live at the repo root (not under `src/`), matching `ARCHITECTURE.md` §6. `tsconfig.json`'s `@/*` alias points at the repo root accordingly.
- **Local secrets**: `.dev.vars` (gitignored) is read by both `next dev` and `wrangler dev`/`preview` — see `.dev.vars.example` for the current variable set (Strava OAuth client id/secret/redirect URI, `TOKEN_ENCRYPTION_KEY`, Carv credentials). In deployed environments these become `wrangler secret put <NAME>` instead.
- **D1 migrations**: `migrations/0001_init.sql` has the v1 schema subset (`ski_day`, `run`, `client`, `drill`, `lesson_note`, `lesson_note_drill`, `provider_account`, `ingest_raw`). Apply with `npx wrangler d1 migrations apply fall-line --local` for local dev, add `--remote` to apply to the live D1 database. `teaching_zone`, `partner`, `backcountry_form`, and `caic_forecast` are deferred to v2/v3 per `PLANNING.md`; `run.teaching_zone_id` / `lesson_note.teaching_zone_id` are already present as nullable columns so v2 can attach the FK without a data migration.
- **R2**: this Cloudflare account hadn't used R2 before — it needs a one-time opt-in in the dashboard (Storage & Databases → R2) before the bucket can be created. The `RAW` binding in `wrangler.jsonc` references `fall-line-raw` by name; once R2 is enabled, run `npx wrangler r2 bucket create fall-line-raw`. Local dev/preview works today regardless (Miniflare emulates R2 locally without the remote bucket existing).
- **Cron**: `wrangler.jsonc` has a placeholder daily trigger (`0 10 * * *`, no handler yet) so the binding shape exists; real sync jobs land with the ingestion work.
- **Static vs. dynamic rendering**: `/days` and `/clients` must have `export const dynamic = "force-dynamic"` — without it, Next statically prerenders them at build time (D1 reads inside a server component don't count as a "dynamic API" to Next's static analysis) and they'd silently show stale, build-time data instead of live D1 state. The `[id]` detail routes render dynamically by default since they're unlisted dynamic segments; the two list pages needed the explicit opt-out.
- **`npm run lint`**: was broken out of the box in this `create-cloudflare` template (`next lint`'s arg parsing fails on Next 16.2.6, and the `FlatCompat`-based `eslint.config.mjs` it scaffolds hits `TypeError: Converting circular structure to JSON` on ESLint 9.39 — reproduced in a clean, untouched scaffold). Fixed by switching `eslint.config.mjs` to `eslint-config-next`'s native flat-config exports (`eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`) instead of the legacy `FlatCompat.extends("next/core-web-vitals", ...)` path, and changing the `lint` script to call `eslint .` directly instead of `next lint`. `@eslint/eslintrc` is no longer a dependency.
- **Tests**: `vitest` + `@cloudflare/vitest-pool-workers` (`npm test` / `npm run test:watch`), running inside real `workerd` against actual local D1/KV/R2 — not mocks. `vitest.config.mts` defines a standalone Miniflare worker (bindings only, independent of `wrangler.jsonc`'s `main` so tests don't require a prior build) and applies `migrations/` on startup. Because `lib/db/client.ts` reads bindings via `@opennextjs/cloudflare`'s `getCloudflareContext()` — which only works inside an actual OpenNext request, not a bare test import — `test/setup.ts` mocks that module to return the real test-runtime `env`. Outbound calls to the Strava API are mocked with `vi.stubGlobal("fetch", ...)`. Coverage: pure logic (`matchCarvMeanSlope`, token encryption roundtrip, defensive Carv/lesson-note schema parsing), D1/R2-backed query and raw-storage tests, and the Strava OAuth exchange/refresh flow + `reconstructSkiDay` against a mocked Strava API. Note: isolation is per test *file*, not per test — fixtures in the same file need distinct IDs.
- **Pre-push hook**: `.githooks/pre-push` runs `npm test` before every `git push` and blocks on failure. It's versioned (`.githooks/`, not `.git/hooks/`) so it survives a fresh clone, but Git only honors it once you point `core.hooksPath` at it — that's the one-time `git config core.hooksPath .githooks` in the quick-start above; it doesn't happen automatically on clone.
- **E2E tests**: `playwright test` (`npm run test:e2e`) drives real Chromium against `npm run dev` (Playwright starts it automatically on port 3000, or `E2E_PORT` if set; set `E2E_REUSE_SERVER=1` to reuse a server already running there, otherwise anything already listening there, HTTP or not, makes Playwright refuse to start at once). `e2e/global-setup.ts` seeds deterministic `e2e-`-prefixed fixtures into the same local dev D1 via `wrangler d1 execute --local` — kept separate from `scripts/seed.sql`'s demo data, and the delete-before-insert step in `e2e/fixtures.sql` deletes by foreign-key reference (not ID prefix), since notes created *through the UI* during a test get a random UUID and would otherwise silently accumulate across runs. Not isolated per test — tests run sequentially (`workers: 1`) against shared state.
- **CI**: `.github/workflows/ci.yml` exists with a lint/typecheck/test/build pipeline but is fully commented out — GitHub Actions isn't in use for this repo. Uncomment and it's ready to go if that changes.

## Status: stubbed vs. done (v1)

**Done and verified** (typechecks clean, `npm run build`/`npm run preview` both green, exercised against local D1 with seed data):
- Scaffold: Next.js + OpenNext on Workers, D1/KV/R2/Cron bindings, `nodejs_compat`.
- D1 schema + migrations (v1 subset), applied local + remote.
- Strava OAuth2 authorization-code flow (`/api/strava/connect`, `/api/strava/callback`, `lib/ingest/strava/oauth.ts`) — encrypted token storage (AES-256-GCM, `lib/crypto/tokens.ts`) and refresh-on-expiry in `provider_account`. Untested against a *real* Strava app since `.dev.vars` has placeholder credentials — the flow, encryption, and DB writes are in place, but nobody has clicked through the actual Strava consent screen yet.
- Run reconstruction (`lib/match/reconstruct.ts`): Strava activity + laps → `ski_day` + `run` rows, with a timestamp-overlap matcher (`matchCarvMeanSlope`) ready to attach Carv `mean_slope_deg` once Carv ingestion is live.
- Day view, per-run lesson-note form (client, drills, outcome, body, `where_to_next`), client progression view (standing plan pinned + history), and a `/notes` filter by client/drill.
- Seed data with client codes (`JM`, `AR`) — see `scripts/seed.sql`.

**Stubbed, not implemented:**
- **Carv ingestion** — `lib/ingest/carv/index.ts`, function `fetchCarvSessionRaw()`. This is the exact spot to paste your existing Carv→Strava script's auth + fetch logic — it currently just throws. The defensive validation layer around it (`lib/schemas/carv.ts`, best-guess shape, `.passthrough()` everywhere) and the R2-raw-first storage (`lib/ingest/raw.ts`) are already wired up and will start working the moment `fetchCarvSessionRaw` returns real data — a shape mismatch degrades to `ingest_raw.parse_status = 'needs_review'` instead of crashing.
- **Garmin ingestion** — out of scope this session per `PROMPT.md`; no stub yet.
- **Teaching zones / GPS-to-zone matching** — deferred to v2. `run.teaching_zone_id` / `lesson_note.teaching_zone_id` columns exist (nullable) so the FK can attach later without a migration.
- **Backcountry** (`partner`, `backcountry_form`, `caic_forecast`) — deferred to v3, no tables yet. `lib/schemas/ampm-form.v1.ts` exists as the placeholder slot per the hard constraint in `PROMPT.md`.
- **Cron-triggered nightly sync** — the trigger exists in `wrangler.jsonc`; no handler is wired to it yet (v1 only exercises sync manually via `/sync`).
- **README screenshots** (per `PLANNING.md` §8's portfolio framing) — deliberately not added yet. The seed data is thin placeholder content; screenshots should wait until there's real, accumulated data (actual days/runs/lesson notes from real use) so they show a genuine progression thread rather than a demo fixture.
