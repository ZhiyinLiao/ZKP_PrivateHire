import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createIdentity, commitments, verifyWallet } from "../wallet/identity.js";
import { encodeField, parseField, expandedLeaf, type WalletRecord } from "../shared/protocol.js";
import { maskOf } from "../shared/certificates.js";
import { issueBatch } from "../issuers/batch.js";
import { issueWork } from "../issuers/work.js";
import { CERT_ID } from "../issuers/cert.js";

// Synthetic credentials are provisioned offline. Only public snapshots go to the server.
function issue() {
  const identities = Array.from({ length: 96 }, () => createIdentity());
  const values = identities.map(commitments);
  const work = issueWork(
    values.map(({ Bw }, i) => ({
      commitment: Bw,
      m: encodeField(BigInt([35, 36, 42][Math.floor(i / 32)])),
    })),
    8,
  );
  const cert = issueBatch(
    "cert",
    CERT_ID,
    8,
    values.map(({ Bc }, i) => {
      const a = i & 1 ? ("1" as const) : ("0" as const),
        z = i & 2 ? ("1" as const) : ("0" as const),
        extra = String(i % 32 >> 2);
      return {
        attributes: { a, z, extra },
        leaf: expandedLeaf(parseField(CERT_ID), parseField(Bc), BigInt(a), BigInt(z), BigInt(extra)),
      };
    }),
  );
  const wallets: WalletRecord[] = identities.map((id, i) => ({
    ...id,
    workCredential: work.credentials[i],
    certCredential: cert.credentials[i],
  }));
  return { work: work.snapshot, cert: cert.snapshot, wallets };
}
export function samples(dir = "local") {
  mkdirSync(dir, { recursive: true });
  const path = dir + "/certificate-samples-v2.json";
  if (!existsSync(path)) writeFileSync(path, JSON.stringify(issue()), { flag: "wx", mode: 0o600 });
  const data: ReturnType<typeof issue> = JSON.parse(readFileSync(path, "utf8"));
  if (
    data.wallets.length !== 96 ||
    data.wallets.some(
      (w, i) =>
        !verifyWallet(w, data.work, data.cert) ||
        maskOf(w.certCredential.attributes) !== i % 32 ||
        Number(w.workCredential.attributes.m) !== [35, 36, 42][Math.floor(i / 32)],
    )
  )
    throw Error("Invalid certificate sample pack");
  const publicPath = dir + "/certificate-roots-v2.json";
  const roots = JSON.stringify({ work: data.work, cert: data.cert });
  if (!existsSync(publicPath)) writeFileSync(publicPath, roots, { flag: "wx" });
  if (readFileSync(publicPath, "utf8") !== roots) throw Error("Demo roots mismatch");
  return data;
}
