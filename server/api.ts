import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { publicSnapshot, snapshots } from "./registry.js";
import { artifacts } from "../scripts/artifacts.js";
import { digest } from "../shared/inputs.js";
import { encodeField, parseField, type JobConfig } from "../shared/protocol.js";
import { exact, validShape, verify } from "../shared/verify.js";

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function requireOk(ok: unknown, status = 400, message = "invalid_request"): asserts ok {
  if (!ok) throw new HttpError(status, message);
}
async function body(req: IncomingMessage) {
  requireOk(req.headers["content-type"]?.split(";")[0] === "application/json", 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    requireOk(size <= 16384, 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new HttpError(400, "invalid_json");
  }
}
function field(x: unknown) {
  try {
    return parseField(x);
  } catch {
    throw new HttpError(400, "invalid_field");
  }
}
type Serve = (path: string, res: ServerResponse) => boolean;
export function application(
  dbPath: string,
  token: string,
  serve?: Serve,
  measurement?: ReturnType<typeof snapshots> & { depth: number; transaction: (ms: number) => void },
) {
  if (!token) throw Error("Missing admin token");
  const { vk, manifest } = artifacts(measurement?.depth);
  const { depth, circuitId } = manifest;
  const { work, cert } = measurement
    ? {
        work: publicSnapshot(measurement.work, "work", depth),
        cert: publicSnapshot(measurement.cert, "cert", depth),
      }
    : snapshots(depth);
  const config = JSON.stringify({ work, cert, depth, circuitId });
  const key = JSON.stringify(vk);
  const id = createHash("sha256")
    .update(config + key)
    .digest("hex");
  const db = new DatabaseSync(dbPath);
  db.exec(readFileSync("server/schema.sql", "utf8"));
  db.prepare("INSERT OR IGNORE INTO registry VALUES(?,?,?)").run(id, config, key);
  const get = db.prepare("SELECT config,open,registry_id FROM jobs WHERE job_id=?");
  const insert = db.prepare(`INSERT INTO applications VALUES(?,?,?,?,?)
    ON CONFLICT(employer_id,job_id,nullifier) DO NOTHING`);
  function current(J: string) {
    const row = get.get(J);
    requireOk(row, 404, "not_found");
    requireOk(row.open && row.registry_id === id, 410, "closed");
    return JSON.parse(String(row.config)) as JobConfig;
  }
  function submit(job: JobConfig, N: string) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const live = current(job.J);
      requireOk(JSON.stringify(live) === JSON.stringify(job), 412, "stale");
      const ref = randomUUID();
      const result = insert.run(ref, job.E, job.J, N, new Date().toISOString());
      requireOk(result.changes === 1, 409, "duplicate");
      db.exec("COMMIT");
      return { id: ref };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status: number, data: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      const path = req.url?.split("?")[0] ?? "";
      const method = req.method;
      const admin = () => requireOk(req.headers.authorization === "Bearer " + token, 401, "unauthorized");
      if (method === "GET" && serve?.(path, res)) return;
      if (path === "/jobs" && method === "GET") {
        const rows = db
          .prepare("SELECT config FROM jobs WHERE open=1 AND registry_id=? ORDER BY rowid DESC")
          .all(id);
        return send(
          200,
          rows.map((r) => JSON.parse(String(r.config))),
        );
      }
      if (path === "/jobs" && method === "POST") {
        admin();
        const data = await body(req);
        requireOk(exact(data, ["J", "t"]) && field(data.J) > 0n && field(data.t) <= 65535n);
        const job = {
          E: "13",
          J: data.J,
          v: "1",
          t: data.t,
          Iw: work.issuerId,
          Ic: cert.issuerId,
          Rw: work.root,
          Rc: cert.root,
          depth,
          circuitId,
        };
        const result = db
          .prepare("INSERT INTO jobs VALUES(?,?,?,1) ON CONFLICT(job_id) DO NOTHING")
          .run(job.J, id, JSON.stringify(job));
        requireOk(result.changes === 1, 409, "job_exists");
        return send(201, job);
      }
      const match = path.match(/^\/jobs\/([1-9][0-9]{0,76})(\/applications)?$/);
      requireOk(match, 404, "not_found");
      const J = match[1];
      if (!match[2] && method === "GET") return send(200, current(J));
      if (!match[2] && method === "PATCH") {
        admin();
        const data = await body(req);
        const job = current(J);
        const close = exact(data, ["open"]) && data.open === false;
        requireOk(close || (exact(data, ["t"]) && field(data.t) <= 65535n));
        const next = { ...job, t: close ? job.t : data.t, v: encodeField(parseField(job.v) + 1n) };
        db.prepare("UPDATE jobs SET config=?,open=? WHERE job_id=?").run(
          JSON.stringify(next),
          close ? 0 : 1,
          J,
        );
        return send(200, next);
      }
      if (match[2] && method === "GET") {
        admin();
        requireOk(get.get(J), 404);
        return send(
          200,
          db
            .prepare(
              "SELECT id,'verified' AS status,created_at FROM applications WHERE job_id=? ORDER BY rowid DESC",
            )
            .all(J),
        );
      }
      if (match[2] && method === "POST") {
        const packet = await body(req);
        requireOk(validShape(packet));
        const job = current(J);
        requireOk(packet.publicSignals[0] === digest(job), 412, "stale");
        requireOk(await verify(job, vk, packet), 422, "invalid_proof");
        const started = performance.now();
        const receipt = submit(job, packet.publicSignals[1]);
        measurement?.transaction(performance.now() - started);
        return send(201, receipt);
      }
      throw new HttpError(405, "method");
    } catch (e) {
      if (e instanceof HttpError) send(e.status, { error: e.message });
      else send(500, { error: "internal" });
    }
  });
  return { server, db };
}
