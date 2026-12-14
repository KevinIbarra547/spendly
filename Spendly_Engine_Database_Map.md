# Spendly — Where every expression variable lives in the database

Task card: #72. Source: `Spendly_Engine_Variables.md` (the expressions) matched against
`SPEC.md` **A.11 Data model baseline** (the database plan). `SPEC.md` wins if anything here disagrees.

**Replit status:** the Replit database is not built yet. `replit.md` says database access is not set up, and
`db/migrations/` is empty. So this table points at the tables and columns that A.11 says the Postgres
database must have. Ethan owns `db/` and builds the real migration.

Scope: every MVP formula (F1–F15, F17–F27) plus the stock price tick (A.6). F16 and M1–M16 are Stretch and left out.

## Key

| Kind | Meaning |
|---|---|
| **DB** | Saved in a database column. Read it from the table. |
| **DB (sum)** | Not one column. Add up, count or look up rows in a table. |
| **Config** | A fixed rule number from the spec. Kept in versioned config, not a player row. |
| **Calc** | Worked out during the turn from other variables. Not saved on its own. |
| **Seed** | Seeded random draw (A.14.1), rebuilt from `GameTurn.seed` or `MarketWorld.market_seed`. |

Money columns are signed whole cents (`_cents`). Stock prices and shares are micro-units (`_micros`). Rates are basis points (`_bps`).

---

## The table

