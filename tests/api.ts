import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { application } from "../server/api.js";
import { generate, job, change } from "./support.js";
import { verify } from "../shared/verify.js";
import { vk } from "./support.js";

async function test() {
  const { server, db } = application(mkdtempSync("build/api-") + "/test.sqlite", "test-only");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const req = (path: string, method = "GET", data?: unknown, admin = false) =>
    fetch("http://127.0.0.1:" + address.port + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(admin ? { Authorization: "Bearer test-only" } : {}),
      },
      body: JSON.stringify(data),
    });
  const count = () => db.prepare("SELECT count(*) AS n FROM applications").get()!.n;
  const path = "/jobs/17/applications";
  const submit = (p: unknown) => req(path, "POST", p).then((r) => r.status);
  assert.equal((await req("/jobs", "POST", { J: "17", t: "36" })).status, 401);
  assert.equal((await req(path)).status, 401);
  assert.equal((await req("/jobs", "POST", { J: "17", t: "36", Rw: "0" }, true)).status, 400);
  for (const J of ["17", "18"])
    assert.equal((await req("/jobs", "POST", { J, t: "36" }, true)).status, 201);
  assert.deepEqual(await (await req("/jobs/17")).json(), job);
  const p = await generate(job);
  for (const bad of [
    { ...p, N: "1" },
    { ...p, vk },
    { ...p, publicSignals: ["00", "1"] },
    { ...p, publicSignals: [...p.publicSignals, "1"] },
    { ...p, proof: { ...p.proof, s: "1" } },
  ])
    assert.equal(await submit(bad), 400);
  assert.equal(await submit({ ...p, publicSignals: ["1", p.publicSignals[1]] }), 412);
  assert.equal(await submit({ ...p, publicSignals: [p.publicSignals[0], "1"] }), 422);
  assert.equal(await submit({ ...p, proof: { ...p.proof, eval_a: "1" } }), 422);
  const weaker = change(job, "t", 1);
  const weakProof = await generate(weaker);
  assert(await verify(weaker, vk, weakProof));
  assert.equal(await submit(weakProof), 412);
  db.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON applications BEGIN SELECT RAISE(ABORT,'test failure'); END;",
  );
  assert.equal(await submit(p), 500);
  db.exec("DROP TRIGGER fail");
  assert.equal(count(), 0);
  console.log("PASS access, strict body, lowered threshold, invalid proof, database error; rows=0");
  const codes = await Promise.all(Array.from({ length: 10 }, () => submit(p)));
  assert.deepEqual(codes.sort(), [201, ...Array(9).fill(409)]);
  assert.equal(count(), 1);
  const rows = (await (await req(path, "GET", undefined, true)).json()) as object[];
  assert.equal(rows.length, 1);
  assert.deepEqual(Object.keys(rows[0]).sort(), ["created_at", "id", "status"]);
  console.log("PASS 10 concurrent requests: 1 x 201, 9 x 409, 1 row");
  const other = await generate(change(job, "J", 18));
  assert.equal((await req("/jobs/18/applications", "POST", other)).status, 201);
  assert.equal(count(), 2);
  const revised = change(change(job, "v", 2), "t", 37);
  assert.deepEqual(await (await req("/jobs/17", "PATCH", { t: "37" }, true)).json(), revised);
  assert.equal(await submit(p), 412);
  const fresh = await generate(revised);
  assert.equal(fresh.publicSignals[1], p.publicSignals[1]);
  assert.equal(await submit(fresh), 409);
  assert.equal((await req("/jobs/17", "PATCH", { open: false }, true)).status, 200);
  assert.equal(await submit(fresh), 410);
  assert.equal(count(), 2);
  console.log("PASS cross-job, stale policy, stable nullifier, closed job");
  server.close();
  db.close();
}
test().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
