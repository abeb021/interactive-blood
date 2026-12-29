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
- **Ownership boundaries:**
  - `src/data/lessons-*.ts` — raw curriculum scenes (`LessonSeed`: body paragraphs, Go/Blood code, key points, notes, checkpoints, commands). Keep the full Go→Blood curriculum and Blood 0.0.25 accuracy.
  - `src/data/chapters.ts` — builds the 16 `Chapter`s and 87 sections (4 content sections + optional embedded lab + checkpoint per chapter), transcript composition, lab/checkpoint sections and the hand-picked `MORPHS` table.
  - `src/data/animate.ts` — turns a source block into a word-triggered `AnimatedCodeDef` (declaration line groups, reveal/focus/annotations, morph slots); validates that final slots reconstruct the exact runnable source.
  - `src/lib/timeline.ts` — deterministic transcript parser and pseudo-timing clock (character-count word durations, trigger-to-time resolution). No audio, TTS or fake voiceover.
  - `src/components/` — shell and chapter player: `ChapterPlayer`, `Transcript`, `AnimatedCode`, `CheckpointPanel`, `Home`, `Topbar`, `ContentsSheet`, `Playground`, `Labs`, `CodeBlock`, `CodeText`, `WaveField`.
  - `src/hooks/` — hash routing, localStorage progress (`completed`, `quiz`, `positions`, `seen`, `lastPosition`), accent, reduced motion.
  - `src/visuals/` — optional 2D concept map only (collapsible under the animated code; never the primary stage). No 3D/WebGL.
  - `src/labs/` — six interactive labs, standalone pages and embedded usage; keep `labs.css` responsive inside the right pane.
  - `tests/**` — browser regression suite (`book`, `lesson`, `player`, `labs`, `playground`, `mobile` specs).
  - `.github/workflows/**` — CI + Pages.
  - `public/blood-runtime/**` — vendored interpreter; do not edit without checking its licence and tests.
- **Lesson model rules (Effect Institute-style, no voiceover):**
  - Split-screen chapter page: continuous scrollable prose/narration on the left; synchronized animated code + step-driven demo/embedded lab on the right.
  - Every content section needs a transcript and a code animation. Steps fire on transcript words, reveal/focus lines, dim unrelated lines, annotate tokens and optionally morph slots. Keep trigger words present in the transcript (auto-generator falls back only when needed).
  - Every chapter ends with an embedded interactive checkpoint and keeps commands visible. Chapters with a `labId` embed that lab in their flow as well as linking to `#/labs/<id>`.
  - Keep Go comparisons (collapsible reference under animated Blood code), key points, notes, checkpoint explanations and all six labs functional.
  - Play/pause, previous/next section, animation step forward/back, restart, first/last, go home, scrubber, word-click seek and outline navigation must keep working. Keyboard: Space play/pause, j/k or arrows prev/next section, Alt+arrows step, r restart, gg/G first/last, gh home.
  - Respect `prefers-reduced-motion`: no autoplay timer, Play disabled, instant transitions; manual stepping still works.
  - Progress and Continue come from `localStorage`; cover lists chapters with section progress, bars and Continue; reset progress works.
  - Verify: `npm run verify:blood` must find **41 standalone examples / 51 tests** from `CHAPTERS` section code animations + 10 Playground presets + 17 `VERIFIED_EXAMPLES`, all passing against Blood 0.0.25. Runnable section count in the browser suite is 22.
- **Visual and UI rules:** follow the global `deslop-ui` skill at `~/.agents/skills/deslop-ui` (installed from `gwevans/skills`): plain sentence-case UI, no eyebrow labels, no zero-padded numbering, no separator strings, no decorative badges or left-border accents, hairline dividers instead of nested cards, one filled primary action per view, filters kept in the URL.
  - Terminal-like dark UI with high text/code contrast. Code stays readable: 14.5px desktop / 13.5px mobile (`animated-code-pre` and `.codeblock pre`), Go comparison stacked/collapsible under animated Blood, never squeezed side by side.
  - Colour and waves: default accent `#dc1f3a` (Tanjun Shell Blood preset; hover `#f4475f`). Keep the home hero `WaveField` canvas behind content with its radial shade and reduced-motion static frame. No Effect branding or testimonials on the site.
  - Code highlighting: all code renders through `src/lib/highlight.ts` with the blood-lang.org palette (`tk-k` `#dc1f3a`, `tk-t` `#a8a195`, `tk-f`/`tk-a` `#fff`, `tk-s`/`tk-n` `#d1bc8c`, `tk-p`/`tk-c` `#686868`, comments italic). Do not hardcode per-component syntax colours.
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, or local caches.
