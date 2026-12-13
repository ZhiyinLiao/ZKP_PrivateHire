// Deliberately invalid local demo. Keep this out of the issuer's valid wallet set.
import { mkdtempSync, writeFileSync } from "node:fs";
import { json } from "./artifacts.js";
import { verifyWallet } from "../wallet/check.js";
const alice = json("local/demo/alice.json");
const bob = json("local/demo/bob.json");
const mixed = { ...alice, rc: bob.rc, certCredential: bob.certCredential };
if (verifyWallet(mixed, json("demo/work.json"), json("demo/cert.json")))
  throw Error("Unexpected valid combination");
const path = mkdtempSync("local/negative-") + "/mixed.json";
writeFileSync(path, JSON.stringify(mixed), { mode: 0o600, flag: "wx" });
console.log("Invalid demo wallet:", path);
