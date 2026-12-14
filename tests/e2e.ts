import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { application } from "../server/api.js";
import { site } from "../server/site.js";
import { validShape } from "../shared/verify.js";
import { json } from "../scripts/artifacts.js";

async function run() {
  const dir = mkdtempSync("build/browser-");
  const { server, db } = application(dir + "/e2e.sqlite", "e2e-only", await site());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  console.log("Chrome", browser.version(), dir);
  try {
    const admin = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    const app = await ctx.newPage();
    const logs: string[] = [],
      requests: { url: string; method: string; data: string; headers: object }[] = [];
    const monitor = (p: Page) => {
      p.on("console", (m) => logs.push(m.text()));
      p.on("pageerror", (e) => {
        logs.push(e.message);
        console.log("page error", e.name);
      });
    };
    monitor(admin);
    monitor(app);
    ctx.on("request", (r) =>
      requests.push({ url: r.url(), method: r.method(), data: r.postData() ?? "", headers: r.headers() }),
    );
    const status = async (p: Page, pattern: RegExp, timeout = 15000) => {
      try {
        await p.locator("#status").filter({ hasText: pattern }).waitFor({ timeout });
      } catch {
        throw Error("Expected " + pattern + "; page status " + (await p.locator("#status").textContent()));
      }
    };
    await admin.goto(url + "/admin");
    await admin.fill("#token", "e2e-only");
    for (const J of ["18", "17"]) {
      await admin.fill("#jid", J);
      await admin.click("#publish");
      await status(admin, new RegExp("岗位 " + J));
    }
    assert.equal(await admin.innerText("#count"), "0");
    await app.goto(url);
    await app.waitForFunction(() => !document.querySelector<HTMLInputElement>("#wallet")!.disabled);
    assert.equal(await app.inputValue("#jobs"), "17");
    const wallet = async (name: string) => app.setInputFiles("#wallet", "local/demo/" + name + ".json");
    const generate = async () => {
      await wallet("alice");
      await status(app, /检查通过/);
      await app.click("#generate");
      assert(await app.isDisabled("#generate"));
      await status(app, /证明已生成/, 180000);
      const body = await app.innerText("#payload");
      assert(validShape(JSON.parse(body)));
      assert.equal(await app.innerText("#bytes"), Buffer.byteLength(body) + " B");
      console.log("Local proof", await app.innerText("#elapsed"), await app.innerText("#bytes"));
      return body;
    };
    const checkStorage = async () => {
      const state = await ctx.storageState({ indexedDB: true });
      assert.deepEqual(state, { cookies: [], origins: [] });
      assert.deepEqual(
        await app.evaluate(async () => [
          localStorage.length,
          sessionStorage.length,
          (await indexedDB.databases()).length,
          (await caches.keys()).length,
          (await navigator.serviceWorker.getRegistrations()).length,
        ]),
        [0, 0, 0, 0, 0],
      );
    };
    // Hold the old list until the user has already moved to job 18.
    for (const page of [admin, app]) {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(
        "**/jobs",
        async (route) => {
          const response = await route.fetch();
          await gate;
          await route.fulfill({ response });
        },
        { times: 1 },
      );
      const started = page.waitForRequest("**/jobs");
      await page.click("#refresh");
      await started;
      await page.selectOption("#jobs", "18");
      if (page === admin) await status(page, /岗位 18/);
      else await page.locator("#version").filter({ hasText: "岗位 18" }).waitFor();
      const finished = page.waitForResponse("**/jobs");
      release();
      await (await finished).finished();
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      assert.equal(await page.inputValue("#jobs"), "18");
      await page.selectOption("#jobs", "17");
      if (page === admin) await status(page, /岗位 17/);
      else await page.waitForSelector("#wallet:enabled");
    }
    console.log("PASS delayed list cannot overwrite applicant or recruiter selection");
    const first = requests.length;
    await ctx.setOffline(true);
    assert.equal(await app.evaluate(() => navigator.onLine), false);
    await wallet("m35-10");
    await status(app, /资格不符/);
    assert((await app.isDisabled("#submit")) && (await app.isDisabled("#generate")));
    assert.equal(db.prepare("SELECT count(*) AS n FROM applications").get()!.n, 0);
    await wallet("alice");
    await status(app, /检查通过/);
    await app.click("#generate");
    await app.click("#cancel");
    await status(app, /已取消/);
    assert(await app.isDisabled("#submit"));
    const body = await generate();
    const transfers = () => requests.slice(first).filter((r) => !r.url.startsWith("blob:" + url + "/"));
    console.log(
      "Offline events",
      requests.slice(first).map((r) => new URL(r.url).protocol),
    );
    assert.equal(transfers().length, 0);
    await checkStorage();
    console.log("PASS offline import + proof, zero requests; local rejection, cancel, empty storage");
    await app.screenshot({ path: dir + "/app.png", fullPage: true });
    await ctx.setOffline(false);
    async function submit(expected: number, content: string) {
      const reply = app.waitForResponse(
        (r) => r.url().endsWith("/applications") && r.request().method() === "POST",
      );
      await app.click("#submit");
      const res = await reply;
      assert.equal(res.status(), expected);
      assert.equal(res.request().postData(), content);
      await status(app, expected === 201 ? /申请成功/ : /重复申请/);
    }
    await submit(201, body);
    const second = await generate();
    assert.notEqual(second, body);
    assert.deepEqual(JSON.parse(second).publicSignals, JSON.parse(body).publicSignals);
    await submit(409, second);
    const traffic = transfers();
    assert.equal(traffic.length, 2);
    for (const r of traffic) {
      assert.equal(r.url, url + "/jobs/17/applications");
      assert.equal(r.method, "POST");
      assert(!("authorization" in r.headers));
      assert(validShape(JSON.parse(r.data)));
    }
    await checkStorage();
    const privateWallet = json("local/demo/alice.json");
    const observed = JSON.stringify([requests, logs]);
    for (const value of [
      privateWallet.s,
      privateWallet.rw,
      privateWallet.rc,
      ...privateWallet.workCredential.siblings,
      ...privateWallet.certCredential.siblings,
      "alice.json",
      "m35-10.json",
      "workCredential",
      "certCredential",
      "siblingsW",
    ])
      assert(!observed.includes(value), "Private data in logs or traffic");
    await admin.click("#refresh");
    await admin.locator("#count").filter({ hasText: "1" }).waitFor();
    assert.equal(await admin.locator("#rows tr").count(), 1);
    assert.equal(await admin.locator("#rows td").count(), 3);
    assert.equal(await admin.locator("#rows td").nth(1).innerText(), "已验证");
    await admin.screenshot({ path: dir + "/admin.png", fullPage: true });
    console.log("PASS exact request bodies, separate admin session, 201/409, one verified row");
    await app.selectOption("#jobs", "18");
    assert(await app.isDisabled("#submit"));
    assert(!(await app.innerText("#payload")).includes("publicSignals"));
    const packet = JSON.parse(body);
    assert.equal((await ctx.request.post(url + "/jobs/18/applications", { data: packet })).status(), 412);
    packet.publicSignals[1] = "1";
    assert.equal((await ctx.request.post(url + "/jobs/17/applications", { data: packet })).status(), 422);
    assert.equal(db.prepare("SELECT count(*) AS n FROM applications").get()!.n, 1);
    assert.equal((await ctx.request.get(url + "/local/demo/alice.json")).status(), 404);
    await app.waitForFunction(() => !document.querySelector<HTMLInputElement>("#wallet")!.disabled);
    await wallet("alice");
    await status(app, /检查通过/);
    await app.click("#generate");
    const patch = await admin.request.patch(url + "/jobs/18", {
      headers: { Authorization: "Bearer e2e-only" },
      data: { t: "43" },
    });
    assert.equal(patch.status(), 200);
    await app.click("#refresh");
    await app.locator("#version").filter({ hasText: "v2" }).waitFor();
    assert(await app.isDisabled("#submit"));
    await wallet("alice");
    await status(app, /资格不符/);
    console.log("PASS updated policy cancels pending proof and rechecks threshold");
    await app.route("**/zk/wasm", (r) => r.fulfill({ body: "corrupt" }));
    await app.reload();
    await status(app, /资源校验失败/);
    assert(await app.isDisabled("#wallet"));
    console.log("PASS switch, stale proof, tampered N, private path denied, corrupted WASM blocked");
  } finally {
    await browser.close();
    server.close();
    db.close();
  }
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
