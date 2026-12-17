import { readFileSync } from "node:fs";
import { site } from "./site.js";
import { application } from "./api.js";
import { artifacts } from "../scripts/artifacts.js";
export async function certificateSandbox(dir: string, token: string) {
  const pack = JSON.parse(readFileSync(dir + "/certificate-roots-v2.json", "utf8"));
  const { work, cert } = pack;
  const result = application(dir + "/certificates.sqlite", token, await site({ work, cert }), {
    work,
    cert,
    depth: 8,
    multi: true,
  });
  const { circuitId } = artifacts(8, true).manifest;
  const registry = result.db
    .prepare(
      "SELECT id FROM registry WHERE json_extract(config,'$.circuitId')=? AND json_extract(config,'$.work.root')=?",
    )
    .get(circuitId, work.root)!;
  const job = {
    E: "13",
    J: "101",
    v: "1",
    t: "36",
    Iw: work.issuerId,
    Ic: cert.issuerId,
    Rw: work.root,
    Rc: cert.root,
    depth: 8,
    circuitId,
  };
  result.db
    .prepare("INSERT OR IGNORE INTO jobs VALUES(?,?,?,1)")
    .run(job.J, registry.id, JSON.stringify(job));
  return result;
}
