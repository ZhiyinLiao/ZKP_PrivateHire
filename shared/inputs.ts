import {
  encodeField,
  jobDigest,
  nullifier,
  parseField,
  type JobConfig,
  type WalletRecord,
} from "./protocol.js";

export function digest(job: JobConfig) {
  const { E, J, v, Iw, Ic, Rw, Rc, t } = job;
  return encodeField(
    jobDigest({
      E: parseField(E),
      J: parseField(J),
      v: parseField(v),
      Iw: parseField(Iw),
      Ic: parseField(Ic),
      Rw: parseField(Rw),
      Rc: parseField(Rc),
      t: parseField(t),
    }),
  );
}
export function signals(job: JobConfig, s: string) {
  return [digest(job), encodeField(nullifier(parseField(s), parseField(job.E), parseField(job.J)))];
}
// Raw mapping intentionally separate from policy checks for direct circuit tests.
export function inputs(job: JobConfig, wallet: WalletRecord, reveal = "0") {
  const { E, J, v, Iw, Ic, Rw, Rc, t } = job;
  const { s, rw, rc, workCredential: w, certCredential: c } = wallet;
  return {
    E,
    J,
    v,
    Iw,
    Ic,
    Rw,
    Rc,
    t,
    s,
    rw,
    rc,
    m: w.attributes.m,
    a: c.attributes.a,
    z: c.attributes.z,
    ...(c.attributes.extra === undefined ? {} : { extra: c.attributes.extra, reveal }),
    siblingsW: w.siblings,
    bitsW: w.bits,
    siblingsC: c.siblings,
    bitsC: c.bits,
  };
}
