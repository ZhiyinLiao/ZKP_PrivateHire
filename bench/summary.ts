import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const read = (name: string) => readFileSync("results/" + name, "utf8");
const env = JSON.parse(read("environment.json"));
const [header, ...rows] = read("raw.csv").trim().split(/\r?\n/);
const metrics = [
  "prove_ms",
  "verify_ms",
  "merkle_ms",
  "api_ms",
  "db_ms",
  "proof_bytes",
  "packet_bytes",
  "merkle_bytes",
];
assert.equal(header, ["depth", "phase", "trial", "status", ...metrics].join(","));
assert.equal(env.warmups, 3);
assert.equal(env.trials, 30);
assert.equal(rows.length, 99, "Expected all 9 warmups and 90 measurements");
assert.equal(env.builds.length, 3);
const lines = [
  [
    "depth",
    "n",
    "r1cs",
    "gates",
    "domain",
    "setup_ms",
    "wasm_bytes",
    "zkey_bytes",
    ...metrics.flatMap((key) => [key + "_median", key + "_p95"]),
  ].join(","),
];
for (const [index, depth] of [4, 8, 12].entries()) {
  const build = env.builds[index];
  assert.equal(build.depth, depth);
  assert(
    build.baseline_accepts_mixed &&
      build.gates <= build.domain &&
      build.domain <= 2 ** build.parameters.power,
  );
  const records = rows
    .slice(33 * index, 33 * index + 33)
    .map((row, i) => {
      const fields = row.split(",");
      assert.equal(fields.length, 12);
      assert.deepEqual(fields.slice(0, 4), [
        String(depth),
        i < 3 ? "warmup" : "measure",
        String(i < 3 ? i + 1 : i - 2),
        "ok",
      ]);
      const nums = fields.slice(4).map(Number);
      assert(nums.every((x) => Number.isFinite(x) && x > 0));
      assert(nums.slice(5).every(Number.isInteger));
      assert(nums[3] >= nums[4] && nums[6] > nums[5]);
      return nums;
    })
    .slice(3);
  const statistics = metrics.flatMap((_, i) => {
    const sorted = records.map((row) => row[i]).sort((a, b) => a - b);
    const n = sorted.length;
    return [(sorted[n / 2 - 1] + sorted[n / 2]) / 2, sorted[Math.ceil(0.95 * n) - 1]].map((x) =>
      Number(x.toFixed(6)),
    );
  });
  lines.push(
    [
      depth,
      records.length,
      build.r1cs,
      build.gates,
      build.domain,
      build.setup_ms.toFixed(3),
      build.wasm_bytes,
      build.zkey_bytes,
      ...statistics,
    ].join(","),
  );
}
const csv = lines.join("\n") + "\n";
if (process.argv.includes("--check")) assert.equal(read("summary.csv"), csv);
else writeFileSync("results/summary.csv", csv);
console.log(csv);
