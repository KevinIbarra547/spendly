// AdvanceTurnResponse contract — SPEC.md Appendix A.22 "AdvanceTurnResponse" (#82, part of #76).
// Copied field for field from A.22. This file only validates shapes: it does no money or simulation math,
// and it does not reconcile counts across fields (that is the engine's job, #85).
import { z } from "zod";
import { ConsumerSummary, MoneyCents, UUID, VisitPlaybackItem } from "./shared.js";

export const AdvanceTurnBusinessResult = z
  .object({
    businessId: UUID,
    visitors: z.number().int().nonnegative(),
    unitsSoldOrJobs: z.number().int().nonnegative(),
    grossRevenueCents: MoneyCents,
    salesTaxCents: MoneyCents,
    platformFeeCents: MoneyCents,
    eventId: z.string().nullable(),
    why: z.array(z.string()),
    consumerSummary: ConsumerSummary,
    visitPlayback: z.array(VisitPlaybackItem),
  })
  .strict();

export const AdvanceTurnResponse = z
  .object({
    turnNumber: z.number().int().positive(),
    status: z.literal("completed"),
    walletBalanceCents: MoneyCents,
    businessResults: z.array(AdvanceTurnBusinessResult),
    stockEvent: z
      .object({
        eventType: z.string(),
        cardStatus: z.enum(["pending", "available"]),
      })
      .strict()
      .nullable(),
    monthEndReport: z
      .object({
        reportId: UUID,
        periodEndTurn: z.number().int().positive(),
      })
      .strict()
      .nullable(),
  })
  .strict();

export type AdvanceTurnBusinessResult = z.infer<typeof AdvanceTurnBusinessResult>;
export type AdvanceTurnResponse = z.infer<typeof AdvanceTurnResponse>;
