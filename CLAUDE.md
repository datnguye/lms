# LMS

LMS (repo `lms-driver`): a static single-page learning app (plain HTML, CSS and ES modules, no build, any static host). Each **module** is a folder of data with a **theory exam** and, when the subject needs hands, a **sa hình** part (the learner does not drive on the page). The first module is `b`, *Thi sát hạch bằng lái xe hạng B* (theory shared by manual and automatic): the official 600-question bank with mock exams, then sa hình (Beta): a lesson card per exercise with the manual/automatic steps on a 2D course figure, a rehearsal quiz scored with the real fault table, and an exam-day page; a module hub picks Lý thuyết or Sa hình.

- **Contract:** `docs/agentic/spec.md` (behaviour), `docs/agentic/ontology.md` (words: Term in UI, Identifier in code; retired terms are banned), `docs/agentic/decisions/` (why), `docs/agentic/proposals/` (changes on the way in), `docs/agentic/practices/` (code and UI checklists every review walks). The approved look: `docs/mockup/lms.html` (open it in a browser; the *Kịch bản* select jumps between states).
- **Spec first.** A `src/` change comes with a contract change and a test change; the Stop hook and `spec-guard` enforce it. A change a person sees updates the mockup first. Contributor flow: `CONTRIBUTING.md`.
- **Status:** the theory exam SPA (`src/web/`) is built and folded into the spec (all 15 licence classes: `b` and `a1` hold the question banks, the other 13 read one through `bank`); `.github/workflows/pages.yml` deploys it to <https://thibanglai.datnguye.me>. Sa hình ([0012](docs/agentic/decisions/0012-sa-hinh-on-bang-the-bai.md): lessons and rehearsal, no 3D) is built and ships labelled Beta (`simulator.beta` in `lms-data`).

## Commands

