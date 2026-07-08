-- Demo seed data for local dev. Client codes only, no real names.
-- Apply with: npx wrangler d1 execute fall-line --local --file=scripts/seed.sql

INSERT INTO client (id, code, ability_level, notes) VALUES
	('11111111-1111-1111-1111-111111111111', 'JM', 'intermediate', 'Timid on steeper pitches, strong pole plant.'),
	('22222222-2222-2222-2222-222222222222', 'AR', 'advanced', 'Working on mogul rhythm.');

INSERT INTO drill (id, name, description, suitable_levels, typical_pitch) VALUES
	('33333333-3333-3333-3333-333333333333', 'Edge pressure ladder', 'Progressive edge angle drill down a groomer.', 'beginner,intermediate', 'green-blue'),
	('44444444-4444-4444-4444-444444444444', 'Hip drop', 'Exaggerated hip drop into the turn to build edge grip confidence.', 'intermediate', 'blue'),
	('55555555-5555-5555-5555-555555555555', 'Pole plant timing', 'Rhythmic pole plants to time turn initiation.', 'intermediate,advanced', 'blue-black'),
	('66666666-6666-6666-6666-666666666666', 'Short-radius bumps', 'Short-radius turns through soft moguls.', 'advanced', 'black');

INSERT INTO ski_day (id, day_date, context, teaching, notes) VALUES
	('77777777-7777-7777-7777-777777777777', '2026-01-15', 'resort', 1, 'Seed data day.');

INSERT INTO run (id, ski_day_id, source, start_ts, end_ts, vertical_m, max_speed, mean_slope_deg) VALUES
	('88888888-8888-8888-8888-888888888888', '77777777-7777-7777-7777-777777777777', 'strava', '2026-01-15T16:05:00Z', '2026-01-15T16:12:00Z', 320, 14.2, 18.5),
	('99999999-9999-9999-9999-999999999999', '77777777-7777-7777-7777-777777777777', 'strava', '2026-01-15T16:20:00Z', '2026-01-15T16:27:00Z', 280, 12.8, 22.1);

INSERT INTO lesson_note (id, ski_day_id, run_id, client_id, outcome_rating, body, where_to_next, created_at) VALUES
	('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '77777777-7777-7777-7777-777777777777', '88888888-8888-8888-8888-888888888888', '11111111-1111-1111-1111-111111111111', 3, 'Still hesitant to commit weight to the downhill ski on steeper pitches.', 'Try the hip drop drill on a blue to build edge-grip confidence.', '2026-01-08T16:15:00Z'),
	('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '77777777-7777-7777-7777-777777777777', '99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 4, 'Noticeably more committed after the hip drop drill -- edge grip held through the whole pitch.', 'Move to pole plant timing on a similar pitch next session.', '2026-01-15T16:30:00Z');

INSERT INTO lesson_note_drill (lesson_note_id, drill_id) VALUES
	('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444'),
	('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '44444444-4444-4444-4444-444444444444');