| Formula | Variable | Kind | Table.column (A.11) | Value / note |
|---|---|---|---|---|
| F1 | `W_t` wallet balance | DB | `Wallet.balance_cents` | ¢ |
| F1 | c_i, d_i credits / debits | DB | `LedgerEntry.amount_cents` (+ credit, − debit), `LedgerEntry.tag` | append-only |
| F1 | L_t entries in turn t | DB (sum) | `LedgerEntry` where `effective_turn_number = t` | |
| F2 | `balance_before`, `balance_after` | DB | `LedgerEntry.balance_after_cents` (before = previous entry's after) | ¢ |
| F2 | `pending_overdraft_crossing` | DB | `Wallet.pending_overdraft_crossing` | boolean, default false |
| F2 | `pending_crossing_effective_turn` | DB | `Wallet.pending_crossing_effective_turn` | nullable int |
| F2 | `last_overdraft_fee_week` | DB | `Wallet.last_overdraft_fee_week` | nullable int |
| F2 | `effective_turn_number` | DB | `LedgerEntry.effective_turn_number`, `LedgerEntry.effective_week_number` | |
| F2 | `FEE_OVERDRAFT` | Config | — | $5 (500¢) |
| F3 | `W_end` end-of-turn balance | DB | `Wallet.balance_cents` at end of turn | ¢ |
| F3 | `r_annual`, `r_week` | Config | — | 0.12; 0.12 / 52 |
| F3 | `interest_charge` | Calc → DB | posted as a `LedgerEntry` debit | ¢ |
| F4 | `end_of_turn_wallet_cents` | DB | `Wallet.balance_cents` | ¢ |
| F4 | `fresh_start_uses_consumed` | DB | `User.fresh_start_uses_consumed` | |
| F4 | `current_entitlement_limit` | Config | from `PlanEntitlement.plan_key` / `status` | Free 3, Premium 5 |
| F4 | `credit_cents` | Calc → DB | `LedgerEntry` with tag `fresh_start_credit` | ¢ |
| F5 | u1, `tier_roll` | Seed | `GameTurn.seed` (keys `event-trigger`, `event-tier`) | [0, 1) |
| F5 | P_event, P_C/P_U/P_R, N_C/N_U/N_R | Config | — | 0.10; 0.60/0.30/0.10; 7/4/2 |
| F5 | U_tier cards used | DB | `EventDeckState.used_card_ids`, `cycle_number` | per tier |
| F5 | fired card, tier | DB | `FiredEvent.event_type`, `tier`, `effect_payload` | |
| F6 / F14 | `TAX_RATE` | Config | — | 0.07 |
| F6 / F14 | `taxable_business_sales`, `taxable_gross_sales` | DB | `TurnResult.gross_cents` | ¢ per business |
| F6 / F14 | `sales_tax`, `sales_tax_expense` | Calc → DB | `TurnResult.tax_cents` + a `LedgerEntry` | ¢ |
| F7 | `selling_price` | DB | `Business.price_cents` | ¢ |
| F7 | `business_price_scale` | DB | `Business.price_scale` (from `BusinessCatalog.price_scale`) | custom = 1.00 |
| F7 | `base_customer_maximum` | Config | — | Bargain $1.00, Loyal $2.40, Premium $4.00 |
| F7 | `loyalty_multiplier` | Config | — | Loyal 1.10, others 1.00 |
| F7 | `customer_max_price`, P_base, P_adj | Calc | — | |
| F8 | `question_count` | DB | `Lesson.question_count` | 5 |
| F8 | `required_correct` | DB | `Lesson.required_correct` | 4 |
| F8 | `correct_answers`, pass | DB | `QuizAttempt.score`, `QuizAttempt.passed` | |
| F9 / F17 | `fractional_shares` (S_h) | DB | `StockHolding.shares_micros` | micro-shares |
| F9 / F17 | `P_stock` (P_h) | DB | latest `StockQuote.price_micros` for the symbol | micros |
| F9 / F17 | `holding_value`, `portfolio_value`, `portfolio_holdings_value` | Calc | — | not saved |
| F10 | `shares_micros` | DB | `StockTrade.shares_micros` | |
| F10 | `execution_price_micros` | DB | `StockTrade.execution_price_micros` | |
| F10 | `notional_cents_exact` | Calc | — | must be ≥ 1.00 |
| F10 | `purchase_cost_cents`, `sale_proceeds_cents` | Calc → DB | `StockTrade.notional_cents` (with `side`) | buy ceil, sell floor |
| F10 / F17 | `paper_account_cash`, `paper_cash` | DB | `StockAccount.cash_cents` | starts $1,000 |
| F10 | `wallet_before/after_stock_trade` | DB | `Wallet.balance_cents` (unchanged by trades) | |
| F11 | `questions_used_today` | DB (sum) | count `CoachUsage` rows for the user and `day_key` | resets 00:00 UTC |
| F11 | `daily_plan_cap` | Config | from `PlanEntitlement.plan_key` | Free 10, Premium 30 |
| F12 | `visitor_index` | DB | `ConsumerVisit.visitor_index` | 0 … V−1 |
| F12 | `visitors_per_day` (v_b) | DB | `BusinessCatalog.visitors_per_day` | custom: A.2 defaults |
| F12 | `u_type`, `u_pick` | Seed | `GameTurn.seed` | [0, 1) |
| F12 | `u_buy` | Seed → DB | `ConsumerVisit.random_draw` | NUMERIC(18,17) |
| F12 | `candidates` | DB (sum) | `ConsumerAgent` rows sorted by `agent_index` | |
| F12 | `purchase_intent`, `demand` | Calc → DB | `ConsumerVisit.outcome` | |
| F12 | `inventory_available` | DB | `Business.inventory_units` (= sum `InventoryLot.remaining_units`) | units |
| F12 | `jobs_remaining_today` | Calc | `Business.job_cap` minus jobs sold this turn | service only |
| F12 / F13 | q, q_c units sold | DB | `TurnResult.units_sold` (by type: count `ConsumerVisit` by `archetype`) | |
| F13 | `selling_price_per_unit` | DB | `Business.price_cents` | ¢ |
| F13 | `revenue_by_customer_type` | Calc | from `ConsumerVisit.archetype` + price | not saved |
| F13 | `gross_business_revenue` | Calc → DB | `TurnResult.gross_cents` | ¢ |
| F15 | `default_template_price` | Config | $2.00 × `BusinessCatalog.price_scale` (A.2 rule) | |
| F15 | `base_type_cost_ratio` | DB | `BusinessCatalog.cost_ratio` | Make 30%, Resell 65%, Service 0% |
| F15 | `previous_month_unit_cost`, `current_unit_cost` | DB | `Business.unit_cost_cents` | updated monthly |
| F15 | `newly_observed_monthly_CPI_change` | DB | `MacroSnapshot.value` via `GameTurn.macro_snapshot_id` | clamp ±2% |
| F15 | `units_ordered` | DB | `InventoryPurchase.units_purchased` | |
| F15 | `eligible_bulk_discount` | DB | `InventoryPurchase.discount_bps` | 0 / 500 / 1000 bps |
| F15 | `supplier_event_factor` | Calc | from `FiredEvent` this turn | 0.90 or 1.00 |
| F15 | `restock_cash_debit` | Calc → DB | `InventoryPurchase.total_cents` + `LedgerEntry` | ¢ |
| F15 | lot units / `unit_cost_cents` | DB | `InventoryLot.remaining_units`, `InventoryLot.unit_cost_cents` | FIFO |
| F15 | `COGS` | Calc | from lots consumed | ¢ |
| F15 | `gross_online_sales` | DB | `TurnResult.gross_cents` where `Business.model = online` | |
| F15 | `online_platform_fee` | Calc → DB | `TurnResult.fee_cents` + `LedgerEntry` | 8% |
| F15 | `physical_monthly_bill` | Config | — | 1800¢ on turns 30, 60, 90 … |
| F15 | `employee_cost` | Config | — | 0 in MVP |
| F15 | `business_contribution` | Calc | — | not saved |
| F18 | g reward already granted | DB | a `RewardGrant` row exists for (`user_id`, `reward_key`) | unique |
| F18 | ΔPts | Config → DB | `RewardGrant.points` | 10 |
| F19 | n_in, n_out | Calc → DB | estimate; actuals in `CoachMessage.input_tokens`, `output_tokens` | |
| F19 | r_in, r_out | Config | model pricing from env config | $/token |
| F19 | `estimated_request_cost` | DB | `CoachUsage.estimated_cost_micros` | |
| F19 | C_actual | DB (sum) | sum `CoachUsage.actual_cost_micros` for `month_key` | |
| F19 | C_pend | DB (sum) | sum `CoachUsage.reserved_cost_micros` where still pending | |
| F19 | B_AI monthly cap | Config | — | $20 |
| F20 | W_open, W_close | DB | `LedgerEntry.balance_after_cents` at period start / end (`report_period_end_turn`) | |
| F20 | I_loan, I_debt, F_OD, D_k | DB (sum) | sum `LedgerEntry.amount_cents` by `tag` in the period | |
| F20 | Pi_b, R_b, T_b, F_plat_b | DB (sum) | sum `TurnResult` rows per business in the period | |
| F21 | P_prem, C_MVP | Config | `PlanEntitlement` (mock, no payment) | $10.00 shown; $0 charged |
| F22 | g_0 grant already posted | DB | `User.starting_cash_grant_ledger_id` is not null | unique |
| F22 | G | Config → DB | `LedgerEntry` with tag `starting_cash` | $100 |
| F23 | `principal` | DB | `Loan.principal_cents` | $50 / $100 |
| F23 | `APR` | DB | `Loan.apr_bps` | 1200 / 800 bps |
| F23 | `term_months` | DB | `Loan.term_months` | 6 |
| F23 | `scheduled_payment` | DB | `Loan.monthly_payment_cents` | $8.63 / $17.06 |
| F23 | `opening_principal`, `closing_principal` | DB | `Loan.remaining_principal_cents` | ¢ |
| F23 | `monthly_rate`, `monthly_interest`, `principal_component`, `final_payment` | Calc | — | |
| F23 | `elapsed_turns` | Calc | current turn minus `Loan.origin_turn` / `last_paid_turn` | **confirm start turn with Ethan** |
| F24 | J_0 jar balance | DB | `SavingsJar.balance_cents` | ¢ |
| F24 | `APR` | DB | `SavingsJar.apr_bps` | |
| F24 | type basic / locked | DB | `SavingsJar.jar_type` | |
| F24 | t_dep, t_mat | DB | `SavingsDeposit.deposit_turn`, `SavingsDeposit.maturity_turn` | t_mat = t_dep + 90 |
| F24 | P_rem, I_rem | DB | `SavingsDeposit.principal_remaining_cents`, `interest_remaining_cents` | per lot |
| F24 | `requested_amount` | Calc | from the withdraw request | not saved on its own |
| F25 | N_pool, N_B/N_L/N_P | Config | — | 100; 40/40/20 |
| F25 | archetype, agent | DB | `ConsumerAgent.archetype`, `agent_index` | |
| F25 | a assigned agent | DB | `ConsumerVisit.consumer_agent_id` | unique (turn, agent) |
| F25 | V_t | Calc | sum of `visitors_per_day` for active businesses | |
| F26 | `p`, `p_max` | DB + Config | `Business.price_cents`; archetype max × `price_scale` | |
| F26 | `epsilon` | DB | `ConsumerAgent.epsilon` | NUMERIC(12,9), [0.30, 3.00], default 1.20 |
| F26 / F27 | `relationship_score` | DB | `ConsumerBusinessMemory.relationship_score` | NUMERIC(12,9), [0, 1], start 0.50 |
| F26 | `P_price` | DB | `ConsumerVisit.price_probability` | NUMERIC(12,9) |
| F26 | `P_buy` | DB | `ConsumerVisit.final_probability` | NUMERIC(12,9) |
| F26 | `P_source`, `M_type`, `M_rel`, `expected_demand` | Calc | — | |
| F27 | `experience_signal`, `observed_buy` | DB | `ConsumerVisit.outcome`, `reason_code`; `ConsumerBusinessMemory.last_outcome` | |
| F27 | `relationship_next` | Calc → DB | writes `ConsumerBusinessMemory.relationship_score` | ±0.02 a visit |
| F27 | `raw_epsilon_next`, `step_limited`, `epsilon_next` | Calc → DB | writes `ConsumerAgent.epsilon` | 5% step limit |
| A.6 | CPI_t, DFF_t | DB | `MacroSnapshot.value` (`series_id` CPIAUCSL / DFF) | |
| A.6 | `CPI_yoy_percent`, `delta_DFF_pp`, `macro_daily_bias` | Calc | — | bias clamp ±0.02 |
| A.6 | `market_seed` | DB | `MarketWorld.market_seed` | |
| A.6 | `ticker`, `tick_timestamp` | DB | `StockQuote.symbol`, `StockQuote.quote_at` | |
| A.6 | `epsilon` (tick noise) | Seed | from `market_seed`, ticker, timestamp | not the shopper `epsilon` |
| A.6 | `previous_price`, `next_price` | DB | `StockQuote.price_micros` (previous tick → new row) | floor $0.01 |
| A.6 | `tick_return` | Calc | — | clamp ±0.005 |

---

## Tables the expressions need (from A.11)

`User`, `Wallet`, `LedgerEntry`, `GameTurn`, `Business`, `BusinessCatalog`, `InventoryPurchase` / `InventoryLot`,
`TurnResult`, `ConsumerAgent`, `ConsumerBusinessMemory`, `ConsumerVisit`, `EventDeckState`, `FiredEvent`,
`MacroSnapshot`, `Loan`, `SavingsJar`, `SavingsDeposit`, `Lesson`, `QuizAttempt`, `RewardGrant`,
`StockAccount`, `StockHolding`, `StockTrade`, `StockQuote`, `MarketWorld`, `CoachUsage`, `CoachMessage`,
`PlanEntitlement`.

## Open questions for Ethan

1. **F23 `elapsed_turns`:** count from `Loan.origin_turn` or from `Loan.last_paid_turn`? The expression does not say.
2. **F11 `questions_used_today`:** is it the count of `CoachUsage` rows for the day, or does it need its own counter?
3. **Config values** (fee, tax rate, caps, archetype maximums): which versioned config file or table holds them? A.11
   line 515 says each must map to "a table or an explicitly documented static/versioned configuration record".
