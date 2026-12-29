# Agent workflow — interactive-blood

- **Baseline branch:** `main`. Keep it buildable at all times.
- **Parallel work uses branches + git worktrees.** Never let two agents edit the same checkout.
  ```bash
  git worktree add .worktrees/<topic> -b feat/<topic>
  # work inside .worktrees/<topic>, commit there
  ```
- **One topic per branch** (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`). Keep commits scoped to owned paths.
- **Integrate with merge commits**, not fast-forwards:
  ```bash
  git checkout main
  git merge --no-ff feat/<topic>
  npm run build
  git push origin main
  git worktree remove .worktrees/<topic>
  ```
- **Before merging:** run `npm run typecheck` and `npm run build`; run `npm run verify:blood` when you changed any Blood example in `src/data/**`; resolve overlaps in `src/styles.css`, `src/labs/labs.css`, `src/data/index.ts`, registries or shared components in the merge commit.
- **Ownership boundaries:** `src/data/**` (content + verified examples), `src/visuals/**` (2D diagram renderer + specs), `src/labs/**` (simulators), `src/components/**` + `src/hooks/**` + `src/lib/**` + `src/styles.css` (shell), `public/blood-runtime/**` (vendored interpreter — do not edit without checking its licence and tests).
- **Content rules:** every lesson needs a checkpoint and at least one Go↔Blood comparison; runnable browser samples must run cleanly in the Playground; compiler-only samples belong in `src/data/verified.ts` if they are standalone. Target Blood 0.0.25.
- **Visual rules:** 2D diagrams only — no Three.js or WebGL. Each step shows only the nodes and edges relevant to it; selecting a node shows its detail. Labels are short, wrap to at most two lines, and must not overflow their boxes or overlap another node.
- **UI rules:** follow the global `deslop-ui` skill at `~/.agents/skills/deslop-ui` (installed from `gwevans/skills`): plain sentence-case UI, no eyebrow labels, no zero-padded numbering, no separator strings, no decorative badges or left-border accents, hairline dividers instead of nested cards, one filled primary action per view, filters kept in the URL.
- **Colour and waves:** the default accent is `#dc1f3a` (Tanjun Shell Blood preset; hover `#f4475f`). Keep the home hero `WaveField` canvas behind content with its radial shade and reduced-motion static frame.
- **Code highlighting:** all code blocks render through `CodeText` and `src/lib/highlight.ts` using the blood-lang.org classes (`tk-k` `#dc1f3a`, `tk-t` `#a8a195`, `tk-f` / `tk-a` `#fff`, `tk-s` / `tk-n` `#d1bc8c`, `tk-p` / `tk-c` `#686868`, comments italic). Do not hardcode per-component syntax colours.
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, or local caches.
