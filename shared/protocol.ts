import { buildPoseidon } from "circomlibjs";
import type { PlonkProof } from "snarkjs";

export const MODULUS = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
export const FORMAT_VERSION = 1n;
export const TAG = Object.freeze({
  commitment: 1n, work: 2n, cert: 3n, empty: 4n, node: 5n, digest: 6n, nullifier: 7n,
});

export type Decimal = string & { readonly __field: unique symbol };
export type JobFields<T> = Record<"E" | "J" | "v" | "Iw" | "Ic" | "Rw" | "Rc" | "t", T>;
export type JobConfig = JobFields<Decimal> & { depth: number; circuitId: string };
export interface Credential<A> {
  issuerId: Decimal;
  snapshotId: string;
  root: Decimal;
  attributes: A;
  siblings: Decimal[];
  bits: ("0" | "1")[];
}
export interface WalletRecord {
  s: Decimal;
  rw: Decimal;
  rc: Decimal;
  workCredential: Credential<{ m: Decimal }>;
  certCredential: Credential<import("./certificates.js").Certifications>;
}
export interface Application {
  proof: PlonkProof;
  publicSignals: [D: Decimal, N: Decimal];
}

function checked(value: bigint): bigint {
  if (typeof value !== "bigint" || value < 0n || value >= MODULUS) {
    throw new RangeError("Expected BN254 scalar");
  }
  return value;
}

export function parseField(value: unknown): bigint {
  if (typeof value !== "string" || value.length > 77 || !/^(0|[1-9][0-9]*)$/.test(value)) {
    throw new TypeError("Expected canonical decimal string");
  }
  return checked(BigInt(value));
}

export function encodeField(value: bigint): Decimal {
  return checked(value).toString() as Decimal;
}

const poseidon = await buildPoseidon();
function hash(tag: bigint, ...values: bigint[]): bigint {
  return poseidon.F.toObject(poseidon([tag, ...values.map(checked)]));
}

export const commitment = (s: bigint, salt: bigint) => hash(TAG.commitment, s, salt);
export const workLeaf = (Iw: bigint, Bw: bigint, m: bigint) =>
  hash(TAG.work, Iw, FORMAT_VERSION, Bw, m);
export const certLeaf = (Ic: bigint, Bc: bigint, a: bigint, z: bigint) =>
  hash(TAG.cert, Ic, FORMAT_VERSION, Bc, a, z);
export const expandedLeaf=(issuer:bigint, commitment:bigint,a:bigint,z:bigint,extra:bigint)=>
 hash(TAG.cert,issuer,2n,commitment,a,z,extra);
export const emptyLeaf = () => hash(TAG.empty, 0n);
export const nodeHash = (left: bigint, right: bigint) => hash(TAG.node, left, right);
export const jobDigest = ({ E, J, v, Iw, Ic, Rw, Rc, t }: JobFields<bigint>) =>
  hash(TAG.digest, E, J, v, Iw, Ic, Rw, Rc, t);
export const nullifier = (s: bigint, E: bigint, J: bigint) => hash(TAG.nullifier, s, E, J);
