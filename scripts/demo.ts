import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { issueWork, WORK_ID } from "../issuers/work.js";
import { issueCert, CERT_ID } from "../issuers/cert.js";
import { commitments, createIdentity, verifyWallet } from "../wallet/identity.js";
import { encodeField, type WalletRecord, type JobConfig } from "../shared/protocol.js";
import type { Snapshot } from "../shared/merkle.js";

const profiles = [42, 36, 35].flatMap((months) =>
  (["01", "10", "00", "11"] as const).map((bits) => ({
    name:
      months === 42 && bits === "01"
        ? "alice"
        : months === 36 && bits === "10"
          ? "bob"
          : "m" + months + "-" + bits,
    m: encodeField(BigInt(months)),
    a: bits[0] as "0" | "1",
    z: bits[1] as "0" | "1",
  })),
);

export function issueDemo(depth: number) {
  const identities = profiles.map(() => createIdentity());
  const publicValues = identities.map(commitments);
  const work = issueWork(
    profiles.map(({ m }, i) => ({ commitment: publicValues[i].Bw, m })),
    depth,
  );
  const cert = issueCert(
    profiles.map(({ a, z }, i) => ({ commitment: publicValues[i].Bc, a, z })),
    depth,
  );
  const wallets = identities.map((id, i) => ({
    ...id,
    workCredential: work.credentials[i],
    certCredential: cert.credentials[i],
  }));
  return { work: work.snapshot, cert: cert.snapshot, wallets };
}

function job(work: Snapshot, cert: Snapshot): Omit<JobConfig, "circuitId"> {
  return {
    E: encodeField(13n),
    J: encodeField(17n),
    v: encodeField(1n),
    Iw: work.issuerId,
    Ic: cert.issuerId,
    Rw: work.root,
    Rc: cert.root,
    t: encodeField(36n),
    depth: 8,
  };
}

function read(path: string) {
  if (!lstatSync(path).isFile()) throw new Error("Expected regular demo file");
  return JSON.parse(readFileSync(path, "utf8"));
}

function save(path: string, data: unknown) {
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });
}

export function seedDemo(base: string, circuitId?: string) {
  for (const dir of ["local", "local/demo", "demo"]) {
    const path = join(base, dir);
    if (!existsSync(path)) mkdirSync(path, { mode: 0o700 });
    if (!lstatSync(path).isDirectory()) throw new Error("Expected regular demo directory");
  }
  const paths = profiles.map((p) => join(base, "local/demo", p.name + ".json"));
  const [workPath, certPath, jobPath] = ["work", "cert", "job"].map((n) => join(base, "demo", n + ".json"));
  const files = [...paths, workPath, certPath, jobPath];
  const reuse = files.some((p) => existsSync(p));
  if (reuse && !files.every((p) => existsSync(p)))
    throw new Error("Incomplete demo, refusing to overwrite");
  const { work, cert, wallets }: { work: Snapshot; cert: Snapshot; wallets: WalletRecord[] } = reuse
    ? { work: read(workPath), cert: read(certPath), wallets: paths.map(read) }
    : issueDemo(8);

  for (const snapshot of [work, cert]) {
    if (
      snapshot.depth !== 8 ||
      typeof snapshot.snapshotId !== "string" ||
      Object.keys(snapshot).sort().join() !== "depth,issuerId,root,snapshotId,type"
    ) {
      throw new Error("Invalid snapshot");
    }
  }
  if (
    work.issuerId !== WORK_ID ||
    cert.issuerId !== CERT_ID ||
    new Set(wallets.map((w) => w.s)).size !== profiles.length
  )
    throw new Error("Invalid demo identities");
  wallets.forEach((wallet, i) => {
    const { m, a, z } = profiles[i];
    if (
      !verifyWallet(wallet, work, cert) ||
      wallet.workCredential.attributes.m !== m ||
      wallet.certCredential.attributes.a !== a ||
      wallet.certCredential.attributes.z !== z
    ) {
      throw new Error("Invalid demo credential");
    }
  });
  const draft = job(work, cert);
  const config = circuitId ? { ...draft, circuitId } : draft;
  if (reuse) {
    const old = read(jobPath);
    if (circuitId && isDeepStrictEqual(old, draft)) {
      save(jobPath + ".new", config);
      renameSync(jobPath + ".new", jobPath);
    } else if (!isDeepStrictEqual(old, config)) throw new Error("Demo job mismatch");
    return "reused";
  }
  wallets.forEach((wallet, i) => save(paths[i], wallet));
  save(workPath, work);
  save(certPath, cert);
  save(jobPath, config);
  return "created";
}
