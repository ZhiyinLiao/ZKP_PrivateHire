import { seedDemo } from "./demo.js";

try {
  console.log("Demo", seedDemo(process.cwd()), "— 12 wallets, 2 snapshots, 1 job draft");
} catch {
  console.error("Demo generation failed. Check demo/ and local/demo/ for incomplete or mismatched files. Existing files are never overwritten.");
  process.exitCode = 1;
}
