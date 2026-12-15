import { describe, expect, it } from "vitest";
import { rng01, selectIndex, sha256, visitorRngKey } from "../src/index.js";
import vectors from "./vectors/consumer-reference.json" with { type: "json" };

const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

describe("sha256 (FIPS 180-4 test vectors)", () => {
  it.each([
    ["", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"],
    ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
    [
      "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq",
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    ],
  ])("sha256(%j)", (input, expected) => {
    expect(hex(sha256(utf8(input)))).toBe(expected);
  });

  it("handles messages across the 55/56/64-byte padding boundaries", () => {
    // Expected digests from Python hashlib.
    expect(hex(sha256(utf8("a".repeat(55))))).toBe("9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318");
    expect(hex(sha256(utf8("a".repeat(56))))).toBe("b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a");
    expect(hex(sha256(utf8("a".repeat(64))))).toBe("ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb");
  });
});

describe("rng01 (A.14.1) matches the Python reference", () => {
  it.each(vectors.rng01.map((v) => [v.key.join("|"), v.key, v.u] as const))("%s", (_label, key, u) => {
    expect(rng01(key)).toBe(u);
  });

  it("is in [0, 1) and deterministic", () => {
    const key = ["2.8.3", "acct", "biz", 1, 0, "consumer-purchase"];
    const u = rng01(key);
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThan(1);
    expect(rng01(key)).toBe(u);
  });
});

describe("visitorRngKey", () => {
  const base = {
    simulationVersion: "2.8.3",
    accountId: "acct",
    businessId: "biz",
    turnNumber: 7,
    visitorIndex: 3,
  };

  it("builds the canonical field order", () => {
    expect(visitorRngKey({ ...base, purpose: "consumer-purchase" })).toEqual([
      "2.8.3", "acct", "biz", 7, 3, "consumer-purchase",
    ]);
  });

  it("rebuilds every reference key", () => {
    for (const { key } of vectors.rng01) {
      const [simulationVersion, accountId, businessId, turnNumber, visitorIndex, purpose] = key;
      expect(
        visitorRngKey({
          simulationVersion: String(simulationVersion),
          accountId: String(accountId),
          businessId: String(businessId),
          turnNumber: Number(turnNumber),
          visitorIndex: Number(visitorIndex),
          purpose: purpose as "customer-type",
        }),
      ).toEqual(key);
    }
  });

  it("rejects a non-canonical purpose such as 'purchase'", () => {
    expect(() => visitorRngKey({ ...base, purpose: "purchase" as never })).toThrow(RangeError);
  });

  it("rejects separators, empty text and bad indexes", () => {
    expect(() => visitorRngKey({ ...base, accountId: "a|b", purpose: "customer-type" })).toThrow(RangeError);
    expect(() => visitorRngKey({ ...base, businessId: "", purpose: "customer-type" })).toThrow(RangeError);
    expect(() => visitorRngKey({ ...base, visitorIndex: -1, purpose: "customer-type" })).toThrow(RangeError);
    expect(() => visitorRngKey({ ...base, turnNumber: 1.5, purpose: "customer-type" })).toThrow(RangeError);
  });
});

describe("selectIndex: min(floor(u*n), n-1)", () => {
  it.each([
    [0, 5, 0],
    [0.2, 5, 1],
    [0.999999, 5, 4],
    [1 - 2 ** -53, 40, 39],
  ])("u=%s n=%s → %s", (u, n, expected) => {
    expect(selectIndex(u, n)).toBe(expected);
  });

  it("throws with no candidates", () => {
    expect(() => selectIndex(0.5, 0)).toThrow(RangeError);
  });
});
