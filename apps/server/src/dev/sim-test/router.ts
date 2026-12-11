// Dev-only routes (issue #9; SPEC.md A.12, A.22 "Dev-only turn trace contract").
//   GET /dev/turns/:turnId/trace  → TurnTraceResponse from the in-memory store, else 404 NOT_FOUND
//   GET /dev/sim-test             → the simulation test page (labelled mock unless ?turnId= is given)
// Everything returns 404 NOT_FOUND unless NODE_ENV !== "production" and DEV_TOOLS=1.
import { randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import { devToolsEnabled, type DevEnv } from "./devTools";
import { MOCK_TURN } from "./mockTurn";
import { renderSimTestPage } from "./page";
import { TraceStore } from "./traceStore";

function notFound(response: Response): void {
  response.status(404).json({
    error: { code: "NOT_FOUND", message: "Not found.", fieldErrors: {} },
    requestId: randomUUID(),
  });
}

export function createDevRouter(env: DevEnv, store: TraceStore = new TraceStore()): Router {
  const router = Router();
  const enabled = devToolsEnabled(env);

  router.use((_request, response, next) => {
    if (!enabled) {
      notFound(response);
      return;
    }
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Robots-Tag", "noindex");
    next();
  });

  router.get("/turns/:turnId/trace", (request, response) => {
    const turn = store.get(request.params.turnId);
    if (!turn) {
      notFound(response);
      return;
    }
    response.status(200).json(turn.trace);
  });

  router.get("/sim-test", (request, response) => {
    const turnId = typeof request.query.turnId === "string" ? request.query.turnId : undefined;
    response.type("html");
    if (turnId === undefined) {
      response.status(200).send(renderSimTestPage(MOCK_TURN, { mock: true }));
      return;
    }
    const turn = store.get(turnId);
    if (!turn) {
      response.status(404).send(renderSimTestPage(null, { mock: false, message: `No trace is held for turn ${turnId}.` }));
      return;
    }
    response.status(200).send(renderSimTestPage(turn, { mock: false }));
  });

  router.use((_request, response) => notFound(response));
  return router;
}
