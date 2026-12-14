// A.14.1 key builder for the consumer-agent purposes (F12, F25, F26).
// Field order is mandatory: [simulation_version, account_id, business_id, turn_number, visitor_index, purpose].
import type { RngPart } from "./rng01.js";

export const CONSUMER_RNG_PURPOSES = [
  "customer-type",
  "consumer-agent-assignment",
  "consumer-purchase",
] as const;
export type ConsumerRngPurpose = (typeof CONSUMER_RNG_PURPOSES)[number];

export interface VisitorRngKeyInput {
  simulationVersion: string;
  accountId: string;
  businessId: string;
  turnNumber: number;
  visitorIndex: number;
  purpose: ConsumerRngPurpose;
}

function assertText(name: string, value: string): void {
  if (value.length === 0) throw new RangeError(`${name} must not be empty`);
  if (value.includes("|")) throw new RangeError(`${name} must not contain "|"`);
}

function assertNonNegativeInteger(name: string, value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

/** Builds the ordered key parts for a visitor-slot draw. */
export function visitorRngKey(input: VisitorRngKeyInput): RngPart[] {
  assertText("simulationVersion", input.simulationVersion);
  assertText("accountId", input.accountId);
  assertText("businessId", input.businessId);
  assertNonNegativeInteger("turnNumber", input.turnNumber);
  assertNonNegativeInteger("visitorIndex", input.visitorIndex);
  if (!(CONSUMER_RNG_PURPOSES as readonly string[]).includes(input.purpose)) {
    throw new RangeError(`unknown consumer RNG purpose "${input.purpose}"`);
  }
  return [
    input.simulationVersion,
    input.accountId,
    input.businessId,
    input.turnNumber,
    input.visitorIndex,
    input.purpose,
  ];
}
