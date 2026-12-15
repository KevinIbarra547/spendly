/**
 * MOCK — Home screen data (card #95).
 *
 * Types are copied exactly from SPEC.md Appendix A.22 (`DashboardResponse`, `BusinessSummary`,
 * `MoneyReportSummary`). They are not in `packages/contracts` yet; switch to
 * `@spendly/contracts` once Ethan adds them. Nothing here talks to a server, and the browser
 * never calculates money: every amount below is a fixed sample in integer cents.
 */

// --- A.22 shared types (copied) ---
export type UUID = string;
export type MoneyCents = number;
export type BaseType = 'make_goods' | 'resell' | 'service' | 'big_build';
export type BusinessModel = 'online' | 'physical';

// --- A.22 response types (copied exactly) ---
export type BusinessSummary = {
  id: UUID;
  catalogId: string | null;
  name: string;
  baseType: BaseType;
  model: BusinessModel;
  priceCents: MoneyCents;
  active: boolean;
  inventoryUnits: number;
  jobCap: number | null;
  slotNumber: 1 | 2;
  version: number;
};
export type MoneyReportSummary = {
  reportId: UUID;
  periodStartTurn: number;
  periodEndTurn: number;
  netChangeCents: MoneyCents;
  closingWalletCents: MoneyCents;
};
export type DashboardResponse = {
  wallet: { balanceCents: MoneyCents; version: number };
  currentTurn: number;
  businesses: BusinessSummary[];
  moneyReport: MoneyReportSummary | null;
  paperPortfolio: { cashCents: MoneyCents; holdingsValueCents: MoneyCents; totalValueCents: MoneyCents };
};

/**
 * Sample player right after Lesson 0. Values come from SPEC where it gives them:
 * $100 starting cash (D19/F22), Sticker Shop = Make goods · Online · $2.00 default price ·
 * pack of 10 (A.2). The $1,000 paper account is separate from the wallet (team decision 6).
 */
export const MOCK_DASHBOARD: DashboardResponse = {
  wallet: { balanceCents: 10000, version: 1 },
  currentTurn: 1,
  businesses: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      catalogId: 'sticker-shop',
      name: 'Sticker Shop',
      baseType: 'make_goods',
      model: 'online',
      priceCents: 200,
      active: true,
      inventoryUnits: 10,
      jobCap: null,
      slotNumber: 1,
      version: 1,
    },
  ],
  moneyReport: null,
  paperPortfolio: { cashCents: 100000, holdingsValueCents: 0, totalValueCents: 100000 },
};

/** Which response the mock returns, so reviewers can see every screen state (A.18). */
export type MockScenario = 'success' | 'empty' | 'error' | 'loading';

export class MockDashboardError extends Error {
  constructor(public readonly requestId: string) {
    super('Could not load your dashboard.');
  }
}

/** MOCK `GET /dashboard`. No network request; resolves after a short fake delay. */
export function fetchDashboard(scenario: MockScenario = 'success', delayMs = 300): Promise<DashboardResponse> {
  if (scenario === 'loading') return new Promise(() => {}); // never resolves: shows the loading state
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (scenario === 'error') reject(new MockDashboardError('req_mock_dashboard_error'));
      else if (scenario === 'empty') resolve({ ...MOCK_DASHBOARD, businesses: [] });
      else resolve(MOCK_DASHBOARD);
    }, delayMs);
  });
}

/** Reads `?mock=empty|error|loading` (dev review only); anything else means success. */
export function scenarioFromUrl(search: string): MockScenario {
  const value = new URLSearchParams(search).get('mock');
  return value === 'empty' || value === 'error' || value === 'loading' ? value : 'success';
}
