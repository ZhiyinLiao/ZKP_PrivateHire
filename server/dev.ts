import { randomBytes } from "node:crypto";
import { application } from "./api.js";
import { site } from "./site.js";

const token = process.env.ADMIN_TOKEN || randomBytes(18).toString("hex");
const port = Number(process.env.PORT ?? 4173);
const { server } = application("local/privatehire.sqlite", token, await site());
server.listen(port, "127.0.0.1", () => {
  console.log("PrivateHire  http://127.0.0.1:" + port + "/");
  console.log("Recruiter    http://127.0.0.1:" + port + "/admin");
  if (!process.env.ADMIN_TOKEN) console.log("Local administrator token (this run):", token);
});
