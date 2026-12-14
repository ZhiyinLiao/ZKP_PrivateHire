import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  statSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import os from "node:os";
import { plonk } from "snarkjs";
import { artifacts, hash, json } from "../scripts/artifacts.js";
import { issueDemo } from "../scripts/demo.js";
import { issueWork } from "../issuers/work.js";
import { issueCert } from "../issuers/cert.js";
import { commitments } from "../wallet/check.js";
import { prepare } from "../wallet/prepare.js";
import { signals } from "../shared/inputs.js";
import { application } from "../server/api.js";
import { check, disclose } from "./baseline.js";

const out = "results/",
  raw = out + "raw.csv";
mkdirSync(out, { recursive: true });
mkdirSync("build", { recursive: true });
const tmp = mkdtempSync("build/bench-");
for (const file of ["raw.csv", "environment.json", "summary.csv"]) {
  if (existsSync(out + file)) copyFileSync(out + file, tmp + "/" + file);
}
const env = {
  started: new Date().toISOString(),
  cpu: os.cpus()[0].model,
  logicalCpus: os.cpus().length,
  ramBytes: os.totalmem(),
  os: os.type(),
  release: os.release(),
  arch: os.arch(),
  node: process.version,
  npm: process.env.npm_config_user_agent?.split(" ")[0],
  dependencies: json("package.json").dependencies,
  compiler: execFileSync("circom2", ["--version"], { encoding: "utf8" }).trim(),
  lock: hash("package-lock.json"),
  prover: "snarkjs fullProve singleThread, file inputs",
  timer: "performance.now (ms)",
  warmups: 3,
  trials: 30,
  credentials: 12,
  builds: [] as object[],
};
const save = () => writeFileSync(out + "environment.json", JSON.stringify(env, null, 2) + "\n");
writeFileSync(
  raw,
  "depth,phase,trial,status,prove_ms,verify_ms,merkle_ms,api_ms,db_ms,proof_bytes,packet_bytes,merkle_bytes\n",
);
save();

async function run() {
  const batch = issueDemo(4).wallets;
  const values = batch.map(commitments);
  for (const depth of [4, 8, 12]) {
    execFileSync(process.execPath, ["--import", "tsx", "scripts/build.ts", "--depth", String(depth)], {
      stdio: "inherit",
    });
    const { manifest, paths, vk } = artifacts(depth);
    const cost = json("build/d" + depth + "/cost.json");
    assert.equal(cost.circuitId, manifest.circuitId);
    const work = issueWork(
      batch.map((w, i) => ({ commitment: values[i].Bw, ...w.workCredential.attributes })),
      depth,
    );
    const cert = issueCert(
      batch.map((w, i) => ({ commitment: values[i].Bc, ...w.certCredential.attributes })),
      depth,
    );
    const wallets = batch.map((w, i) => ({
      ...w,
      workCredential: work.credentials[i],
      certCredential: cert.credentials[i],
    }));
    const trust = { work: work.snapshot, cert: cert.snapshot, depth, circuitId: manifest.circuitId };
    let dbMs = 0;
    const { server, db } = application(tmp + "/d" + depth + ".sqlite", "bench", undefined, {
      ...trust,
      transaction: (ms) => {
        dbMs = ms;
      },
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const addr = server.address();
    assert(addr && typeof addr !== "string");
    const url = "http://127.0.0.1:" + addr.port + "/jobs";
    const headers = { "Content-Type": "application/json" };
    const created = await fetch(url, {
      method: "POST",
      headers: { ...headers, Authorization: "Bearer bench" },
      body: JSON.stringify({ J: "17", t: "36" }),
    });
    assert.equal(created.status, 201);
    const job = await created.json();
    const witness = prepare(job, wallets[0], trust);
    const expected = signals(job, witness.s);
    const plain = disclose(wallets[0]);
    const other = disclose(wallets[1]);
    const mixed = check(job, { work: plain.work, cert: other.cert });
    assert(mixed && wallets[0].s !== wallets[1].s);
    assert(!check(job, { ...plain, work: { ...plain.work, m: "41" as typeof plain.work.m } }));
    assert(!check(job, disclose(wallets.find((w) => w.workCredential.attributes.m === "35")!)));
    env.builds.push({
      ...manifest,
      ...cost,
      wasm_bytes: statSync(paths.wasm).size,
      zkey_bytes: statSync(paths.zkey).size,
      baseline_accepts_mixed: mixed,
      roots: [job.Rw, job.Rc],
    });
    save();
    for (let i = 0; i < 33; i++) {
      const id = [depth, i < 3 ? "warmup" : "measure", i < 3 ? i + 1 : i - 2];
      try {
        assert(check(job, plain));
        const start = performance.now();
        const result = await plonk.fullProve(witness, paths.wasm, paths.zkey, undefined, undefined, {
          singleThread: true,
        });
        const prove = performance.now() - start;
        assert.deepEqual(result.publicSignals, expected);
        const v = performance.now();
        const ok = await plonk.verify(vk, result.publicSignals, result.proof);
        const verify = performance.now() - v;
        assert(ok);
        const m = performance.now();
        const accepted = check(job, plain);
        const merkle = performance.now() - m;
        assert(accepted);
        const body = JSON.stringify(result);
        dbMs = 0;
        const a = performance.now();
        const response = await fetch(url + "/17/applications", { method: "POST", headers, body });
        await response.text();
        const api = performance.now() - a;
        assert.equal(response.status, 201);
        assert(dbMs > 0);
        // Only this run's disposable database; remove the row outside timing.
        assert.equal(db.prepare("DELETE FROM applications").run().changes, 1);
        const row = [
          ...id,
          "ok",
          prove,
          verify,
          merkle,
          api,
          dbMs,
          Buffer.byteLength(JSON.stringify(result.proof)),
          Buffer.byteLength(body),
          Buffer.byteLength(JSON.stringify(plain)),
        ];
        appendFileSync(raw, row.join(",") + "\n");
        console.log(id.join("/"), Math.round(prove), "ms");
      } catch (error) {
        appendFileSync(raw, [...id, "failed", ...Array(8).fill("")].join(",") + "\n");
        throw error;
      }
    }
    server.close();
    db.close();
  }
  save();
  execFileSync(process.execPath, ["--import", "tsx", "bench/summary.ts"], { stdio: "inherit" });
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
