# Stage 7 · Reproducible course submission
2026-12-14 · Design guide §§6–7
- US1 Researchers compare the same 12 simulated credentials at depths 4, 8 and 12. At each depth, verify three warmups and 30 serial proofs with matching disclosure baselines. Report build costs, median and P95 latency and compact bytes. Retain failures.
- US2 Reviewers reproduce the complete Stage 0–6 tests in a fresh directory and audit the privacy and correctness matrix.
- US3 A grader receives source and a short, self-contained report. Raw numeric evidence must be recomputable without private inputs or machine paths.
Acceptance requires 90 successful measured pairs, nine warmups, a verified aggregate, a passing npm test and an inspected archive.
