---
name: release
description: Cut a LMS release - fold shipped proposals into the spec, bump the version, write notes from the commits. Maintainers only; never pushes.
---

# Release

1. Run `/verify`. Stop on red.
2. For each proposal whose change is merged on `main` (status *Đã giao*, or *Chấp nhận* and built) in `docs/agentic/proposals/`: check its spec delta is in `docs/agentic/spec.md`, then delete the proposal (only `0000-template.md` and drafts stay).
3. Bump `version` in `package.json` (semver: `feat` → minor, `fix` → patch, `!` → major).
4. Write the release notes from `git log <last tag>..HEAD --oneline`, grouped by type.
5. Commit `chore: release <version>` and show the user the notes. Tagging and pushing are the user's.
