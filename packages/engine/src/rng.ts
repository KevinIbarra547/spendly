// Canonical RNG registry helper (SPEC Appendix A.14.1) and UUIDv5 for fixture IDs.
import { createHash } from "node:crypto";

/** rng01(parts): SHA-256 of parts.join("|"), first 8 bytes big-endian >> 11, / 2^53. Output in [0,1). */
export function rng01(parts: ReadonlyArray<string | number>): number {
  for (const p of parts) if (String(p).includes("|")) throw new Error("rng01 part may not contain |");
  const d = createHash("sha256").update(parts.map(String).join("|"), "utf8").digest();
  const v = d.readBigUInt64BE(0) >> 11n;
  return Number(v) / 2 ** 53;
}

/** min(floor(u*n), n-1): the registry's selection rule. */
export const pick = (u: number, n: number): number => Math.min(Math.floor(u * n), n - 1);

/** RFC 4122 UUIDv5 (SHA-1) — matches Python uuid.uuid5. */
export function uuid5(namespace: string, name: string): string {
  const ns = Buffer.from(namespace.replace(/-/g, ""), "hex");
  const h = createHash("sha1").update(Buffer.concat([ns, Buffer.from(name, "utf8")])).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
export const NAMESPACE_URL = "6ba7b811-9dad-11d1-80b4-00c04fd430c8";
