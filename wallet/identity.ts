import { randomBytes } from "node:crypto";
import { verifyPath, type Snapshot } from "../shared/merkle.js";
import {
  MODULUS, certLeaf, commitment, encodeField, parseField, workLeaf, type WalletRecord,
} from "../shared/protocol.js";

type Identity = Pick<WalletRecord, "s" | "rw" | "rc">;

function randomScalar() {
  for (;;) {
    const n = BigInt("0x" + randomBytes(32).toString("hex"));
    if (n > 0n && n < MODULUS) return encodeField(n);
  }
}

export function createIdentity(): Identity {
  return { s: randomScalar(), rw: randomScalar(), rc: randomScalar() };
}

export function commitments({ s, rw, rc }: Identity) {
  const [secret, workSalt, certSalt] = [s, rw, rc].map(parseField);
  if (!secret || !workSalt || !certSalt) throw new Error("Zero secret or salt");
  return {
    Bw: encodeField(commitment(secret, workSalt)),
    Bc: encodeField(commitment(secret, certSalt)),
  };
}

export function verifyWallet(wallet: WalletRecord, work: Snapshot, cert: Snapshot): boolean {
  try {
    const { workCredential: w, certCredential: c } = wallet;
    if (work.type !== "work" || cert.type !== "cert") return false;
    for (const [credential, snapshot] of [[w, work], [c, cert]] as const) {
      if (!snapshot.snapshotId || credential.snapshotId !== snapshot.snapshotId ||
          credential.issuerId !== snapshot.issuerId || credential.root !== snapshot.root) return false;
    }
    const { Bw, Bc } = commitments(wallet);
    const m = parseField(w.attributes.m);
    const a = parseField(c.attributes.a);
    const z = parseField(c.attributes.z);
    if (m > 65535n || a > 1n || z > 1n) return false;
    return verifyPath(workLeaf(parseField(work.issuerId), parseField(Bw), m), w, work) &&
      verifyPath(certLeaf(parseField(cert.issuerId), parseField(Bc), a, z), c, cert);
  } catch {
    return false;
  }
}
