// SPIKE: in-memory sandbox turn runner. Runs one business through the SPEC "Core game rules" turn order:
// (1) event roll, (2) player actions, (3) visitors/sales/tax/fees, (4) month-end charges and interest,
// (5) overdraft fee, (6) weekly interest, (7) Fresh Start, (8) Money Report, (9) commit.
// Nothing here touches a database. Event card effects (A.4) are NOT simulated: only the F5 roll is recorded.
import { findTemplate, type Template } from "./catalog.ts";
import { rng01, uuid5, NAMESPACE_URL } from "./rng.ts";
import { assignAgentsForTurn, purchaseRoll, SIMULATION_VERSION } from "./agents.ts";
import * as F from "./formulas.ts";

export interface SandboxPlan {
  business: string;
  priceCents?: number;          // default: 50% of Premium max × scale (A.2)
  days: number;
  restockBelow?: number;        // place a restock order (player action) when stock is below this
  restockPacks?: number;
  jar?: { type: "basic" | "locked"; depositCents: number } | null; // deposited on turn 1
  personalLoan?: boolean;       // $50 at 12% for 6 months, requested on turn 1
  monthlyCpiChange?: number;    // example input, e.g. 0.003; clamped to ±2%
  freshStartLimit?: number;     // Free 3, Premium 5
  seed?: string;                // sandbox account seed
}

export type Tag =
  | "starting_cash" | "business_loan_proceeds" | "personal_loan_proceeds" | "supply_purchase" | "business_receipts"
  | "sales_tax" | "platform_fee" | "rent_utilities" | "loan_interest" | "loan_principal" | "savings_deposit"
  | "overdraft_fee" | "negative_balance_interest" | "fresh_start_credit";
export interface Posting { turn: number; tag: Tag; amountCents: number; balanceAfterCents: number; }

export interface DayResult {
  turn: number; event: F.Tier | null; visitors: number; wanted: number; sold: number; missed: number;
  revenueCents: number; walletCents: number; jarCents: number; stock: number | null; notes: string[];
}
export interface MoneyReport {
  month: number; openCents: number; closeCents: number; changeCents: number; costOfDebtCents: number;
  businessContributionCents: number; biggestDrain: { tag: Tag; cents: number } | null;
}
export interface SandboxResult {
  template: Template; priceCents: number; days: DayResult[]; reports: MoneyReport[]; ledger: Posting[];
  final: { walletCents: number; jarCents: number; loanOwedCents: number; freshStarts: number; overdraftFees: number;
    avgEpsilon: Record<"bargain" | "loyal" | "premium", number> };
}

const DEBT_TAGS: Tag[] = ["loan_interest", "negative_balance_interest", "overdraft_fee"];

