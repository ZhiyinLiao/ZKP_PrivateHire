import { publicSnapshot } from "../server/registry.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildTree, verifyPath, type Snapshot } from "../shared/merkle.js";
import { emptyLeaf, encodeField, nodeHash, parseField, type WalletRecord } from "../shared/protocol.js";
import { commitments, createIdentity, verifyWallet } from "../wallet/identity.js";
import { issueWork } from "../issuers/work.js";
import { issueCert } from "../issuers/cert.js";
import { issueDemo, seedDemo } from "../scripts/demo.js";

test("ordered depth-4 tree, padding, full tree and bounds", () => {
  const leaves = Array.from({ length: 16 }, (_, i) => BigInt(i + 1));
  const tree = buildTree(leaves, 4);
  leaves.forEach((x, i) => assert(verifyPath(x, tree.path(i), { ...tree, depth: 4 })));
  assert.deepEqual(tree.path(5).bits, ["1", "0", "1", "0"]);
  assert.equal(tree.path(5).siblings[0], "5");
  let blank = emptyLeaf();
  let expected = nodeHash(1n, blank);
  for (let i = 1; i < 4; i++) {
    blank = nodeHash(blank, blank);
    expected = nodeHash(expected, blank);
  }
  assert.equal(buildTree([1n], 4).root, encodeField(expected));
  assert.equal(buildTree([], 4).root, encodeField(nodeHash(blank, blank)));
  assert.throws(() => buildTree([...leaves, 17n], 4));
  for (const d of [0, 1.5, 13]) assert.throws(() => buildTree([], d));
  for (const i of [-1, 16, 0.5]) assert.throws(() => tree.path(i));
});

test("independent issuer boundaries and secret-free responses", () => {
  const id = createIdentity();
  const { Bw, Bc } = commitments(id);
  assert.notEqual(Bw, Bc);
  const w = { commitment: Bw, m: encodeField(65535n) };
  const c = { commitment: Bc, a: "0", z: "0" } as const;
  const work = issueWork([w], 4);
  const cert = issueCert([c], 4);
  for (const result of [work, cert]) {
    const raw = JSON.stringify(result);
    for (const [key, secret] of Object.entries(id)) {
      assert(!raw.includes(JSON.stringify(key) + ":"));
      assert(!raw.includes(secret));
    }
  }
  assert.throws(() => issueWork([{ ...w, m: encodeField(65536n) }], 4));
  assert.throws(() => issueCert([JSON.parse('{"commitment":"1","a":"2","z":"0"}')], 4));
  for (const key of ["s", "rw", "rc"]) {
    assert.throws(() => issueWork([{ ...w, [key]: "1" }], 4));
    assert.throws(() => issueCert([{ ...c, [key]: "1" }], 4));
    assert.throws(() => commitments({ ...id, [key]: "0" }));
  }
});

function checkWallets(wallets: WalletRecord[], work: Snapshot, cert: Snapshot) {
  const valid = (w: WalletRecord) => verifyWallet(w, work, cert);
  assert.equal(wallets.length, 12);
  const secrets = wallets.flatMap(w => [w.s, w.rw, w.rc]);
  assert.equal(new Set(secrets).size, 36);
  assert(secrets.every(s => parseField(s) > 0n));
  const combos = new Set<string>();
  for (const w of wallets) {
    assert(valid(w));
    const { a, z } = w.certCredential.attributes;
    combos.add(w.workCredential.attributes.m + "-" + a + z);
  }
  for (const m of [35, 36, 42]) {
    for (const bits of ["00", "01", "10", "11"]) assert(combos.has(m + "-" + bits));
  }
  const [alice, bob] = wallets;
  for (const w of [alice, bob]) {
    const { a, z } = w.certCredential.attributes;
    assert(parseField(w.workCredential.attributes.m) >= 36n && (a === "1" || z === "1"));
  }
  // Use Bob's actual salt too, so the secret is the only binding mismatch.
  assert(!valid({ ...alice, rc: bob.rc, certCredential: bob.certCredential }));
  assert(!valid({ ...bob, rw: alice.rw, workCredential: alice.workCredential }));
  const bad = (edit: (w: WalletRecord) => void) => {
    const copy = structuredClone(alice);
    edit(copy);
    assert.equal(valid(copy), false);
  };
  bad(w => { w.workCredential.attributes.m = encodeField(41n); });
  bad(w => { w.certCredential.attributes.a = "1"; });
  for (const key of ["workCredential", "certCredential"] as const) {
    assert.equal(alice[key].bits[0], "0");
    assert.equal(bob[key].bits[0], "1");
    assert.notEqual(alice[key].siblings[0], bob[key].siblings[0]);
    bad(w => { w[key].siblings[0] = encodeField(0n); });
    bad(w => { w[key].bits[0] = "1"; });
    bad(w => { Object.assign(w[key].bits, { 0: "2" }); });
    bad(w => { w[key].siblings.pop(); });
    bad(w => { w[key].bits.pop(); });
    bad(w => { w[key].snapshotId += "-other"; });
    bad(w => { w[key].issuerId = encodeField(99n); });
    bad(w => { w[key].root = encodeField(0n); });
  }
  assert(!verifyWallet(alice, { ...work, depth: work.depth + 1 }, cert));
  assert(!verifyWallet(alice, { ...work, root: encodeField(0n) }, cert));
  assert(!verifyWallet(alice, { ...work, type: "cert" }, cert));
}

