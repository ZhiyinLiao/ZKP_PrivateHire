# PrivateHire · Correctness matrix

All tests use synthetic inputs. The threshold is 36 months unless a case specifies otherwise. The table separates a failed witness, an invalid proof, a stale configuration and a duplicate. Each test command below runs through npm run.

| Test and case | Expected | Observed | Decision point |
|---|---|---|---|
| test:smoke, x=7 | Accept 49 and reject 50 for the same proof | Both outcomes matched | PLONK |
| test:protocol, fixed vector and four changes | Nine hashes agree in each case, invalid encodings rejected | 45 matches, 23 invalid encodings rejected | TypeScript and Circom |
| test:issuers, 12 holders at depths 4 and 8 | Reconstruct both roots, reject wrong attributes, path or issuer | Matched, including repeat-safe seeding and strict public snapshots | Issuer and wallet |
| test:circuit, 36 months with 10, 01 or 11 | Three proofs verify with only D,N | All three verified | PLONK |
| 35 months with AWS, 48 months with 00, second issued 00 | Reject each | Three failures | Threshold or OR |
| Combine credentials and original salts of two qualifying holders | Reject | Failed | Shared secret and Merkle root |
| m or t = 65536, t = p−1, a or z = 2, s = 0 | Reject with matching test roots | Six failures | Range, bit or nonzero constraints |
| Change months, sibling or direction, supply direction 2 on either path | Reject | Five failures | Membership or direction constraint |
| test:wallet, repeated proof and another job | Same job retains N, another changes N | Matched, randomized proofs differed | Wallet and independent verifier |
| Swapped signals, tampered evaluation, wrong key, extra fields | Reject | All rejected | Format, digest or PLONK |
| Missing credential, insufficient qualifications, mismatched owner or build | No export | Rejected in precheck | Local wallet |
| test:api, missing authorization or injected fields | Deny access and malformed bodies | 401 or 400 | API |
| Lower threshold and generate a real proof | Valid under weaker job only | 412 on original job | Trusted digest |
| Change D, N or proof | Reject | 412 for D, 422 for N and proof | Digest and PLONK |
| Simulated database failure | No row and no duplicate response | 500 and zero rows | SQLite rollback |
| Ten simultaneous submissions | Exactly one insertion | One 201, nine 409, one row | Transaction and unique key |
| Another job, revised rule, closed job | Accept other job, reject stale and duplicate, deny closed | 201, 412, 409, 410 | Job policy |
| test:e2e, offline before wallet import | Generate without HTTP, send only inspected packet after reconnect | No network transfer during proving, 201 then 409, one dashboard row | Chrome and API |
| Invalid wallet, changed job, new threshold during proof, corrupt WASM | Block submission or discard stale state | Matched, including late list responses and cancellation | Browser |
| Network, console, storage, dashboard and local wallet URL | No private wallet content | Checked samples absent, storage empty, three dashboard fields, wallet URL 404 | Browser and server |
| bench, use work and certification paths from different holders | Public path checks alone cannot detect mixing | Accepted by disclosure verifier at all three depths | Baseline limitation |

The enrollment process is simulated. Sampled traffic checks do not prove zero knowledge. The API retains a random receipt, job and employer identifiers, the nullifier and a timestamp. It does not store the raw proof or credentials. A person who obtains a new secret can evade per-secret duplicate detection.
