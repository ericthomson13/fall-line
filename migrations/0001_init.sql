-- Fall Line v1 schema subset.
-- Full model: generated-docs/ARCHITECTURE.md §3.
-- Deferred to v2/v3, not created here: teaching_zone, partner, backcountry_form,
-- backcountry_partner, caic_forecast. `run.teaching_zone_id` and
-- `lesson_note.teaching_zone_id` are added as nullable columns now so v2 can
-- attach the FK without a data migration.

CREATE TABLE ski_day (
	id TEXT PRIMARY KEY,
	day_date TEXT NOT NULL, -- ISO date (YYYY-MM-DD)
	context TEXT NOT NULL CHECK (context IN ('resort', 'backcountry')),
	teaching INTEGER NOT NULL DEFAULT 0, -- boolean; resort days only
	notes TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE client (
	id TEXT PRIMARY KEY,
	code TEXT NOT NULL UNIQUE, -- initials/code only, never a real name
	ability_level TEXT,
	notes TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE drill (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	description TEXT,
	suitable_levels TEXT,
	typical_pitch TEXT,
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE run (
	id TEXT PRIMARY KEY,
	ski_day_id TEXT NOT NULL REFERENCES ski_day(id),
	source TEXT NOT NULL CHECK (source IN ('strava', 'garmin', 'carv')),
	start_ts TEXT NOT NULL,
	end_ts TEXT NOT NULL,
	vertical_m REAL,
	max_speed REAL,
	mean_slope_deg REAL, -- from Carv, resort runs
	track_ref TEXT, -- R2 pointer to GPS geojson
	teaching_zone_id TEXT, -- TODO(v2): FK to teaching_zone once that table exists
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_run_ski_day_id ON run(ski_day_id);

CREATE TABLE lesson_note (
	id TEXT PRIMARY KEY,
	ski_day_id TEXT NOT NULL REFERENCES ski_day(id),
	run_id TEXT REFERENCES run(id),
	teaching_zone_id TEXT, -- TODO(v2): FK to teaching_zone once that table exists
	client_id TEXT NOT NULL REFERENCES client(id),
	outcome_rating INTEGER CHECK (outcome_rating BETWEEN 1 AND 5),
	body TEXT,
	where_to_next TEXT, -- the progression field; latest per client is the standing plan
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_lesson_note_client_id ON lesson_note(client_id, created_at DESC);
CREATE INDEX idx_lesson_note_run_id ON lesson_note(run_id);

CREATE TABLE lesson_note_drill (
	lesson_note_id TEXT NOT NULL REFERENCES lesson_note(id),
	drill_id TEXT NOT NULL REFERENCES drill(id),
	PRIMARY KEY (lesson_note_id, drill_id)
);

CREATE TABLE provider_account (
	id TEXT PRIMARY KEY,
	provider TEXT NOT NULL CHECK (provider IN ('strava', 'garmin', 'carv')),
	encrypted_tokens BLOB NOT NULL,
	token_expires_at TEXT,
	athlete_id TEXT,
	connected_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX idx_provider_account_provider ON provider_account(provider);

CREATE TABLE ingest_raw (
	id TEXT PRIMARY KEY,
	provider TEXT NOT NULL,
	ski_day_id TEXT REFERENCES ski_day(id),
	payload_ref TEXT NOT NULL, -- R2 pointer
	parse_status TEXT NOT NULL DEFAULT 'ok' CHECK (parse_status IN ('ok', 'needs_review')),
	fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_ingest_raw_ski_day_id ON ingest_raw(ski_day_id);
