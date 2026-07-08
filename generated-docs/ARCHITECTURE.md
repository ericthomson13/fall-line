# Fall Line — Architecture

Single-user, terrain-aware ski journal on Cloudflare's free tier. This doc is the source of truth for the data model, ingestion, and security posture. Read `PLANNING.md` first for the *why*.

---

## 1. Stack

| Concern | Choice | Notes |
|---|---|---|
| Frontend + API | **Next.js (App Router, TypeScript)** deployed to **Cloudflare Workers** via **`@opennextjs/cloudflare`** (OpenNext, 1.0 GA) | One Worker serves UI + server routes on the Node runtime. Scaffold with `npm create cloudflare@latest -- fall-line --framework=next --platform=workers`. Enable `nodejs_compat`. |
| SQL database | **Cloudflare D1** (SQLite) | Relational store for all entities. Migrations checked into the repo. |
| Cache / sessions / tokens-hot-path | **Cloudflare KV** | Short-TTL caches of provider responses; ephemeral state. |
| Blob storage | **Cloudflare R2** | Raw GPS/FIT payloads and raw provider JSON (for defensive re-parsing). |
| Scheduled ingestion | **Cloudflare Cron Triggers** | Nightly sync jobs. (Prefer cron over Queues — Queues need the paid plan.) |
| Heavy geo / FIT parsing | **Rust → WASM** (`workers-rs` or a WASM module) — *v2, only if needed* | FIT decoding (`fitparser`) and point-in-corridor matching (`geo`). Keep out of v1. |
| App-level auth | **Cloudflare Access (Zero Trust)** | Gates the whole deployment to my identity (Google/GitHub/email OTP) at the network layer — no login code to write. |
| Provider auth | **OAuth2 (Strava)** + **token capture (Garmin, Carv)** | This is the real "auth flow" work; see §4. |
| Secrets | **`wrangler secret put`** | Provider client secrets live here. User tokens live encrypted in D1. Never in the client bundle. |

**Free-tier watch-outs** (verify current limits before relying on them): Workers free plan has a per-Worker compressed size limit (~3 MiB; paid raises it) — keep server deps lean. D1, KV, R2, and Cron all have free-tier quotas; being API-call-heavy is fine because ingestion is batched nightly and cached, but cache aggressively in KV to avoid re-hitting providers.

## 2. System shape

```mermaid
flowchart TD
    subgraph client [Browser]
        UI[Next.js UI<br/>React, TypeScript]
    end

    subgraph access [Cloudflare Access]
        GATE[Identity gate<br/>my login only]
    end

    subgraph worker [Cloudflare Worker - OpenNext]
        API[Next.js server routes<br/>the only thing that holds secrets]
        CRON[Cron-triggered<br/>sync jobs]
    end

    subgraph storage [Cloudflare storage]
        D1[(D1 - SQL)]
        KV[(KV - cache)]
        R2[(R2 - raw payloads)]
    end

    subgraph providers [External data]
        STRAVA[Strava API<br/>OAuth2 - official]
        GARMIN[Garmin Connect<br/>unofficial]
        CARV[Carv app backend<br/>private/unofficial]
        CAIC[CAIC forecasts<br/>public]
    end

    UI --> GATE --> API
    API <--> D1
    API <--> KV
    API <--> R2
    CRON --> STRAVA
    CRON --> GARMIN
    CRON --> CARV
    CRON --> CAIC
    CRON --> D1
    CRON --> R2
```

The browser never talks to a provider directly and never sees a secret. It talks only to the Worker; the Worker holds credentials and does all provider I/O.

## 3. Data model

Context (`resort` vs `backcountry`) drives which entities apply. Resort-only: `teaching_zone`, `client`, `drill`, `lesson_note`. Backcountry-only: `partner`, `backcountry_form`, `caic_forecast`.

