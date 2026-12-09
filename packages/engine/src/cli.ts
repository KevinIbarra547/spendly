// Run the sandbox from a terminal:
//   npm run sim -- --business "Lemonade Stand" --days 60 --price 2.00 --jar basic:20 --loan --log
import { runSandbox, type SandboxPlan } from "./sandbox.ts";
import { dollars } from "./money.ts";
import { TEMPLATES } from "./catalog.ts";

const args = process.argv.slice(2);
const val = (k: string) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : undefined; };
if (args.includes("--help")) {
  console.log(`Options: --business NAME  --days N  --price D.DD  --restock-below N  --packs N
         --jar basic:20|locked:50  --loan  --cpi 0.003  --seed TEXT  --log
Businesses: ${TEMPLATES.map((t) => t.name).join(", ")}`);
  process.exit(0);
}
const jar = val("jar")?.split(":");
const plan: SandboxPlan = {
  business: val("business") ?? "Lemonade Stand",
  days: Number(val("days") ?? 30),
  priceCents: val("price") ? Math.round(Number(val("price")) * 100) : undefined,
  restockBelow: val("restock-below") ? Number(val("restock-below")) : undefined,
  restockPacks: val("packs") ? Number(val("packs")) : undefined,
  jar: jar ? { type: jar[0] as "basic" | "locked", depositCents: Math.round(Number(jar[1]) * 100) } : null,
  personalLoan: args.includes("--loan"),
  monthlyCpiChange: val("cpi") ? Number(val("cpi")) : 0,
  seed: val("seed"),
};
const r = runSandbox(plan);
console.log(`SANDBOX (spike, not the live game) · ${r.template.name} · price ${dollars(r.priceCents)} · ${plan.days} days`);
if (args.includes("--log")) {
  console.log("\nDay | Event    | Wanted | Sold | Revenue | Wallet   | Notes");
  for (const d of r.days)
    console.log(`${String(d.turn).padStart(3)} | ${(d.event ?? "").padEnd(8)} | ${String(d.wanted).padStart(3)}/${d.visitors}  | ${String(d.sold).padStart(4)} | ${dollars(d.revenueCents).padStart(7)} | ${dollars(d.walletCents).padStart(8)} | ${d.notes.join("; ")}`);
}
console.log("\nMoney Reports (F20)");
for (const m of r.reports)
  console.log(`  Month ${m.month}: wallet ${dollars(m.openCents)} → ${dollars(m.closeCents)} (${dollars(m.changeCents)}), business contribution ${dollars(m.businessContributionCents)}, cost of debt ${dollars(m.costOfDebtCents)}, biggest drain ${m.biggestDrain ? m.biggestDrain.tag + " " + dollars(m.biggestDrain.cents) : "none"}`);
const f = r.final;
console.log(`\nFinal: wallet ${dollars(f.walletCents)} · jar ${dollars(f.jarCents)} · loans owed ${dollars(f.loanOwedCents)} · overdraft fees ${f.overdraftFees} · Fresh Starts ${f.freshStarts}`);
console.log(`Average price sensitivity ε: bargain ${f.avgEpsilon.bargain.toFixed(3)}, loyal ${f.avgEpsilon.loyal.toFixed(3)}, premium ${f.avgEpsilon.premium.toFixed(3)}`);
