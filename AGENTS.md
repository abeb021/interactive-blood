# Agent workflow — interactive-blood

- **Baseline branch:** `main`. Keep it buildable and deployable at all times; Node 22.18+.
- **Parallel or risky work uses branches + git worktrees.** Small solo fixes may commit directly to `main`. Never let two agents edit the same checkout.
  ```bash
  git worktree add .worktrees/<topic> -b feat/<topic>
  # work inside .worktrees/<topic>, commit there
  ```
- **One topic per branch and commit** (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`). Keep commits scoped and reviewable.
- **Integrate with merge commits**, not fast-forwards, for worktree branches:
  ```bash
  git checkout main
  git merge --no-ff feat/<topic>
  npm run typecheck && npm run test:e2e
  git push origin main
  git worktree remove .worktrees/<topic>
  ```
- **Before pushing anything:** run `npm run typecheck` and `npm run test:e2e`. Run `npm run verify:blood` when you change any Blood example in `src/data/**` or `src/labs/translatorData.ts`. CI runs `web` + `blood` checks and the deploy workflow waits for both.
- **Browser tests are durable repo files:** the Playwright suite lives in `tests/` and runs desktop + mobile projects through `playwright.config.ts`. Update selectors/assertions with UI changes; do not leave regression scripts in `/tmp`.
- **Ownership boundaries:** `src/data/**` (content + verified examples), `src/visuals/**` (2D diagram renderer + specs), `src/labs/**` (simulators), `src/components/**` + `src/hooks/**` + `src/lib/**` + `src/styles.css` (shell), `tests/**` (browser regression suite), `.github/workflows/**` (CI + Pages), `public/blood-runtime/**` (vendored interpreter — do not edit without checking its licence and tests).
- **Content rules:** every lesson needs a checkpoint and at least one Go↔Blood comparison; runnable browser samples must run cleanly in the Playground; compiler-only samples belong in `src/data/verified.ts` if they are standalone. Target Blood 0.0.25.
- **Visual rules:** 2D diagrams only — no Three.js or WebGL. Each step shows only the nodes and edges relevant to it; selecting a node shows its detail. Labels are short, wrap to at most two lines, and must not overflow their boxes or overlap another node.
- **UI rules:** follow the global `deslop-ui` skill at `~/.agents/skills/deslop-ui` (installed from `gwevans/skills`): plain sentence-case UI, no eyebrow labels, no zero-padded numbering, no separator strings, no decorative badges or left-border accents, hairline dividers instead of nested cards, one filled primary action per view, filters kept in the URL. Code blocks stay readable: 14.5px desktop / 13.5px mobile, Go and Blood comparisons stacked vertically in the lesson column, never squeezed side by side.
- **Colour and waves:** the default accent is `#dc1f3a` (Tanjun Shell Blood preset; hover `#f4475f`). Keep the home hero `WaveField` canvas behind content with its radial shade and reduced-motion static frame.
- **Code highlighting:** all code blocks render through `CodeText` and `src/lib/highlight.ts` using the blood-lang.org classes (`tk-k` `#dc1f3a`, `tk-t` `#a8a195`, `tk-f` / `tk-a` `#fff`, `tk-s` / `tk-n` `#d1bc8c`, `tk-p` / `tk-c` `#686868`, comments italic). Do not hardcode per-component syntax colours.
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, or local caches.
