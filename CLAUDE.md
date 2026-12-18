# Minik Ada — working rules

- Where you left off: `docs/_progress.md`. Plan: `docs/00-master-plan.md`, work packages: `docs/66-1.0-work-packages.md`.
- Do not ask questions; everything is approved. Write short, simple Turkish.
- Do not deploy the backend or connect it to a real Firebase project.
- Push only if `node scripts/verify-all.mjs --push` is green.
- On a log-line merge conflict, keep both sides; on a content/config conflict, merge by meaning.

## Model routing
- Plans, decisions and the final code review: do them yourself, do not delegate.
- Searching and reading the codebase: hand it to the Explore agent.
- Web docs and API information: hand it to the researcher agent.
- File edits, builds and tests for a fixed plan step: hand them to the worker agent.
- For multi-step work (3+ steps or 2+ files): write a short numbered plan, hand each step to the worker in order, review each result, and do the final review yourself.
- Do not pass a model parameter when delegating; each agent uses the model in its own file (`.claude/agents/`).
- Consult the advisor before starting a large plan, when the same error happens twice, and before calling long work done.
