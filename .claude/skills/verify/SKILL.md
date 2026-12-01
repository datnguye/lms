---
name: verify
description: Run every LMS check (script syntax, proposal names, retired terms, tests with 100% coverage, spec guard) and fix failures until all pass. Use before declaring any change done.
---

# Verify

Run these in order and stop at the first failure:

1. `npm run check`: `node --check` on every script, proposal names `<YYYYMMDD>-<4 hex>-<slug>.md`, no retired ontology term in `src/` or `docs/mockup/`.
2. `npm test`: every test, with 100% line, branch and function coverage.
3. If `src/web/` or `docs/mockup/` changed: `npm run shots`; it must print 0 problems. Open the screenshots for the pages that changed and walk `docs/agentic/practices/ui.md`.
4. `npm run spec-guard`: a `src/` change needs a contract change and a test change.

When something fails, fix the cause; change a test only when the test is wrong; never lower the coverage bar. For a coverage gap, first ask whether the branch can happen: delete code that can't.

Report the results in one short block. When everything is green, say so plainly.
