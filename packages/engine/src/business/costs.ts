// F15 supply costs, platform fee, monthly bill, FIFO COGS and business contribution (SPEC.md Section 4, A.2).
import { assertCents, parseDecimal, roundRatioHalfAwayFromZero } from "../money/rounding.js";

export const PLATFORM_FEE_PERCENT = 8;
export const PHYSICAL_MONTHLY_BILL_CENTS = 1800;
export const EMPLOYEE_COST_CENTS = 0;
export const MAX_UNITS_PER_ORDER = 1000;

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

/** Bulk discount percent by units in one order: 0 below 25, 5 for 25–99, 10 for 100+. */
export function bulkDiscountPercent(units: number): number {
  assertNonNegativeInteger("units", units);
  if (units >= 100) return 10;
  if (units >= 25) return 5;
  return 0;
}

/** Validates an order: whole packs, 1 to 1,000 units. */
export function assertValidOrder(units: number, packUnits: number): void {
  assertNonNegativeInteger("units", units);
  if (!Number.isSafeInteger(packUnits) || packUnits < 1) throw new RangeError(`packUnits must be positive, got ${packUnits}`);
  if (units < 1 || units > MAX_UNITS_PER_ORDER) throw new RangeError(`an order must be 1–${MAX_UNITS_PER_ORDER} units, got ${units}`);
  if (units % packUnits !== 0) throw new RangeError(`an order must be whole packs of ${packUnits}, got ${units}`);
}

export interface RestockCost {
  subtotalCents: number;
  bulkDiscountPercent: number;
  supplierDiscount: boolean;
  /** Wallet debit: round(subtotal × (1 − bulk) × (0.90 if Supplier Discount else 1.00)), rounded once. */
  debitCents: number;
}

/** F15 restock cash debit; discounts multiply, cents rounding is applied once. */
export function restockCost(units: number, unitCostCents: number, packUnits: number, supplierDiscount: boolean): RestockCost {
  assertValidOrder(units, packUnits);
  assertCents(unitCostCents, "unitCostCents");
  const subtotal = units * unitCostCents;
  const bulk = bulkDiscountPercent(units);
  const debit = roundRatioHalfAwayFromZero(
    BigInt(subtotal) * BigInt(100 - bulk) * (supplierDiscount ? 90n : 100n),
    10000n,
  );
  return { subtotalCents: subtotal, bulkDiscountPercent: bulk, supplierDiscount, debitCents: Number(debit) };
}

/**
 * A.2 / F15 month-end supply inflation for one unit cost.
 * change = CPI_current / CPI_previous − 1, clamped to [−2%, +2%]; new cost = round(cost × (1 + change)).
 * CPI values are decimal strings (MacroSnapshot.value) so the math is exact.
 * Pass null when there is no new observation: the cost is unchanged.
 */
export function inflateUnitCostCents(
  unitCostCents: number,
  cpi: { current: string; previous: string } | null,
): number {
  assertCents(unitCostCents, "unitCostCents");
  if (cpi === null) return unitCostCents;
  const cur = parseDecimal(cpi.current);
  const prev = parseDecimal(cpi.previous);
  if (cur.num <= 0n || prev.num <= 0n) throw new RangeError("CPI values must be positive");
  // factor = cur / prev = (cur.num × prev.den) / (cur.den × prev.num)
  let num = cur.num * prev.den;
  let den = cur.den * prev.num;
  // clamp factor to [98/100, 102/100]
  if (num * 100n < den * 98n) { num = 98n; den = 100n; }
  else if (num * 100n > den * 102n) { num = 102n; den = 100n; }
  return Number(roundRatioHalfAwayFromZero(BigInt(unitCostCents) * num, den));
}

/** F15 online platform fee: round(gross online sales × 8%), one entry per online business per turn. */
export function platformFeeCents(grossOnlineCents: number): number {
  assertCents(grossOnlineCents, "grossOnlineCents");
  if (grossOnlineCents < 0) throw new RangeError("gross sales cannot be negative");
  return Number(roundRatioHalfAwayFromZero(BigInt(grossOnlineCents) * BigInt(PLATFORM_FEE_PERCENT), 100n));
}

/** F15: $18 combined rent/utilities per active physical business at turns 30, 60, 90, ... */
export function physicalMonthlyBillCents(model: "online" | "physical", turn: number): number {
  if (!Number.isSafeInteger(turn) || turn < 1) throw new RangeError(`turn must be a positive integer, got ${turn}`);
  return model === "physical" && turn % 30 === 0 ? PHYSICAL_MONTHLY_BILL_CENTS : 0;
}

export interface InventoryLot {
  units: number;
  unitCostCents: number;
}

/** F15 FIFO: consume the oldest lots first. Returns COGS and the remaining lots (input is not changed). */
export function consumeFifo(lots: readonly InventoryLot[], unitsSold: number): { cogsCents: number; remaining: InventoryLot[] } {
  assertNonNegativeInteger("unitsSold", unitsSold);
  let left = unitsSold;
  let cogs = 0;
  const remaining: InventoryLot[] = [];
  for (const lot of lots) {
    assertNonNegativeInteger("lot.units", lot.units);
    assertCents(lot.unitCostCents, "lot.unitCostCents");
    const take = Math.min(left, lot.units);
    cogs += take * lot.unitCostCents;
    left -= take;
    if (lot.units - take > 0) remaining.push({ units: lot.units - take, unitCostCents: lot.unitCostCents });
  }
  if (left > 0) throw new RangeError(`cannot sell ${unitsSold} units: only ${unitsSold - left} in stock`);
  return { cogsCents: cogs, remaining };
}

export interface ContributionInput {
  grossSalesCents: number;
  salesTaxCents: number;
  cogsCents: number;
  platformFeeCents: number;
  rentUtilitiesCents: number;
}

/** F15/F20: contribution = gross − sales tax − COGS − platform fee − rent/utilities − employee cost ($0). */
export function businessContributionCents(x: ContributionInput): number {
  for (const [k, v] of Object.entries(x)) assertCents(v, k);
  return x.grossSalesCents - x.salesTaxCents - x.cogsCents - x.platformFeeCents - x.rentUtilitiesCents - EMPLOYEE_COST_CENTS;
}
