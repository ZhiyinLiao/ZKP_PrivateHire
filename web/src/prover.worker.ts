import { prepare, prove, type Trust } from "../../wallet/prepare.js";
import type { JobConfig, WalletRecord } from "../../shared/protocol.js";

declare const __PINNED__: Trust;
let pending: { job: JobConfig; wallet: WalletRecord } | undefined;
const post = (message: object) => self.postMessage(message);
self.onmessage = async ({ data }) => {
  try {
    if (data.action === "check") {
      const wallet = JSON.parse(await data.file.text());
      prepare(data.job, wallet, __PINNED__);
      pending = { job: data.job, wallet };
      post({ kind: "eligible" });
      return;
    }
    if (!pending) throw Error();
    const { job, wallet } = pending;
    pending = undefined;
    const start = performance.now();
    const packet = await prove(job, wallet, __PINNED__, data.wasm, data.zkey);
    const bytes = new TextEncoder().encode(JSON.stringify(packet)).length;
    post({ kind: "done", packet, bytes, ms: performance.now() - start });
  } catch (e) {
    pending = undefined;
    const safe = [
      "缺少凭证",
      "电路版本不匹配",
      "快照不一致或凭证不匹配",
      "资格不符",
      "内存不足",
      "证明生成失败",
    ];
    post({
      kind: "error",
      message: e instanceof Error && safe.includes(e.message) ? e.message : "钱包格式无效",
    });
  }
};
post({ kind: "ready" });
