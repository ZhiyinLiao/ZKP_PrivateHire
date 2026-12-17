import { randomBytes } from "node:crypto";
import { certificateSandbox } from "./sandbox.js";
import { application } from "./api.js";
import { site } from "./site.js";

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
function localToken() {
  mkdirSync("local", { recursive: true });
  const path = "local/admin-token";
  try {
    writeFileSync(path, randomBytes(24).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  return readFileSync(path, "utf8").trim();
}
const token = process.env.ADMIN_TOKEN || localToken();
const port = Number(process.env.PORT ?? 4173);
const { server } = application(
  "local/privatehire.sqlite",
  token,
  await site(),
  undefined,
  (await certificateSandbox("local", token)).server,
);
server.listen(port, "127.0.0.1", () => {
  console.log("Optional certificates  http://127.0.0.1:" + port + "/certs/");
  console.log("PrivateHire  http://127.0.0.1:" + port + "/");
  console.log("Recruiter    http://127.0.0.1:" + port + "/admin");
  if (!process.env.ADMIN_TOKEN) console.log("Local administrator token (local/admin-token):", token);
});
