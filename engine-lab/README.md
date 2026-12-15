# Spendly Engine Lab (spike — never merges)

A single-page sandbox showing Spendly's engine formulas from `Spendly_Engine_Expressions.md` / SPEC.md Section 4:
each formula rendered with KaTeX, editable inputs, live results and charts, plus a combined
"Run the simulation" mode that runs the 9-stage turn order for one business.

**Open it:** download `index.html` and open it in a browser (KaTeX loads from cdnjs).
Hosted copy: https://claude.ai/artifact/Qnh1ZA8Zf4bbAxVuTem2a5

**Limits (read before using it):**
- It is an illustration with play numbers, not the Spendly app or engine. Its math is a separate
  JavaScript copy, not `packages/engine`; the engine is the source of truth.
- This is a `spike/` branch: per AGENTS.md it can never merge. To put the Lab on the website, rebuild it
  through task cards (engine sandbox runner owned by Ethan; dev or Learn screen owned by Kevin).
