# PrivateHire · CPSC5410

PrivateHire proves a work-history threshold and an AWS-or-Azure requirement over two simulated credentials. The employer gets one PLONK proof, a digest of the job and a job-specific duplicate identifier. Read **PrivateHire.pdf** for the one-page report.

## Run from this directory

Use Node with built-in node:sqlite (tested with 23.9.0), npm, curl and desktop Google Chrome. The first setup downloads dependencies and a checksummed public Powers of Tau file. No global Circom installation is needed.

```sh
npm ci --registry=https://registry.npmjs.org
npm run setup:demo
npm test
npm run dev
```

The test suite starts its own temporary servers and Chrome sessions. Allow several minutes for real proofs. Negative circuit tests deliberately print assertion errors followed by PASS rejected. The suite must exit 0. SQLite may print an experimental-feature notice.

1. Open http://127.0.0.1:4173/admin in a regular window. Paste the terminal's temporary admin token, choose an unused positive job ID and 36 months, and click **发布岗位** (Publish).
2. In a separate incognito window open http://127.0.0.1:4173/ and choose the same job. Wait for **资源已校验，可断网**. In DevTools Network switch to Offline, then select local/demo/alice.json and click **生成证明** (Generate). The wallet stays local. Inspect the exact JSON, reconnect and click **提交申请** (Submit). Expect 201. Refresh the admin dashboard with **刷新看板**.
3. Select Alice again, generate a new proof and resubmit. Expect 409 and one record. Choose local/demo/m35-10.json for a local rejection. To test mixed credentials use the file printed by `npm run demo:mixed`. Stop the server with Ctrl+C.

## Audit or repeat the experiments

- `npm run bench:summary -- --check` verifies recorded trial counts and recomputes the summary without generating proofs.
- `npm run bench` rebuilds all depths and runs 99 serial proof, disclosure and loopback API trials. Run it alone in a fresh copy. It replaces the working results files and backs up prior files under build/bench-*/. Allow at least 20 minutes on the reference machine. Fresh simulated credentials and proof randomness change exact sizes and timings.
- results/raw.csv contains nine warmups and 90 measured trials. results/environment.json records setup metrics, software versions and checksums. results/summary.csv excludes warmups. The median averages the two central observations. Nearest-rank P95 uses observation 29 of 30.
- prove_ms includes witness generation and file-backed proving. verify_ms is a standalone cryptographic check. merkle_ms checks disclosed leaf fields, both paths and the rule. api_ms includes a second verification and the SQLite transaction over loopback. db_ms is the transaction only. Do not add these times together. Only the benchmark's disposable database is cleared between measured inserts. setup_ms covers the PLONK setup command, excluding circuit compilation, parameter download and key export.
- See docs/correctness.md for the failure cases. Personal data, wallets, proving keys and databases are excluded. All inputs are synthetic. This is a teaching prototype with trusted issuers and setup, not a production hiring service.
