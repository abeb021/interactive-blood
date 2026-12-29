# Interactive Blood Study Book

**From Go to Blood.** A browser-based study book for Go developers learning [Blood](https://github.com/anomalyco/blood). Concepts are split into three levels. Every lesson pairs the Go mental model with the Blood replacement, steps through an interactive 2D diagram, runs Blood examples in your browser, and ends with a checkpoint.

Built with Vite, React and TypeScript. No backend, no account, no 3D engine: progress, quiz answers and accent colour stay in `localStorage`.

Live: https://abeb021.github.io/interactive-blood/

## What is inside

- **16 lessons across 3 levels**
  - **Level 1, From Go to Blood** — the Go to Blood map, toolchain and namespaces, bindings/numbers/text, functions and expression flow, structs/enums/exhaustive match, Vec/Map/Set/slice views
  - **Level 2, Ownership and effects** — ownership (read/mut/move), views, failures without nil, services and layers, generics and traits, linear values, `defer` and `errdefer`
  - **Level 3, Concurrency and proof** — structured concurrency (`scope`, `fork`, `all`, `race`), derives/JSON/HTTP/CLI, tests/property tests/model checking, bytes/C ABI/Wasm and a capstone log-analyzer project
- **Go vs Blood comparisons** — side-by-side code for the mechanisms where Blood differs from Go, with a short note on what carries over and what does not.
- **16 interactive 2D diagrams across 64 steps** — each step renders specific labelled blocks and arrows as an accessible SVG. Blocks are keyboard-focusable and clickable, and selecting one explains what it represents. On narrow screens the diagram becomes a stacked list of tappable blocks. No WebGL and no 3D dependency.
- **Runnable Blood examples** — 22 code blocks in lessons and 10 Playground presets run in a throwaway browser Web Worker. Code blocks and the Playground editor are syntax highlighted with the blood-lang.org palette: crimson keywords, warm slate types, white calls and attributes, sand literals, soft grey punctuation and italic comments. Each run starts a fresh worker and stops it when it settles (6 second cap in the Playground, 4.5 seconds inline). Every runnable block opens in the Playground with one click.
- **Playground** — pick a preset, edit Blood code, choose `main and tests`, `main only` or `tests only`, and run with Ctrl/Cmd+Enter. Snippets from lessons load into it with `Edit`.
- **6 interactive labs**
  - **Go to Blood Translation Lab** — pick one of eight Go patterns and step through the Blood translation line by line.
  - **Overflow & Types Lab** — choose an integer width, operation and handling strategy; see traps, wrapping, `.checked_* ?? 0`, saturating clamps and the Go comparison.
  - **Ownership Lab** — read, mutate, move, clone and borrow a `Vec<str>`, and trigger `use_after_move`, `live_view` and `cannot_mutate_immutable_borrow` safely.
  - **Failure Flow Lab** — run a parser, validator and doubler, switch between `?`, `??`, `catch` and `try → Result`, and remove a failure from a `fails` row to see `unhandled_failure`.
  - **Service Wiring Lab** — toggle `needs` rows, choose `MemFs`/`SystemFs`, `Clock.Fixed`/`Clock.Test`/`Clock.Live`, `Stdio.Capture`/`SystemStdio` or custom `Rates` layers, and switch between test blocks and `main`.
  - **Airlock Model Lab** — step a breadth-first search over the airlock state space with the interlock on and off, and read the shortest counterexample path when both doors can open.
- **Checkpoints and progress** — one question per lesson with immediate feedback and an explanation. Correct answers mark the lesson complete. Progress persists locally and can be reset from the cover.
- **Shareable filters** — level and topic filters on the cover are kept in the URL (`#/?level=ownership&topic=Failures`).

## Running Blood in the browser

No Blood release ships a compiler that runs in a browser. Two runtimes are involved in this repo.

1. **Teaching interpreter (Run buttons and Playground).** These use the MIT-licensed pure-JavaScript interpreter from [Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), vendored into `public/blood-runtime/`. It runs a teaching subset of Blood in a throwaway Web Worker with step and output budgets and a wall-clock timeout. The worker is terminated after every run. It is labelled as a browser interpreter in the Playground. It is **not** the native compiler, and some semantics differ: string `.clone()`, `try/catch`, `std.Tape.draw`, traits, `linear struct`, `scope`/`fork`, `@derive(std.Json)` and static type checking of some mismatched `let` initialisers are not implemented there. Those examples are compile-only on the page and are shown with expected output or compiler notes instead.
2. **Real compiler verification (pinned to Blood 0.0.25).** `npm run verify:blood` bundles the actual lesson data with esbuild and runs the real Blood 0.0.25 toolchain (`blood check` and `blood test`) on **41 standalone examples**: every runnable lesson block, every Playground preset and the compile-only examples in `src/data/verified.ts`. Last run: **41/41 examples and 51 tests passing** against `blood 0.0.25 (store vintage #e480e909)`. The script needs `blood` 0.0.25 and Clang 16+ on `PATH`, or `BLOOD_BIN=/path/to/blood`.

Inline fragments, deliberately rejected listings, and examples that depend on first-party packages (`http`, `cli`, `verify`) or C/FFI manifests are outside the 41 standalone checks. Blood is pre-alpha and changes between releases; this book targets **0.0.25**.

## Design

The interface follows the `deslop-ui` rules (installed globally at `~/.agents/skills/deslop-ui`):

- plain body copy and sentence-case labels, no eyebrow text, no zero-padded numbers, no separator strings in visible UI
- no decorative charts, KPI tiles, badges, glows or coloured left borders
- hairline rules instead of nested cards; colour is reserved for state, the home wave field and syntax highlighting
- one filled primary button per view; `Run` and `Play` controls are outline or quiet buttons
- Inter for UI text, OpenMono for code and display headings, local font files, switchable accent colour (default Blood red `#dc1f3a`, the Tanjun Shell Blood preset colour) inside Contents
- the home hero brings back the signature `WaveField` needle lattice from the other books: concentric waves drawn on a 2D canvas, tinted with the current accent, with a radial shade behind the copy and a static frame when reduced motion is requested
- code highlighting follows blood-lang.org: `.tk-k` crimson keywords, `.tk-t` warm slate types, `.tk-f` / `.tk-a` white calls and attributes, `.tk-s` / `.tk-n` sand strings and numbers, `.tk-p` / `.tk-c` soft grey punctuation and italic comments. Go, Blood and shell blocks use the same palette, and the Playground overlays highlighted Blood under its editor.

The page works from phone widths to wide desktops, supports keyboard navigation, visible focus outlines, reduced-motion preferences, semantic landmarks and screen-reader labels. Inner scroll areas use thin, quiet scrollbars.

## Run locally

Use Node.js 22.18 or newer and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # serve the production build
```

### Browser tests

Playwright runs the regression suite at desktop (1440×1000) and mobile (390×844) sizes. It builds the site, starts a preview server on port 4174 and covers all 16 lessons, the 22 inline runs, the 10 Playground presets, all six labs, contents/accent persistence, URL filters, code highlighting, layout overflow and browser errors.

```bash
npx playwright install chromium   # once, if no system Chromium is available
npm run test:e2e                  # or: npm test
```

Set `CHROMIUM_PATH=/path/to/chromium` to use a specific browser binary.

Routes use hashes (`#/`, `#/lesson/<id>`, `#/labs`, `#/labs/<id>`, `#/playground`, plus `?level=&topic=` on the cover) so the static build works from GitHub Pages or any subpath.

### Verify the Blood examples

```bash
# with a matching Blood 0.0.25 toolchain and Clang 16+ on PATH
npm run verify:blood

# or point at a specific binary (Clang still has to be on PATH)
BLOOD_BIN=/path/to/blood npm run verify:blood
```

Exit code `2` means the compiler is missing or is not 0.0.25; `1` lists failing examples with compiler diagnostics. The `Checks` workflow runs this job in CI against a pinned Blood 0.0.25 install and Clang/lld, in parallel with the web build and browser tests.

## Structure

```
src/
  book.ts                 book identity, progress/accent keys, default accent
  App.tsx                 hash routes: cover, lesson, labs, lab, playground
  components/             shell: topbar, contents sheet, cover, lesson player, code blocks, compare panes, playground
  components/WaveField.tsx  home hero wave canvas (shared with interactive-go / interactive-kubernetes)
  components/CodeText.tsx   React renderer for highlighted code
  data/                   levels, 16 lessons, Playground presets, standalone compiler examples
  visuals/                Diagram2D renderer, diagram.css, 16 diagram specs (specs.ts)
  labs/                   six interactive labs (LABS registry) + translator data
  hooks/                  hash routing, localStorage progress, accent
  lib/                    browser worker runner, Playground handoff, highlight.ts tokenizer
  styles.css              design tokens, layout, shared controls
  labs/labs.css           lab-specific layouts
tests/
  fixtures.ts             Playwright fixtures and console/page-error guard
  book.spec.ts            cover, URL filters, contents sheet, accent, desktop overflow
  lesson.spec.ts          diagrams, syntax palette, inline runs, checkpoints, all 22 examples
  playground.spec.ts      all 10 presets, errors, reset, editor overlay and scroll sync
  labs.spec.ts            translator, overflow, ownership, failures, services, model labs
  mobile.spec.ts          390px overflow, contents sheet, diagram cards, code, Playground
scripts/
  verify-blood.mjs        bundles lesson data and runs the real Blood compiler on standalone examples
playwright.config.ts      desktop + mobile Playwright projects and preview server
public/
  blood-runtime/          vendored Blood-my-PHP interpreter, packages and licence
  favicon.svg
```

## Deploy

This repo deploys its own static build with GitHub Actions Pages (`.github/workflows/deploy.yml`) on every push to `main`. Deployment waits for the reusable `Checks` workflow (`.github/workflows/ci.yml`) to pass both jobs:

- `web`: Node 22, `npm ci`, typecheck, production build, Playwright E2E suite (reports uploaded on failure)
- `blood`: Node 22, Clang/lld, pinned Blood 0.0.25, `npm run verify:blood`

Pull requests run the same `Checks` workflow so regressions are caught before merge. The deploy job only uploads `dist/` after both checks succeed.

## Sources and attribution

- Language facts, syntax, standard-library behaviour and syntax-highlight palette: [blood-lang.org](https://blood-lang.org/), [The Blood Book](https://blood-lang-book.netlify.app/) (Blood 0.0.25) and the [anomalyco/blood](https://github.com/anomalyco/blood) repository, docs and compiler.
- Default accent and Blood palette values: the Blood theme in [Tanjun Shell](https://github.com/abeb021/Tanjun-shell) (`#dc1f3a`, hover `#f4475f`).
- Exercise inspiration and interactive Blood execution: [Hemomancy](https://hemomancy.com/).
- Browser interpreter: [ThrynSec/Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), MIT licence (see `public/blood-runtime/LICENSE-Blood-my-PHP.txt`).
- Shell, design system and 2D diagram approach adapted from the author's [interactive-go](https://github.com/abeb021/interactive-go) and [interactive-kubernetes](https://github.com/abeb021/interactive-kubernetes) books.
- UI cleanup: [gwevans/skills](https://github.com/gwevans/skills) `deslop-ui` skill.
- Typefaces: OpenMono (Renzhi Li, Ahmed Hatem, Anomaly; SIL OFL) and Inter (SIL OFL).

## License

MIT © 2026 Albert. The vendored Blood-my-PHP runtime keeps its own MIT licence.
