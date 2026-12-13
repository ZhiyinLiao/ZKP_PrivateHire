import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { wtns } from "snarkjs";
import {
  MODULUS, parseField, encodeField, commitment, workLeaf, certLeaf,
  emptyLeaf, nodeHash, jobDigest, nullifier,
} from "../shared/protocol.js";

const order = ["D", "N", "Bw", "Bc", "Lw", "Lc", "empty", "node", "reverse"] as const;
type Output = typeof order[number];
type Input = Record<"s" | "rw" | "rc" | "m" | "a" | "z" | "E" | "J" | "v" |
  "Iw" | "Ic" | "Rw" | "Rc" | "t", string>;

function testEncoding() {
  const p = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
  assert.equal(MODULUS, p);
  for (const n of [0n, 1n, 9007199254740993n, p - 1n]) {
    assert.equal(parseField(encodeField(n)), n);
    assert.equal(encodeField(n), n.toString());
  }
  const invalid = ["", "00", "01", "-1", "-0", "+1", " 1", "1 ", "1\n", "1.0",
    "1e3", "0x1", "１", p.toString(), (p + 1n).toString(), "9".repeat(1000),
    0, 1n, false, null, undefined, ["1"], {}];
  for (const value of invalid) assert.throws(() => parseField(value));
  for (const value of [-1n, p]) {
    assert.throws(() => encodeField(value), RangeError);
    assert.throws(() => commitment(value, 1n), RangeError);
  }
  console.log("PASS encoding: 4 round trips,", invalid.length, "invalid inputs rejected");
}

function evaluate(input: Input) {
  const fields = Object.fromEntries(Object.entries(input).map(([k, v]) =>
    [k, parseField(v)])) as Record<keyof Input, bigint>;
  const { s, rw, rc, m, a, z, Iw, Ic, E, J } = fields;
  const Bw = commitment(s, rw);
  const Bc = commitment(s, rc);
  const Lw = workLeaf(Iw, Bw, m);
  const Lc = certLeaf(Ic, Bc, a, z);
  return { D: jobDigest(fields), N: nullifier(s, E, J), Bw, Bc, Lw, Lc,
    empty: emptyLeaf(), node: nodeHash(Lw, Lc), reverse: nodeHash(Lc, Lw) };
}

async function run() {
  testEncoding();
  const { input, expected }: { input: Input; expected: Record<Output, string> } =
    JSON.parse(readFileSync("tests/fixtures/vectors.json", "utf8"));
  mkdirSync("build/protocol", { recursive: true });
  const dir = mkdtempSync("build/protocol/run-");
  execFileSync(process.execPath, ["tests/compile.cjs", dir, "circuits/HashVectors.circom"],
    { stdio: ["ignore", "inherit", "inherit"], timeout: 60000 });
  const base = dir + "/HashVectors";
  const symbols = readFileSync(base + ".sym", "utf8").trim().split("\n");
  order.forEach((name, i) => {
    const [, index, , label] = symbols[i].split(",");
    assert.equal(index, String(i + 1));
    assert.equal(label, "main." + name);
  });
  assert.notEqual(expected.node, expected.reverse);
  const cases: [string, Partial<Input>, Output[]][] = [
    ["baseline", {}, []],
    ["version", { v: "4" }, ["D"]],
    ["job", { J: "18" }, ["D", "N"]],
    ["work salt", { rw: "102" }, ["Bw", "Lw", "node", "reverse"]],
    ["cert salt", { rc: "203" }, ["Bc", "Lc", "node", "reverse"]],
  ];
  for (const [name, patch, changed] of cases) {
    const sample = { ...input, ...patch };
    const ts = evaluate(sample);
    const file = dir + "/" + name.replace(" ", "-") + ".wtns";
    await wtns.calculate(sample, base + "_js/HashVectors.wasm", file);
    assert.equal(await wtns.check(base + ".r1cs", file), true, name);
    const witness = await wtns.exportJson(file);
    assert.ok(Array.isArray(witness));
    order.forEach((key, i) => {
      const value = encodeField(ts[key]);
      assert.equal(String(witness[i + 1]), value, name + " Circom " + key);
      if (changed.includes(key)) assert.notEqual(value, expected[key], name + " " + key);
      else assert.equal(value, expected[key], name + " " + key);
    });
    console.log("PASS", name, "9/9, R1CS satisfied");
  }
}

run().then(() => process.exit(0), error => {
  console.error(error);
  process.exit(1);
});
