import { build } from "esbuild";
import { readFileSync, createReadStream } from "node:fs";
import { resolve } from "node:path";
import type { ServerResponse } from "node:http";
import { snapshots } from "./registry.js";
import { artifacts } from "../scripts/artifacts.js";

export async function site(pack?: ReturnType<typeof snapshots>) {
  const { manifest, paths } = artifacts(8, !!pack);
  const { depth, circuitId, sha256 } = manifest;
  const pinned = {
    depth,
    circuitId,
    sha256: { wasm: sha256.wasm, zkey: sha256.zkey },
    ...(pack ? { work: pack.work, cert: pack.cert } : snapshots(depth)),
  };
  const outdir = pack ? "build/web-certs" : "build/web";
  await build({
    entryPoints: ["web/src/main.ts", "web/src/prover.worker.ts"],
    bundle: true,
    format: "esm",
    target: "es2022",
    platform: "browser",
    outdir,
    minify: true,
    alias: { circomlibjs: resolve("node_modules/circomlibjs/src/poseidon_wasm.js") },
    define: { __PINNED__: JSON.stringify(pinned) },
  });
  const routes = new Map<string, [string, string]>([
    ["/", ["web/index.html", "text/html; charset=utf-8"]],
    ["/admin", ["web/admin.html", "text/html; charset=utf-8"]],
    ["/app.css", ["web/app.css", "text/css"]],
    ["/main.js", [outdir + "/main.js", "text/javascript"]],
    ["/worker.js", [outdir + "/prover.worker.js", "text/javascript"]],
    ["/zk/wasm", [paths.wasm, "application/wasm"]],
    ["/zk/zkey", [paths.zkey, "application/octet-stream"]],
  ]);
  return (path: string, res: ServerResponse) => {
    const item = routes.get(path);
    if (!item) return false;
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; worker-src blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    );
    res.setHeader("Content-Type", item[1]);
    if (path.startsWith("/zk/"))
      createReadStream(item[0])
        .on("error", () => res.destroy())
        .pipe(res);
    else res.end(readFileSync(item[0]));
    return true;
  };
}
