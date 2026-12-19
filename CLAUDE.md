# paso

Tracker: GitHub Issues (`gh`, repo PatrykPodworski/paso). Agent work follows the `running-issue-batches` skill — parent issue + sub-issues, `blocked-by` relations, status labels `in-progress` / `in-review`.

Design system: `PatrykPodworski/design-system`, tag `v0.7.0`. Before any UI work, read `DESIGN.md` and follow it.

Accepted decisions: `docs/adr/README.md`; read the ADRs whose title touches your work.

To make a listening dialogue clip (one turn at a time, joined with pauses), run `pnpm audio:dialogues [id]`; the dialogues are in `scripts/dialogues.mjs`.

Worktree setup: symlink the main checkout's `.cache` (Playwright browsers) into the worktree, run `pnpm install`, and give each worktree its own `PW_PORT` (the Playwright dev server port, default 4174).

Checks before a commit: `pnpm fmt:check`, `pnpm lint`, `pnpm build`, `pnpm test`. Mutation testing runs in CI only. There is no visual comparison: `pnpm test:visual` checks that views render and don't overflow.
