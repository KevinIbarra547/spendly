# @spendly/engine — SPIKE (`spike/sandbox-sim`)

**This branch can never merge.** It is a try-out for task cards #57 (spec) → #58 (engine) → #59 (Learn screen).
Rebuild it through the loop once #57 is approved.

## What is here
- `src/formulas.ts` — pure formulas: F2, F3, F4, F5, F8, F14/F15, F16, F23, F24, F26, F27 (integer cents).
- `src/rng.ts` — `rng01` exactly as Appendix A.14.1, plus UUIDv5.
- `src/agents.ts` — shopper pool assignment (F25, A.26 processing order).
- `src/reference.ts` — a mirror of `tests/fixtures/consumer_agents_reference.py`. It reproduces all 18 golden rows to the cent.
- `src/sandbox.ts` — `runSandbox(plan)`: one business, day by day, in the spec's 9-stage turn order. In memory only.
- `src/cli.ts` — run it from a terminal.

## Run it
```bash
cd packages/engine && npm install
npm test
npm run sim -- --business "Lemonade Stand" --days 60 --jar basic:20 --loan --log
npm run sim -- --help
```

## Not simulated
- Event card effects (A.4): only the F5 roll is recorded, so Supplier Discount never applies.
- The stock market (A.6) and paper trading: a separate clock and account.
- Price changes mid-run, a second business slot, early loan payoff and locked-jar withdrawals.

## Found while building: the golden fixture's F27 quirk
In `consumer_agents_reference.py`, the ε update loop uses `m_type`, `m_rel` and `p_buy` left over from the
**last visitor of the day**, not each visitor's own values. Spec F27 says each shopper uses their own.
`runReferenceBusiness(t, pythonQuirk = true)` reproduces the golden table; with `false` (spec F27 as written),
Sticker Shop, Graphic Design Studio and Pet Sitting differ (for example, Sticker Shop sells 63 units, not 64).
`runSandbox` uses spec F27. Fixing the fixture needs an approved spec change (protected flow).
