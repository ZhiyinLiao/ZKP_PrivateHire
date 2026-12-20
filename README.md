# PrivateHire

**[Read the final project report (PDF, 3 pages)](docs/PrivateHire-Final-Report.pdf)**

*PrivateHire: Proving Job Eligibility in Zero Knowledge* · Yale CPSC 5410 · Zhiyin Liao

PrivateHire lets applicants prove they meet a job's requirements without sending a résumé or revealing their exact work history. The browser generates a PLONK proof from two issuer credentials. The recruiter verifies it independently and accepts one application per wallet secret per job.

[Demo guide](docs/demo.md) · [Original benchmark report](docs/PrivateHire.pdf) · [Correctness tests](docs/correctness.md) · [Benchmarks](docs/report.md)

## Choose a demo

| Demo | What the applicant proves | Public signals |
| --- | --- | --- |
| [Selective disclosure](circuits/Certificates.circom) | At least 36 months of experience for job 101, plus any certificates the applicant chooses to show | `D, N, M` |
| [Original eligibility check](circuits/Eligibility.circom) | The posted experience threshold and at least one of AWS or Azure, without identifying which | `D, N` |

**D** binds the proof to the job configuration. **N** is a job-specific identifier (nullifier) that lets the recruiter detect repeat applications. **M** encodes only the certificates shown. The two demos use separate circuits, keys and databases.

## Quick start

Use Node.js with built-in `node:sqlite` (tested with 23.9.0), npm and curl. Browser tests also require Google Chrome. The first setup downloads and checks the public Powers of Tau parameters. Circom and snarkjs are installed locally.

```sh
git clone https://github.com/ZhiyinLiao/ZKP_PrivateHire.git
cd ZKP_PrivateHire
npm ci
npm run setup:demo
npm run dev
```

The first launch builds the second circuit and creates synthetic wallets. Use the admin token printed in the terminal only on the recruiter pages.

1. Open [Selective disclosure](http://127.0.0.1:4173/certs/) and select `local/certificate-samples-v2.json`.
2. Choose 36 months and mark AWS, Azure and Google Cloud as held. Disclose only AWS and Google Cloud.
3. Click **Check eligibility**, **Generate proof**, then **Submit application**. The mask is `5` (AWS 1 + Google Cloud 4). Azure stays private.
4. Sign in to the [recruiter dashboard](http://127.0.0.1:4173/certs/admin) and refresh. Generate a second proof with the same wallet and submit it. Expect HTTP 409 and one accepted application.

For the original demo, [post a job](http://127.0.0.1:4173/admin) with a 36-month threshold first. Then open the [applicant page](http://127.0.0.1:4173/) in a separate session and choose `local/demo/alice.json`. See the [offline walkthrough](docs/demo.md) for network inspection and failure cases.

## How verification works

1. Two simulated issuers publish Merkle roots for work history and certifications. The wallet stores the credentials, membership paths and a shared holder secret.
2. A browser worker checks the credentials locally. The circuit verifies both memberships, binds them to the same holder and enforces the job rules.
3. The application endpoint receives `proof` and `publicSignals`. It checks the job configuration, verifies the proof and records the nullifier in SQLite to prevent duplicate submissions.

## Run checks

Run these commands after setup. Tests start their own servers. Allow several minutes for proof generation.

| Command | Coverage |
| --- | --- |
| `npm test` | Original circuit, protocol vectors, issuers, wallet, API and Chrome workflow |
| `npm run test:certs` | 3,072 wallet and disclosure combinations, invalid witnesses and browser submissions |
| `npm run bench:summary -- --check` | Recompute the [summary](results/summary.csv) from [recorded trials](results/raw.csv) |

The [90 measured trials](docs/report.md) cover the original circuit only. See the [reproduction notes](docs/submission.md#audit-or-repeat-the-experiments) before rerunning benchmarks.

## Privacy limits

This teaching prototype uses synthetic credentials and trusted issuer snapshots. Wallets contain plaintext secrets. Keep them local, including the sample pack, which can identify its synthetic holders from their nullifiers. Duplicate detection applies to a wallet secret, so it cannot enforce one application per person. The demo provides no network anonymity, revocation or account recovery.
