-- E2E test fixtures, seeded into the local dev D1 before Playwright runs.
-- Deterministic 'e2e-' prefixed IDs, kept separate from scripts/seed.sql's
-- demo data. Deletes before inserting so re-running the suite is idempotent.

-- Delete by FK reference, not ID prefix: notes created through the UI during a test run get
-- a random UUID, not an 'e2e-' prefixed ID, so they'd otherwise never get cleaned up and would
-- silently reattach to the freshly-reinserted fixtures below on every subsequent run.
DELETE FROM lesson_note_drill WHERE lesson_note_id IN (
	SELECT id FROM lesson_note WHERE ski_day_id = 'e2e-day-1' OR client_id = 'e2e-client-1'
);
DELETE FROM lesson_note WHERE ski_day_id = 'e2e-day-1' OR client_id = 'e2e-client-1';
DELETE FROM run WHERE id LIKE 'e2e-%';
DELETE FROM ski_day WHERE id LIKE 'e2e-%';
DELETE FROM drill WHERE id LIKE 'e2e-%';
DELETE FROM client WHERE id LIKE 'e2e-%';

INSERT INTO client (id, code, ability_level) VALUES ('e2e-client-1', 'E2E1', 'intermediate');

INSERT INTO drill (id, name) VALUES ('e2e-drill-1', 'E2E Test Drill');

INSERT INTO ski_day (id, day_date, context, teaching) VALUES ('e2e-day-1', '2026-03-01', 'resort', 1);

INSERT INTO run (id, ski_day_id, source, start_ts, end_ts, vertical_m, mean_slope_deg)
VALUES ('e2e-run-1', 'e2e-day-1', 'strava', '2026-03-01T16:00:00Z', '2026-03-01T16:10:00Z', 300, 20.5);

-- Deliberately old created_at so a note added via the UI during a test run is always newer,
-- letting the "standing plan" test assert on ordering without racing D1's second-resolution clock.
INSERT INTO lesson_note (id, ski_day_id, run_id, client_id, where_to_next, created_at)
VALUES ('e2e-note-historical', 'e2e-day-1', 'e2e-run-1', 'e2e-client-1', 'historical plan (should be superseded)', '2020-01-01T00:00:00Z');
