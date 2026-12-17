import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

export const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
export const hash = (path: string, alg = "sha256") =>
  createHash(alg).update(readFileSync(path)).digest("hex");
export const files = {
  wasm: "Eligibility_js/Eligibility.wasm",
  zkey: "Eligibility.zkey",
  vk: "verification_key.json",
  r1cs: "Eligibility.r1cs",
  sym: "Eligibility.sym",
};
export function artifacts(depth = 8, multi = false) {
  const dir = multi ? "build/multi/" : "build/d" + depth + "/";
  const manifest = json(dir + "manifest.json");
  const paths = { ...files };
  assert.equal(manifest.depth, depth);
  assert.deepEqual(manifest.order, multi ? ["D", "N", "M"] : ["D", "N"]);
  for (const k of Object.keys(files) as (keyof typeof files)[]) {
    paths[k] = dir + files[k];
    assert.equal(hash(paths[k]), manifest.sha256[k], "Invalid " + k);
  }
  assert.equal(manifest.circuitId, "plonk-" + manifest.sha256.zkey);
  return { manifest, paths, vk: json(paths.vk) };
}
