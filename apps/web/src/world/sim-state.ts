/**
 * Placeholder simulation state for the world module (SPEC.md BU6, Phase 2 prep).
 *
 * This file defines the shape of what the Game path sends to Ethan's engine
 * backend for one simulated turn. The engine owns ALL money and simulation
 * math (Spendly_Engine_Expressions.md F1-F27, M2/M4); the world module only
 * assembles player decisions and current state, and plays back the result.
 *
 * Every field name follows the spec variable names in the "Where" tables of
 * Spendly_Engine_Expressions.md and the Appendix A.2 catalog defaults, so the
 * eventual API contract can adopt it without renames. All money is whole
 * cents (SPEC: "All money is stored as whole cents").
 *
 * PLACEHOLDER VALUES ONLY: `createPlaceholderTurnRequest()` returns clearly
 * labelled mock data derived from the Appendix A.2 Sticker Shop defaults.
 * It is never posted anywhere yet — `apps/server/` has no API to receive it.
 */

/** Archetypes from Appendix A.2 customer profiles (40/40/20 pool, F25); same values as A.22 `CustomerArchetype`. */
import { CustomerArchetype } from '@spendly/contracts';
import type { VisitPlaybackItem } from '@spendly/contracts';

export type ShopperArchetype = (typeof CustomerArchetype)['options'][number];

/** Base model from the Appendix A.2 catalog. */
export type BusinessModel = 'online' | 'physical';

/** Base types relevant to the MVP catalog (Big Build is Stretch only). */
export type BusinessBaseType = 'make_goods' | 'resell' | 'service';

/** A persistent shopper from the account-scoped pool (F25, F26, M2). */
export interface ConsumerAgent {
  agent_id: string;
  archetype: ShopperArchetype;
  /** Price-sensitivity exponent (F26/M2 `epsilon`), default 1.20, range [0.30, 3.00]. */
  epsilon: number;
  /** Per-business relationship score (F26/M2 `relationship_score`), initial 0.50. */
  relationship_score: number;
}

/** Player wallet state the engine needs before it runs a turn (F1-F4). */
export interface WalletState {
  /** Wallet balance at start of turn t (F1 `W_t`). */
  w_t_cents: number;
  /** Pending overdraft crossing flag (F2 `pending_overdraft_crossing`). */
  pending_overdraft_crossing: 0 | 1;
  /** Week of the last overdraft fee charged (F2 `last_overdraft_fee_week`). */
  last_overdraft_fee_week: number;
  /** Lifetime Fresh Start uses consumed (F4 `fresh_start_uses_consumed`). */
  fresh_start_uses_consumed: number;
  /** Fresh Start entitlement limit (F4 `current_entitlement_limit`): Free 3, Premium 5. */
  current_entitlement_limit: number;
}

/** One active business's player-set decisions and current state (F7, F12, F15). */
export interface BusinessTurnState {
  business_id: string;
  /** Appendix A.2 template name, e.g. "Sticker Shop". */
  template: string;
  base_type: BusinessBaseType;
  model: BusinessModel;
  /** Catalog price scale (F7 `business_price_scale`), e.g. 1.0 for Sticker Shop. */
  business_price_scale: number;
  /** Player-set selling price (F7 `selling_price`), cents per unit or job. */
  selling_price_cents: number;
  /** Fixed daily visitor count from the catalog (F12 `visitors_per_day`). */
  visitors_per_day: number;
  /** Stock on hand in units (F12 `inventory_available`); null for service businesses. */
  inventory_available: number | null;
  /** Jobs left today (F12 `jobs_remaining_today`); null for inventory businesses. */
  jobs_remaining_today: number | null;
  /** Current unit supply cost in cents (F15 `inflation_adjusted_unit_cost`). */
  unit_cost_cents: number;
  /** Units the player ordered this turn (F15 `units_ordered`); 0 when not restocking. */
  units_ordered: number;
  /** Catalog restock pack size in units (Appendix A.2). */
  restock_pack_size: number;
}

/** Consumed event card IDs per rarity tier (F5 no-repeat decks). */
export interface EventDeckState {
  common: string[];
  uncommon: string[];
  rare: string[];
}

/**
 * The turn request the Game path sends to the engine. The engine replays the
 * same account/turn/simulation_version deterministically (Appendix A.2 seed:
 * account_id, business_id, turn_number, visitor_index, simulation_version).
 */
export interface TurnRequest {
  account_id: string;
  /** Simulated turn t; 1 turn = 1 day, 30 turns = 1 month. */
  turn_number: number;
  /** Bumped whenever simulation behavior changes so old turns replay identically. */
  simulation_version: string;
  /** Turn seed context; the engine derives per-purpose draws (Appendix A.14.1). */
  seed: {
    account_id: string;
    business_id: string;
    turn_number: number;
    simulation_version: string;
  };
  wallet: WalletState;
  business: BusinessTurnState;
  /** The persistent shopper pool snapshot the engine draws visitors from (F25). */
  consumer_agents: ConsumerAgent[];
  /** Already-used event card IDs per tier, so the engine can advance the decks (F5). */
  event_deck_used: EventDeckState;
}

