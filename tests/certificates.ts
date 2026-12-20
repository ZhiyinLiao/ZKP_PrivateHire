import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { application } from "../server/api.js";
import { site } from "../server/site.js";
import { certificateSandbox } from "../server/sandbox.js";
import { samples } from "../server/samples.js";
import { verifyWallet } from "../wallet/check.js";
import { prepare } from "../wallet/prepare.js";
import { inputs } from "../shared/inputs.js";
import { artifacts } from "../scripts/artifacts.js";
import { wtns } from "snarkjs";
async function run() {
  const dir = mkdtempSync("build/cert-test-");
  const pack = samples(dir);
  const expanded = await certificateSandbox(dir, "cert-test");
  const { server, db } = application(
    dir + "/normal.sqlite",
    "cert-test",
    await site(),
    undefined,
    expanded.server,
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const job = (await (await fetch(url + "/certs/jobs/101")).json()) as any;
    const { manifest, paths } = artifacts(8, true);
    const trust = { ...pack, depth: 8, circuitId: manifest.circuitId };
    let checked = 0, accepted = 0;
    for (const [i, w] of pack.wallets.entries()) {
      for (let m = 0; m < 32; m++) {
        const check = () => prepare(job, w, trust, String(m));
        if (i < 32) assert.throws(check, /Ineligible/);
        else if (m & ~(i % 32)) assert.throws(check, /do not hold/);
        else {
          check();
          accepted++;
        }
        checked++;
      }
    }
    // Two qualifying experience levels. Each bit is absent, held privately, or disclosed.
    assert.equal(checked, 96 * 32);
    assert.equal(accepted, 2 * 3 ** 5);
    console.log("PASS local precheck:", accepted, "of", checked, "wallet/mask pairs accepted");
    const other = pack.wallets[65];
    const mixed = { ...other, rc: pack.wallets[33].rc, certCredential: pack.wallets[33].certCredential };
    await assert.rejects(wtns.calculate(inputs(job, mixed, "1"), paths.wasm, { type: "mem" }));
    const bad = structuredClone(pack.wallets[36]);
    bad.certCredential.attributes.extra = "2";
    assert(!verifyWallet(bad, pack.work, pack.cert));
    for (const [i, m] of [
      [32, "1"],
      [36, "8"],
      [63, "32"],
      [31, "0"],
    ] as const)
      await assert.rejects(wtns.calculate(inputs(job, pack.wallets[i], m), paths.wasm, { type: "mem" }));
    await assert.rejects(wtns.calculate(inputs(job, bad), paths.wasm, { type: "mem" }));
    console.log("PASS six invalid witnesses rejected by the circuit", dir);
    const page = await browser.newPage({
      viewport: { width: 1280, height: 960 },
      deviceScaleFactor: 2,
      locale: "en-US",
    });
    page.on("pageerror", (e) => console.log(e.message));
    assert.equal((await page.request.get(url + "/certs/examples")).status(), 404);
    assert.equal((await page.request.get(url + "/certs/local/certificate-samples-v2.json")).status(), 404);
    await page.goto(url + "/");
    await page.click("#switcher");
    await page.waitForSelector("#applySample:enabled");
    const check = async (pattern: RegExp) => {
      await page.click("#applySample");
      await page.locator("#status").filter({ hasText: pattern }).waitFor();
    };
    await page.setInputFiles("#pack", dir + "/certificate-samples-v2.json");
    await page.selectOption("#experience", "35");
    await check(/Ineligible/);
    await page.selectOption("#experience", "36");
    const submit = async (mask: string) => {
      await check(/Checks passed/);
      await page.click("#generate");
      await page
        .locator("#status")
        .filter({ hasText: /Proof ready/ })
        .waitFor({ timeout: 180000 });
      assert.match(await page.innerText("#claimPreview"), new RegExp("M = " + mask));
      const packet = JSON.parse(await page.innerText("#payload"));
      assert.equal(packet.publicSignals[2], mask);
      const fake = structuredClone(packet);
      fake.publicSignals[2] = "31";
      assert.equal(
        (await page.request.post(url + "/certs/jobs/101/applications", { data: fake })).status(),
        422,
      );
      const response = page.waitForResponse((r) => r.url().endsWith("/applications"));
      await page.click("#submit");
      const res = await response;
      assert.equal(res.status(), 201);
      assert.deepEqual(Object.keys(res.request().postDataJSON()).sort(), ["proof", "publicSignals"]);
      console.log(
        "PASS verified voluntary disclosure",
        mask,
        await page.innerText("#elapsed"),
        await page.innerText("#bytes"),
      );
    };
    await submit("0");
    for (let i = 0; i < 5; i++) {
      await page.check("#cert" + i);
      assert(await page.isEnabled("#show" + i));
    }
    await page.click("#none");
    assert(await page.isDisabled("#show1"));
    await page.check("#cert0");
    await page.check("#cert1");
    await page.check("#cert2");
    await page.check("#show2");
    await page.check("#show0");
    await submit("5");
    await page.click("#reveal > summary");
    await page.locator("#facts").filter({ hasText: "Google Cloud" }).waitFor();
    await page.screenshot({ path: dir + "/certs.png", fullPage: true });
    const first = JSON.parse(await page.innerText("#payload"));
    await page.click("#again");
    await page
      .locator("#status")
      .filter({ hasText: /Proof ready/ })
      .waitFor({ timeout: 180000 });
    const otherProof = JSON.parse(await page.innerText("#payload"));
    assert.deepEqual(first.publicSignals, otherProof.publicSignals);
    assert.notDeepEqual(first.proof, otherProof.proof);
    const duplicate = page.waitForResponse((r) => r.url().endsWith("/applications"));
    await page.click("#submit");
    assert.equal((await duplicate).status(), 409);
    await page
      .locator("#status")
      .filter({ hasText: /Duplicate application/ })
      .waitFor();
    await page.click("#reveal > summary");
    await page.locator("#facts").filter({ hasText: "Google Cloud" }).waitFor();
    console.log("Repeat", await page.innerText("#summary"), await page.innerText("#elapsed"));
    await page.locator("#comparison").screenshot({ path: dir + "/compare.png" });
    await page.locator("#comparison .layout").screenshot({ path: dir + "/disclosure.png" });
    const top = await page.locator("#diff").boundingBox(),
      last = await page.locator("#fields details").nth(5).boundingBox();
    if (top && last)
      await page.screenshot({
        path: dir + "/diff.png",
        fullPage: true,
        clip: {
          x: top.x,
          y: top.y + (await page.evaluate(() => scrollY)),
          width: top.width,
          height: last.y + last.height - top.y,
        },
      });
    await page.uncheck("#show0");
    assert(await page.isDisabled("#submit"));
    await page.click("nav a:last-child");
    await page.fill("#token", "cert-test");
    await page.click("#login");
    await page.locator("#rows").filter({ hasText: "Google Cloud" }).waitFor();
    assert.match(await page.innerText("#rows"), /No credentials disclosed/);
    assert(!(await page.innerText("#rows")).includes("Azure"));
    await page.locator("table").screenshot({ path: dir + "/rows.png" });
    await page.screenshot({ path: dir + "/board.png", fullPage: true });
    assert.equal(db.prepare("select count(*) as n from applications").get()!.n, 0);
    console.log("PASS disclosure subset, admin and isolation");
  } finally {
    await browser.close();
    server.close();
    db.close();
    expanded.db.close();
  }
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
