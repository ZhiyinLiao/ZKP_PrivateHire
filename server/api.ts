import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHmac, createHash, randomUUID } from "node:crypto";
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
  measurement?: ReturnType<typeof snapshots> & {
    depth: number;
    transaction?: (ms: number) => void;
    multi?: boolean;
  },
  sandbox?: ReturnType<typeof createServer>,
) {
  if (!token) throw Error("Missing admin token");
  const { vk, manifest } = artifacts(measurement?.depth, measurement?.multi);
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
  function submit(job: JobConfig, N: string, mask?: string) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const live = current(job.J);
      requireOk(JSON.stringify(live) === JSON.stringify(job), 412, "stale");
      const ref = randomUUID();
      const result = insert.run(ref, job.E, job.J, N, new Date().toISOString());
      requireOk(result.changes === 1, 409, "duplicate");
      db.prepare("INSERT INTO verified_rules VALUES(?,?,?)").run(ref, job.t, job.v);
      if (mask !== undefined)
        db.prepare("INSERT INTO disclosed_certificates VALUES(?,?)").run(ref, Number(mask));
      db.exec("COMMIT");
      return { id: ref };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const session = createHmac("sha256", token).update("PrivateHire/admin/v1").digest("hex");
  const reports: { J: string; v: string; t: string; work: boolean; cert: boolean; time: string }[] = [];
  const server = createServer(async (req, res) => {
    if (sandbox && (req.url?.startsWith("/certs/") || req.url?.startsWith("/admin/certs/"))) {
      req.url = req.url.replace(/^\/certs\//, "/").replace(/^\/admin\/certs\//, "/admin/");
      sandbox.emit("request", req, res);
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status: number, data: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      let path = req.url?.split("?")[0] ?? "";
      const method = req.method;
      const scoped = path.startsWith("/admin/");
      const signedIn =
        scoped &&
        req.headers["x-privatehire"] === "admin" &&
        req.headers.cookie?.split(/; */).includes("ph_session=" + session);
      const admin = () =>
        requireOk(signedIn || req.headers.authorization === "Bearer " + token, 401, "unauthorized");
      if (scoped) {
        requireOk(req.headers["x-privatehire"] === "admin", 401);
        if (path === "/admin/session" && method === "DELETE") {
          res.setHeader("Set-Cookie", "ph_session=; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=0");
          return send(200, { ok: true });
        }
        admin();
        res.setHeader(
          "Set-Cookie",
          "ph_session=" + session + "; Path=/admin; HttpOnly; SameSite=Strict; Max-Age=31536000",
        );
        if (path === "/admin/session" && method === "POST") return send(200, { ok: true });
        const board = path.match(/^\/admin\/board\/([1-9][0-9]{0,76})$/);
        if (board && method === "GET") {
          const job = current(board[1]);
          const rows = db
            .prepare(
              "SELECT a.id,a.created_at,r.threshold,r.version,c.mask FROM applications a LEFT JOIN disclosed_certificates c ON c.application_id=a.id LEFT JOIN verified_rules r ON a.id=r.application_id WHERE a.job_id=? ORDER BY a.rowid DESC",
            )
            .all(job.J);
          return send(200, { rows, reports: reports.filter((r) => r.J === job.J) });
        }
        requireOk(path === "/admin/jobs" && method === "POST", 404);
        path = "/jobs";
      }
      if (!measurement?.multi && path === "/demo/check" && method === "POST") {
        const d = await body(req);
        requireOk(
          exact(d, ["J", "v", "work", "cert"]) &&
            typeof d.J === "string" &&
            typeof d.work === "boolean" &&
            typeof d.cert === "boolean" &&
            !(d.work && d.cert),
        );
        const job = current(d.J);
        requireOk(job.v === d.v, 412);
        reports.unshift({
          J: job.J,
          v: job.v,
          t: job.t,
          work: d.work,
          cert: d.cert,
          time: new Date().toISOString(),
        });
        if (reports.length > 50) reports.pop();
        return send(201, { ok: true });
      }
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
        requireOk(validShape(packet, !!measurement?.multi));
        const job = current(J);
        requireOk(packet.publicSignals[0] === digest(job), 412, "stale");
        requireOk(await verify(job, vk, packet), 422, "invalid_proof");
        const started = performance.now();
        const receipt = submit(job, packet.publicSignals[1], packet.publicSignals[2]);
        measurement?.transaction?.(performance.now() - started);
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
