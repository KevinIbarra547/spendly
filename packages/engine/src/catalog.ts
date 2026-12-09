// MVP business catalog and customer archetypes (SPEC A.2). Values copied, not invented.
export type BaseType = "make" | "resell" | "service";
export type Model = "online" | "physical";
export type Archetype = "bargain" | "loyal" | "premium";

export interface Template {
  name: string; base: BaseType; model: Model; scale: number; visitors: number;
  jobCap: number | null; pack: number | null; defaultPriceCents: number; costRatioPct: number;
}

const T = (name: string, base: BaseType, model: Model, scale: number, visitors: number, jobCap: number | null,
  pack: number | null, defaultPriceCents: number, costRatioPct: number): Template =>
  ({ name, base, model, scale, visitors, jobCap, pack, defaultPriceCents, costRatioPct });

export const TEMPLATES: readonly Template[] = [
  T("Sticker Shop", "make", "online", 1, 8, null, 10, 200, 30),
  T("Candle Studio", "make", "online", 1.5, 8, null, 10, 300, 30),
  T("T-Shirt Printing", "make", "online", 3, 8, null, 10, 600, 30),
  T("Soap Maker", "make", "online", 2, 8, null, 10, 400, 30),
  T("Lemonade Stand", "make", "physical", 1, 6, null, 10, 200, 30),
  T("Baked Goods Stand", "make", "physical", 1.5, 6, null, 10, 300, 30),
  T("Sneaker Resale", "resell", "online", 20, 7, null, 2, 4000, 65),
  T("Book Resale", "resell", "online", 3, 7, null, 2, 600, 65),
  T("Vintage Clothing", "resell", "online", 5, 7, null, 2, 1000, 65),
  T("Toy Resale", "resell", "online", 4, 7, null, 2, 800, 65),
  T("Tech Accessories", "resell", "online", 6, 7, null, 2, 1200, 65),
  T("Plant Nursery", "resell", "physical", 2, 5, null, 2, 400, 65),
  T("Tutoring", "service", "online", 2, 8, 3, null, 400, 0),
  T("Graphic Design Studio", "service", "online", 4, 8, 3, null, 800, 0),
  T("Pet Sitting", "service", "physical", 2, 6, 2, null, 400, 0),
  T("Lawn Care", "service", "physical", 2, 6, 2, null, 400, 0),
  T("Car Wash", "service", "physical", 2, 6, 2, null, 400, 0),
  T("Bicycle Repair", "service", "physical", 3, 6, 2, null, 600, 0),
];

export const findTemplate = (name: string): Template => {
  const t = TEMPLATES.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!t) throw new Error(`Unknown business "${name}". Try one of: ${TEMPLATES.map((x) => x.name).join(", ")}`);
  return t;
};

export const ARCHETYPE_MAX_CENTS: Record<Archetype, number> = { bargain: 100, loyal: 240, premium: 400 };

/** Fixed agent indexes (A.14.1/A.26): 0–39 Bargain, 40–79 Loyal, 80–99 Premium. */
export const agentArchetype = (i: number): Archetype => (i < 40 ? "bargain" : i < 80 ? "loyal" : "premium");
export const POOL_SIZE = 100;
