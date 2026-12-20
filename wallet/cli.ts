import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { artifacts, json } from "../scripts/artifacts.js";
import { prove } from "./prepare.js";

async function run() {
  const {
    values: { job, wallet, out },
  } = parseArgs({
    options: { job: { type: "string" }, wallet: { type: "string" }, out: { type: "string" } },
  });
  if (!job || !wallet || !out) throw Error("Please provide --job --wallet --out");
  const { manifest, paths } = artifacts();
  const trust = { ...manifest, work: json("demo/work.json"), cert: json("demo/cert.json") };
  const result = await prove(json(job), json(wallet), trust, paths.wasm, paths.zkey);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(result), { flag: "wx", mode: 0o600 });
  console.log("Proof exported");
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(
      /^Missing credential|^Credential or issuer snapshot mismatch|^Ineligible|^Proof generation failed|^Out of memory|^Circuit version mismatch|^Please provide/.test(e.message)
        ? e.message
        : e.code === "EEXIST"
          ? "Output file already exists"
          : "Unable to read wallet, configuration or build artifacts",
    );
    process.exit(1);
  },
);
