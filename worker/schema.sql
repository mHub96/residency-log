-- Residency Log — D1 schema v2 (shared activities)
-- username: chosen by the user, unique (stored lower-case); email: optional recovery email, linked later if wanted
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, email TEXT, name TEXT NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', status TEXT NOT NULL DEFAULT 'pending', created INTEGER NOT NULL, approved_by TEXT, approved_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, device_id TEXT, created INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT, last_seen INTEGER);
-- a phone that has signed in as a user before ("remembered phone"): may reset that user's password
CREATE TABLE IF NOT EXISTS device_trust (device_id TEXT NOT NULL, user_id TEXT NOT NULL, secret_hash TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (device_id, user_id));
CREATE TABLE IF NOT EXISTS counter (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
INSERT OR IGNORE INTO counter VALUES ('rev', 0);
-- one row per activity, shared by its members
CREATE TABLE IF NOT EXISTS acts (id TEXT PRIMARY KEY, creator TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, rev INTEGER NOT NULL);
-- who has the activity in their log (creator + tagged users); removed = deleted from their log
CREATE TABLE IF NOT EXISTS act_members (act_id TEXT NOT NULL, user_id TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL, PRIMARY KEY (act_id, user_id));
CREATE INDEX IF NOT EXISTS members_user ON act_members(user_id, rev);
CREATE TABLE IF NOT EXISTS act_files (act_id TEXT NOT NULL, file_id TEXT NOT NULL, PRIMARY KEY (act_id, file_id));
CREATE INDEX IF NOT EXISTS act_files_file ON act_files(file_id);
-- attachment metadata; the original stays on the uploader's device (device_id)
CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, meta TEXT NOT NULL, device_id TEXT, has_thumb INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, rev INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS thumbs (id TEXT PRIMARY KEY, type TEXT, data BLOB);
CREATE TABLE IF NOT EXISTS state (user_id TEXT NOT NULL, k TEXT NOT NULL, v TEXT, updated INTEGER NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY (user_id, k));
CREATE INDEX IF NOT EXISTS state_rev ON state(user_id, rev);
CREATE TABLE IF NOT EXISTS img_requests (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, file_id TEXT NOT NULL, device_id TEXT, requester_id TEXT NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, error TEXT, size INTEGER, type TEXT, name TEXT);
CREATE INDEX IF NOT EXISTS imgreq_owner ON img_requests(owner_id, status);
CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, device_id TEXT, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS push_user ON push_subs(user_id);
CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT, data TEXT, created INTEGER NOT NULL, shown INTEGER NOT NULL DEFAULT 0, read INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS notif_user ON notifications(user_id, created);

-- Cloud copies of images (v2.7): bytes live in five image databases (IMG1…IMG5, table blobs); this table says where.
CREATE TABLE IF NOT EXISTS cloud (file_id TEXT PRIMARY KEY, shard INTEGER NOT NULL, size INTEGER NOT NULL, parts INTEGER NOT NULL, type TEXT, created INTEGER NOT NULL);
INSERT OR IGNORE INTO counter VALUES ('full_since', 0);
-- in each image database:
-- CREATE TABLE IF NOT EXISTS blobs (id TEXT NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (id, part));
-- big files being uploaded in chunks (v2.11)
CREATE TABLE IF NOT EXISTS cloud_up (file_id TEXT PRIMARY KEY, shard INTEGER NOT NULL, size INTEGER NOT NULL, type TEXT, created INTEGER NOT NULL);
