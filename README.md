# Interactive Blood Study Book

**From Go to Blood.** A guided, chapter-based study book for Go developers learning [Blood](https://github.com/anomalyco/blood). Sixteen chapters across three levels pair a reading-paced transcript with synchronized code animations, Go comparisons, runnable examples, embedded labs and checkpoints.

Built with Vite, React and TypeScript. No backend, no account, no audio, no 3D engine: progress, quiz answers and accent colour stay in `localStorage`.

Live: https://abeb021.github.io/interactive-blood/

## How a chapter works

The chapter player adapts the lesson model from [Effect Institute](https://www.effect.institute/) without voiceover:

- **Split reader.** The left pane is a continuous scroll of short transcript sections. Reading position advances word by word on a deterministic clock derived from word and character counts; the active word is highlighted, read words are kept, and inactive sections dim. Click any word in the left pane to seek to that point, or click a section heading/outline row to jump.
- **Synchronized right pane.** Code appears declaration by declaration as its trigger word is read. The active block is focused while unrelated lines dim to 30%, tokens get a mark, glow, squiggle or cursor annotation, and selected examples morph a slot in place (for example `add_guest(names)` becomes `add_guest(mut names)`, `needs` gains `fails`, or `@derive(Eq)` becomes `@derive(std.Json, Eq)`). Go comparisons and the optional 2D concept map stay one click away under the animated Blood code.
- **Guided autoplay and manual control.** Play/pause advances the clock; when a section finishes the next section starts automatically. Previous/next section, restart, first/last, animation step back/forward, a scrubber and a chapter outline are always available. Space, ↑/↓ or j/k for blocks, ←/→ for animation steps, r, gg/G and gh work from the keyboard.
- **No voiceover.** There are no audio files, no speech synthesis and no fake voice tracks. Timing is deterministic pseudo-time from the transcript. With `prefers-reduced-motion: reduce`, autoplay is disabled (the Play button is off), transitions are instant and manual stepping/navigation still work.
- **Embedded step-driven components.** Labs are embedded directly in their chapter's flow as well as available at their own URLs, and every chapter ends with an interactive checkpoint. The old static 2D diagram stage is gone; the 2D diagrams survive as an optional collapsible concept map tied to the four content sections.
- **Progress.** Completed chapters, quiz choices, visited sections and the last section/time are saved in `localStorage` (`study-progress-blood`). The cover lists all chapters with section counts and progress bars, offers Continue at the saved position, and can reset progress.

### Play controls

| Control | Keyboard | What it does |
| --- | --- | --- |
| Play / Pause | `Space` | Start or pause the section reading clock; auto-advance at the end (off under reduced motion) |
| Next / previous block (section) | `↓` / `↑` or `j` / `k` | Jump between sections and scroll the prose pane |
| Animation step forward / back | `→` / `←` | Iterate the code animation or actions inside the current block |
| Restart section | `r` | Seek the current section to 0:00 |
| First / last section | `gg` / `G` (also Home / End) | Jump to the first or last section of the chapter |
| Go home | `gh` | Return to the chapter cover |
| Scrub | range slider | Seek anywhere in the current section |
| Outline | Outline button | List every section, mark visited/current and jump |
| Word click | click any transcript word | Seek to that word (and activate its section) |

Keyboard shortcuts are ignored while typing in a lab field, the Playground editor, quiz options or the Contents sheet.

## What is inside

- **16 chapters across 3 levels, 87 sections**
  - **Level 1, From Go to Blood** — the Go to Blood map, toolchain and namespaces, bindings/numbers/text, functions and expression flow, structs/enums/exhaustive match, Vec/Map/Set/slice views
  - **Level 2, Ownership and effects** — ownership (read/mut/move), views, failures without nil, services and layers, generics and traits, linear values, `defer` and `errdefer`
  - **Level 3, Concurrency and proof** — structured concurrency (`scope`, `fork`, `all`, `race`), derives/JSON/HTTP/CLI, tests/property tests/model checking, bytes/C ABI/Wasm and a capstone log-analyzer project
- **Content sections** — each chapter has four short transcript sections built from the original curriculum body text, key points and notes. Every section has an animated code panel; comparisons also keep the Go code in a collapsible reference with the original note.
- **Checkpoints** — an interactive embedded section at the end of every chapter with a question, four options, immediate right/wrong feedback and an explanation on success. Correct answers mark the chapter complete; choices persist.
- **6 embedded labs**
  - **Go to Blood Translation Lab** — pick one of eight Go patterns and step through the Blood translation line by line.
  - **Overflow & Types Lab** — choose an integer width, operation and handling strategy; see traps, wrapping, `.checked_* ?? 0`, saturating clamps and the Go comparison.
  - **Ownership Lab** — read, mutate, move, clone and borrow a `Vec<str>`, and trigger `use_after_move`, `live_view` and `cannot_mutate_immutable_borrow` safely.
  - **Failure Flow Lab** — run a parser, validator and doubler, switch between `?`, `??`, `catch` and `try → Result`, and remove a failure from a `fails` row to see `unhandled_failure`.
  - **Service Wiring Lab** — toggle `needs` rows, choose `MemFs`/`SystemFs`, `Clock.Fixed`/`Clock.Test`/`Clock.Live`, `Stdio.Capture`/`SystemStdio` or custom `Rates` layers, and switch between test blocks and `main`.
  - **Airlock Model Lab** — step a breadth-first search over the airlock state space with the interlock on and off, and read the shortest counterexample path when both doors can open.
- **Runnable Blood examples** — 22 section code blocks and all 10 Playground presets run in a throwaway browser Web Worker. Animated code blocks keep `Run` (runs the complete example), `Edit` (opens it in the Playground) and `Copy`. Each run starts a fresh worker and stops it when it settles (6 second cap in the Playground, 4.5 seconds inline). The syntax palette matches blood-lang.org: `#dc1f3a` keywords, `#a8a195` types, white calls/attributes, `#d1bc8c` literals, `#686868` punctuation and italic comments.
- **Playground** — pick one of ten presets, edit Blood code, choose `main and tests`, `main only` or `tests only`, and run with Ctrl/Cmd+Enter.
- **Cover** — the WaveField hero keeps the Blood identity (title, default accent `#dc1f3a`, local OpenMono/Inter fonts), lists chapters by level with progress, offers Continue/Start and keeps level/topic filters in the URL (`#/?level=ownership&topic=Failures`).

## Running Blood in the browser

No Blood release ships a compiler that runs in a browser. Two runtimes are involved in this repo.

1. **Teaching interpreter (Run buttons and Playground).** These use the MIT-licensed pure-JavaScript interpreter from [Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), vendored into `public/blood-runtime/`. It runs a teaching subset of Blood in a throwaway Web Worker with step and output budgets and a wall-clock timeout. The worker is terminated after every run. It is **not** the native compiler, and some semantics differ: string `.clone()`, `try/catch`, `std.Tape.draw`, traits, `linear struct`, `scope`/`fork`, `@derive(std.Json)` and static type checking of some mismatched `let` initialisers are not implemented there. Those examples are compile-only on the page and are shown with expected output or compiler notes instead.
2. **Real compiler verification (pinned to Blood 0.0.25).** `npm run verify:blood` bundles the chapter data with esbuild and runs the real Blood 0.0.25 toolchain (`blood check` and `blood test`) on **41 standalone examples**: every runnable section block extracted from `CHAPTERS` code animations, every Playground preset and the compile-only examples in `src/data/verified.ts`. Last run: **41/41 examples and 51 tests passing** against `blood 0.0.25 (store vintage #e480e909)`. The script needs `blood` 0.0.25 and Clang 16+ on `PATH`, or `BLOOD_BIN=/path/to/blood`.

Inline fragments, deliberately rejected listings, and examples that depend on first-party packages (`http`, `cli`, `verify`) or C/FFI manifests are outside the 41 standalone checks. Blood is pre-alpha and changes between releases; this book targets **0.0.25**.

## Run locally

Use Node.js 22.18 or newer and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # serve the production build
```

### Routes

All routes are hashes so the static build works from GitHub Pages or any subpath:

- `#/` — cover with chapter list, progress, Continue, level/topic filters, labs
- `#/lesson/<chapter-id>` (also `#/chapter/<chapter-id>`) — guided chapter player; `?section=<section-slug>` deep-links a section
- `#/labs`, `#/labs/<lab-id>` — standalone lab pages (also embedded in chapters)
- `#/playground` — Blood Playground

### Browser tests

Playwright runs the regression suite at desktop (1440×1000) and mobile (390×844) sizes. It builds the site, starts a preview server on port 4174 and covers the cover/filters/contents/accent, the split reader and code animation steps, keyboard and scrubber controls, autoplay and Continue, reduced motion, all 16 chapters, 22 inline runs, embedded labs, checkpoints, all six standalone labs, the 10 Playground presets, palette and font sizes, layout overflow and browser errors.

```bash
npx playwright install chromium   # once, if no system Chromium is available
npm run test:e2e                  # or: npm test
```

Set `CHROMIUM_PATH=/path/to/chromium` to use a specific browser binary.

### Verify the Blood examples

```bash
# with a matching Blood 0.0.25 toolchain and Clang 16+ on PATH
npm run verify:blood

# or point at a specific binary (Clang still has to be on PATH)
BLOOD_BIN=/path/to/blood npm run verify:blood
```

Exit code `2` means the compiler is missing or is not 0.0.25; `1` lists failing examples with compiler diagnostics. The `Checks` workflow runs this job in CI against a pinned Blood 0.0.25 install and Clang/lld, in parallel with the web build and browser tests.

## Architecture

```
src/
  book.ts                    book identity, progress/accent keys, default accent
  App.tsx                    hash routes: cover, chapter player, labs, lab, playground
  data/
    types.ts                 raw LessonSeed/Scene types plus Chapter, Section, AnimatedCodeDef
    lessons-foundations.ts   Level 1 raw scenes (Go comparisons, Blood code, key points, checkpoints)
    lessons-ownership.ts     Level 2 raw scenes
    lessons-systems.ts       Level 3 raw scenes
    chapters.ts              turns seeds into 16 Chapters: 4 content sections + lab + checkpoint
    animate.ts               builds word-triggered code animations: line groups, focus, annotations, morph slots
    labs.ts                  lab metadata shared by registry and chapter builder
    playground.ts            Playground presets (10)
    verified.ts              17 compile-only standalone Blood 0.0.25 examples
  lib/
    timeline.ts              Markdown transcript parser, deterministic word timings, step trigger resolution
    highlight.ts             blood-lang.org syntax tokenizer
    bloodRuntime.ts          browser interpreter Web Worker bridge
    playground.ts            Playground handoff
  components/
    ChapterPlayer.tsx        split reader, playback clock, keyboard controls, outline, transport, embedded panels
    Transcript.tsx           word-highlighted prose sections
    AnimatedCode.tsx         morphing code renderer, annotations, Run/Edit/Copy
    CheckpointPanel.tsx      embedded checkpoint + chapter commands
    Home.tsx                 WaveField cover with chapter progress, Continue and filters
    WaveField.tsx            home hero wave canvas
    CodeBlock.tsx            static code blocks (Go reference, labs) with Run/Edit/Copy
    CodeText.tsx             React renderer for highlighted code
    Labs.tsx                 labs index and full-page lab routes
    ContentsSheet.tsx        chapters/labs/playground/accent sheet
    Playground.tsx           editor with highlighted overlay and worker runs
  labs/                      six interactive labs (LABS registry) + translator data
  hooks/
    useProgress.ts           completed/quiz/positions/seen state in localStorage
    useReducedMotion.ts      prefers-reduced-motion watcher (disables autoplay timer)
    useHashRoute.ts, useAccent.ts
  visuals/
    Diagram2D.tsx            optional 2D concept map (collapsible under code; mobile tappable cards)
    specs.ts                 16 diagram specs
    diagram.css
  styles.css                 design tokens, shell, chapter player, cover, labs/playground shared controls
  labs/labs.css              lab-specific layouts
tests/
  fixtures.ts                Playwright fixtures and console/page-error guard
  book.spec.ts               cover, URL filters, contents sheet, accent, desktop overflow
  lesson.spec.ts             split reader, code steps, payload/palette, embedded labs, checkpoints, 22 runs
  player.spec.ts             keyboard, playback, scrubber, outline, autoplay, Continue, reduced motion
  labs.spec.ts               all six standalone labs
  playground.spec.ts         all 10 presets, errors, reset, editor overlay and scroll sync
  mobile.spec.ts             390px overflow, cover, chapter reader, concept map, embedded lab, Playground
scripts/
  verify-blood.mjs           bundles chapter data and runs Blood 0.0.25 on 41 standalone examples
playwright.config.ts         desktop + mobile Playwright projects and preview server on 4174
public/
  blood-runtime/             vendored Blood-my-PHP interpreter, packages and licence
  favicon.svg
```

### Content pipeline notes

- Raw scene files are the source of truth for curriculum prose, code, Go comparisons, key points, checkpoints and commands.
- `src/data/chapters.ts` composes each scene's transcript (body + key points + notes), animates its Blood code (or shell/manifest block) and adds the embedded lab and checkpoint sections. `MORPHS` in that file lists hand-picked slot morphs.
- `src/data/animate.ts` groups top-level declarations, picks trigger words that exist in the transcript, attaches focus/annotations, inserts morph steps and validates that final slot values reconstruct the exact runnable source. `scripts/verify-blood.mjs` reads `section.code.source` from those animations, so verification checks the same code the site shows.
- `src/lib/timeline.ts` derives word timings from character counts (no audio) and resolves flow triggers to timeline positions. The chapter player's clock simply advances that timeline; pause/step/scrub/reduced-motion all operate on the same state.

## Design

The interface follows the `deslop-ui` rules (installed globally at `~/.agents/skills/deslop-ui`):

- plain body copy and sentence-case labels, no eyebrow text, no separator strings in visible UI
- no decorative charts, KPI tiles, badges, glows or coloured left borders
- hairline rules instead of nested cards; colour is reserved for state, reading/syntax highlights and the home wave field
- one filled primary button per view (`Run`/`Play` controls are outline or quiet buttons)
- Inter for UI text, OpenMono for code and display headings, local font files, switchable accent colour (default Blood red `#dc1f3a`, the Tanjun Shell Blood preset colour) inside Contents
- the home hero brings back the signature `WaveField` needle lattice: concentric waves drawn on a 2D canvas, tinted with the current accent, with a radial shade behind the copy and a static frame when reduced motion is requested
- code highlighting follows blood-lang.org: `.tk-k` crimson keywords, `.tk-t` warm slate types, `.tk-f` / `.tk-a` white calls and attributes, `.tk-s` / `.tk-n` sand strings and numbers, `.tk-p` / `.tk-c` soft grey punctuation and italic comments. Go, Blood and shell blocks use the same palette, and the Playground overlays highlighted Blood under its editor.

The page works from phone widths to wide desktops, supports keyboard navigation, visible focus outlines, reduced-motion preferences, semantic landmarks and screen-reader labels. Inner scroll areas use thin, quiet scrollbars.

## Deploy

This repo deploys its own static build with GitHub Actions Pages (`.github/workflows/deploy.yml`) on every push to `main`. Deployment waits for the reusable `Checks` workflow (`.github/workflows/ci.yml`) to pass both jobs:

- `web`: Node 22, `npm ci`, typecheck, production build, Playwright E2E suite (reports uploaded on failure)
- `blood`: Node 22, Clang/lld, pinned Blood 0.0.25, `npm run verify:blood`

Pull requests run the same `Checks` workflow so regressions are caught before merge. The deploy job only uploads `dist/` after both checks succeed.

## Sources and attribution

- Lesson interaction model adapted from [Effect Institute](https://www.effect.institute/) (split prose/code chapter player, word-synchronized steps, keyboard transport), rebuilt for this book with deterministic pseudo-timing and no voiceover.
- Language facts, syntax, standard-library behaviour and syntax-highlight palette: [blood-lang.org](https://blood-lang.org/), [The Blood Book](https://blood-lang-book.netlify.app/) (Blood 0.0.25) and the [anomalyco/blood](https://github.com/anomalyco/blood) repository, docs and compiler.
- Default accent and Blood palette values: the Blood theme in [Tanjun Shell](https://github.com/abeb021/Tanjun-shell) (`#dc1f3a`, hover `#f4475f`).
- Exercise inspiration and interactive Blood execution: [Hemomancy](https://hemomancy.com/).
- Browser interpreter: [ThrynSec/Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), MIT licence (see `public/blood-runtime/LICENSE-Blood-my-PHP.txt`).
- Shell, design system and 2D diagram approach adapted from the author's [interactive-go](https://github.com/abeb021/interactive-go) and [interactive-kubernetes](https://github.com/abeb021/interactive-kubernetes) books.
- UI cleanup: [gwevans/skills](https://github.com/gwevans/skills) `deslop-ui` skill.
- Typefaces: OpenMono (Renzhi Li, Ahmed Hatem, Anomaly; SIL OFL) and Inter (SIL OFL).

## License

MIT © 2026 Albert. The vendored Blood-my-PHP runtime keeps its own MIT licence.
