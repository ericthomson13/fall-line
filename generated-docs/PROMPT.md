# Bootstrap prompt for Claude Code

> Paste this into Claude Code (CLI) in a fresh, empty repo that already contains `PLANNING.md`, `ARCHITECTURE.md`, and `README.md`. It scopes the **v1 milestone only** — do not build v2/v3 yet.

---

You are helping me build **Fall Line**, a single-user, terrain-aware ski journal that runs on Cloudflare's free tier. Read `PLANNING.md` and `ARCHITECTURE.md` in this repo first — they are the source of truth. Follow the data model, security posture, and repo layout defined in `ARCHITECTURE.md` exactly. If anything in this prompt conflicts with `ARCHITECTURE.md`, ask me before proceeding.

## Goal for this session (v1 only)

A working, deployable resort-teaching-day slice:

1. **Scaffold** a Next.js (App Router, TypeScript) app configured for Cloudflare Workers via the OpenNext adapter (`@opennextjs/cloudflare`), with `nodejs_compat` enabled. Set up `wrangler.toml` bindings for **D1**, **KV**, and **R2**, plus a placeholder **Cron Trigger**.
2. **D1 schema + migrations** for the v1 subset of the model in `ARCHITECTURE.md`: `ski_day`, `run`, `client`, `drill`, `lesson_note`, `lesson_note_drill`, `provider_account`, `ingest_raw`. Include the `lesson_note.where_to_next` field. (Defer `teaching_zone`, `partner`, `backcountry_form`, `caic_forecast` to later phases — create the tables only if trivial, otherwise leave TODOs.)
3. **Strava OAuth2** connect flow (authorization-code), storing encrypted tokens in `provider_account`, with refresh handling. Client secret via `wrangler secret`, never in the client bundle.
4. **Carv ingestion module** stub (`lib/ingest/carv/`) that authenticates with my credentials and pulls a session's runs + per-segment steepness. Assume I will paste my existing Carv→Strava script — leave a clearly marked integration point and a defensive schema-validation layer around whatever it returns. Do not invent Carv's exact response shape; validate and store raw to R2 first.
5. **Run reconstruction**: from a Strava activity + a Carv session for one date, build `ski_day` + `run` rows, attaching Carv `mean_slope_deg` to the matching runs (timestamp/GPS overlap, tolerant to noise).
6. **UI (minimal, clean):**
   - A day view listing runs for a `ski_day`.
   - On a run, add a **lesson note**: pick a `client`, one or more `drill`s, an outcome rating (1–5), free text, and a **"where to next"** field.
   - A **client view** showing that client's notes newest-first, with the latest `where_to_next` pinned at the top as the standing plan.
   - Simple filters: notes by client / by drill.
7. **Seed data** using client **codes** (e.g. `JM`, `AR`) — never real names.

## Hard constraints

- **No secrets in the client.** The browser talks only to server routes; all provider I/O and credentials stay in the Worker. No `NEXT_PUBLIC_*` secrets.
- **Personal-use / single-user.** Don't build multi-user auth — app access will be handled by Cloudflare Access at the network layer. Do build the *provider* auth flows (Strava OAuth, Carv token capture).
- **Defensive ingestion.** Every provider response is validated against a schema; on mismatch, store raw to R2, mark `ingest_raw.parse_status = 'needs_review'`, and surface it — never crash the sync or write malformed rows.
- **No AI/ML over provider data.** The recommendation logic (later) is plain SQL. Keep it that way.
- Use **Zod** for schemas. Put the (placeholder) AM/PM form schema location in `lib/schemas/` even though the backcountry feature is deferred, so it's ready to receive the real form later. The real form comes from an existing `am-pm` repo and will arrive either as a PDF to parse or as a direct integration — design the slot (and the future `backcountry_form.source` field) to accept either without a rewrite.

## Deliverables for this session

- A running `npm run dev` and a working `npm run preview` (Workers runtime) with the day view and lesson-note flow functional against local D1.
- Migrations that apply cleanly.
- A short `CONTRIBUTING`/dev note appended to the README if any setup step differs from what's already documented.
- A checklist at the end of what's stubbed vs. done, and exactly where I need to paste my Carv script.

## Explicitly out of scope this session

Teaching zones + GPS-to-zone matching, Garmin ingestion, CAIC, the AM/PM form UI, the zone-recommendation query, and any Rust/WASM. Leave `TODO(v2)` / `TODO(v3)` markers where these will slot in.

Work in small, reviewable commits. After scaffolding, pause and show me the plan before writing the ingestion and UI code.