| Command | What it does |
|---|---|
| `npm start` | Dev static server on `127.0.0.1:4321`: `src/web/`, with `../lms-data` served at `/lms-data/` and `config.json` pointed at it |
| `npm run e2e` | Playwright journeys against `npm start` (exam, critical fail, score fail, reload, time out) |
| `npm run site` | Assemble `_site/` (with `.nojekyll`, and `CNAME` from `config.json`'s `site`) plus the pages for Google from `../lms-data`; CI force-pushes it to the `gh-pages` branch, also daily |
| `git clone https://github.com/datnguye/lms-data ../lms-data` | Data for dev, tests and the mockup (`LMS_DATA` overrides the path) |
| `npm install` | Dev tools (Playwright, axe); also points git at `.claude/githooks` |
| `npm run check` | `node --check` on every script, proposal names, retired terms in `src/` and `docs/mockup/` |
| `npm test` | Every test (`node:test`), 100% line, branch and function coverage |
| `npm run spec-guard [-- --base <ref>]` | `src/` changed → contract and tests must change too |
| `npm run mockup-data` | Regenerate `docs/mockup/data/` from `../lms-data` so the mockup opens from `file://` |
| `npm run shots [-- --only <view>] [-- --no-axe]` | Every mockup view × dark/light × 390/1024/1440 px into `temp/shots/`, plus layout, console and axe (WCAG 2.2 AA) problems and the journeys |

## SDLC harness

| Kind | Name | Use |
|---|---|---|
| Command | `/spec <change>` | Proposal + spec change + ontology (+ decision, + mockup), no code (skill `spec-change`) |
| Command | `/mockup <change>` | Change the mockup and loop `ui-reviewer` until SHIP (skill `mockup-review`) |
| Command | `/build <proposal>` | Tests first → code → verify → reviews → commit (skill `deliver`) |
| Command | `/review [--fresh] [base]` | `spec-reviewer` + `code-reviewer` (+ `ui-reviewer`) in parallel, then `/lazy:lazy-review`, sharing the ledger `temp/review-ledger.md` |
| Command | `/ship [subject]` | Verify, spec guard, conventional commit, ask before push |
| Command | `/drive <proposal>` | `/loop` over `deliver` with the open checklist every round |
| Skill | `/verify`, `/release` | All checks; cut a release |
| Subagent | `spec-reviewer`, `code-reviewer`, `ui-reviewer`, `fact-prober` | Read-only reviewers walking `docs/agentic/practices/`; `fact-prober` verifies exam rules, the question bank and library facts before a spec line depends on them |
| Hook | PostToolUse `check.mjs`, PreToolUse `commit-guard.mjs`, Stop `spec-guard.mjs` | syntax and naming after edits; one-line conventional commits; contract moves with code. Each is also a CLI; `.claude/githooks/commit-msg` runs the commit guard for people |
| Plugin | `lazy@datnguye` | The over-engineering review |

## Layout

```
src/web/                index.html, config.json, assets/ (style.css, fonts/, brand/)
  presentation/         app.js views.js format.js: DOM, routing, events (e2e-tested)
  business/             exam.js catalog.js progress.js services.js: rules and progress, no DOM (100% unit coverage)
  data/                 repository.js storage.js load-error.js: fetch and Web Storage, no rules (100% unit coverage)
src/site/               pages.js: the pages for Google (one per question, chapter, licence class), written by `npm run site` with sitemap.xml
src/worker/             the news server (Cloudflare Worker): reads the papers' RSS for Tin tức; deployed by .github/workflows/news-worker.yml
../lms-data/            separate repo github.com/datnguye/lms-data (index.json; <id>/ module.json, questions.json, images/), cloned beside this one
test/                   mirrors src/ (test/web/, test/worker/), .claude/hooks/ (test/hooks/) and .github/scripts/ (test/scripts/); e2e/ (Playwright); helpers.mjs
.github/workflows/      pages.yml: verify on every PR; on main, publish _site/ to the gh-pages branch. news-worker.yml deploys src/worker/; question-bank.yml (with .github/scripts/question-bank.mjs) opens an issue when the papers report a new question bank
docs/agentic/           the contract
docs/mockup/            lms.html, the approved look (fonts/ and data/ beside it)
docs/vision/            beyond the current proposals: sa hình extras
docs/mockup/tools/      dev tools: serve.mjs (dev server), site.mjs (Pages build), mockup-data.mjs, mockup-shots.mjs, mockup-routes.mjs, mockup-layout.js
.claude/                hooks/ (guards, tested), agents/, commands/, skills/, settings.json
```

Three layers ([0010](docs/agentic/decisions/0010-three-layers.md)): presentation → business → data. Presentation never calls `fetch` or `localStorage`; business never touches the DOM; data holds no rules; `business/services.js` is the only place business meets data.

## Rules

- **Data lives in `lms-data`** ([0009](docs/agentic/decisions/0009-data-repo.md)): the page fetches it at run time from `src/web/config.json`'s `data` URL (raw GitHub, `main`). Edit and push data there; no release of this repo needed.
- **Exam rules are data** ([0003](docs/agentic/decisions/0003-modules-are-folders.md)): counts, pass marks, time limits and critical questions come from `module.json`, never a constant in code.
- **The question bank is official and verbatim** ([0005](docs/agentic/decisions/0005-official-question-bank.md)): never reword a question or an answer; a fix cites the official source.
- **Static SPA, progress in the browser** ([0002](docs/agentic/decisions/0002-static-spa.md), [0004](docs/agentic/decisions/0004-progress-in-the-browser.md)): no product server, relative paths only, no remote assets except the configured data URL and, after consent, the AdSense script (decision 0011); the page's own code sends no answers anywhere.
- **JS style** ([practices/code.md](docs/agentic/practices/code.md)): plain ES modules, no build; functions over classes; static imports at the top; specific errors; no inline comments; inject side effects (`now`, `random`).
- **Language:** contract docs (`docs/`, README, CONTRIBUTING, proposals) in Vietnamese; code, identifiers, JSDoc, tests and commit messages in English. UI copy is Vietnamese, from the ontology's Thuật ngữ column.
- **Testing:** 100% coverage, DRY with helpers and case tables; no test touches the real home or the network.

## Autonomous loop

1. Read the spec section you are changing. New behaviour: `/spec` first and get a yes.
2. A person sees it: update the mockup with `/mockup` until `ui-reviewer` says SHIP.
3. Write the failing test, then implement. Run `/verify` until green.
4. `/lazy:lazy-review`, then `/review` until the ledger has no open blocker or major.
5. Commit with a one-line conventional message. Push only when asked.