/**
 * Sketch of what the engine returns and the world plays back (BU6 folder
 * rules: playback reads `visitPlayback`, `eventId`, business state; the
 * engine's `reasonCode` is the truth). The playback list is the A.22
 * anonymous `VisitPlaybackItem` from @spendly/contracts; Ethan's real
 * `AdvanceTurnResponse` (PR #112) finalizes the rest of the shape.
 */
export interface TurnResult {
  turn_number: number;
  turn_id: string;
  /** Wallet balance after the engine posts the turn (F1 `W_t+1`). */
  wallet_after_cents: number;
  event_id: string | null;
  /** A.22 `VisitPlaybackItem` — anonymous: no agent IDs, epsilon or relationship values. */
  visitPlayback: VisitPlaybackItem[];
}

/** Engine economy constants (Spendly_Engine_Expressions.md Where tables). */
export const ENGINE_CONSTANTS = {
  /** F6/F14 sales tax rate (`TAX_RATE`). */
  TAX_RATE: 0.07,
  /** F15 online platform fee, 8% of online sales. */
  ONLINE_PLATFORM_FEE_RATE: 0.08,
  /** F15 physical monthly bill per active physical business, 1800 cents. */
  PHYSICAL_MONTHLY_BILL_CENTS: 1800,
  /** F2 overdraft fee (`FEE_OVERDRAFT`), 500 cents. */
  FEE_OVERDRAFT_CENTS: 500,
  /** F3 annual negative-balance rate (`r_annual`). */
  R_ANNUAL_NEGATIVE_BALANCE: 0.12,
  /** F5 chance-event probability per turn (`P_event`). */
  EVENT_CHANCE_PER_TURN: 0.1,
  /** F25 persistent shopper pool size per player simulation. */
  SHOPPER_POOL_SIZE: 100,
} as const;

/** Appendix A.2 archetype base maximum prices at the $100 starting economy, in cents. */
export const ARCHETYPE_BASE_MAXIMUM_CENTS = {
  bargain_hunter: 100,
  loyal_regular: 240,
  premium_buyer: 400,
} as const;

/** Appendix A.2 archetype modifiers (F26 `M_type`). */
export const ARCHETYPE_BUY_MODIFIER = {
  bargain_hunter: 1.0,
  loyal_regular: 1.1,
  premium_buyer: 1.0,
} as const;

/** Appendix A.2 persistent pool composition: 40 Bargain / 40 Loyal / 20 Premium. */
const POOL_COMPOSITION: Array<[ShopperArchetype, number]> = [
  ['bargain_hunter', 40],
  ['loyal_regular', 40],
  ['premium_buyer', 20],
];

/** Builds the placeholder shopper pool with the spec default traits (F26/M2). */
function buildPlaceholderConsumerAgents(): ConsumerAgent[] {
  const agents: ConsumerAgent[] = [];
  for (const [archetype, count] of POOL_COMPOSITION) {
    for (let i = 0; i < count; i += 1) {
      agents.push({
        agent_id: `${archetype}-${String(agents.length).padStart(3, '0')}`,
        archetype,
        epsilon: 1.2,
        relationship_score: 0.5,
      });
    }
  }
  return agents;
}

/**
 * Placeholder turn request for the world-dev preview's Sticker Shop, built
 * from the Appendix A.2 catalog defaults: price scale 1.0x, 8 visitors/day,
 * 10-unit packs, $2.00 default price, 30%-of-default-price unit cost ($0.60),
 * and the Lesson 0 $100 starting-cash wallet (F22). All values are mock data
 * until Ethan's engine API exists; do not use them in real game screens.
 */
export function createPlaceholderTurnRequest(turnNumber = 1): TurnRequest {
  const account_id = 'placeholder-account';
  const business_id = 'placeholder-sticker-shop';
  return {
    account_id,
    turn_number: turnNumber,
    simulation_version: 'v2.8.8-placeholder',
    seed: { account_id, business_id, turn_number: turnNumber, simulation_version: 'v2.8.8-placeholder' },
    wallet: {
      w_t_cents: 10000,
      pending_overdraft_crossing: 0,
      last_overdraft_fee_week: 0,
      fresh_start_uses_consumed: 0,
      current_entitlement_limit: 3,
    },
    business: {
      business_id,
      template: 'Sticker Shop',
      base_type: 'make_goods',
      model: 'online',
      business_price_scale: 1.0,
      selling_price_cents: 200,
      visitors_per_day: 8,
      inventory_available: 10,
      jobs_remaining_today: null,
      unit_cost_cents: 60,
      units_ordered: 0,
      restock_pack_size: 10,
    },
    consumer_agents: buildPlaceholderConsumerAgents(),
    event_deck_used: { common: [], uncommon: [], rare: [] },
  };
}
