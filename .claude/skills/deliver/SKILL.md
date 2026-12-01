---
name: deliver
description: Implement an accepted proposal or spec change end to end - tests first, code, verify, reviews, commit. Use after /spec is accepted, or for a fix whose behaviour the spec already describes.
---

# Deliver

1. **Load the contract:** the proposal in `docs/agentic/proposals/` (if any), the spec sections it changes, and the mockup page it shows. If the spec doesn't describe the behaviour yet, stop and run `spec-change` first.
2. **Tests first.** Write or extend the test at `test/<same path>/<module>.test.mjs` so it fails for the right reason. Inject side effects (`now`, `run`, the SDK client, the store).
3. **Implement** the smallest change that makes it pass, inside the layering in `CLAUDE.md` and following `docs/agentic/practices/code.md`. Prove each new test bites: break the code on purpose, watch it fail, restore.
4. Run `/verify` until green.
5. Run `/lazy:lazy-review` on the diff and apply what holds. Then `/verify` again.
6. Run `/review` and fix every open blocker and major in the review ledger (`temp/review-ledger.md`), or mark it `dropped: <reason>`. `/verify` and `/review` again until none is open. A finding that teaches something new becomes an item in `docs/agentic/practices/`.
7. Run the spec guard (`npm run spec-guard`), then commit with one conventional line. Push only when the user asks.

Report: what changed, the test names that prove it, and the verify results.
