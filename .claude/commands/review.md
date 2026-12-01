---
description: Review the current change against the contract and for code quality, one round of a loop that shares its findings ledger
argument-hint: [--fresh] [base ref, default HEAD]
---
Arguments: `$ARGUMENTS`. The base is the argument that isn't `--fresh` (`HEAD` when none). Every round of a change shares one **review ledger**, `temp/review-ledger.md` (`temp/` is gitignored and kept across sessions), so a round starts from what the last one found instead of from nothing.

1. **Open the ledger.** Read `temp/review-ledger.md`. If its `Base:` line names another commit than `git rev-parse --short <base>`, rename it to `temp/review-ledger.<its base>.md` to keep it. With `--fresh`, rename it to `temp/review-ledger.<its base>-r<its round>.md` whatever its base, so this round starts from an empty checklist. If there is no ledger now, start it:

   ```
   # Review ledger
   Base: <git rev-parse --short of the base>
   Round: 0

   | Id | Round | Reviewer | Rank | Where | Finding | Fix | Status |
   |---|---|---|---|---|---|---|---|
   ```

   `Status` is `open`, `fixed (round N)`, or `dropped: <one-line reason>`. Ids are `R<round>-<n>` and never reused.
2. **Run the reviewers** in parallel, passing each the base and the ledger path: `spec-reviewer` and `code-reviewer`, plus `ui-reviewer` when `src/web/` or `docs/mockup/` changed. `code-reviewer` walks `docs/agentic/practices/code.md` and `ui-reviewer` walks `docs/agentic/practices/ui.md`, item by item. Each reviewer first re-checks every `open` row of its own area and says `fixed` or `still open` with evidence, never re-raises a `dropped` row without new evidence, and then reports new findings only; `code-reviewer` also re-checks the open `lazy` rows.
3. Run `/lazy:lazy-review` on the same diff; its findings go in the ledger as reviewer `lazy`.
4. **Update the ledger.** Increment `Round:`, mark every `open` row the reviewers confirmed as `fixed (round N)`, and add new findings as `open` rows, deduplicated against every row already there.
5. Report the round:
   - the open rows, ranked blocker, major, minor, each with `path:line` and the fix
   - what this round closed
   - the verdicts: ALIGNED/DRIFT, APPROVE/CHANGES, and SHIP/CHANGES from the ui-reviewer when it ran

   Don't apply anything. Whoever fixes a row leaves it `open` for the next round to confirm, or marks it `dropped: <reason>` when it would break the spec or `CLAUDE.md`.

The loop is done when the ledger has no `open` blocker or major and every reviewer's verdict is clean.
