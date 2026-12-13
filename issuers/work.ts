import { encodeField, parseField, workLeaf, type Decimal } from "../shared/protocol.js";
import { issueBatch, requireFields } from "./batch.js";

export const WORK_ID = encodeField(19n);
export interface WorkRequest { commitment: Decimal; m: Decimal }

export function issueWork(requests: WorkRequest[], depth: number) {
  return issueBatch("work", WORK_ID, depth, requests.map(request => {
    requireFields(request, ["commitment", "m"]);
    const m = parseField(request.m);
    if (m > 65535n) throw new RangeError("Invalid months");
    const leaf = workLeaf(parseField(WORK_ID), parseField(request.commitment), m);
    return { leaf, attributes: { m: request.m } };
  }));
}
