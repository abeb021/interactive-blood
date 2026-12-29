# Interactive Blood Study Book

**From Go to Blood.** A minimal, guided study book for Go developers learning [Blood](https://github.com/anomalyco/blood). Sixteen short chapters pair concise, conversational transcripts with animated code, runnable examples, embedded labs and checkpoints.

Built with Vite, React and TypeScript. No backend, no account, no audio and no 3D engine. Progress and quiz answers live in `localStorage`.

Live: https://abeb021.github.io/interactive-blood/

## How a chapter works

The reader follows the teaching model of [Effect Institute](https://www.effect.institute/), rebuilt for Blood with deterministic pseudo-timing and no voiceover:

- **Near-fullscreen split view.** A narrow title bar, a continuous prose column on the left and animated code or a step-driven demo on the right. A slim bottom transport holds icon controls and a scrubber. Lots of negative space, hairline `#222` rules, black ground and warm off-white text.
- **Reading-paced words.** Transcripts are tiny — usually 2–3 sentences. Words highlight word by word (`upcoming` → `active` → `past`) with soft spring/fade transitions as the section clock advances. Click any word to seek; click a section title to open the outline.
- **Synchronized code.** Every content section has 2–4 animation steps. Declarations reveal in chunks as key words are read; focused lines stay bright while unrelated lines dim; marks, glows, squiggles and a pointer cursor annotate tokens; selected sections morph a slot in place. Lines stay mounted and slide/fade with transform transitions, so rapid stepping converges cleanly.
- **Go comparisons.** A compact `Go` toggle in the right bar swaps the animated Blood code for the original Go listing, with the same syntax palette and a short note.
- **Embedded labs and checkpoint.** Six labs are embedded in their chapter flow as well as available at `#/labs/<id>`; every chapter ends with an interactive checkpoint. Finishing a section pulses a ring at its progress dot; a correct checkpoint triggers a one-shot ring and confetti burst. No audio anywhere.
- **Minimal cover.** A narrow centered column: tiny top bar, pulsing dot grid and rotating badge, one-line intro, chapter rows with level groups and subtle progress rings/counts, Continue/Get started, and footer links.
- **Progress.** Completed chapters, quiz choices, visited sections and the last section/time are saved in `localStorage` (`study-progress-blood`). Continue resumes the saved section/time. Reset progress sits quietly below the chapter list.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, autoplay is off (Play disabled), animations/transitions are instant, confetti is skipped and manual stepping/navigation still works.

### Controls

| Control | Keyboard | Action |
| --- | --- | --- |
| Play / Pause | `Space` | Start or pause the section clock; auto-advances at the end (off under reduced motion) |
| Animation step | `←` / `→` | Jump to the previous or next code animation step (also `Alt+←/→`) |
| Previous / next block | `↑` / `↓` or `k` / `j` | Move between sections and scroll the prose |
| Restart block | `r` | Seek the current section to 0:00 |
| First / last block | `gg` / `G` (also Home / End) | Jump to the first or last section |
| Cover | `gh` | Return to `#/` |
| Outline / keys | Title button / keyboard icon | Minimal outline overlay and shortcut popover (`Escape` closes) |
| Scrub / seek | range slider, transcript word clicks | Seek anywhere inside the current section |

Shortcuts are ignored while typing in a lab field, the Playground editor or quiz inputs.

## What is inside

- **16 chapters across 3 levels, 87 sections**
  - **64 content sections** (4 per chapter) — rewritten from scratch as short, human micro-lessons. Content transcripts are **35–52 words** (average 43.2); across every section including labs (19–25 words) and checkpoints (19 words), the range is **19–52 words** (average 37.1). No bullet walls or roadmap prose.
  - **7 embedded lab sections** covering all **6 labs** (Ownership Lab is used by both Ownership and Linear Values)
  - **16 checkpoints** with immediate feedback and an explanation
  - **2–4 animation steps per content section**: 11 sections with 2 steps, 22 with 3, 31 with 4
  - **Level 1, From Go to Blood** — the Go → Blood map, toolchain/namespaces/packages, bindings/numbers/text, functions/expressions/closures, structs/enums/match, Vec/Map/Set/views
  - **Level 2, Ownership and effects** — ownership (read/mut/move), views, failures, services/layers, generics/traits, linear values/`defer`/`errdefer`
  - **Level 3, Concurrency and proof** — structured concurrency, derives/JSON/HTTP/CLI, tests/property tests/model checking, bytes/C ABI/Wasm capstone
- **Go comparisons** — kept compactly behind the `Go` toggle on sections that have them, with the original note.
- **6 embedded labs**
  - Go to Blood Translation Lab
  - Overflow & Types Lab
  - Ownership Lab
  - Failure Flow Lab
  - Service Wiring Lab
  - Airlock Model Lab
- **Runnable Blood examples** — 22 section code examples and all 10 Playground presets run in throwaway browser Web Workers (`Run` on the right bar, `Edit` opens the Playground). The complete example is always run, even from an early animation frame. Runs have a 4.5 s inline / 6 s Playground cap and the worker is terminated afterwards.
- **Playground** — 10 presets, editable highlighted Blood, `main and tests` / `main only` / `tests only`, Ctrl/Cmd+Enter.
- **Syntax palette** — blood-lang.org colours preserved: `#dc1f3a` keywords, `#a8a195` types, white calls/attributes, `#d1bc8c` literals, `#686868` punctuation, italic comments.

## Running Blood in the browser

Two runtimes are involved:

1. **Teaching interpreter (`Run`, Playground).** The MIT-licensed pure-JavaScript interpreter from [Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), vendored in `public/blood-runtime/`, runs a teaching subset in a throwaway Web Worker. It is not the native compiler: `.clone()` on strings, `try/catch`, `std.Tape.draw`, traits, `linear struct`, `scope`/`fork`, `@derive(std.Json)` and some mismatched `let` initializers are not implemented there. Those examples are compile-only and show expected output or notes.
2. **Real compiler verification (pinned to Blood 0.0.25).** `npm run verify:blood` bundles chapter data with esbuild and runs Blood 0.0.25 (`blood check`, `blood test`) on **41 standalone examples**: every runnable section block extracted from animated chapter code, all 10 Playground presets and 17 compile-only examples in `src/data/verified.ts`. Last run: **41/41 examples and 51 tests passed** against `blood 0.0.25 (store vintage #e480e909)`. Requires Blood 0.0.25 and Clang 16+ on `PATH`, or `BLOOD_BIN=/path/to/blood`.

Inline fragments, rejected listings, and examples depending on first-party packages (`http`, `cli`, `verify`) or C/FFI manifests are outside the 41 standalone checks. Blood 0.0.25 is the target.

## Run locally

Node.js 22.18+ and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # serve the production build
```

### Routes

All routes are hashes, so the static build works from GitHub Pages or any subpath:

- `#/` — cover: intro, chapter rows, progress, Continue/Get started
- `#/lesson/<chapter-id>` (also `#/chapter/<chapter-id>`) — guided chapter player; `?section=<slug>` deep-links a section, `&t=<seconds>` resumes a time
- `#/labs`, `#/labs/<lab-id>` — standalone lab pages (also embedded)
- `#/playground` — Blood Playground

### Browser tests

Playwright builds the site, starts a preview server on port 4174 and runs at desktop 1440×1000 and mobile 390×844:

```bash
npx playwright install chromium   # once, if no system Chromium is available
npm run test:e2e                  # or: npm test
```

Set `CHROMIUM_PATH=/path/to/chromium` to use a specific browser binary.

Coverage (`tests/`): minimal cover/dot grid/badge/16 chapters, progress + Continue + Reset, split reader and code steps, Go comparison/palette, short-transcript guard (all 16 chapters ≤70 words, 4 content sections, 2–4 steps), embedded labs for every lab, checkpoints/reload/next chapter, all 22 runnable examples, playback/keyboard (Space, ←/→ steps, ↑/↓ blocks, j/k, r, gg/G, gh), outline/keys popovers, autoplay + Continue, reduced motion, all 6 standalone labs, 10 Playground presets, mobile overflow/readability/Playground, and browser console/page-error guards.

### Verify the Blood examples

```bash
# with Blood 0.0.25 + Clang 16+ on PATH
npm run verify:blood

# or point at a binary
BLOOD_BIN=/path/to/blood npm run verify:blood
```

Exit code `2` means the compiler is missing or not 0.0.25; `1` lists failing examples with diagnostics. CI runs this job in parallel with the web build and browser tests.

## Architecture

```
src/
  book.ts                    book identity, progress + playground keys, Blood version
  App.tsx                    hash routes; full-viewport chapter route vs minimal site shell for cover/labs/playground
  data/
    types.ts                 LessonSeed/Scene (transcript + code/compare), Chapter, Section, AnimatedCodeDef
    lessons-foundations.ts   Level 1 concise scenes + code/compare + checkpoints/commands
    lessons-ownership.ts     Level 2
    lessons-systems.ts       Level 3
    chapters.ts              compiles chapters: 4 content sections + optional lab + checkpoint; hand-picked morph table
    animate.ts               word-triggered animations: chunked declarations (max 4 steps), focus, annotations, morph slots
    labs.ts                  lab metadata shared by registry and chapter builder
    playground.ts            10 Playground presets
    verified.ts              17 compile-only standalone Blood 0.0.25 examples
  lib/
    timeline.ts              Markdown transcript parser, deterministic word timings, trigger resolution (no audio)
    highlight.ts             blood-lang.org syntax tokenizer
    bloodRuntime.ts          browser interpreter Web Worker bridge
    playground.ts            Playground handoff
  components/
    ChapterPlayer.tsx        split reader, playback clock, keyboard map, outline/keys popovers, transport, stage panel
    Transcript.tsx           word-highlighted prose micro-sections
    AnimatedCode.tsx         absolute-line FLIP-style code animation, slot morphs, annotations, cursor
    CheckpointPanel.tsx      embedded checkpoint + compact Commands details
    Celebration.tsx          ring/flash/confetti completion effect (no audio)
    SectionDots.tsx          subtle top-bar progress squares + completion ring
    Home.tsx                 narrow cover: hero badge/dot grid, intro, chapter rows, progress rings, Continue
    DotGrid.tsx              ambient pulsing canvas dot lattice (static under reduced motion)
    HeroBadge.tsx            rotating circular text + pulsing rings
    ChapterProgressRing.tsx  small SVG progress ring
    Topbar.tsx               minimal site nav + footer
    Labs.tsx                 labs index and full-page lab routes
    Playground.tsx           highlighted editor + worker runs
    BloodOutput.tsx, CodeText.tsx, RichText.tsx, icons.tsx
  labs/                      six interactive labs (LABS registry) + translator data
  hooks/
    useProgress.ts           completed/quiz/positions/seen state in localStorage
    useReducedMotion.ts      prefers-reduced-motion watcher
    useHashRoute.ts          hash route parser (also accepts /chapter/<id>)
  styles.css                 black/ink/hairline design tokens, Commit Mono, cover, split chapter, shared lab/playground controls
  labs/labs.css              lab-specific layouts
tests/
  fixtures.ts, book.spec.ts, lesson.spec.ts, player.spec.ts, labs.spec.ts, playground.spec.ts, mobile.spec.ts
scripts/
  verify-blood.mjs           bundles CHAPTERS + presets + verified data; runs Blood 0.0.25 on 41 examples
playwright.config.ts         desktop + mobile Playwright projects and preview server on 4174
public/
  blood-runtime/             vendored Blood-my-PHP interpreter + licence
  favicon.svg
```

### Content pipeline notes

- `src/data/lessons-*.ts` hold the source of truth: short `transcript` text, `code`/`compare` blocks, checkpoints, commands and lab ids.
- `chapters.ts` builds each chapter's sections: 4 content sections from scenes, an embedded lab section if `labId` exists, then the checkpoint. Lab/checkpoint transcripts are also short one-liners.
- `animate.ts` groups source declarations into at most 4 chunks (fewer when a morph is present), picks trigger words present in the transcript, focuses/annotates the new chunk, applies morph slots, and caps flow at 4 steps. It validates that final slot values reconstruct the exact runnable source; `verify-blood.mjs` extracts `section.code.source`, so compiler checks match the page.
- `timeline.ts` derives word timings from character counts (35–52 word transcripts run ~14–18 s). The player clock advances that timeline; pause, step, scrub, auto-advance and reduced motion all share the same state.

## Design

- Minimal terminal UI: black `#000` ground, warm off-white `#f1efe8`, faint warm-grey secondary text, hairline `#222` borders, no panels/cards/shadows/gradients/rounded boxes, no uppercase eyebrow labels or numbered pills.
- One typography system: **Commit Mono** (variable, local `src/assets/fonts/commitmono-variable.woff2`) for prose, UI and code.
- One restrained accent: Blood crimson `#dc1f3a` for syntax keywords, active controls/progress and current reading glow; completion effects use ink + crimson confetti.
- Cover: narrow centered column with border-x hairlines, ambient dot grid, rotating badge, one-line intro, chapter list rows with subtle rings/counts, Continue.
- Chapter: near-fullscreen split, 48px top bars, slim 48px transport, centered code, negative space.
- Code highlighting follows blood-lang.org via `src/lib/highlight.ts`; no hardcoded per-component syntax colours.
- Responsive from 390×844 mobile to wide desktops; visible focus outlines, semantic landmarks, skip link, screen-reader labels, reduced-motion support.

## Deploy

`.github/workflows/deploy.yml` deploys `dist/` to GitHub Pages on pushes to `main` after the reusable `Checks` workflow (`.github/workflows/ci.yml`):

- `web`: Node 22, `npm ci`, typecheck, production build, Playwright E2E (reports uploaded on failure)
- `blood`: Node 22, Clang/lld, pinned Blood 0.0.25, `npm run verify:blood`

Pull requests run the same checks.

## Sources and attribution

- Lesson interaction and visual model inspired by [Effect Institute](https://www.effect.institute/): minimal black cover, split prose/code chapter, word-by-word highlighting, code step animations and keyboard transport. No Effect branding, testimonials, audio or code are included beyond studying the public site; timing here is deterministic and voice-free.
- Language facts, syntax, standard-library behaviour and syntax palette: [blood-lang.org](https://blood-lang.org/), [The Blood Book](https://blood-lang-book.netlify.app/) (Blood 0.0.25) and the [anomalyco/blood](https://github.com/anomalyco/blood) repository, docs and compiler.
- Accent and palette values: Blood theme in [Tanjun Shell](https://github.com/abeb021/Tanjun-shell).
- Exercise inspiration and interactive Blood execution: [Hemomancy](https://hemomancy.com/).
- Browser interpreter: [ThrynSec/Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), MIT licence (`public/blood-runtime/LICENSE-Blood-my-PHP.txt`).
- Typeface: **Commit Mono** by Eigil Nikolajsen, MIT licence. The variable font is copied locally at `src/assets/fonts/commitmono-variable.woff2`; licence text is kept at `src/assets/fonts/CommitMono-LICENSE.txt`.
- UI cleanup guidance: [gwevans/skills](https://github.com/gwevans/skills) `deslop-ui`.

## License

MIT © 2026 Albert. The vendored Blood-my-PHP runtime and Commit Mono keep their own MIT licences.
