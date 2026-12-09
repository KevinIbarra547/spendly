// The TypeScript formulas must reproduce the frozen golden fixture table exactly.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../src/catalog.ts";
import { runReferenceBusiness } from "../src/reference.ts";
import { dollars } from "../src/money.ts";

const golden = readFileSync(new URL("../../../tests/fixtures/CONSUMER_AGENT_REFERENCE_RESULTS.txt", import.meta.url), "utf8")
  .split("\n").filter((l) => l.startsWith("| ") && !l.startsWith("| Business"));
const row = (q: boolean) => TEMPLATES.map((t) => {
  const r = runReferenceBusiness(t, q);
  return `| ${r.name} | ${r.visitors} | ${r.units} | ${dollars(r.gross)} | ${dollars(r.tax)} | ${dollars(r.fee)} | ${dollars(r.supplies)} | ${dollars(r.minWallet)} | ${dollars(r.endWallet)} |`;
});

describe("golden fixture (CONSUMER_AGENT_REFERENCE_RESULTS.txt)", () => {
  it("all 18 businesses match to the cent", () => {
    expect(golden).toHaveLength(18);
    expect(row(true)).toEqual(golden);
  });
  it("documents the fixture quirk: per-visitor F27 differs for 3 businesses", () => {
    const diff = row(false).filter((l, i) => l !== golden[i]).map((l) => l.split(" | ")[0].slice(2));
    expect(diff).toEqual(["Sticker Shop", "Graphic Design Studio", "Pet Sitting"]);
  });
});
