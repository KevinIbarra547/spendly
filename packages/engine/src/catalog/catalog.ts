// A.2 Business catalog and economy defaults. Every value is copied from SPEC.md A.2; none is invented.
import type { ShopperArchetype } from "../consumers/archetype.js";
import { roundRatioHalfAwayFromZero } from "../money/rounding.js";

export type BaseType = "make_goods" | "resell" | "service";
export type BusinessModel = "online" | "physical";

export interface BusinessTemplate {
  /** Catalog number (A.2 "#"); also the top-earner tie-break key (F20). */
  catalogId: number;
  name: string;
  baseType: BaseType;
  model: BusinessModel;
  /** Price scale in tenths (1.5× → 15), so all price math stays exact. */
  priceScaleTenths: number;
  visitorsPerDay: number;
  /** Service jobs/day cap; null for goods. */
  jobsPerDayCap: number | null;
  /** Restock pack size in units; null for services. */
  packUnits: number | null;
}

const t = (
  catalogId: number, name: string, baseType: BaseType, model: BusinessModel,
  priceScaleTenths: number, visitorsPerDay: number, jobsPerDayCap: number | null, packUnits: number | null,
): BusinessTemplate => ({ catalogId, name, baseType, model, priceScaleTenths, visitorsPerDay, jobsPerDayCap, packUnits });

/** The 18 MVP templates (Big Build rows 19–20 are Stretch and not included). */
export const BUSINESS_TEMPLATES: readonly BusinessTemplate[] = [
  t(1, "Sticker Shop", "make_goods", "online", 10, 8, null, 10),
  t(2, "Candle Studio", "make_goods", "online", 15, 8, null, 10),
  t(3, "T-Shirt Printing", "make_goods", "online", 30, 8, null, 10),
  t(4, "Soap Maker", "make_goods", "online", 20, 8, null, 10),
  t(5, "Lemonade Stand", "make_goods", "physical", 10, 6, null, 10),
  t(6, "Baked Goods Stand", "make_goods", "physical", 15, 6, null, 10),
  t(7, "Sneaker Resale", "resell", "online", 200, 7, null, 2),
  t(8, "Book Resale", "resell", "online", 30, 7, null, 2),
  t(9, "Vintage Clothing", "resell", "online", 50, 7, null, 2),
  t(10, "Toy Resale", "resell", "online", 40, 7, null, 2),
  t(11, "Tech Accessories", "resell", "online", 60, 7, null, 2),
  t(12, "Plant Nursery", "resell", "physical", 20, 5, null, 2),
  t(13, "Tutoring", "service", "online", 20, 8, 3, null),
  t(14, "Graphic Design Studio", "service", "online", 40, 8, 3, null),
  t(15, "Pet Sitting", "service", "physical", 20, 6, 2, null),
  t(16, "Lawn Care", "service", "physical", 20, 6, 2, null),
  t(17, "Car Wash", "service", "physical", 20, 6, 2, null),
  t(18, "Bicycle Repair", "service", "physical", 30, 6, 2, null),
];

export function findTemplate(catalogId: number): BusinessTemplate {
  const found = BUSINESS_TEMPLATES.find((x) => x.catalogId === catalogId);
  if (!found) throw new RangeError(`unknown MVP catalog id ${catalogId}`);
  return found;
}

/** Customer base maximum price at the $100 starting economy (A.2), in cents. */
export const BASE_MAX_PRICE_CENTS: Readonly<Record<ShopperArchetype, number>> = {
  bargain_hunter: 100,
  loyal_regular: 240,
  premium_buyer: 400,
};

/** Unit supply-cost ratio by base type, in percent of the default selling price (A.2). */
export const SUPPLY_COST_RATIO_PERCENT: Readonly<Record<BaseType, number>> = {
  make_goods: 30,
  resell: 65,
  service: 0,
};

/** p_max = base maximum × business price scale, in cents. */
export function maxPriceCents(archetype: ShopperArchetype, template: BusinessTemplate): number {
  return Number(
    roundRatioHalfAwayFromZero(BigInt(BASE_MAX_PRICE_CENTS[archetype] * template.priceScaleTenths), 10n),
  );
}

/** Default player price = 50% × Premium Buyer maximum × scale. */
export function defaultPriceCents(template: BusinessTemplate): number {
  return Number(roundRatioHalfAwayFromZero(BigInt(maxPriceCents("premium_buyer", template)), 2n));
}

/** Allowed player price range: $0.01 through 200% × Premium Buyer maximum × scale. */
export function priceRangeCents(template: BusinessTemplate): { minCents: number; maxCents: number } {
  return { minCents: 1, maxCents: 2 * maxPriceCents("premium_buyer", template) };
}

/** Initial unit supply cost, fixed from the default price at creation: default × ratio, rounded to cents. */
export function initialUnitCostCents(template: BusinessTemplate): number {
  return Number(
    roundRatioHalfAwayFromZero(
      BigInt(defaultPriceCents(template) * SUPPLY_COST_RATIO_PERCENT[template.baseType]),
      100n,
    ),
  );
}
