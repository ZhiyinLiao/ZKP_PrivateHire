import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import assert from "node:assert/strict";
import { artifacts, hash, json, files } from "./artifacts.js";

const depth = Number(process.argv[3] ?? 8);
assert(
  [4, 8, 12].includes(depth) &&
    (!process.argv[2] || ["--depth", "--certificates"].includes(process.argv[2])),
);
const multi = process.argv[2] === "--certificates";
const dir = multi ? "build/multi/" : "build/d" + depth + "/";
mkdirSync(dir, { recursive: true });
mkdirSync("params", { recursive: true });
const ptau = "params/pot_final.ptau";
const url = "https://circom.info/powersOfTau28_hez_final_16.ptau";
const blake2b =
  "6a6277a2f74e1073601b4f9fed6e1e55226917efb0f0db8a07d98ab01df1ccf43eb0e8c3159432acd4960e2f29fe84a4198501fa54c8dad9e43297453efec125";
function run(cmd: string, ...args: string[]) {
  execFileSync(cmd, args, { stdio: ["ignore", "inherit", "inherit"] });
}
if (!existsSync(ptau)) {
  run("curl", "-fsSL", "--retry", "2", url, "-o", ptau + ".part");
  assert.equal(hash(ptau + ".part", "blake2b512"), blake2b);
  renameSync(ptau + ".part", ptau);
}
assert.equal(hash(ptau, "blake2b512"), blake2b);
const source = multi ? "circuits/Certificates.circom" : "circuits/Eligibility.circom";
let entry = source;
if (depth !== 8) {
  entry = dir + "Eligibility.circom";
  writeFileSync(
    entry,
    readFileSync(source, "utf8")
      .replace('"MerklePath.circom"', '"../../circuits/MerklePath.circom"')
      .replace("../node_modules", "../../node_modules")
      .replace("Eligibility(8)", "Eligibility(" + depth + ")"),
  );
}
run(process.execPath, "tests/compile.cjs", dir, entry);
if (multi)
  for (const name of ["r1cs", "sym"]) {
    const ext = "." + name;
    renameSync(dir + "Certificates" + ext, dir + "Eligibility" + ext);
  }
if (multi) {
  mkdirSync(dir + "Eligibility_js", { recursive: true });
  renameSync(dir + "Certificates_js/Certificates.wasm", dir + files.wasm);
}
const order = multi ? ["D", "N", "M"] : ["D", "N"];
const symbols = readFileSync(dir + files.sym, "utf8").split("\n");
assert.deepEqual(
  symbols.slice(0, order.length).map((x) => x.split(",")[3]),
  order.map((k) => "main." + k),
);
function measuredCommand(...args: string[]) {
  const start = performance.now();
  const output = execFileSync("snarkjs", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  const ms = performance.now() - start;
  console.log(output);
  return { ms, output };
}
const info = measuredCommand("r1cs", "info", dir + files.r1cs);
const setup = measuredCommand("plonk", "setup", dir + files.r1cs, ptau, dir + files.zkey);
const r1cs = Number(info.output.match(/# of Constraints:\s*(\d+)/)?.[1]);
const gates = Number(setup.output.match(/Plonk constraints:\s*(\d+)/)?.[1]);
assert(r1cs > 0 && gates > 0, "Missing build counts");
run("snarkjs", "zkey", "export", "verificationkey", dir + files.zkey, dir + files.vk);
const vk = json(dir + files.vk);
assert(vk.protocol === "plonk" && vk.power <= 16 && vk.nPublic === order.length);
const sha256 = Object.fromEntries(Object.entries(files).map(([k, name]) => [k, hash(dir + name)]));
const manifest = {
  depth,
  circuitId: "plonk-" + sha256.zkey,
  order,
  sha256,
  domain: 2 ** vk.power,
  options: ["--r1cs", "--wasm", "--sym", "--inspect", "--O1"],
  parameters: { url, blake2b, power: 16 },
};
writeFileSync(dir + "manifest.json", JSON.stringify(manifest, null, 2));
console.log(artifacts(depth, multi).manifest);
writeFileSync(
  dir + "cost.json",
  JSON.stringify({ r1cs, gates, setup_ms: setup.ms, circuitId: manifest.circuitId }),
);
