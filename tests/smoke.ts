import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { plonk } from "snarkjs";

async function smoke() {
  mkdirSync("build/smoke", { recursive: true });
  const dir = mkdtempSync("build/smoke/run-");
  console.log("Artifacts:", dir);
  const options = { stdio: ["ignore", "inherit", "inherit"] as ("ignore" | "inherit")[], timeout: 60000 };
  execFileSync(process.execPath, ["tests/compile-smoke.cjs", dir], options);

  function snark(...args: string[]) {
    execFileSync("snarkjs", args, { ...options, cwd: dir });
  }

  // Fresh single-party parameters for this test only.
  const power = 6;
  snark("powersoftau", "new", "bn128", String(power), "initial.ptau");
  snark("powersoftau", "contribute", "initial.ptau", "contributed.ptau",
    "-n=smoke", "-e=" + randomBytes(32).toString("hex"));
  snark("powersoftau", "prepare", "phase2", "contributed.ptau", "final.ptau");
  snark("powersoftau", "verify", "final.ptau");
  const hash = createHash("sha256").update(readFileSync(dir + "/final.ptau")).digest("hex");
  writeFileSync(dir + "/SHA256SUMS", hash + "  final.ptau\n");
  console.log("final.ptau SHA-256:", hash);

  snark("plonk", "setup", "Smoke.r1cs", "final.ptau", "Smoke.zkey");
  snark("zkey", "export", "verificationkey", "Smoke.zkey", "verification_key.json");
  const key = JSON.parse(readFileSync(dir + "/verification_key.json", "utf8"));
  assert.equal(key.protocol, "plonk");
  assert.equal(key.nPublic, 1);
  assert.ok(Number.isInteger(key.power) && key.power > 0 && key.power <= power);
  console.log("PLONK domain:", 2 ** key.power, "capacity:", 2 ** power);

  const { proof, publicSignals } = await plonk.fullProve(
    { x: "7" }, dir + "/Smoke_js/Smoke.wasm", dir + "/Smoke.zkey");
  assert.deepEqual(publicSignals, ["49"]);
  assert.equal(await plonk.verify(key, publicSignals, proof), true);
  console.log("PASS x=7, [49] accepted");
  assert.equal(await plonk.verify(key, ["50"], proof), false);
  console.log("PASS same proof, [50] rejected");
}

// snarkjs keeps worker threads alive after verification.
smoke().then(() => process.exit(0), error => {
  console.error(error);
  process.exit(1);
});
