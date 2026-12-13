import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { artifacts, json } from "../scripts/artifacts.js";
import { prove } from "./prepare.js";

async function run() {
  const {
    values: { job, wallet, out },
  } = parseArgs({
    options: { job: { type: "string" }, wallet: { type: "string" }, out: { type: "string" } },
  });
  if (!job || !wallet || !out) throw Error("请提供 --job --wallet --out");
  const { manifest, paths } = artifacts();
  const trust = { ...manifest, work: json("demo/work.json"), cert: json("demo/cert.json") };
  const result = await prove(json(job), json(wallet), trust, paths.wasm, paths.zkey);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(result), { flag: "wx", mode: 0o600 });
  console.log("Proof exported");
}
run().then(
  () => process.exit(0),
  (e) => {
    console.error(
      /^缺少凭证|^快照不一致|^资格不符|^证明生成失败|^内存不足|^电路版本|^请提供/.test(e.message)
        ? e.message
        : e.code === "EEXIST"
          ? "输出文件已存在"
          : "无法读取钱包、配置或构建产物",
    );
    process.exit(1);
  },
);
