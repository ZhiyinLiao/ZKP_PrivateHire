# PrivateHire demo guide

Use synthetic wallets only. Follow the [setup instructions](../README.md#quick-start) first. The service listens on loopback. Keep the recruiter and applicant in separate browser sessions.

## Publish a job

Open the [original dashboard](http://127.0.0.1:4173/admin), sign in with the terminal token, enter an unused positive job ID and set the threshold to 36 months. Click **Post job** and confirm the count starts at zero. The original demo starts without a published job.

The server reuses `local/admin-token`. Set `ADMIN_TOKEN` or `PORT` before startup to override the defaults. The admin session uses a renewable one-year HttpOnly cookie. On a shared device, use **Sign out and forget this session**. Stopping the service with Ctrl+C preserves records in `local/privatehire.sqlite`.

## Prove eligibility offline

1. Open the [applicant page](http://127.0.0.1:4173/) in a private window. Choose the job and wait for **Assets verified. You can go offline.** The depth-8 proving key alone is about 53 MiB.
2. In DevTools, open Network, choose All, clear the log and switch to Offline. Without reloading, select `local/demo/alice.json`. Alice has 42 months of experience and an Azure credential.
3. Click **Generate proof**. Inspect the JSON, elapsed time and packet size. Check that no HTTP requests occurred during proving. Local worker events may use `blob:` URLs. Check browser storage and logs for wallet data.
4. Restore the network and click **Submit application**. Compare the preview with the payload of `POST /jobs/{id}/applications`. Its only fields should be `proof` and `publicSignals`, ordered as `[D, N]`. Expect HTTP 201 and an application ID.
5. Click **Refresh** on the dashboard. Match the ID and timestamp. The recruiter can see that both requirements passed without seeing the exact experience, certificate choice, wallet or raw proof.

## Compare proofs and test failures

For a fresh job, enable **Compare two proofs from the same wallet** before choosing Alice. Keep the full wallet collapsed during presentations because it contains secrets. Submit once, click **Generate a second proof**, then compare the highlighted fields. PLONK randomization changes the proof while the job digest and nullifier stay fixed. This comparison alone cannot establish zero knowledge. Click **Clear demo** to release the in-memory wallet snapshot.

| Action | Expected result |
| --- | --- |
| Submit the second proof | HTTP 409. The dashboard still has one accepted record. |
| Choose `local/demo/m35-10.json` | Experience falls short by one month. |
| Choose `local/demo/m42-00.json` | Neither required certificate is present. |
| Run `npm run demo:mixed` and select the printed file | Credentials from different holders fail local validation. |
| Switch jobs during proving | The previous task is cancelled and submission is disabled. |
| Submit a proof for another job or change the nullifier | The API tests expect HTTP 412 or 422, respectively. |

**Optional diagnostic sharing.** In comparison mode, choose an ineligible wallet and use the share button to send the job ID, rule version and two pass/fail flags to `/demo/check`. These flags disclose eligibility information and can be fabricated. The server keeps the latest 50 reports in memory, clears them on restart and excludes them from verified counts.

## Selective disclosure

Open [job 101](http://127.0.0.1:4173/certs/) and select `local/certificate-samples-v2.json`. Check eligibility, generate a proof, submit and refresh the [separate dashboard](http://127.0.0.1:4173/certs/admin).

| Experience | Certificates held | Disclosed | Expected result |
| --- | --- | --- | --- |
| 36 months | None | None | Accepted with M = 0 |
| 36 months | AWS, Azure, Google Cloud | AWS, Google Cloud | Accepted with M = 5 |
| 35 months | All five | Any subset | Experience check fails |

Each experience and certificate combination selects a different synthetic wallet. Changing only the disclosure keeps the wallet and nullifier fixed. Even the empty set has an issuer record. The public signals are `[D, N, M]`. A zero mask means no certificates were shown, so the verifier cannot infer that the holder has none.

## Verify from the command line

After `npm run setup:demo`, choose an unused output filename. The verifier reads the job, verification key and proof packet.

```sh
npm run prove -- --job demo/job.json --wallet local/demo/alice.json --out out/first.json
npm run verify -- demo/job.json build/d8/verification_key.json out/first.json
```

If a snapshot mismatch occurs, check that `demo/work.json`, `demo/cert.json`, `demo/job.json` and `local/demo/` came from the same issuance run. Preserve existing files and use a fresh checkout for a new batch. Rebuild after circuit changes. Each depth has its own keys and manifest.

See the [test matrix](correctness.md) and [benchmark instructions](submission.md#audit-or-repeat-the-experiments). Negative circuit tests can print assertion errors. Check the rejection messages and final exit status.
