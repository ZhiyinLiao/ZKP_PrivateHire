import { artifacts, json } from "../scripts/artifacts.js";
import { prove } from "../wallet/prepare.js";
import { encodeField, type JobConfig, type WalletRecord } from "../shared/protocol.js";
export const { manifest, paths, vk } = artifacts();
export const trust = {
  work: json("demo/work.json"),
  cert: json("demo/cert.json"),
  circuitId: manifest.circuitId,
  depth: manifest.depth,
};
export const alice: WalletRecord = json("local/demo/alice.json");
export const job: JobConfig = json("demo/job.json");
export const change = (j: JobConfig, key: "J" | "v" | "t", n: number) => ({
  ...j,
  [key]: encodeField(BigInt(n)),
});
export const generate = (j: JobConfig) => prove(j, alice, trust, paths.wasm, paths.zkey);
