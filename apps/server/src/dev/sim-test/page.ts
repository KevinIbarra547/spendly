// Dev-only simulation test page (issue #9). Renders a turn's trace and result as HTML.
// NO MATH: every number shown is read from the trace/result as given. The only transformation is formatting
// integer cents as a USD string (A.22: the display layer formats cents; it does not calculate).
import { MOCK_LABEL } from "./mockTurn";
import type { SimTestTurn, TraceValue, TurnTraceStep } from "./types";

export type StepNavAction = "next" | "back" | { jump: number };

/** Next / Back / Jump-to-step. Shared verbatim with the browser (see the inline script below). */
export function stepNav(current: number, action: StepNavAction, total: number): number {
  if (total <= 0) return 0;
  let target = current;
  if (action === "next") target = current + 1;
  else if (action === "back") target = current - 1;
  else target = action.jump;
  if (!Number.isInteger(target)) return current;
  return Math.min(Math.max(target, 0), total - 1);
}

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Formats integer cents as USD without float math, e.g. -2805 → "-$28.05". */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) return `INVALID(${String(cents)})`;
  const negative = cents < 0;
  const digits = String(negative ? -cents : cents).padStart(3, "0");
  const dollars = digits.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}$${dollars}.${digits.slice(-2)}`;
}

const MONEY_KEY = /(Cents|_cents)$/;

function showValue(key: string, value: TraceValue): string {
  if (MONEY_KEY.test(key) && typeof value === "number") return `${escapeHtml(formatCents(value))} <small>(${value}¢)</small>`;
  return escapeHtml(value === null ? "null" : value);
}

function valuesTable(title: string, values: Record<string, TraceValue>): string {
  const keys = Object.keys(values);
  if (keys.length === 0) return `<p class="muted">${escapeHtml(title)}: none</p>`;
  const rows = keys.map((k) => `<tr><th>${escapeHtml(k)}</th><td>${showValue(k, values[k] ?? null)}</td></tr>`).join("");
  return `<h4>${escapeHtml(title)}</h4><table>${rows}</table>`;
}

function renderStep(turn: SimTestTurn, step: TurnTraceStep, index: number): string {
  const postings = step.ledgerPostings.length
    ? `<h4>Ledger postings (in order)</h4><table><tr><th>tag</th><th>amount</th><th>balance after</th><th>business</th></tr>${step.ledgerPostings
        .map(
          (p) =>
            `<tr><td>${escapeHtml(p.tag)}</td><td>${escapeHtml(formatCents(p.amountCents))}</td><td>${escapeHtml(formatCents(p.balanceAfterCents))}</td><td>${escapeHtml(p.businessId ?? "—")}</td></tr>`,
        )
        .join("")}</table>`
    : `<p class="muted">Ledger postings: none</p>`;
  const visitors =
    step.stepKey === "player_actions_and_business_visitors"
      ? turn.trace.businesses
          .map(
            (b) =>
              `<h4>Visitors — business ${escapeHtml(b.businessId)}</h4><table><tr><th>#</th><th>archetype</th><th>price probability</th><th>final probability</th><th>random draw</th><th>reason code</th><th>units</th></tr>${b.visitors
                .map(
                  (v) =>
                    `<tr class="visitor"><td>${escapeHtml(v.visitorIndex)}</td><td>${escapeHtml(v.archetype)}</td><td>${escapeHtml(v.priceProbability)}</td><td>${escapeHtml(v.finalProbability)}</td><td>${escapeHtml(v.randomDraw)}</td><td>${escapeHtml(v.reasonCode)}</td><td>${escapeHtml(v.units)}</td></tr>`,
                )
                .join("")}</table>`,
          )
          .join("")
      : "";
  const body = step.skipped
    ? `<p><strong>Skipped:</strong> ${escapeHtml(step.skipReason ?? "")}</p>`
    : `<p><strong>Formulas:</strong> ${step.formulaIds.map(escapeHtml).join(", ") || "none"}</p>${valuesTable("Inputs", step.inputs)}${valuesTable("Outputs", step.outputs)}${postings}${visitors}`;
  return `<section class="step" data-step-index="${index}" data-step-key="${escapeHtml(step.stepKey)}"${index === 0 ? "" : " hidden"}>
<h3>Step ${escapeHtml(step.stepNumber)} of ${turn.trace.steps.length}: ${escapeHtml(step.stepKey)}</h3>${body}</section>`;
}

function renderResults(turn: SimTestTurn): string {
  const t = turn.trace;
  const head = `<p>Turn ${escapeHtml(t.turnNumber)} · simulation ${escapeHtml(t.simulationVersion)} · turn ${escapeHtml(t.turnId)}</p>
