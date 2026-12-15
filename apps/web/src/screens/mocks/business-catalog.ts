/**
 * MOCK — business catalog for the onboarding business picker (card #136).
 *
 * Types are copied exactly from SPEC.md Appendix A.22 (`BusinessCatalogItem`,
 * `BusinessCatalogResponse`, `GET /business-catalog`); switch to `@spendly/contracts` once
 * Ethan adds them. Rows come from the A.2 catalog table (20 templates: 18 MVP + 2 Big Build
 * Stretch). A.2 gives only one real slug example ("sticker-shop"); the other `catalogId` and
 * `assetKey` values are lowercase-kebab guesses from the names (question for Ethan on #136).
 */

export type BaseType = 'make_goods' | 'resell' | 'service' | 'big_build';
export type BusinessModel = 'online' | 'physical';

// --- A.22 (copied exactly) ---
export type BusinessCatalogItem = {
  catalogId: string; // BusinessCatalog.slug
  name: string;
  baseType: BaseType;
  model: BusinessModel;
  priceScale: number;
  visitorsPerDay: number;
  mvpEnabled: boolean;
  stretchReason: string | null;
  assetKey: string;
};
export type BusinessCatalogResponse = { catalogVersion: string; items: BusinessCatalogItem[] };

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** [name, baseType, model, priceScale, visitorsPerDay] from the A.2 table, rows 1–20. */
const ROWS: Array<[string, BaseType, BusinessModel, number, number]> = [
  ['Sticker Shop', 'make_goods', 'online', 1.0, 8],
  ['Candle Studio', 'make_goods', 'online', 1.5, 8],
  ['T-Shirt Printing', 'make_goods', 'online', 3.0, 8],
  ['Soap Maker', 'make_goods', 'online', 2.0, 8],
  ['Lemonade Stand', 'make_goods', 'physical', 1.0, 6],
  ['Baked Goods Stand', 'make_goods', 'physical', 1.5, 6],
  ['Sneaker Resale', 'resell', 'online', 20.0, 7],
  ['Book Resale', 'resell', 'online', 3.0, 7],
  ['Vintage Clothing', 'resell', 'online', 5.0, 7],
  ['Toy Resale', 'resell', 'online', 4.0, 7],
  ['Tech Accessories', 'resell', 'online', 6.0, 7],
  ['Plant Nursery', 'resell', 'physical', 2.0, 5],
  ['Tutoring', 'service', 'online', 2.0, 8],
  ['Graphic Design Studio', 'service', 'online', 4.0, 8],
  ['Pet Sitting', 'service', 'physical', 2.0, 6],
  ['Lawn Care', 'service', 'physical', 2.0, 6],
  ['Car Wash', 'service', 'physical', 2.0, 6],
  ['Bicycle Repair', 'service', 'physical', 3.0, 6],
  ['Food Truck', 'big_build', 'physical', 20.0, 8],
  ['Coffee Cart', 'big_build', 'physical', 15.0, 8],
];

export const MOCK_CATALOG: BusinessCatalogResponse = {
  catalogVersion: 'catalog-mock',
  items: ROWS.map(([name, baseType, model, priceScale, visitorsPerDay]) => {
    const stretch = baseType === 'big_build';
    return {
      catalogId: slug(name),
      name,
      baseType,
      model,
      priceScale,
      visitorsPerDay,
      mvpEnabled: !stretch,
      stretchReason: stretch ? 'Big Build templates are Stretch, not MVP (SPEC A.2 / O2).' : null,
      assetKey: `business-${slug(name)}`,
    };
  }),
};

/** MOCK `GET /business-catalog` (without `includeStretch`). No network request. */
export async function fetchBusinessCatalog(): Promise<BusinessCatalogResponse> {
  return MOCK_CATALOG;
}

/** The businesses a player may pick in MVP (SPEC O2: the 18 MVP entries; Big Build stays Stretch). */
export function mvpItems(catalog: BusinessCatalogResponse): BusinessCatalogItem[] {
  return catalog.items.filter((item) => item.mvpEnabled);
}
