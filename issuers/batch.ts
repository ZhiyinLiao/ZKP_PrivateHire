import { randomUUID } from "node:crypto";
import { buildTree, type Snapshot } from "../shared/merkle.js";
import { type Credential, type Decimal } from "../shared/protocol.js";

export function requireFields(request: object, keys: string[]) {
  if (Object.keys(request).length !== keys.length || !keys.every(k => Object.hasOwn(request, k))) {
    throw new Error("Unexpected issuance fields");
  }
}

export function issueBatch<A>(type: Snapshot["type"], issuerId: Decimal, depth: number,
  rows: { leaf: bigint; attributes: A }[]) {
  const tree = buildTree(rows.map(row => row.leaf), depth);
  const snapshotId = randomUUID();
  const { root } = tree;
  const snapshot: Snapshot = { issuerId, type, snapshotId, depth, root };
  const credentials: Credential<A>[] = rows.map(({ attributes }, i) =>
    ({ issuerId, snapshotId, root, attributes, ...tree.path(i) }));
  return { snapshot, credentials };
}
