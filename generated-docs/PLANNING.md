# Fall Line — Planning Doc

> Working codename: **Fall Line** (rename freely). A terrain-aware ski journal that doubles as a teaching tool for lift-served instructing days and a trip log for backcountry days.

---

## 1. The problem this actually solves

I already use Strava, Garmin, and Carv. I do **not** need another activity tracker — those tools already win, so any tool that competes with them is a tool I won't open twice.

What none of them do is hold the thing I actually lose track of: **which terrain works for which drill with which client, and where I was going to take each client next.** As a working instructor that knowledge lives in my head and evaporates over a season. On the backcountry side, the gap is different: my day's plan and observations (the AM/PM form) live on paper or in a separate app, disconnected from the GPS track and the CAIC forecast for that day.

So the real product is a **journal keyed to terrain and to people**, sitting on top of the data I already generate.

## 2. Who it's for

Two hats, same person:

- **Me-as-instructor** (primary). Lift-served teaching days. Wants to log drills + clients against real runs, pull Carv's per-segment steepness onto those runs, and record "where to next" per client so the next lesson starts where the last one ended.
- **Me-as-backcountry-skier** (secondary). Touring days. Wants the day's runs + CAIC forecast + partners + the AM/PM planning/debrief form in one place, so a season of days becomes a searchable record.

Explicitly **not** built for other users to view my data — that also keeps it inside Strava's API terms (see §7).

## 3. The differentiator

A run is a **reusable teaching resource**. If notes attach to *places* (named teaching zones defined by a GPS corridor + characteristic pitch) rather than to a single day, then a season of lessons compounds into a queryable playbook. The payoff query:

> "I've got a timid intermediate who needs to feel edge grip — which teaching zones have the right pitch *and* a track record of that drill landing with clients at this level?"

That recommendation is a **scored SQL query over accumulated notes**, not machine learning — deliberately, both to keep it simple and to stay clear of Strava's prohibition on AI/ML use of their data.

## 4. Feature set by context

Days are tagged `resort` or `backcountry`, and that tag drives everything:

**Resort day (teaching or personal)**
- Ingest Strava + Garmin + Carv for the day; reconstruct individual runs.
- Match runs to named **teaching zones** by GPS.
- Pull Carv per-segment **steepness/terrain** onto runs.
- **Lesson notes**: attach `client` + `drill(s)` + outcome + free text + **`where_to_next`** to a run or zone.
- **Per-client progression view**: chain each client's latest `where_to_next` so I can see the plan at a glance before a lesson.

**Backcountry day**
- Ingest Strava + Garmin for the day; reconstruct the tour (ascent + descent).
- Pull the **CAIC forecast** for that date/zone.
- **Partners** (not clients).
- Attach the **AM/PM form** — the daily plan/observation/debrief form (schema is pluggable; see Architecture doc).
- **No** teaching zones, **no** clients, **no** Carv.

## 5. Scope phases

Ruthless about v1 so it ships and I actually use it during the season.

**v1 — usable within a week, reuses my existing Carv→Strava script**
- Resort day only. Ingest one Strava activity + one Carv session, reconstruct runs.
- Attach a lesson note (client + drill + outcome + free text + `where_to_next`) to a run.
- Pull Carv steepness onto the run.
- Simple review: filter notes by client / drill / run; per-client progression list.

**v2 — the playbook**
- Named teaching zones + GPS-to-zone matching (this is where Rust/WASM geo earns its place).
- Garmin ingestion.
- The "recommend a zone for this drill + client level" scored query.

**v3 — backcountry**
- Backcountry day type, partners, CAIC ingestion.
- **AM/PM form integration** with the existing `am-pm` repo, via one of two paths: (A) attach the PDF it produces — stored in R2, with structured extraction if it's a fillable form; or (B) direct integration — import its JSON / call its API / share a schema so a form created there flows in by date. The `backcountry_form` entity accepts either source.

**Later (stretch)**
- **Saved-JSON interchange with `am-pm`.** The `am-pm` repo gains a compact saved-JSON export (much smaller footprint than a PDF) that round-trips — it can be reloaded back into the form page to reconstitute the form. That JSON becomes the clean contract between the two apps: Fall Line stores the small JSON in `backcountry_form.payload` and can hand it back to `am-pm` to re-render. This is the ideal end-state of Path B and supersedes PDF hand-off once available. Long-horizon; depends on the `am-pm` repo shipping the export first.

## 6. Non-goals

- Not a public, multi-user product. Single-user, gated to me.
- Not a Strava/Garmin/Carv replacement — it consumes them, doesn't reimplement them.
- No AI/ML over provider data (see §7).
- No client PII in the public repo or screenshots — client records use codes/initials.

## 7. Data-source constraints (must design around these)

- **Strava**: API is personal-use-oriented. Third-party apps may only show a user's data back to that same user, and using Strava data in AI/ML is prohibited. → App is single-user and auth-gated; the recommendation engine is plain SQL, not ML. Screenshots for the README show my own data only.
- **Garmin**: no official individual API; access is via the unofficial Garmin Connect auth flow (garth-style token exchange). Treat as **unofficial** — can break on app updates; parse defensively.
- **Carv (getcarv.com)**: no documented public data API; access is the app's private backend via my own authenticated session (bearer token capture). **Unofficial** — parse defensively, expect shape changes. (Note: `api.carv.io` / `docs.carv.io` is an unrelated blockchain company — ignore it.)
- **CAIC**: public avalanche forecast data — freely usable, no auth drama.

## 8. Portfolio framing

The story that makes this land (and not read as a checklist project):
- Opens with the *instructor's memory problem*, not a feature list.
- Shows real use (screenshots with client codes, a genuine progression thread).
- Is honest about the unofficial APIs and the defensive engineering that implies — that reads as maturity.
- Keeps secrets server-side and gates access properly, unlike "pile everything into the frontend" portfolio apps.
