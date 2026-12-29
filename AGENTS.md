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
- **Browser tests are durable repo files:** the Playwright suite lives in `tests/` and runs desktop (1440×1000) + mobile (390×844) through `playwright.config.ts`. Update selectors/assertions with UI changes; do not leave regression scripts in `/tmp`.
- **Ownership boundaries:**
  - `src/data/lessons-*.ts` — concise chapter scenes (`LessonSeed`): short `transcript` (35–52 words), exact Blood/Go/shell code or comparison, checkpoint, commands, lab id. Keep the full Go→Blood curriculum and Blood 0.0.25 accuracy.
  - `src/data/chapters.ts` — compiles the 16 chapters / 87 sections (4 content + optional embedded lab + checkpoint per chapter), transcript selection, short lab/checkpoint one-liners and the hand-picked `MORPHS` table.
  - `src/data/animate.ts` — turns source into a word-triggered `AnimatedCodeDef`: declaration chunks capped at 4 flow steps total, focus, annotations, slot morphs; validates final slots reconstruct exact runnable source.
  - `src/lib/timeline.ts` — deterministic transcript parser and pseudo-timing clock (character-count word durations, trigger-to-time resolution). **No audio, TTS, speech synthesis or fake voiceover.**
  - `src/components/` — minimal shell and player: `ChapterPlayer` (split view, clock, keyboard, outline/keys popovers, transport, embedded stage), `Transcript`, `AnimatedCode` (absolute-line transform transitions, focus dim, annotations/cursor, slot morph), `CheckpointPanel`, `Celebration`, `SectionDots`, `Home` (narrow cover), `DotGrid`, `HeroBadge`, `ChapterProgressRing`, `Topbar`/`SiteFooter`, `Playground`, `Labs`, `CodeText`, `RichText`, `BloodOutput`, `icons`.
  - `src/hooks/` — `useProgress` (`completed`, `quiz`, `positions`, `seen`, `lastPosition` in localStorage), `useReducedMotion`, `useHashRoute` (accepts `/lesson/:id` and `/chapter/:id`).
  - `src/labs/` — six interactive labs, standalone pages and embedded usage; keep `labs.css` responsive inside the right pane.
  - `src/styles.css` — black `#000`, ink `#f1efe8`, hairline `#222`, one font (`Commit Mono`, local), cover/chapter/shared controls; no old WaveField/hero/filters/ContentsSheet/accent chrome.
  - `tests/**` — `book`, `lesson`, `player`, `labs`, `playground`, `mobile` specs (27 tests).
  - `.github/workflows/**`, `scripts/verify-blood.mjs`, `public/blood-runtime/**` (vendored interpreter; don't edit without checking licence/tests).
- **Minimal UI rules (Effect Institute manner):**
  - Near-black `#000` ground, warm off-white `#f1efe8` text, hairline `#222` borders, no cards/shadows/rounded panels/gradients, no uppercase eyebrow labels, no numbered pills, no marketing paragraphs/KPI rows/accent swatches/Contents sheet.
  - Narrow centered cover column: tiny top bar (Blood + Chapters/Labs/Playground/GitHub), ambient dot grid + rotating badge, one-line intro, chapter rows grouped by level with subtle progress ring/count, Continue/Get started, reset progress link, footer sources.
  - Chapter page: near-fullscreen black split (prose left, code/demo right), 48px top bars, minimal outline/keys popovers, slim 48px bottom transport with icon buttons + scrubber, lots of negative space.
  - One restrained accent `#dc1f3a` for syntax keywords, active/current state and reading glow. Syntax palette is blood-lang.org: `tk-k` `#dc1f3a`, `tk-t` `#a8a195`, `tk-f`/`tk-a` `#fff`, `tk-s`/`tk-n` `#d1bc8c`, `tk-p`/`tk-c` `#686868`, comments italic. Never hardcode per-component syntax colours.
  - One mono typography system: Commit Mono (local `src/assets/fonts/commitmono-variable.woff2`, MIT licence file beside it). Don't reintroduce Inter/OpenMono.
  - No audio files, speech synthesis or fake voiceover. Cover motion = CSS/canvas pulsing dot grid/rings; chapter motion = word spring/fade, line transform/fade transitions, panel fades, completion ring/confetti. Respect `prefers-reduced-motion`: autoplay off (`Play` disabled), instant transitions, no confetti, manual stepping intact.
- **Teaching/content rules:**
  - One idea per section, conversational and punchy, 1–3 short sentences; usually 15–50 words, hard cap ~70. Current content transcripts are 35–52 words (average 43.2), labs 22–25, checkpoints 19. No bullet walls, dense reference paragraphs, "Under the hood" monologues or roadmap text in prose.
  - Keep 16 chapters / 3 levels / 4 content sections each, checkpoints, embedded labs (all 6 labs; 7 lab embeds), Go comparisons behind the compact `Go` toggle, and commands in the compact Commands details.
  - Keep animations to **1–4 clear steps per section** (currently 2–4). Triggers should be words that exist in the transcript; morph triggers are in `MORPHS`.
  - Keep 22 runnable section examples, 10 Playground presets and 17 verified compile-only examples so `verify:blood` remains **41 standalone examples / 51 tests** against Blood 0.0.25.
- **Keyboard mapping (keep from main):** Space play/pause; `←`/`→` animation step (also Alt+arrows); `↑`/`↓` or `j`/`k` previous/next block; `r` restart; `gg`/`G` first/last; `gh` cover; Escape closes outline/keys. Word clicks seek; scrubber seeks; outline jumps. Ignore shortcuts while typing in inputs, Playground, lab fields or quiz inputs.
- **Progress/Continue:** cover progress ring/count comes from visited sections; Continue resumes `lastPosition` (`#/lesson/id?section=…&t=…`); checkpoint completion marks chapter complete; reset clears localStorage state. `ChapterPlayer` must remount when route search changes (App keys it by `chapter.id:route.search`).
- Do not commit `node_modules/`, `dist/`, `.worktrees/`, or local caches.
