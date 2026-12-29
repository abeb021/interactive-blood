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
- **Before merging:** run `npm run typecheck` and `npm run build`; run `npm run verify:blood` when you changed any Blood example in `src/data/**`; resolve overlaps in `src/styles.css`, `src/styles-additions.css`, `src/labs/labs.css`, `src/data/index.ts`, registries or shared components in the merge commit.
- **Ownership boundaries:** `src/data/**` (content + verified examples), `src/visuals/**` (step diagrams), `src/labs/**` (simulators), `src/components/**` + `src/hooks/**` + `src/lib/**` + `src/styles.css` + `src/styles-additions.css` (shell), `public/blood-runtime/**` (vendored interpreter — do not edit without checking its licence and tests).
- **Content rules:** every lesson needs a checkpoint and at least one Go↔Blood comparison; runnable browser samples must paste-run cleanly in the Playground; compiler-only samples belong in `src/data/verified.ts` if they are standalone. Target Blood 0.0.25.
- **Visual rules:** each step should show only the objects relevant to that step; keep labels short and avoid overlapping HTML labels across adjacent steps.
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, or local caches.
