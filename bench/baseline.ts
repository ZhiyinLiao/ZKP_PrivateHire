import { verifyPath } from "../shared/merkle.js";
import {
  certLeaf,
  workLeaf,
  parseField as parse,
  type JobConfig,
  type WalletRecord,
} from "../shared/protocol.js";
import { commitments } from "../wallet/check.js";

export function disclose(w: WalletRecord) {
  const { Bw, Bc } = commitments(w);
  const { workCredential: work, certCredential: cert } = w;
  return {
    work: { Bw, ...work.attributes, siblings: work.siblings, bits: work.bits },
    cert: { Bc, ...cert.attributes, siblings: cert.siblings, bits: cert.bits },
  };
}

// Issuer IDs and the v1 format are fixed by the verifier's job and protocol.
export function check(job: JobConfig, { work, cert }: ReturnType<typeof disclose>) {
  const m = parse(work.m),
    a = parse(cert.a),
    z = parse(cert.z);
  return (
    m <= 65535n &&
    m >= parse(job.t) &&
    a <= 1n &&
    z <= 1n &&
    a + z > 0n &&
    verifyPath(workLeaf(parse(job.Iw), parse(work.Bw), m), work, { root: job.Rw, depth: job.depth }) &&
    verifyPath(certLeaf(parse(job.Ic), parse(cert.Bc), a, z), cert, { root: job.Rc, depth: job.depth })
  );
}
