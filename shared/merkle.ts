import { emptyLeaf, encodeField, nodeHash, parseField, type Decimal } from "./protocol.js";

export interface Path {
  siblings: Decimal[];
  bits: ("0" | "1")[];
}

export interface Snapshot {
  issuerId: Decimal;
  type: "work" | "cert";
  snapshotId: string;
  depth: number;
  root: Decimal;
}

export function buildTree(leaves: bigint[], depth: number) {
  // Bound the full in-memory tree to the largest planned benchmark.
  if (!Number.isInteger(depth) || depth < 1 || depth > 12) throw new RangeError("Invalid depth");
  const capacity = 2 ** depth;
  if (leaves.length > capacity) throw new RangeError("Tree capacity exceeded");
  const first = Array<bigint>(capacity).fill(emptyLeaf());
  leaves.forEach((leaf, i) => { first[i] = leaf; });
  const levels = [first];
  for (let level = 0; level < depth; level++) {
    const row = levels[level];
    const parents = [];
    for (let i = 0; i < row.length; i += 2) parents.push(nodeHash(row[i], row[i + 1]));
    levels.push(parents);
  }
  function path(index: number): Path {
    if (!Number.isInteger(index) || index < 0 || index >= capacity) throw new RangeError("Invalid index");
    const result: Path = { siblings: [], bits: [] };
    for (let level = 0; level < depth; level++) {
      result.siblings.push(encodeField(levels[level][index ^ 1]));
      result.bits.push(index % 2 ? "1" : "0");
      index >>= 1;
    }
    return result;
  }
  return { root: encodeField(levels[depth][0]), path };
}

export function verifyPath(leaf: bigint, path: Path, trusted: Pick<Snapshot, "depth" | "root">): boolean {
  const { depth, root } = trusted;
  if (!Number.isInteger(depth) || depth < 1 || depth > 12 ||
      !Array.isArray(path.bits) || !Array.isArray(path.siblings) ||
      path.bits.length !== depth || path.siblings.length !== depth) return false;
  try {
    let x = leaf;
    for (let i = 0; i < depth; i++) {
      const bit = path.bits[i];
      if (bit !== "0" && bit !== "1") return false;
      const y = parseField(path.siblings[i]);
      x = bit === "0" ? nodeHash(x, y) : nodeHash(y, x);
    }
    return x === parseField(root);
  } catch {
    return false;
  }
}
