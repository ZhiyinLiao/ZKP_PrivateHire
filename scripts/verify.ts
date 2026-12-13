import { json } from "./artifacts.js";
import { verify } from "../shared/verify.js";
const [job, key, packet] = process.argv.slice(2);
try {
  const ok = await verify(json(job), json(key), json(packet));
  console.log(ok ? "Verified" : "Rejected");
  process.exit(ok ? 0 : 1);
} catch {
  console.error("Invalid verification input");
  process.exit(1);
}