<table><tr><th>Wallet before</th><td>${escapeHtml(formatCents(t.walletStartCents))}</td></tr><tr><th>Wallet after</th><td>${escapeHtml(formatCents(t.walletEndCents))}</td></tr></table>`;
  const r = turn.result;
  if (!r) {
    return `${head}<p class="muted">No turn result is held for this turn (the result route is not built yet), so visitors, sales, tax, fees, event and Why lines are shown only in the step-through view.</p>`;
  }
  const businesses = r.businessResults
    .map(
      (b) => `<h4>Business ${escapeHtml(b.businessId)}</h4><table>
<tr><th>Visitors</th><td>${escapeHtml(b.visitors)}</td></tr>
<tr><th>Units sold / jobs</th><td>${escapeHtml(b.unitsSoldOrJobs)}</td></tr>
<tr><th>Gross revenue</th><td>${escapeHtml(formatCents(b.grossRevenueCents))}</td></tr>
<tr><th>Sales tax</th><td>${escapeHtml(formatCents(b.salesTaxCents))}</td></tr>
<tr><th>Platform fee</th><td>${escapeHtml(formatCents(b.platformFeeCents))}</td></tr>
<tr><th>Event</th><td>${escapeHtml(b.eventId ?? "none")}</td></tr></table>
<ul class="why">${b.why.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>`,
    )
    .join("");
  const fired = r.firedEvent ? `${escapeHtml(r.firedEvent.eventType)} (${escapeHtml(r.firedEvent.tier)})` : "none";
  return `${head}<p><strong>Fired event:</strong> ${fired}</p>${businesses}<h4>Why</h4><ul class="why">${r.why.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}</ul>`;
}

export type RenderOptions = { mock: boolean; message?: string };

export function renderSimTestPage(turn: SimTestTurn | null, options: RenderOptions): string {
  const banner = options.mock ? `<div class="mock-banner" role="alert">${MOCK_LABEL}</div>` : "";
  const message = options.message ? `<p class="message">${escapeHtml(options.message)}</p>` : "";
  if (!turn) {
    return page(`${banner}${message}<p>Open <a href="/dev/sim-test">/dev/sim-test</a> for the labelled mock turn, or add <code>?turnId=&lt;uuid&gt;</code> for a turn the engine has traced.</p>`);
  }
  const steps = turn.trace.steps;
  const jump = steps
    .map((s, i) => `<option value="${i}">${escapeHtml(s.stepNumber)}. ${escapeHtml(s.stepKey)}</option>`)
    .join("");
  return page(`${banner}${message}
<h2>Results</h2>${renderResults(turn)}
<h2>Step-through (engine order)</h2>
<nav class="step-nav"><button type="button" id="back">Back</button><button type="button" id="next">Next</button>
<label>Jump to step <select id="jump">${jump}</select></label> <span id="position">Step 1 of ${steps.length}</span></nav>
${steps.map((s, i) => renderStep(turn, s, i)).join("\n")}
<script>
const stepNav = ${stepNav.toString()};
const sections = Array.from(document.querySelectorAll("section.step"));
let current = 0;
function show(i) {
  current = i;
  sections.forEach((s, n) => { s.hidden = n !== i; });
  document.getElementById("jump").value = String(i);
  document.getElementById("position").textContent = "Step " + (i + 1) + " of " + sections.length;
}
document.getElementById("next").onclick = () => show(stepNav(current, "next", sections.length));
document.getElementById("back").onclick = () => show(stepNav(current, "back", sections.length));
document.getElementById("jump").onchange = (e) => show(stepNav(current, { jump: Number(e.target.value) }, sections.length));
</script>`);
}

function page(body: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>Spendly dev — simulation test page</title>
<style>
body{font-family:system-ui,sans-serif;margin:1.5rem;max-width:72rem;color:#1d1d1f}
.mock-banner{background:#b00020;color:#fff;font-weight:700;padding:.6rem 1rem;letter-spacing:.05em;margin-bottom:1rem}
.dev-note{background:#fff4ce;padding:.4rem .8rem}
table{border-collapse:collapse;margin:.4rem 0 1rem}th,td{border:1px solid #ccc;padding:.25rem .5rem;text-align:left;font-variant-numeric:tabular-nums}
.muted{color:#666}.step{border-left:4px solid #3a6ea5;padding-left:1rem}.step-nav{margin:.5rem 0 1rem;display:flex;gap:.5rem;align-items:center}
</style></head><body>
<h1>Simulation test page <small>(dev only)</small></h1>
<p class="dev-note">Developer tool. Not linked from player screens. Every number comes from the engine trace or the labelled mock; this page computes nothing.</p>
${body}
</body></html>`;
}
