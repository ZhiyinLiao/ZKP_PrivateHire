import { plonk } from "snarkjs";
import { digest } from "./inputs.js";
import { parseField, type JobConfig } from "./protocol.js";

export function exact(obj: unknown, keys: string[]) {
  return (
    !!obj &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((k) => Object.hasOwn(obj, k))
  );
}
const points = ["A", "B", "C", "Z", "T1", "T2", "T3", "Wxi", "Wxiw"];
const scalars = ["eval_a", "eval_b", "eval_c", "eval_s1", "eval_s2", "eval_zw"];
export function validShape(value: any, multi = false): boolean {
  try {
    if (!exact(value, ["proof", "publicSignals"])) return false;
    const { proof: p, publicSignals: s } = value;
    if (!Array.isArray(s) || s.length !== (multi ? 3 : 2)) return false;
    if (multi && parseField(s[2]) > 31n) return false;
    parseField(s[0]);
    parseField(s[1]);
    if (
      !exact(p, [...points, ...scalars, "protocol", "curve"]) ||
      p.protocol !== "plonk" ||
      p.curve !== "bn128"
    )
      return false;
    for (const k of scalars) parseField(p[k]);
    return points.every(
      (k) =>
        Array.isArray(p[k]) &&
        p[k].length === 3 &&
        p[k].every((n: unknown) => typeof n === "string" && /^(0|[1-9][0-9]{0,76})$/.test(n)),
    );
  } catch {
    return false;
  }
}
export async function verify(job: JobConfig, vk: any, packet: any) {
  if (!validShape(packet, vk.nPublic === 3) || packet.publicSignals[0] !== digest(job)) return false;
  try {
    return await plonk.verify(vk, packet.publicSignals, packet.proof);
  } catch {
    return false;
  }
}
