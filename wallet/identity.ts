import { randomBytes } from "node:crypto";
import { MODULUS, encodeField, type WalletRecord } from "../shared/protocol.js";
export { commitments, verifyWallet } from "./check.js";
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
