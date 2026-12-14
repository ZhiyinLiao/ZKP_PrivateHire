import { json } from "../scripts/artifacts.js";
import type { Snapshot } from "../shared/merkle.js";
import { parseField } from "../shared/protocol.js";

// Both the browser bundle and the database are public relative to the issuer.
export function publicSnapshot(value: Snapshot, type: Snapshot["type"], depth: number): Snapshot {
  if (
    !value ||
    Object.keys(value).sort().join() !== "depth,issuerId,root,snapshotId,type" ||
    value.type !== type ||
    value.depth !== depth ||
    typeof value.snapshotId !== "string" ||
    !value.snapshotId.trim()
  )
    throw new Error("Invalid public snapshot");
  parseField(value.issuerId);
  parseField(value.root);
  return value;
}

export function snapshots(depth: number) {
  const work = publicSnapshot(json("demo/work.json"), "work", depth);
  const cert = publicSnapshot(json("demo/cert.json"), "cert", depth);
  if (work.issuerId === cert.issuerId) throw new Error("Expected independent issuers");
  return { work, cert };
}
