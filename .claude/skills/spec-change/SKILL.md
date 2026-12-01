---
name: spec-change
description: Turn a request into an accepted contract change before any code - a proposal in docs/agentic/proposals/, the spec delta in docs/agentic/spec.md, ontology terms, a decision record when one changes, and the mockup when a person sees it. Use first for any new feature, behaviour change, new module, new exam rule or new page. Writes docs only.
---

# Spec change

No code in this skill. The output is a contract someone else could build from.

1. **Read** `docs/agentic/spec.md`, `docs/agentic/ontology.md`, `docs/agentic/decisions/README.md` and, for anything a person sees, `docs/agentic/practices/ui.md`. Find the sections the request touches.
2. **Verify facts.** If it depends on an outside fact (a law, an official exam rule, the question bank, a browser API, a library), run the `fact-prober` subagent first. Never write a spec line about a fact you haven't checked.
3. **Write the proposal**: copy `docs/agentic/proposals/0000-template.md` to `docs/agentic/proposals/<id>-<slug>.md`, the id being today's date and 4 random hex digits: `echo "$(date +%Y%m%d)-$(openssl rand -hex 2)"`. Its heading is `# <id>. Title`. Fill every section; "Out of scope" is not optional.
4. **Apply the spec delta** to `docs/agentic/spec.md`: behaviour, not tasks. No status, no TODOs.
5. **Ontology:** add new concepts (Term, Identifier, Definition). A renamed concept moves its old name to "Retired terms" so `check` keeps it out.
6. **Decisions:** if the change contradicts or adds an architectural decision, add `docs/agentic/decisions/NNNN-<slug>.md` from the template and list it in the index.
7. **Mockup:** if a person sees the change, update `docs/mockup/lms.html` with the `mockup-review` skill.
8. Run the `spec-reviewer` subagent on the docs diff. Fix until it reports no blockers.
9. Show the user the proposal path and the spec delta in one short block, and ask to accept. Code starts with `/build` after a yes.