test("depth 4 offline verification and targeted mutations", () => {
  const { wallets, work, cert } = issueDemo(4);
  checkWallets(wallets, work, cert);
});

test("depth 8 exports, offline verification, privacy and repeat safety", t => {
  const base = mkdtempSync(join(tmpdir(), "privatehire-issuers-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const personal = join(base, "local/wallets");
  mkdirSync(personal, { recursive: true });
  const sentinel = join(personal, "alice.json");
  writeFileSync(sentinel, "personal");
  assert.equal(seedDemo(base), "created");
  const priv = join(base, "local/demo");
  const pub = join(base, "demo");
  const read = (path: string) => readFileSync(path, "utf8");
  const files = [priv, pub].flatMap(dir => readdirSync(dir).map(name => join(dir, name)));
  const before = files.map(read);
  assert.equal(seedDemo(base), "reused");
  assert.deepEqual(files.map(read), before);
  assert.equal(read(sentinel), "personal");
  const wallets: WalletRecord[] = readdirSync(priv).sort().map(n => JSON.parse(read(join(priv, n))));
  assert.deepEqual(readdirSync(pub).sort(), ["cert.json", "job.json", "work.json"]);
  const load = (name: string) => JSON.parse(read(join(pub, name + ".json")));
  const work = load("work"), cert = load("cert"), job = load("job");
  for (const snapshot of [work, cert]) {
    assert.deepEqual(Object.keys(snapshot).sort(), ["depth", "issuerId", "root", "snapshotId", "type"]);
    assert.equal(snapshot.depth, 8);
  }
  assert.deepEqual(job, { E: "13", J: "17", v: "1", Iw: "19", Ic: "23", t: "36",
    Rw: work.root, Rc: cert.root, depth: 8 });
  checkWallets(wallets, work, cert);
  const exports = JSON.stringify([job, work, cert]);
  for (const w of wallets) for (const value of [w.s, w.rw, w.rc]) assert(!exports.includes(value));
  writeFileSync(join(pub, "job.json"), "{}");
  assert.throws(() => seedDemo(base), /mismatch/);
  assert.equal(read(join(pub, "job.json")), "{}");
  rmSync(join(pub, "job.json"));
  assert.throws(() => seedDemo(base), /Incomplete/);
  assert.equal(read(sentinel), "personal");
});

test("registry rejects private fields and malformed public snapshots before export", () => {
  const {work} = issueDemo(4);
  assert.deepEqual(publicSnapshot(work, "work", 4), work);
  for (const extra of ["s", "rw", "rc", "credentials", "attributes"]) {
    assert.throws(() => publicSnapshot({...work, [extra]:"private"}, "work", 4));
  }
  assert.throws(() => publicSnapshot(work, "cert", 4));
  assert.throws(() => publicSnapshot(work, "work", 8));
  assert.throws(() => publicSnapshot({...work, snapshotId:""}, "work", 4));
  assert.throws(() => publicSnapshot({...work, root:"01" as typeof work.root}, "work", 4));
});
