# Interactive Blood Study Book

**From Go to Blood.** A browser-based study book for Go developers learning [Blood](https://github.com/anomalyco/blood): concepts are split into three levels, every lesson pairs the Go mental model with the Blood replacement, steps through a real 3D WebGL stage, runs the Blood examples in your browser, and ends with a checkpoint.

Built with Vite + React + TypeScript and Three.js / React Three Fiber. No backend and no account: progress, quiz answers and accent colour stay in `localStorage`.

Live: https://abeb021.github.io/interactive-blood/

## What is inside

- **16 lessons across 3 levels**
  - `L1 From Go to Blood` — the Go → Blood map, toolchain and namespaces, bindings/numbers/text, functions and expression flow, structs/enums/exhaustive match, Vec/Map/Set/slice views
  - `L2 Ownership & Effects` — ownership (read/mut/move), views, failures without nil, services and layers, generics and traits, linear values, `defer` and `errdefer`
  - `L3 Concurrency & Proof` — structured concurrency (`scope`, `fork`, `all`, `race`), derives/JSON/HTTP/CLI, tests/property tests/model checking, bytes/C ABI/Wasm and a capstone log-analyzer project
- **Go vs Blood comparisons on every mechanism** — side-by-side tabs with the Go version you know and the Blood version that replaces it, plus notes on what carries over and what does not.
- **16 real 3D step-through stages** — each scene is an isometric Three.js stage with extruded blocks, labels, packets, a floor grid, lighting and orbit controls. Drag to orbit, reset the view, use arrow keys or scene scrubbing. Each of the 64 scenes has clean, topic-specific geometry.
- **Runnable Blood examples** — 22 code blocks in lessons and 10 Playground presets run in a throwaway browser Web Worker with stdout, captured tests, step counts and timing. Each run starts a fresh worker and terminates it when it settles (5 s cap in the Playground, 4.5 s inline). Every runnable block also opens in the Playground with one click.
- **Playground** — edit Blood code, choose `main + tests`, `main only` or `tests only`, run with Ctrl/⌘+Enter, and bring in snippets from any lesson. Starts from ten Go-to-Blood presets.
- **6 interactive labs**
  - Go → Blood Rosetta Lab — pick a Go pattern (hello world, variables, errors, interfaces, slices, goroutines, structs, tests) and step through the translation line by line
  - Overflow & Types Lab — choose a fixed-width integer, an operation and a handling strategy; see traps, wrapping, `.checked_* ?? 0`, saturating clamps, ranges and the Go comparison
  - Ownership Lab — drive a `Vec<str>` through read/mut/move, clones, live views and fresh assignments; trigger `use_after_move`, `live_view` and `cannot_mutate_immutable_borrow` on demand
  - Failure Flow Lab — run a parser/validator/doubler pipeline, switch between `?`, `??`, `catch` and `try → Result`, then remove a failure type from a `fails` row and watch `unhandled_failure` stop the program
  - Service Wiring Lab — toggle `needs` rows, choose `MemFs`/`SystemFs`, `Clock.Fixed`/`Clock.Test`/`Clock.Live`, `Stdio.Capture`/`SystemStdio` or custom `Rates` layers, and switch between `test` (`provide`) and `main` (default layers)
  - Airlock Model Lab — explore the airlock state space with the interlock on and off, step the BFS in discovery order, and read the shortest counterexample path
- **Checkpoints and progress** — one question per lesson with immediate feedback and explanations; correct answers mark the lesson complete. Level and overall progress persist locally and can be reset.

## Running Blood in the browser — what is honest about it

No Blood release ships a compiler that runs in a browser. Two runtimes are involved in this repo:

1. **Teaching interpreter (inline Run + Playground).** The `▶ run` buttons and the Playground use the MIT-licensed pure-JavaScript interpreter from [Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), vendored into `public/blood-runtime/`. It runs a teaching subset of Blood in a throwaway Web Worker, with step and output budgets and a wall-clock timeout. The worker is terminated after every run. It is labelled "browser interpreter" in the UI. It is **not** the native compiler, and a few edge semantics differ (for example string `.clone()`, `try/catch`, `std.Tape.draw`, trait syntax, `linear struct`, `scope`/`fork` and `@derive(std.Json)` are not implemented there; those examples are compile-only on the page and shown with expected output where useful).
2. **Real compiler verification (offline, pinned to Blood 0.0.25).** `npm run verify:blood` bundles the actual lesson data with esbuild and runs the real Blood 0.0.25 toolchain (`blood check` + `blood test`) on **41 standalone examples**: every runnable lesson block, every Playground preset and the compile-only examples in `src/data/verified.ts`. Last local run: **41/41 examples, 51 tests passing** against `blood 0.0.25 (store vintage #e480e909)`. The script needs `blood` 0.0.25 and Clang 16+ on `PATH` (or `BLOOD_BIN=/path/to/blood`), exactly as any native Blood build does.

Inline fragments (single functions or comparisons without a full program) and deliberately rejected listings are not part of the compiler run. Examples that depend on first-party packages (`http`, `cli`, `verify`) or C/FFI manifests are included as reading from the official Blood Book and are not part of the 41 standalone checks. Blood is pre-alpha and changes between releases; the version is pinned to **0.0.25** throughout.

## Design

The visual system matches the author's other study books (`interactive-go`, `interactive-kubernetes`): near-black `#0c0c0c` plates, `#fafafa` ink, hairline rules, 11px mono annotations, square edges, local OpenMono + Inter fonts, and a switchable accent (default Blood red `#FF3B52`). The book is responsive down to phone widths, supports keyboard navigation, visible focus outlines, reduced-motion preferences and semantic landmarks. On narrow screens the HUD legend and caption hide so they never cover the diagram (the scene title and explanation sit directly below the stage).

## Run locally

Use Node.js 22.18 or newer and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # serve the production build
```

Routes use hashes (`#/`, `#/lesson/<id>`, `#/labs`, `#/labs/<id>`, `#/playground`) so the static build works from GitHub Pages or any subpath.

### Verify the Blood examples

```bash
# with a matching Blood 0.0.25 toolchain and Clang 16+ on PATH
npm run verify:blood

# or point at a specific binary (Clang still has to be on PATH)
BLOOD_BIN=/path/to/blood npm run verify:blood
```

Exit code `2` means the compiler is missing or is not 0.0.25; `1` lists every failing example with its compiler diagnostics.

## Structure

```
src/
  book.ts                 book identity, progress/accent keys, default accent
  App.tsx                 hash routes: cover, lesson, labs, lab, playground
  components/             shell: cover, contents, lesson player, code blocks, compare tabs, playground
  data/                   levels, 16 lessons, Playground presets, standalone compiler examples
  visuals/                Three.js / R3F stage engine + 16 step-driven scenes (VISUALS registry)
  labs/                   six interactive simulators (LABS registry) + translator data
  hooks/                  hash routing, localStorage progress, accent
  lib/                    browser worker runner, Playground handoff
  styles.css              design tokens + layout shell
  styles-additions.css    comparisons, run output, Playground
  labs/labs.css           lab-specific layouts
scripts/
  verify-blood.mjs        bundles lesson data and runs the real Blood compiler on standalone examples
public/
  blood-runtime/          vendored Blood-my-PHP interpreter, packages and licence
  favicon.svg
```

## Deploy

This repo deploys its own static build with GitHub Actions Pages (`.github/workflows/deploy.yml`) on every push to `main`. The workflow runs `npm ci` and `npm run build`; compiler verification is a local/CI step because it needs the Blood toolchain and Clang.

## Sources and attribution

- Language facts, syntax and standard-library behaviour: [The Blood Book](https://blood-lang-book.netlify.app/) (Blood 0.0.25) and the [anomalyco/blood](https://github.com/anomalyco/blood) repository, docs and compiler.
- Exercise inspiration and interactive Blood execution: [Hemomancy](https://hemomancy.com/).
- Browser interpreter: [ThrynSec/Blood-my-PHP](https://github.com/ThrynSec/Blood-my-PHP), MIT licence (see `public/blood-runtime/LICENSE-Blood-my-PHP.txt`).
- Shell, design system, scene engine and three.js stage helpers adapted from the author's [interactive-go](https://github.com/abeb021/interactive-go) and [interactive-kubernetes](https://github.com/abeb021/interactive-kubernetes) books.
- Typefaces: OpenMono (Renzhi Li, Ahmed Hatem, Anomaly; SIL OFL) and Inter (SIL OFL).

## License

MIT © 2026 Albert. The vendored Blood-my-PHP runtime keeps its own MIT licence.
