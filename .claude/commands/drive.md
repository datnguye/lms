---
description: Loop a proposal through delivery until it is ready to ship, reporting the open checklist every round
argument-hint: <proposal path>
---
Use `/loop` (no interval) with this prompt:

Continue delivering $ARGUMENTS with the `deliver` skill, picking up from wherever it stands. End every round with this checklist, each line ✅ / ⬜ / ❌ plus a one-line note:

- spec accepted
- mockup updated (if a person sees it)
- failing tests written
- code
- `npm run check`
- `npm test` (100% coverage)
- `/lazy:lazy-review` applied
- `spec-reviewer`: ALIGNED
- `code-reviewer`: APPROVE, every `practices/code.md` item ✅
- `ui-reviewer`: SHIP (if `src/web/` or `docs/mockup/` changed)
- spec-guard clean
- committed

Then list the review ledger's (`temp/review-ledger.md`) open rows and questions for the user. Stop at a ❌ that needs the user. When every line is ✅, stop the loop and ask before pushing.