```mermaid
erDiagram
    SKI_DAY ||--o{ RUN : contains
    SKI_DAY ||--o{ LESSON_NOTE : "resort/teaching"
    SKI_DAY ||--o| BACKCOUNTRY_FORM : "backcountry"
    SKI_DAY }o--o| CAIC_FORECAST : references
    RUN }o--o| TEACHING_ZONE : "matched by GPS"
    TEACHING_ZONE ||--o{ LESSON_NOTE : "tagged in"
    CLIENT ||--o{ LESSON_NOTE : "subject of"
    LESSON_NOTE ||--o{ LESSON_NOTE_DRILL : includes
    DRILL ||--o{ LESSON_NOTE_DRILL : "used in"
    BACKCOUNTRY_FORM ||--o{ BACKCOUNTRY_PARTNER : records
    PARTNER ||--o{ BACKCOUNTRY_PARTNER : "joined via"
    PROVIDER_ACCOUNT ||--o{ INGEST_RAW : produces

    SKI_DAY {
        uuid id PK
        date day_date
        string context "resort | backcountry"
        bool teaching "resort days only"
        text notes
        timestamp created_at
    }
    RUN {
        uuid id PK
        uuid ski_day_id FK
        string source "strava | garmin | carv"
        timestamp start_ts
        timestamp end_ts
        real vertical_m
        real max_speed
        real mean_slope_deg "from Carv, resort"
        json track_ref "R2 pointer to GPS geojson"
        uuid teaching_zone_id FK "nullable, resort"
    }
    TEACHING_ZONE {
        uuid id PK
        string name
        json corridor_geojson "GPS corridor/polygon"
        real mean_slope_deg
        text notes
    }
    CLIENT {
        uuid id PK
        string code "initials/code - no PII in repo"
        string ability_level
        text notes
    }
    DRILL {
        uuid id PK
        string name
        text description
        string suitable_levels
        string typical_pitch
    }
    LESSON_NOTE {
        uuid id PK
        uuid ski_day_id FK
        uuid run_id FK "nullable"
        uuid teaching_zone_id FK "nullable"
        uuid client_id FK
        int outcome_rating "1-5"
        text body
        text where_to_next "the progression field"
        timestamp created_at
    }
    LESSON_NOTE_DRILL {
        uuid lesson_note_id FK
        uuid drill_id FK
    }
    PARTNER {
        uuid id PK
        string name
        text notes
    }
    BACKCOUNTRY_FORM {
        uuid id PK
        uuid ski_day_id FK
        int schema_version
        string source "pdf_upload | ampm_repo | manual"
        json source_pdf_ref "R2 pointer, nullable"
        json payload "AM/PM form data - pluggable schema"
        string caic_zone
        json caic_snapshot
    }
    BACKCOUNTRY_PARTNER {
        uuid backcountry_form_id FK
        uuid partner_id FK
    }
    CAIC_FORECAST {
        uuid id PK
        date forecast_date
        string zone
        json rating_by_aspect_elev
        text summary
        string source_url
        timestamp fetched_at
    }
    PROVIDER_ACCOUNT {
        uuid id PK
        string provider "strava | garmin | carv"
        blob encrypted_tokens
        timestamp token_expires_at
        string athlete_id
        timestamp connected_at
    }
    INGEST_RAW {
        uuid id PK
        string provider
        uuid ski_day_id FK "nullable"
        json payload_ref "R2 pointer"
        string parse_status
        timestamp fetched_at
    }
```

### The "where to next" flow
`lesson_note.where_to_next` captures where I was taking a client at the end of a session. The per-client progression view is simply: for a given `client_id`, order `lesson_note` by `created_at desc` and surface the most recent `where_to_next` as the standing plan, with the full chain beneath it as history.

### The AM/PM form (existing repo — two integration paths)
The AM/PM plan-and-debrief form already exists as its own repo (`projects/am-pm…`). Fall Line does **not** reimplement it — it consumes it. `backcountry_form` is the landing spot, keyed to a backcountry `ski_day` by date, and `backcountry_form.source` records which path produced it. Two supported paths (roadmap, v3):

**Path A — PDF hand-off (`source = 'pdf_upload'`).** I attach the AM/PM PDF the repo produces to a backcountry day. Fall Line stores the file in R2 (`source_pdf_ref`) and links it to the day.
- If the PDF is a **fillable AcroForm**, extract the form-field values (e.g. `pdf-lib`) into structured `payload` so the data is queryable, not just a stored attachment.
- If it's a **flat/printed** PDF, store-and-display as an attachment; structured extraction is optional (OCR) and can come later.
- Lowest-coupling path — works even if the am-pm repo never exposes an API.

**Path B — direct integration (`source = 'ampm_repo'`).** Consume the am-pm repo as an upstream. Depending on what it exposes:
- it emits **JSON** → import that JSON straight into `payload` (ideal);
- it has an **API/DB** → fetch the record for the date via a sync job;
- share a **schema package** so both apps agree on the shape.
- Tighter integration, no manual file step — a form created there flows into Fall Line by date.

