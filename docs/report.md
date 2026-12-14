# PrivateHire — Verifying job eligibility without disclosing credentials

Can an employer check a work threshold and a cloud certification without learning the exact tenure or which certificate the applicant holds?

**At depth 12 the proof package cost just 21 extra bytes. It hid the attributes and checked that both credentials belonged to the same secret holder.**

## Method

Two simulated issuers commit to credentials in separate Poseidon Merkle trees. A Circom circuit verifies both paths, binds both salted commitments to one nonzero secret, and checks at least 36 months of work and AWS or Azure certification. The browser proves this locally with PLONK over BN254 using KZG commitments and Fiat–Shamir. The only public signals are a job digest D and a job-specific identifier N. The employer recomputes D, verifies the proof and uses a SQLite unique key on N within each job.

On an Apple M2 Pro with 16 GiB RAM, Node 23.9.0 and snarkjs 0.8.0, we held the same 12 credentials per tree and the same qualifying applicant fixed. Each depth used three warmups and 30 serial Node trials with single-threaded proving. The plain verifier receives both commitments, attributes and ordered paths. Each method checks the same roots and policy.

## Results

Time cells show median / nearest-rank P95. Sizes are median compact JSON bytes for complete submissions.

| Depth | Gates | Domain | Prove (s) | Verify (ms) | Plain (ms) | ZK (B) | Plain (B) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 4 | 13,976 | 16,384 | 7.50 / 8.38 | 9.55 / 11.89 | 1.62 / 2.00 | 2,285 | 925 |
| 8 | 20,216 | 32,768 | 14.69 / 17.16 | 9.71 / 16.20 | 2.55 / 2.68 | 2,284.5 | 1,597 |
| 12 | 26,456 | 32,768 | 14.43 / 15.12 | 9.52 / 10.21 | 3.42 / 3.59 | 2,286 | 2,265 |

At depth 8, proving took 14,686 ms and verification took 9.71 ms at the median. The PLONK domain doubled from depth 4 to 8 and stayed fixed at depth 12. From depth 8 to 12, gate count rose 31% while median proving time fell 1.7%. This small timing difference may reflect run-to-run variation.

From depth 4 to 12, the plain payload grew from 925 to 2,265 bytes. The proof package stayed near 2.3 kB. Plain verification was faster, but it exposed exact attributes and accepted a work path and a certification path from different people at all three depths. The depth-8 circuit rejected that combination.

## Checks and limits

All three valid certification combinations passed at 36 months. The circuit rejected 15 invalid witnesses. Chrome generated a proof offline. Ten concurrent submissions produced one record. Only simulated issuers were tested. The system trusts enrollment, published roots, the setup and the client code. Sharing or replacing a secret weakens duplicate protection. These single-machine trials do not establish production security.

Evidence — results/raw.csv, results/environment.json, results/summary.csv and docs/correctness.md.
