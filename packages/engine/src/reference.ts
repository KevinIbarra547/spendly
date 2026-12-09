// Mirror of tests/fixtures/consumer_agents_reference.py run_business(): the 30-turn careful-player fixture.
// Used only to prove these TypeScript formulas reproduce the frozen golden numbers.
import { type Template } from "./catalog.ts";
import { assignAgentsForTurn, fixtureBusinessId, purchaseRoll } from "./agents.ts";
import { buyChance, initialUnitCost, salesTax, platformFee, clamp, type BuyChance } from "./formulas.ts";

export interface ReferenceResult {
  name: string; visitors: number; units: number; gross: number; tax: number; fee: number;
  supplies: number; minWallet: number; endWallet: number;
}

/**
 * `pythonQuirk`: the Python fixture computes every visitor's ε update with the *last* visitor's
 * m_type, m_rel and p_buy (loop variables left over from the first loop). true reproduces that.
 */
export function runReferenceBusiness(t: Template, pythonQuirk = true): ReferenceResult {
  const id = fixtureBusinessId(t.name);
  const price = t.defaultPriceCents;
  const unitCost = initialUnitCost(t.defaultPriceCents, t.costRatioPct);
  let inventory = 0;
  let wallet = 10000 + (t.model === "physical" ? 10000 : 0);
  if (t.pack) { wallet -= t.pack * unitCost; inventory += t.pack; }
  const eps = Array(100).fill(1.2), rel = Array(100).fill(0.5);
  let units = 0, gross = 0, tax = 0, fee = 0, supplies = 0, minWallet = wallet;
  for (let turn = 1; turn <= 30; turn++) {
    let jobs = 0;
    const rows: Array<{ ai: number; c: BuyChance; intent: boolean }> = [];
    for (const a of assignAgentsForTurn([{ id, visitors: t.visitors }], turn)) {
      const c = buyChance(price, a.archetype, t.scale, eps[a.agentIndex], rel[a.agentIndex]);
      rows.push({ ai: a.agentIndex, c, intent: purchaseRoll(id, turn, a.visitorIndex) < c.pBuy });
    }
    const last = rows[rows.length - 1].c;
    let sold = 0;
    for (const { ai, c, intent } of rows) {
      let y: number | null = null;
      if (intent) {
        const can = t.pack ? inventory > 0 : jobs < (t.jobCap ?? 0);
        if (can) { sold++; if (t.pack) inventory--; else jobs++; rel[ai] = clamp(rel[ai] + 0.02, 0, 1); y = 1; }
        else rel[ai] = clamp(rel[ai] - 0.02, 0, 1);
      } else y = 0;
      if (y !== null && c.pSource > 0 && c.pSource < 1) {
        const k = pythonQuirk ? last : c;
        const m = k.mType * k.mRel, raw = c.pPrice * m;
        const d = raw > 0 && raw < 1 ? m * (c.pPrice / 1.2) * Math.log(c.pSource) : 0;
        const cur = eps[ai], cand = clamp(cur - 0.05 * (k.pBuy - y) * d, cur * 0.95, cur * 1.05);
        eps[ai] = clamp(cand, 0.3, 3.0);
      }
    }
    units += sold;
    const g = price * sold, tx = salesTax(g), f = t.model === "online" ? platformFee(g) : 0;
    wallet += g - tx - f; gross += g; tax += tx; fee += f;
    if (t.pack && inventory <= 1) {
      const cost = t.pack * unitCost;
      if (wallet - cost >= 0) { wallet -= cost; supplies += cost; inventory += t.pack; }
    }
    if (turn === 30 && t.model === "physical") wallet -= 1800 + 1706;
    minWallet = Math.min(minWallet, wallet);
  }
  return { name: t.name, visitors: t.visitors, units, gross, tax, fee, supplies, minWallet, endWallet: wallet };
}