**Target end-state (later, stretch).** The cleanest version of Path B: `am-pm` gains a compact **saved-JSON** export that round-trips (reloadable back into its own form page to reconstitute the form). Fall Line stores that small JSON directly in `payload` — far lighter than a PDF in R2 — and can hand it back to `am-pm` to re-render. Once this exists it becomes the canonical interchange and supersedes PDF hand-off. It depends on the `am-pm` repo shipping the export first, so it's a long-horizon item; the `source` enum and `payload` column already accommodate it with no schema change.

Either way, `payload` is JSON validated against a **versioned schema** (`schema_version`) living at `lib/schemas/ampm_form.v1.*` (Zod). The app renders/validates against that schema; the schema is the contract shared with the am-pm repo.

> **TODO for the builder (v3):** confirm what the am-pm repo actually emits (fillable PDF vs. flat PDF vs. JSON vs. API), then wire the matching path first. Model `backcountry_form` to accept either source from day one so adding the second path later is additive. Point `lib/schemas/ampm_form.v1.*` at the repo's real field shape.

## 4. Ingestion & provider auth

All ingestion runs in Cron-triggered jobs, writes raw payloads to R2 (`INGEST_RAW`) first, then parses into typed rows. Parsing is **defensive**: validate every response against an expected schema, and on mismatch, store raw + mark `parse_status = 'needs_review'` + alert rather than crashing.

- **Strava** — proper **OAuth2 authorization-code** flow. App client id/secret in Worker secrets. Store the per-athlete access/refresh tokens encrypted in `PROVIDER_ACCOUNT`; refresh on expiry. This is the clean, sanctioned path and the one to showcase.
- **Garmin** — unofficial. Replicate the Garmin Connect SSO → OAuth1 → OAuth2 bearer exchange (garth-style). Highest-risk ingestion path; isolate it behind its own module with its own token lifecycle. Consider decoding **FIT** files (Rust/WASM) for per-run laps.
- **Carv** — unofficial, private app backend. Authenticate with my credentials, capture the bearer token, call the same undocumented routes the mobile app uses. Reuse my existing Carv→Strava script as the starting point. Expect shape changes; validate hard.
- **CAIC** — public forecast fetch by date/zone. No auth. Cache in KV.

### Run matching (the interesting engineering)
1. **Day join**: group one Strava activity + one Garmin activity + one Carv session by date/overlap into a `ski_day`.
2. **Run reconstruction**: split the day into individual runs from lap/segment markers + GPS.
3. **Cross-source run alignment**: match runs across sources by timestamp overlap + GPS proximity (tolerant to clock skew and GPS noise).
4. **Zone matching (v2)**: assign each resort run's track to a `teaching_zone` via corridor/point-in-polygon with a distance tolerance and a spatial index. This is the natural Rust/WASM candidate.

## 5. Security posture

- Secrets (`wrangler secret put`): Strava client secret, encryption key, any provider app credentials. **Never** in `NEXT_PUBLIC_*`, never in the bundle.
- User provider tokens: encrypted at rest in D1 (`PROVIDER_ACCOUNT.encrypted_tokens`), decrypted only inside the Worker for a request.
- App access: Cloudflare Access gates the deployment to my identity. The public README links to screenshots, not the live app's data.
- Client PII: store client `code` (initials), not full names; keep any real names out of the repo, seed data, and screenshots.
- `.dev.vars` for local secrets (gitignored); commit a `.dev.vars.example`.

## 6. Repo layout (target)

```
fall-line/
  app/                    # Next.js App Router (UI + server routes)
    (dashboard)/          # gated views: days, clients, drills, zones
    api/                  # server routes -> D1/KV/R2, provider calls
  lib/
    ingest/               # strava/, garmin/, carv/, caic/  (one module each)
    match/                # run reconstruction + zone matching
    db/                   # D1 client, queries
    schemas/              # zod schemas incl. ampm_form.v1.*  <-- port real form here
  migrations/             # D1 SQL migrations
  wasm/                   # (v2) rust crate -> wasm for FIT + geo
  wrangler.toml           # bindings: D1, KV, R2, cron
  open-next.config.ts
  ARCHITECTURE.md  PLANNING.md  README.md  PROMPT.md
```
