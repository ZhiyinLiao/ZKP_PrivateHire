import assert from "node:assert/strict";
import { plonk, wtns } from "snarkjs";
import { artifacts } from "../scripts/artifacts.js";
import { issueWork } from "../issuers/work.js";
import { commitments } from "../wallet/identity.js";
import { issueDemo } from "../scripts/demo.js";
import { inputs, signals } from "../shared/inputs.js";
import { buildTree } from "../shared/merkle.js";
import { certLeaf, commitment, workLeaf, encodeField as f } from "../shared/protocol.js";

const { paths, vk, manifest } = artifacts();
const { work, cert, wallets } = issueDemo(8);
const job = {
  E: f(13n),
  J: f(17n),
  v: f(1n),
  t: f(36n),
  Iw: work.issuerId,
  Ic: cert.issuerId,
  Rw: work.root,
  Rc: cert.root,
  depth: 8,
  circuitId: manifest.circuitId,
};
const alice = inputs(job, wallets[0]),
  bob = inputs(job, wallets[1]);
type Raw = Record<string, string | string[]>;
// Rebuild both test roots to isolate invalid values from membership failures.
function isolated(patch: Record<string, string>) {
  const x = { ...alice, ...patch };
  const w = buildTree([workLeaf(BigInt(x.Iw), commitment(BigInt(x.s), BigInt(x.rw)), BigInt(x.m))], 8);
  const c = buildTree(
    [certLeaf(BigInt(x.Ic), commitment(BigInt(x.s), BigInt(x.rc)), BigInt(x.a), BigInt(x.z))],
    8,
  );
  return { ...x, Rw: w.root, Rc: c.root, siblingsW: w.path(0).siblings, siblingsC: c.path(0).siblings };
}
async function run() {
  for (const bits of ["10", "01", "11"]) {
    const w = wallets.find(
      (w) =>
        w.workCredential.attributes.m === "36" &&
        w.certCredential.attributes.a + w.certCredential.attributes.z === bits,
    )!;
    const result = await plonk.fullProve(inputs(job, w), paths.wasm, paths.zkey);
    assert.deepEqual(result.publicSignals, signals(job, w.s));
    assert(await plonk.verify(vk, result.publicSignals, result.proof));
    console.log("PASS 36", bits, "PLONK verified [D,N]");
  }
  const none = wallets.find(
    (w) => w.certCredential.attributes.a === "0" && w.certCredential.attributes.z === "0",
  )!;
  const issued = issueWork([{ commitment: commitments(none).Bw, m: f(48n) }], 8);
  const bad: Record<string, Raw> = {
    "35 months": inputs(
      job,
      wallets.find((w) => w.workCredential.attributes.m === "35" && w.certCredential.attributes.a === "1")!,
    ),
    "48 no cert": inputs(
      { ...job, Rw: issued.snapshot.root },
      { ...none, workCredential: issued.credentials[0] },
    ),
    "issued no cert": inputs(job, none),
    mixed: { ...alice, rc: bob.rc, a: bob.a, z: bob.z, siblingsC: bob.siblingsC, bitsC: bob.bitsC },
    "m overflow": isolated({ m: "65536" }),
    "t overflow": isolated({ t: "65536" }),
    "negative t": isolated({
      t: "21888242871839275222246405745257275088548364400416034343698204186575808495616",
    }),
    "nonbit a": isolated({ a: "2", z: "1" }),
    "nonbit z": isolated({ a: "1", z: "2" }),
    "zero secret": isolated({ s: "0" }),
    "altered m": { ...alice, m: "43" },
    sibling: { ...alice, siblingsC: ["0", ...alice.siblingsC.slice(1)] },
    direction: { ...alice, bitsW: ["1", ...alice.bitsW.slice(1)] },
    "nonbit W": { ...alice, bitsW: ["2", ...alice.bitsW.slice(1)] },
    "nonbit C": { ...alice, bitsC: ["2", ...alice.bitsC.slice(1)] },
  };
  for (const [label, x] of Object.entries(bad)) {
    await assert.rejects(
      wtns.calculate(x, paths.wasm, { type: "mem" }),
      /Assert Failed|Error in template/i,
      label,
    );
    console.log("PASS rejected", label);
  }
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