export function runSandbox(plan: SandboxPlan): SandboxResult {
  const t = findTemplate(plan.business);
  const account = uuid5(NAMESPACE_URL, "spendly:sandbox:" + (plan.seed ?? "1"));
  const bizId = uuid5(NAMESPACE_URL, "spendly:sandbox:business:" + t.name);
  const price = plan.priceCents ?? Math.round(400 * t.scale * 0.5);
  if (!Number.isInteger(price) || price < 1 || price > 800 * t.scale) throw new Error("price must be $0.01 to 200% of Premium max × scale");
  const restockBelow = plan.restockBelow ?? 2, restockPacks = plan.restockPacks ?? 1, fsLimit = plan.freshStartLimit ?? 3;

  let wallet = 0, pendingCrossing = false, lastFeeWeek: number | null = null, freshStarts = 0, fees = 0;
  let unitCost = F.initialUnitCost(t.defaultPriceCents, t.costRatioPct);
  const lots: Array<{ units: number; cost: number }> = [];
  const stock = () => lots.reduce((s, l) => s + l.units, 0);
  const loans: Array<{ name: string; schedule: F.LoanSchedule; paid: number }> = [];
  let jar = 0, jarEarnFrom = Infinity;
  const ledger: Posting[] = [], days: DayResult[] = [], reports: MoneyReport[] = [];
  const eps = Array(100).fill(1.2), rel = Array(100).fill(0.5);

  let turnNow = 0;
  const post = (tag: Tag, amount: number, canCross = true) => {
    if (amount === 0) return;
    const before = wallet;
    wallet += amount;
    if (canCross && F.crossesBelowZero(before, wallet)) pendingCrossing = true; // F2, incl. setup postings
    ledger.push({ turn: turnNow, tag, amountCents: amount, balanceAfterCents: wallet });
  };

  // Setup (outside a turn; crossings take effect on turn 1).
  post("starting_cash", 10000); // F22 Lesson 0 grant
  if (t.model === "physical") {
    post("business_loan_proceeds", F.BUSINESS_LOAN.principalCents);
    loans.push({ name: "Business loan", schedule: F.amortize(F.BUSINESS_LOAN.principalCents, F.BUSINESS_LOAN.aprBps, F.BUSINESS_LOAN.months), paid: 0 });
  }
  if (t.pack) { post("supply_purchase", -t.pack * unitCost); lots.push({ units: t.pack, cost: unitCost }); }

  let month = { open: wallet, debit: new Map<Tag, number>(), contribution: 0 };
  for (let turn = 1; turn <= plan.days; turn++) {
    turnNow = turn;
    const notes: string[] = [];
    // (1) F5 chance event, seeded per A.14.1.
    const fires = F.eventFires(rng01([SIMULATION_VERSION, account, turn, "event-trigger"]));
    const event = fires ? F.eventTier(rng01([SIMULATION_VERSION, account, turn, "event-tier"])) : null;
    if (event) notes.push(`${event} event (effect not simulated)`);
    const ledgerStart = ledger.length;

    // (2) Player actions.
    if (turn === 1 && plan.personalLoan) {
      post("personal_loan_proceeds", F.PERSONAL_LOAN.principalCents);
      loans.push({ name: "Personal loan", schedule: F.amortize(F.PERSONAL_LOAN.principalCents, F.PERSONAL_LOAN.aprBps, F.PERSONAL_LOAN.months), paid: 0 });
      notes.push("personal loan +$50.00");
    }
    if (turn === 1 && plan.jar && plan.jar.depositCents > 0) {
      post("savings_deposit", -plan.jar.depositCents);
      jar = plan.jar.depositCents;
      jarEarnFrom = 30 * (Math.ceil(turn / 30) + 1); // deposits begin earning next 30-turn period
      notes.push(`jar deposit ${plan.jar.depositCents}¢`);
    }
    if (t.pack && stock() < restockBelow) {
      const units = restockPacks * t.pack, debit = F.restockDebit(units, unitCost, false);
      post("supply_purchase", -debit); lots.push({ units, cost: unitCost });
      notes.push(`restock ${units} units for ${debit}¢`);
    }

    // (3) Visitors, demand, sales, tax, platform fee (F12, F25–F27, F13–F15).
    let wanted = 0, sold = 0, cogs = 0, jobs = 0;
    for (const a of assignAgentsForTurn([{ id: bizId, visitors: t.visitors }], turn, account)) {
      const c = F.buyChance(price, a.archetype, t.scale, eps[a.agentIndex], rel[a.agentIndex]);
      let outcome: F.Outcome = "rejected";
      if (purchaseRoll(bizId, turn, a.visitorIndex, account) < c.pBuy) {
        wanted++;
        const can = t.pack ? stock() > 0 : jobs < (t.jobCap ?? 0);
        if (can) {
          sold++; outcome = "bought";
          if (t.pack) { cogs += lots[0].cost; if (--lots[0].units === 0) lots.shift(); } else jobs++;
        } else outcome = "soldOut";
      }
      rel[a.agentIndex] = F.nextRelationship(rel[a.agentIndex], outcome);
      eps[a.agentIndex] = F.nextEpsilon(eps[a.agentIndex], outcome, c);
    }
    const revenue = price * sold, tax = F.salesTax(revenue), fee = t.model === "online" ? F.platformFee(revenue) : 0;
    post("business_receipts", revenue); post("sales_tax", -tax); post("platform_fee", -fee);
    let contribution = revenue - tax - cogs - fee;

    // (4) Month end: rent, loan installments, jar interest, supply inflation.
    if (turn % 30 === 0) {
      if (t.model === "physical") { post("rent_utilities", -F.PHYSICAL_MONTHLY_BILL_CENTS); contribution -= F.PHYSICAL_MONTHLY_BILL_CENTS; notes.push("rent $18.00"); }
      for (const l of loans) if (l.paid < l.schedule.rows.length) {
        const r = l.schedule.rows[l.paid++];
        post("loan_interest", -r.interestCents); post("loan_principal", -r.principalCents);
        notes.push(`${l.name.toLowerCase()} payment ${r.paymentCents}¢`);
      }
      if (jar > 0 && turn >= jarEarnFrom && plan.jar) { const i = F.jarInterest(jar, F.JAR_APR_BPS[plan.jar.type]); jar += i; notes.push(`jar interest +${i}¢`); }
      unitCost = F.inflateUnitCost(unitCost, plan.monthlyCpiChange ?? 0);
    }
    // (5) F2 overdraft fee (the fee itself cannot create a new crossing).
    const fee5 = F.overdraftFee(pendingCrossing, lastFeeWeek, turn);
    if (fee5) { post("overdraft_fee", -fee5, false); lastFeeWeek = F.week(turn); fees++; notes.push("overdraft fee $5.00"); }
    pendingCrossing = false;
    // (6) F3 weekly negative-balance interest on the post-fee wallet.
    const interest = F.negativeInterest(wallet, turn);
    if (interest) { post("negative_balance_interest", -interest, false); notes.push(`interest ${interest}¢`); }
    // (7) F4 Fresh Start.
    const fs = F.freshStartCredit(wallet, freshStarts, fsLimit);
    if (fs) { post("fresh_start_credit", fs); freshStarts++; notes.push("Fresh Start"); }

    for (const p of ledger.slice(ledgerStart)) if (p.amountCents < 0) month.debit.set(p.tag, (month.debit.get(p.tag) ?? 0) - p.amountCents);
    month.contribution += contribution;
    // (8) F20 Money Report on month-end turns.
    if (turn % 30 === 0) {
      const drains = [...month.debit.entries()].sort((a, b) => b[1] - a[1]);
      reports.push({ month: turn / 30, openCents: month.open, closeCents: wallet, changeCents: wallet - month.open,
        costOfDebtCents: DEBT_TAGS.reduce((s, k) => s + (month.debit.get(k) ?? 0), 0),
        businessContributionCents: month.contribution, biggestDrain: drains[0] ? { tag: drains[0][0], cents: drains[0][1] } : null });
      notes.push("Money Report");
      month = { open: wallet, debit: new Map(), contribution: 0 };
    }
    // (9) Commit.
    days.push({ turn, event, visitors: t.visitors, wanted, sold, missed: wanted - sold, revenueCents: revenue,
      walletCents: wallet, jarCents: jar, stock: t.pack ? stock() : null, notes });
  }

  const avg = (lo: number, hi: number) => eps.slice(lo, hi).reduce((s, x) => s + x, 0) / (hi - lo);
  return { template: t, priceCents: price, days, reports, ledger,
    final: { walletCents: wallet, jarCents: jar, freshStarts, overdraftFees: fees,
      loanOwedCents: loans.reduce((s, l) => s + (l.paid < l.schedule.rows.length ? l.schedule.rows[l.paid].openingCents : 0), 0),
      avgEpsilon: { bargain: avg(0, 40), loyal: avg(40, 80), premium: avg(80, 100) } } };
}
