PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS registry (
  id TEXT PRIMARY KEY, config TEXT NOT NULL, verification_key TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS jobs (
  job_id TEXT PRIMARY KEY, registry_id TEXT NOT NULL REFERENCES registry(id),
  config TEXT NOT NULL, open INTEGER NOT NULL CHECK(open IN (0,1))
);
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY, employer_id TEXT NOT NULL, job_id TEXT NOT NULL REFERENCES jobs(job_id),
  nullifier TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(employer_id,job_id,nullifier)
);
CREATE TABLE IF NOT EXISTS verified_rules (
 application_id TEXT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
 threshold TEXT NOT NULL, version TEXT NOT NULL
);
-- Version 1 jobs have never changed their original threshold.
INSERT OR IGNORE INTO verified_rules
 SELECT a.id,json_extract(j.config,'$.t'),'1' FROM applications a JOIN jobs j ON j.job_id=a.job_id
 WHERE json_extract(j.config,'$.v')='1';
CREATE TABLE IF NOT EXISTS disclosed_certificates (
 application_id TEXT PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
 mask INTEGER NOT NULL CHECK(mask BETWEEN 0 AND 31)
);
PRAGMA user_version=3;
COMMIT;
