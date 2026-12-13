import { existsSync } from "node:fs";
import { artifacts } from "./artifacts.js";
import { seedDemo } from "./demo.js";
try {
  const id = existsSync("build/d8/manifest.json") ? artifacts().manifest.circuitId : undefined;
  console.log("Demo", seedDemo(process.cwd(), id), "— 12 wallets, 2 snapshots,", id ?? "job draft");
} catch {
  console.error(
    "Check demo/ and local/demo/ for incomplete or mismatched files. Wallets are never overwritten.",
  );
  process.exitCode = 1;
}
