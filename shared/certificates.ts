export const names = ["AWS", "Azure", "Google Cloud", "Kubernetes CKA", "CompTIA Security+"];
export type Certifications = { a: "0" | "1"; z: "0" | "1"; extra?: string };
export function maskOf({ a, z, extra }: Certifications) {
  return Number(a) + 2 * Number(z) + 4 * Number(extra ?? 0);
}
