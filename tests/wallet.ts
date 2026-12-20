import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { alice, change, generate, job, paths, trust, vk } from "./support.js";
import { prepare } from "../wallet/prepare.js";
import { json } from "../scripts/artifacts.js";
import { verify, validShape } from "../shared/verify.js";

async function run() {
  const packet = mkdtempSync("build/wallet-") + "/submission.json";
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "wallet/cli.ts",
      "--job",
      "demo/job.json",
      "--wallet",
      "local/demo/alice.json",
      "--out",
      packet,
    ],
    { stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/verify.ts", "demo/job.json", paths.vk, packet],
    { stdio: "inherit" },
  );
  const a = json(packet);
  assert(validShape(a));
  assert(!validShape({ ...a, s: "1" }));
  assert(!validShape({ ...a, proof: { ...a.proof, extra: "1" } }));
  assert(!(await verify(job, vk, { ...a, publicSignals: [...a.publicSignals].reverse() })));
  assert(!(await verify(job, vk, { ...a, proof: { ...a.proof, eval_a: "0" } })));
  assert(!(await verify(job, { ...vk, Qm: vk.Ql }, a)));
  assert.throws(() => prepare(job, {} as typeof alice, trust), /Missing credential/);
  assert.throws(() => prepare(job, json("local/demo/m35-10.json"), trust), /Ineligible/);
  assert.throws(() => prepare(job, json("local/demo/m42-00.json"), trust), /Ineligible/);
  assert.throws(
    () => prepare(job, { ...alice, certCredential: json("local/demo/bob.json").certCredential }, trust),
    /snapshot mismatch/,
  );
  assert.throws(() => prepare({ ...job, circuitId: "other" }, alice, trust), /version mismatch/);
  console.log("PASS standalone verification, shape, swapped signals, proof, wrong key, wallet errors");
  const b = await generate(job);
  assert(await verify(job, vk, b));
  assert.deepEqual(a.publicSignals, b.publicSignals);
  assert.notDeepEqual(a.proof, b.proof);
  const other = change(job, "J", 18),
    c = await generate(other);
  assert(await verify(other, vk, c));
  assert.notEqual(c.publicSignals[1], a.publicSignals[1]);
  assert(!(await verify(job, vk, c)));
  console.log("PASS randomized reproving and cross-job separation");
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
