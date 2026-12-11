// Tests for the dev-only simulation test page (#9). Run: npm run build:server && node --test apps/server/dist/dev/sim-test/simTest.test.js
// Uses only node:test + node:assert (no new dependencies).
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import express from "express";
import { MOCK_LABEL, MOCK_TURN, MOCK_TURN_ID } from "./mockTurn";
import { formatCents, renderSimTestPage, stepNav } from "./page";
import { createDevRouter } from "./router";
import { TraceStore } from "./traceStore";
import type { DevEnv } from "./devTools";

async function serve(env: DevEnv, store?: TraceStore) {
  const app = express();
  app.use("/dev", createDevRouter(env, store));
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

describe("page rendering", () => {
  const html = renderSimTestPage(MOCK_TURN, { mock: true });

  it("renders every trace step once, in engine order", () => {
    const keys = [...html.matchAll(/data-step-key="([a-z_]+)"/g)].map((m) => m[1]);
    assert.deepEqual(keys, MOCK_TURN.trace.steps.map((s) => s.stepKey));
    assert.equal(keys.length, 6);
    assert.match(html, /data-step-index="0" data-step-key="[a-z_]+">/); // first step visible
    assert.equal((html.match(/ hidden>/g) ?? []).length, 5); // the rest hidden
  });

  it("shows inputs, formula IDs, outputs and every visitor row with draw and reason code", () => {
    assert.match(html, /F12, F13, F14, F25, F26/);
    assert.match(html, /mockGrossRevenueCents/);
    assert.equal((html.match(/<tr class="visitor">/g) ?? []).length, 3);
    for (const v of MOCK_TURN.trace.businesses[0]!.visitors) {
      assert.ok(html.includes(v.randomDraw) && html.includes(v.reasonCode));
    }
  });

  it("shows the results view fields from the result, not from page math", () => {
    for (const text of ["Wallet before", "$100.00", "Wallet after", "$103.72", "Gross revenue", "$4.00", "Sales tax", "$0.28", "Platform fee", "$0.00", "Fired event:</strong> none", "placeholder Why line 1"]) {
      assert.ok(html.includes(text), `missing ${text}`);
    }
  });

  it("labels mock data, and only mock data", () => {
    assert.ok(html.includes(MOCK_LABEL));
    assert.ok(!renderSimTestPage(MOCK_TURN, { mock: false }).includes(MOCK_LABEL));
  });

  it("is deterministic: the same turn renders identically twice", () => {
    assert.equal(renderSimTestPage(MOCK_TURN, { mock: true }), html);
  });

  it("escapes trace strings", () => {
    const evil = structuredClone(MOCK_TURN);
    evil.result!.why = ["<script>alert(1)</script>"];
    assert.ok(!renderSimTestPage(evil, { mock: true }).includes("<script>alert(1)"));
  });
});

describe("stepNav (Next / Back / Jump)", () => {
  it("Next and Back move exactly one step and stop at the ends", () => {
    assert.equal(stepNav(0, "next", 6), 1);
    assert.equal(stepNav(3, "back", 6), 2);
    assert.equal(stepNav(5, "next", 6), 5);
    assert.equal(stepNav(0, "back", 6), 0);
  });
  it("Jump goes to the step and clamps out-of-range values", () => {
    assert.equal(stepNav(0, { jump: 4 }, 6), 4);
    assert.equal(stepNav(2, { jump: 99 }, 6), 5);
    assert.equal(stepNav(2, { jump: 1.5 }, 6), 2);
  });
});

describe("formatCents (display only)", () => {
  it("formats integer cents without float math", () => {
    assert.equal(formatCents(0), "$0.00");
    assert.equal(formatCents(5), "$0.05");
    assert.equal(formatCents(-2805), "-$28.05");
    assert.equal(formatCents(123456789), "$1,234,567.89");
  });
});

describe("dev-only gating (A.22)", () => {
  const cases: Array<[string, DevEnv]> = [
    ["NODE_ENV=production, DEV_TOOLS=1", { NODE_ENV: "production", DEV_TOOLS: "1" }],
    ["DEV_TOOLS unset", { NODE_ENV: "development" }],
    ["DEV_TOOLS=0", { NODE_ENV: "development", DEV_TOOLS: "0" }],
  ];
  for (const [name, env] of cases) {
    it(`${name}: page and trace route return 404 NOT_FOUND`, async () => {
      const store = new TraceStore();
      store.put(MOCK_TURN);
      const s = await serve(env, store);
      try {
        for (const path of ["/dev/sim-test", `/dev/turns/${MOCK_TURN_ID}/trace`]) {
          const res = await fetch(s.base + path);
          assert.equal(res.status, 404, path);
          const body = (await res.json()) as { error: { code: string } };
          assert.equal(body.error.code, "NOT_FOUND");
        }
      } finally {
        await s.close();
      }
    });
  }
});

describe("dev routes with DEV_TOOLS=1 outside production", () => {
  const store = new TraceStore();
  let s: Awaited<ReturnType<typeof serve>>;
  before(async () => {
    s = await serve({ NODE_ENV: "development", DEV_TOOLS: "1" }, store);
  });
  after(async () => s.close());

  it("serves the mock page with the TEST / MOCK DATA label", async () => {
    const res = await fetch(`${s.base}/dev/sim-test`);
    assert.equal(res.status, 200);
    assert.ok((await res.text()).includes(MOCK_LABEL));
  });

  it("trace route returns 404 NOT_FOUND when no trace is held", async () => {
    const res = await fetch(`${s.base}/dev/turns/${MOCK_TURN_ID}/trace`);
    assert.equal(res.status, 404);
    assert.equal(((await res.json()) as { error: { code: string } }).error.code, "NOT_FOUND");
  });

  it("serves a held trace unchanged, and the page for it without the mock label", async () => {
    store.put(MOCK_TURN);
    const res = await fetch(`${s.base}/dev/turns/${MOCK_TURN_ID}/trace`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), MOCK_TURN.trace);
    const page = await (await fetch(`${s.base}/dev/sim-test?turnId=${MOCK_TURN_ID}`)).text();
    assert.ok(!page.includes(MOCK_LABEL));
    assert.ok(page.includes("mockGrossRevenueCents"));
  });

  it("unknown dev paths are 404 NOT_FOUND", async () => {
    assert.equal((await fetch(`${s.base}/dev/nope`)).status, 404);
  });
});
