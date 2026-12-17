import { maskOf } from "../shared/certificates.js";
import { plonk } from "snarkjs";
import { inputs, signals } from "../shared/inputs.js";
import type { Snapshot } from "../shared/merkle.js";
import { parseField, type JobConfig, type WalletRecord } from "../shared/protocol.js";
import { verifyWallet } from "./check.js";

export type Trust = { work: Snapshot; cert: Snapshot; circuitId: string; depth: number };
export function prepare(job: JobConfig, w: WalletRecord, trust: Trust, reveal = "0") {
  if (!w?.workCredential || !w.certCredential) throw Error("缺少凭证");
  if (job.circuitId !== trust.circuitId || job.depth !== trust.depth) throw Error("电路版本不匹配");
  const { work, cert } = trust;
  if (
    work.depth !== job.depth ||
    cert.depth !== job.depth ||
    work.issuerId !== job.Iw ||
    cert.issuerId !== job.Ic ||
    work.root !== job.Rw ||
    cert.root !== job.Rc ||
    !verifyWallet(w, work, cert)
  )
    throw Error("快照不一致或凭证不匹配");
  const { a, z, extra } = w.certCredential.attributes;
  if (
    parseField(job.t) > 65535n ||
    parseField(w.workCredential.attributes.m) < parseField(job.t) ||
    (extra === undefined && a !== "1" && z !== "1")
  )
    throw Error("资格不符");
  const shown = parseField(reveal);
  if (
    shown > 31n ||
    (extra === undefined && shown !== 0n) ||
    Number(shown) & ~maskOf(w.certCredential.attributes)
  )
    throw Error("未持有所选证书");
  return inputs(job, w, reveal);
}
export async function prove(
  job: JobConfig,
  w: WalletRecord,
  trust: Trust,
  wasm: string | Uint8Array,
  zkey: string | Uint8Array,
  reveal = "0",
) {
  const data = prepare(job, w, trust, reveal);
  try {
    const result = await plonk.fullProve(data, wasm, zkey, undefined, undefined, { singleThread: true });
    const expected: string[] = signals(job, w.s);
    if (w.certCredential.attributes.extra !== undefined) expected.push(reveal);
    if (JSON.stringify(result.publicSignals) !== JSON.stringify(expected)) throw Error();
    return { proof: result.proof, publicSignals: result.publicSignals };
  } catch (e) {
    if (e instanceof RangeError || /memory|allocation/i.test(String(e))) throw Error("内存不足");
    throw Error("证明生成失败");
  }
}
