# PrivateHire · CPSC5410

PrivateHire lets applicants prove a work-history threshold and voluntarily prove selected certificates. The [benchmark report](report.md) and its 90 measured trials cover the original AWS-or-Azure circuit. The selective disclosure demo has its own circuit, job registry and browser tests.

## Run from this directory

Use Node with built-in node:sqlite (tested with 23.9.0), npm, curl and desktop Google Chrome. The first setup downloads dependencies and a checksummed public Powers of Tau file. No global Circom installation is needed.

```sh
npm ci --registry=https://registry.npmjs.org
npm run setup:demo
npm test
npm run test:certs
npm run dev
```

The test suite starts its own temporary servers and Chrome sessions. Allow several minutes for real proofs. Negative circuit tests deliberately print assertion errors followed by PASS rejected. The suite must exit 0. SQLite may print an experimental-feature notice.

## Optional certificates demo

Open http://127.0.0.1:4173/certs/ and select local/certificate-samples-v2.json. The first npm run dev builds the additional circuit and provisions this local sample pack. Job 101 requires 36 months. For the example in the report, choose 36 months, select AWS, Azure and Google Cloud, then disclose only AWS and Google Cloud. Click **Check eligibility**, **Generate proof**, then **Submit application**. Click **Generate a second proof** and submit again to reproduce the duplicate response. To reproduce the empty disclosure case, clear all credentials, recheck and submit. Each wallet can apply once per job. At http://127.0.0.1:4173/certs/admin sign in and refresh the board.

The 96 simulated identities cover three experience levels and all 32 certificate sets. Each has an issuer-backed certificate record, including the empty set. Changing the disclosure alone keeps the same identity. PLONK binds the public mask M to a subset of the private certified set. The five bit weights are AWS 1, Azure 2, Google Cloud 4, Kubernetes CKA 8 and CompTIA Security+ 16. M = 0 reveals no certificates. A verifier cannot tell whether additional certificates were withheld from the proof alone. Keep the sample pack private. Anyone with the pack can identify its synthetic applicants from their job nullifiers.

Run `npm run test:certs` to check all 3,072 wallet and disclosure pairs locally (486 pass), reject six invalid witnesses and test real browser submissions. Circuit assertion messages are expected for invalid witnesses. The new demo uses independent keys, database and public signals [D,N,M].

## Original experiment

1. Open http://127.0.0.1:4173/admin in a regular window. Paste the terminal's admin token (reused from local/admin-token), choose an unused positive job ID and 36 months, and click **Post job**.
2. In a separate incognito window open http://127.0.0.1:4173/ and choose the same job. Wait for **Assets verified. You can go offline.**. In DevTools Network switch to Offline, then select local/demo/alice.json and click **Generate proof**. The wallet stays local. Inspect the exact JSON, reconnect and click **Submit application**. Expect 201. Refresh the admin dashboard with **Refresh**.
3. Select Alice again, generate a new proof and resubmit. Expect 409 and one record. Choose local/demo/m35-10.json for a local rejection. To test mixed credentials use the file printed by `npm run demo:mixed`. Stop the server with Ctrl+C.

**Dashboard.** On a personal device, the browser remembers admin access with a renewable one-year HttpOnly cookie. Use **Sign out and forget this session** to sign out. Verified rows show both requirements at submission. For a separate unverified demo, enable **Compare two proofs from the same wallet** and select m35-10.json or m36-00.json. Only clicking the share button sends the job ID, version and two pass/fail flags. These voluntary disclosures are held in memory and excluded from verified counts.

**Optional visual comparison.** In step 2 enable **Compare two proofs from the same wallet** before selecting Alice. Expand the local attributes and the POST body. Keep the full wallet collapsed when presenting. After the first submission click **Generate a second proof** instead of selecting Alice again. Orange rows show changed proof fields. D and N stay fixed for this wallet and job. Randomization alone does not establish zero knowledge. Click **Clear demo** to release the in-memory wallet snapshot.

## Audit or repeat the experiments

- `npm run bench:summary -- --check` verifies recorded trial counts and recomputes the summary without generating proofs.
- `npm run bench` rebuilds all depths and runs 99 serial proof, disclosure and loopback API trials. Run it alone in a fresh copy. It replaces the working results files and backs up prior files under build/bench-*/. Allow at least 20 minutes on the reference machine. Fresh simulated credentials and proof randomness change exact sizes and timings.
- results/raw.csv contains nine warmups and 90 measured trials. results/environment.json records setup metrics, software versions and checksums. results/summary.csv excludes warmups. The median averages the two central observations. Nearest-rank P95 uses observation 29 of 30.
- prove_ms includes witness generation and file-backed proving. verify_ms is a standalone cryptographic check. merkle_ms checks disclosed leaf fields, both paths and the rule. api_ms includes a second verification and the SQLite transaction over loopback. db_ms is the transaction only. Do not add these times together. Only the benchmark's disposable database is cleared between measured inserts. setup_ms covers the PLONK setup command, excluding circuit compilation, parameter download and key export.
- See docs/correctness.md for the failure cases. Personal data, wallets, proving keys and databases are excluded. All inputs are synthetic. This is a teaching prototype with trusted issuers and setup, not a production hiring service.
