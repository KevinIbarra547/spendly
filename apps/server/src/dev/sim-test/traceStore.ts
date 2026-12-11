// A.22 "Storage": a dev server may keep recent traces in process memory keyed by turnId and return 404 when
// it holds none. Nothing writes here yet; the engine will call put() when it emits traces.
import type { SimTestTurn } from "./types";

export class TraceStore {
  private readonly turns = new Map<string, SimTestTurn>();
  constructor(private readonly maxTurns = 50) {}

  put(turn: SimTestTurn): void {
    this.turns.delete(turn.trace.turnId);
    this.turns.set(turn.trace.turnId, turn);
    while (this.turns.size > this.maxTurns) {
      const oldest = this.turns.keys().next().value;
      if (oldest === undefined) break;
      this.turns.delete(oldest);
    }
  }

  get(turnId: string): SimTestTurn | undefined {
    return this.turns.get(turnId);
  }
}
