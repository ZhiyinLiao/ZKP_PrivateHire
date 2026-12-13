import { certLeaf, encodeField, parseField, type Decimal } from "../shared/protocol.js";
import { issueBatch, requireFields } from "./batch.js";

export const CERT_ID = encodeField(23n);
export interface CertRequest { commitment: Decimal; a: "0" | "1"; z: "0" | "1" }

export function issueCert(requests: CertRequest[], depth: number) {
  return issueBatch("cert", CERT_ID, depth, requests.map(request => {
    requireFields(request, ["commitment", "a", "z"]);
    const { a, z } = request;
    if (parseField(a) > 1n || parseField(z) > 1n) throw new RangeError("Invalid certification");
    const leaf = certLeaf(parseField(CERT_ID), parseField(request.commitment), BigInt(a), BigInt(z));
    return { leaf, attributes: { a, z } };
  }));
}
