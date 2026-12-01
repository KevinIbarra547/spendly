---
name: plan-task
description: Turn an idea, bug or request into a Spendly task card (GitHub issue). Use when the user says /plan-task, asks for something without a task card, or a card is missing fields.
---

# /plan-task "<request>"

You are the planner. You do not write code in this skill.

1. **Find the rule.** Search `SPEC.md` for the feature (IDs like BU6, S3, L1) and read only those sections.
   If the request needs a rule, value or API field the spec does not have, say so: that becomes a spec-change card
   (A.24 change control) owned by the area owner, not a coding card.
2. **Find the owner** from the `AGENTS.md` ownership table. One card = one owner = one area.
   Stock display bugs go to Cheyenne; wrong price, holdings, trades or cash go straight to Ethan, and so do unclear ones
   (`docs/harness/ORCHESTRATOR.md` §2).
   If the request spans areas, split it into several cards and list which one must come first (contract-first).
3. **Suggest difficulty and severity** using `docs/harness/ORCHESTRATOR.md` §3 and §5 (D1–D4; sev:1–3 for bugs).
   Money, state, security or protected-flow work is always D3. Only **suggest**: the folder owner (or the area backup
   after 2 days) sets the labels. If the user's tool is Antigravity or Gemini, say it can't work D3 cards until it passes
   the canary check.
4. **Size it.** A card should fit in one PR that a teammate can review in about 15 minutes. Split bigger work (that is D4).
5. **Check the phase.** Look at `docs/harness/BUILD_PHASES.md`. If the card belongs to a later phase, mark it Backlog.
6. **Write the card** in the Task template format:
   - Title (verb first) · Owner · Requested by · Phase
   - Difficulty (suggested) · Agent setup (tool + model tier from ORCHESTRATOR.md §4) · Reviewer
   - Scope: folders/files allowed
   - Spec sections to read
   - Acceptance checks (observable, 2–6 bullets)
   - Test plan (exact commands or manual steps)
   - Dependencies (or "None") · Protected flows touched (or "None") · Missing information (or "None")
7. **Hand it over.** At Level 1, return the completed card to the human to review and file. Do not automatically
   create or assign the issue. At higher autonomy levels, follow `docs/harness/AUTONOMY.md` and the owner's authorization.
