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
PRAGMA user_version=1;
COMMIT;
