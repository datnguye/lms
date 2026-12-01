---
name: mockup-review
description: Change docs/mockup/lms.html (the approved look) and loop screenshots plus the ui-reviewer until it reports SHIP. Use for any change a person will see, before the page in src/web/ is built to match.
---

# Mockup review

The mockup is 1 self-contained HTML file with fake data, no network: every page of the spec, clickable end to end.

1. **Read** the spec sections the change touches, `docs/agentic/ontology.md` and `docs/agentic/practices/ui.md`.
2. **Edit** `docs/mockup/lms.html`. Copy uses ontology Terms; every state the spec names gets a way to be seen (the mockup's **Scenario** menu switches states).
3. **Shoot:** `npm run shots`. Fix every layout problem it prints, then look at the screenshots of what changed yourself.
4. **Review:** run the `ui-reviewer` subagent with the round number and the ledger `temp/mockup-ledger.md` (same format as `temp/review-ledger.md`, see `/review`). Add its findings to the ledger.
5. Fix every open blocker and major, then repeat 3-4. Stop when the reviewer says `SHIP` and the ledger has no open blocker or major, or after 5 rounds, listing what's left for the user.
