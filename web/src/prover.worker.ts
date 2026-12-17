import { prepare, prove, type Trust } from "../../wallet/prepare.js";
import type { JobConfig, WalletRecord } from "../../shared/protocol.js";

declare const __PINNED__: Trust;
let pending: { job: JobConfig; wallet: WalletRecord; reveal: string } | undefined;
const post = (message: object) => self.postMessage(message);
self.onmessage = async ({ data }) => {
  try {
    if (data.action === "check") {
      const wallet = JSON.parse(await data.file.text());
      try {
        prepare(data.job, wallet, __PINNED__, data.reveal);
      } catch (e) {
        if (e instanceof Error && e.message === "资格不符") {
          const { a, z, extra = "0" } = wallet.certCredential.attributes;
          post({
            kind: "error",
            message: "Ineligible",
            work: BigInt(wallet.workCredential.attributes.m) >= BigInt(data.job.t),
            cert: a === "1" || z === "1" || extra !== "0",
          });
          return;
        }
        throw e;
      }
      pending = { job: data.job, wallet, reveal: data.reveal };
      post({ kind: "eligible" });
      return;
    }
    if (!pending) throw Error();
    const { job, wallet, reveal } = pending;
    pending = undefined;
    const start = performance.now();
    const packet = await prove(job, wallet, __PINNED__, data.wasm, data.zkey, reveal);
    const bytes = new TextEncoder().encode(JSON.stringify(packet)).length;
    post({ kind: "done", packet, bytes, ms: performance.now() - start });
  } catch (e) {
    pending = undefined;
    const messages = new Map([
      ["未持有所选证书", "You do not hold the selected certification."],
      ["缺少凭证", "Missing credential"],
      ["电路版本不匹配", "Circuit version mismatch"],
      ["快照不一致或凭证不匹配", "Credential or issuer snapshot mismatch"],
      ["资格不符", "Ineligible"],
      ["内存不足", "Out of memory"],
      ["证明生成失败", "Proof generation failed"],
    ]);
    post({
      kind: "error",
      message: messages.get(e instanceof Error ? e.message : "") ?? "Invalid wallet format",
    });
  }
};
post({ kind: "ready" });
