import type { LessonSeed } from './types';
import { blood, compare, shell } from './snippets';

export const FOUNDATIONS_LESSONS: LessonSeed[] = [
  {
    id: 'bridge',
    order: 1,
    level: 'foundations',
    concept: 'Bridge',
    title: 'The Go → Blood map',
    subtitle:
      'Keep your Go instincts and replace the runtime model. Here is where packages, errors, interfaces, goroutines and the garbage collector went.',
    minutes: 9,
    objectives: [
      'Read a small Blood program top to bottom using what you already know from Go.',
      'Name the five biggest model changes: ownership, typed effects, fails, services and scopes.',
      'Know which examples run in this browser and how compiler verification works.',
    ],
    diagram: 'bridge',
    labId: 'translator',
    scenes: [
      {
        title: 'One program, two languages',
        kicker: 'Start where you are',
        body: [
          'Go and Blood look related at a glance: compiled, statically typed, curly braces, no classes, tests built in. The first difference is packaging. A Go program starts with `package main` and imports names. Blood puts definitions in a `namespace` and calls everything by its full dotted path, so there is no import block.',
          'The second difference is the signature. Blood’s `main` says which outside services it touches with `needs` and how it can fail with `fails`. Writing to the terminal is not hidden plumbing; it is part of the type.',
        ],
        compare: compare(
          `package main

import "fmt"

func greeting(name string) string {
	return "Hello from " + name + ", Blood!"
}

func main() {
	fmt.Println(greeting("Go"))
}`,
          `namespace hello

fn greeting(name: str) -> str {
    "Hello from $name, Blood!"
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("\${greeting("Go")}\\n")?
}

test "greets a Go developer" {
    assert greeting("Go") == "Hello from Go, Blood!"
}`,
          { runnable: true, note: 'No import, no semicolons, and the last expression is the return value.' },
        ),
        keyPoints: [
          '`namespace` replaces the package clause; dotted names replace imports',
          '`fn` replaces `func`, and the last expression is returned',
          '`needs` and `fails` make effects and failures part of the signature',
          'Tests live in the same file as plain `test "..." { ... }` blocks',
        ],
        note: 'The Run button uses a bundled browser interpreter for teaching examples. `npm run verify:blood` checks the book\'s compiler examples against the real Blood 0.0.25 toolchain.',
      },
      {
        title: 'The runtime model changed',
        kicker: 'What you gain, what you give up',
        body: [
          'Go gives you a garbage collector, shared slices and maps, and goroutines scheduled by the runtime. That is a great default for services. Blood removes the collector and the hidden sharing: every heap value has one owner, and passing it on is visible at the call site as `mut` or `move`.',
          'Concurrency changes shape too. A Blood task cannot outlive the block that started it. `scope` and `fork` replace the loose goroutine, and `join` makes the wait explicit. If you forget a task, the compiler reminds you, because a `Task` is linear.',
        ],
        compare: compare(
          `func main() {
	ch := make(chan int, 2)
	go func() { ch <- 20 }()
	go func() { ch <- 22 }()
	fmt.Println(<-ch + <-ch)
}`,
          `fn total() -> u64 needs { std.tasks.Tasks } {
    let values = scope {
        let a = fork { 20u64 }
        let b = fork { 22u64 }
        [a.join_ok(), b.join_ok()]
    }
    values[0] + values[1]
}

test "two tasks, one scope" {
    provide { std.tasks.Tasks.Deterministic } {
        assert total() == 42
    }
}`,
          { note: 'The scope waits for both forks. Nothing escapes it, and no goroutine can leak.' },
        ),
        keyPoints: [
          'GC → ownership: values are freed when their owner goes away',
          'Shared slices → moves and views checked by the compiler',
          '`go f()` → `scope { let t = fork { ... }; t.join_ok() }`',
          '`context.Context` → cancellation built into scopes, races and timeouts',
        ],
      },
      {
        title: 'The error and interface replacements',
        kicker: 'What carries over',
        body: [
          'Go developers usually miss three things first: `if err != nil`, `interface{}`-style seams for tests, and `defer`. Blood keeps the spirit of all three but moves them into the type system. A failure is listed after `fails`; a seam is a `service` with swappable `layer`s; cleanup is `defer` plus `linear` values that cannot be forgotten.',
          'Some things map almost one-to-one: slices become `[T]` views, maps become `Map<K, V>`, `go test` becomes `blood test`, and `defer` keeps its LIFO order. The table below is the compressed version of this whole book.',
        ],
        compare: compare(
          `type Store interface {
	Load(key string) (string, error)
}

func PageSize(s Store) (int, error) {
	text, err := s.Load("page_size.txt")
	if err != nil {
		return 25, nil
	}
	n, err := strconv.Atoi(strings.TrimSpace(text))
	if err != nil {
		return 25, nil
	}
	return n, nil
}`,
          `service Store {
    fn load(key: str) -> str fails { std.NotFound };
}

fn page_size() -> u64 needs { std.sys.Fs } {
    let text = std.sys.Fs.read_text("page_size.txt") ?? ""
    std.num.parse_u64(text.trim()) ?? 25
}

test "the disk is a layer" {
    provide { std.sys.MemFs } {
        std.sys.write_text("page_size.txt", "50\\n")?
        assert page_size() == 50
    }
}`,
          { note: 'The `??` operator handles both a missing file and a bad number with one default.' },
        ),
        keyPoints: [
          '`(T, error)` → `-> T fails { E }`, and `?` replaces most `if err != nil` blocks',
          '`nil` → `Option<T>`; absence is never a valid value of `T`',
          'interface for tests → `service` + `layer` + `provide`',
          '`defer` survives; `linear` types add a compiler check that cleanup happened',
        ],
      },
      {
        title: 'Read a Blood file end to end',
        kicker: 'Guided tour',
        body: [
          'This file is the smallest useful Blood program. `slug` is a pure function with no `needs` row, so you know it cannot read a file, print, or ask for the time. `main` declares `std.sys.Stdio` and `std.sys.IoError`, then uses `?` to pass a write failure up instead of ignoring it.',
          'At the bottom, the test block calls `slug` directly. Because calculation is separate from printing, no test double is needed. Open the playground later and change the input string; the test still checks the pure function while `blood run` shows the printed result.',
        ],
        code: blood(
          `namespace slug

fn slug(title: str) -> str {
    title.trim().replace(" ", "-")
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    let line = slug("  Hello-Blood  ")
    std.sys.Stdio.write_out("$line\\n")?
}

test "a slug has no spaces" {
    assert slug("Hello World") == "Hello-World"
    assert slug("  Blood ") == "Blood"
}`,
          { runnable: true, label: 'slug.blood' },
        ),
        keyPoints: [
          'Pure functions have no `needs` row and are trivial to test',
          '`main` returns `()` or a `u8` exit code; a failure leaving `main` exits with 1',
          '`pub` exports a definition outside its namespace',
          'A trap stops the program; a failure can be handled by its caller',
        ],
      },
    ],
    checkpoint: {
      question:
        'In Blood, what is the closest translation of Go\'s repeated `if err != nil { return err }` inside a function?',
      options: [
        'Ignore the return value and let the runtime collect the error',
        'Call `panic()` and recover at `main`',
        'List the failure in `fails { ... }` and put `?` after the call',
        'Return `nil` and check it in the caller',
      ],
      answer: 2,
      explanation:
        'A failing function declares its failure types after `fails`, and `?` propagates a failure to the caller. The caller\'s signature must also list it, or the compiler reports `unhandled_failure`.',
    },
    commands: [
      { label: 'Create a new Blood program', command: 'blood new hello' },
      { label: 'Type-check without building', command: 'blood check' },
      { label: 'Run tests beside the code', command: 'blood test' },
      { label: 'Build and run main', command: 'blood run' },
    ],
  },
  {
    id: 'toolchain',
    order: 2,
    level: 'foundations',
    concept: 'Toolchain',
    title: 'Projects, namespaces & packages',
    subtitle:
      'One `blood` binary covers the daily loop you know from `go`, `gofmt`, `go vet` and `go doc` — while dotted names replace import blocks.',
    minutes: 9,
    objectives: [
      'Map `go build`, `go run`, `go test`, `gofmt` and `go vet` onto Blood commands.',
      'Use namespaces and full dotted paths instead of imports.',
      'Read a `package.blood` manifest and understand dependency capabilities.',
    ],
    diagram: 'toolchain',
    scenes: [
      {
        title: 'One binary instead of many tools',
        kicker: 'Daily loop',
        body: [
          '`blood new` creates a package with `main.blood` and `package.blood`. From there, `blood check` type-checks and checks ownership without linking, `blood test` runs only tests whose results could have changed, and `blood run` builds and executes the entry point.',
          'The rest of the Go toolbox is folded in. Formatting and linting are part of the toolchain, `blood guide` is the manual, `blood map` outlines code and packages, `blood show` prints a definition or its callers, and `blood profile` and `blood bench` cover measurement.',
        ],
        code: shell(
          `# Go                              # Blood
go mod init example/app            blood new app && cd app
go build ./...                     blood check
go test ./...                      blood test
go run .                           blood run
go vet ./... && gofmt -l -w .      blood lint --fix
go doc fmt.Println                 blood guide std && blood show std.text
go tool pprof ./app                blood profile app.main --lines`,
          'go → blood',
        ),
        keyPoints: [
          '`blood check` is the fast type and ownership gate; no artifact is produced',
          '`blood test` skips tests whose inputs and dependencies did not change',
          '`blood lint` handles style, dead code and likely mistakes',
          '`blood test -x`, `-k`, `--failed`, `--seeds` and `--replay` narrow or deepen a run',
        ],
        note: 'Blood is pre-alpha and its releases move quickly. Check `blood --version` against the version this book targets, 0.0.25, before copying commands.',
      },
      {
        title: 'Namespaces, not import blocks',
        kicker: 'Names and visibility',
        body: [
          'A directory is a package, but files do not start with the same package clause and there is no import block. Each file can open one or more `namespace` sections, and every call uses the full dotted path: `fmt.Println` becomes `std.sys.Stdio.write_out`.',
          'Short names such as `Vec`, `Map`, `Set`, `Option` and `Result` are always available. Everything else is reached through its namespace. `pub` exports a definition to other namespaces; private definitions stay put.',
        ],
        compare: compare(
          `package main

import (
	"fmt"
	"strings"
)

func main() {
	fmt.Println(strings.ToUpper("blood"))
}`,
          `namespace demo

fn shout(word: str) -> str {
    "HELLO, $word"
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("\${shout("blood")}\\n")?
}

test "shouts a greeting" {
    assert shout("blood") == "HELLO, blood"
}`,
          { runnable: true, note: '`std` is a namespace, not a module you add to a require list.' },
        ),
        keyPoints: [
          'One file may contain several `namespace` sections',
          'No import cycles are possible because there are no import statements',
          '`pub fn`, `pub struct` and friends are visible outside the namespace',
          'Use `blood map` and `blood show` to find names when an editor is not available',
        ],
      },
      {
        title: 'The package manifest',
        kicker: 'package.blood',
        body: [
          'Every project has a `package.blood` at its root. It names the package, its version and the entry point as `namespace.definition`. A library leaves out the entry. Dependencies are listed with their source and the capabilities they are allowed to use.',
          'Capabilities are the package-level version of Blood\'s effect system. A dependency that needs the file system, network or clock must be granted those capabilities by the package that consumes it. A package using C must declare its FFI symbols too, so a hidden native call cannot slip in.',
        ],
        code: blood(
          `Package {
    name: "logscan"
    version: "0.1.0"
    entry: "logscan.main"
    deps: [
        Dep { name: "http", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
    ]
    grants: [
        Grant { via: ["http", "schedule"], caps: [.Clock] }
        Grant { via: ["http", "tls"], caps: [.Fs] }
    ]
}`,
          { label: 'package.blood', runnable: false },
        ),
        keyPoints: [
          '`entry` is `<namespace>.<function>`',
          '`deps` pins package sources; `caps` limits what a dependency may touch',
          '`grants` pass a capability through to a specific dependency',
          'C symbols and libraries are declared in an `ffi: Ffi { ... }` section',
        ],
      },
      {
        title: 'From source to a running program',
        kicker: 'Artifacts',
        body: [
          '`blood run` is for development: it builds and runs, and scripts can run directly with `blood run file.blood`. `blood build -o app` produces the native executable. `blood build --release` optimizes it, and `--target wasm32-unknown-unknown` produces a WebAssembly module for the browser.',
          'Blood also supports `--emit staticlib`, `--emit cdylib` and `--emit-header` for C callers, plus `blood pkg add`, `remove`, `update`, `why` and `info` for dependencies. That covers a surprising amount of the Go toolchain with one command family.',
        ],
        code: shell(
          `blood new logscan
cd logscan
blood test
blood build -o logscan
./logscan < access.log
blood build --release --target wasm32-unknown-unknown --emit cdylib -o logscan.wasm
blood pkg add json`,
          'terminal',
        ),
        keyPoints: [
          '`blood run` is the development loop; `blood build` makes the deliverable',
          'A WebAssembly cdylib needs at least one `@export` function and `wasm-ld`',
          '`blood toolchain install 0.0.25` pins a compiler version per project',
          '`blood rewrite --to X.Y.Z` previews migration between releases',
        ],
      },
    ],
    checkpoint: {
      question:
        'You changed one helper function in a large Blood package. What does plain `blood test` do?',
      options: [
        'Runs every test in every dependency from scratch',
        'Runs only the tests whose results could have changed because they reach the edited definition',
        'Skips tests until `--force` is passed',
        'Runs only tests in files modified in the last commit',
      ],
      answer: 1,
      explanation:
        'Blood tracks which definitions each test reaches. `blood test` runs the tests that could be affected; use `--failed`, `-k`, `-x`, `--seeds` or `--replay` when you want a narrower or deeper run.',
    },
    commands: [
      { label: 'Create a program package', command: 'blood new logscan' },
      { label: 'Fast type and ownership check', command: 'blood check' },
      { label: 'Run affected tests', command: 'blood test' },
      { label: 'Fix style and dead code', command: 'blood lint --fix' },
      { label: 'Outline namespaces and packages', command: 'blood map' },
      { label: 'Show a definition or callers', command: 'blood show --callers logscan.main' },
      { label: 'Open the built-in manual', command: 'blood guide' },
    ],
  },
  {
    id: 'values',
    order: 3,
    level: 'foundations',
    concept: 'Values',
    title: 'Bindings, numbers & text',
    subtitle:
      '`let` is mutable, literals take their width from context, overflow traps, and strings interpolate instead of adding.',
    minutes: 9,
    objectives: [
      'Replace `var`, `:=` and `const` with Blood `let` and `const`.',
      'Pick integer widths deliberately and convert with methods instead of `as`.',
      'Build strings with interpolation and `push`, remembering that `.len()` counts bytes.',
    ],
    diagram: 'values',
    labId: 'overflow',
    scenes: [
      {
        title: 'let replaces var and :=',
        kicker: 'Bindings',
        body: [
          'Go makes mutability opt-in with `:=`, `var` and `:=` reassignment rules, and types inferred from the right-hand side. Blood flips that: `let` introduces a binding that can be reassigned, and its type is inferred from the value or written after a colon. There is no `let mut`.',
          'A binding only stops changing when something borrows it, which the compiler tracks. Values that never change belong in a top-level `const`, and unlike a `let`, a `const` needs a written type.',
        ],
        compare: compare(
          `var lives int = 9
lives -= 1
name := "Ada"
name = "Grace"

const MaxPlayers = 4`,
          `let lives: u64 = 9
lives -= 1

let name = "Ada"
name = "Grace"

const MAX_PLAYERS: u64 = 4`,
          { goLabel: 'bindings.go', bloodLabel: 'bindings.blood', note: 'No `:=`, no `var`, and constants are spelled in caps by convention.' },
        ),
        keyPoints: [
          '`let x = 1` is mutable by default; a borrow can temporarily freeze it',
          'Top-level `const NAME: Type = value` needs the type spelled out',
          '`lives += 1`, `-=`, `*=`, `/=`, `%=` and bitwise assignment all exist',
          'A `let` binding can be shadowed in an inner block like any other language',
        ],
      },
      {
        title: 'Numbers carry their width',
        kicker: 'Types and conversions',
        body: [
          'Blood has `u8 u16 u32 u64`, `i8 i16 i32 i64`, `f16 f32 f64`, `bool`, `str` and `()`. There is no `usize`; lengths and indexes are always `u64`. A literal such as `8080` takes its type from the slot it fills, and extra type arguments can pin it when needed.',
          'Two rules surprise Go developers. First, mixing widths in arithmetic is a type error: convert with `.to_u8()`, `.to_u64()` and friends, because there is no `as`. Second, overflow traps in every build mode. When wrapping or checking is intended, say so with `.wrapping_add(1)` or `.checked_add(1)`.',
        ],
        code: blood(
          `namespace valuesfull

const MAX_LEVEL: u8 = 255

fn next_level(level: u8) -> u8 { level + 1 }

test "overflow is a method call away" {
    assert next_level(254) == 255
    assert MAX_LEVEL.wrapping_add(1) == 0
    assert (200u8.checked_sub(60) ?? 0) == 140
}`,
          { label: 'overflow.blood', runnable: false },
        ),
        keyPoints: [
          'No implicit numeric conversions and no `as`; call `.to_u64()`, `.to_i64()`, `.to_u8()`',
          '`a + b` traps with `integer_overflow` when the result leaves the type\'s range',
          '`.wrapping_add`, `.checked_add`, `.saturating_add` and friends make intent explicit',
          '`/` rounds toward zero, `%` keeps the sign of the left side, and division by zero traps',
          'Narrowing conversions keep low bits; float-to-integer truncates and clamps at the edges',
        ],
        note: 'In Go, unsigned integer arithmetic wraps modulo 2ⁿ and signed overflow is defined by two\'s complement in practice. Blood chooses safety by default and makes wrapping opt-in.',
      },
      {
        title: 'Text interpolates; it does not add',
        kicker: 'Strings',
        body: [
          'A Blood string is `str`, UTF-8 text. Put a variable into a string with `$name` or an expression with `${...}`; write a literal dollar sign as `$$`. Raw strings use `r"..."` or `r#"..."#`, and triple quotes make indented multi-line strings.',
          'There is no `+` for strings. To grow one in place, call `.push`, `.push_str` or a formatting helper. `.len()` counts bytes, not characters: `"naïve"` has length 6. Indexing or slicing a string at a non-UTF-8 boundary traps with `utf8_boundary`.',
        ],
        compare: compare(
          `item := "tea"
cents := 350
line := fmt.Sprintf("%s: %d.%02d", item, cents/100, cents%100)
banner := ""
for i := 0; i < 3; i++ {
	banner += "*"
}`,
          `let item = "tea"
let cents: u64 = 350
let line = "$item: \${cents / 100}.\${cents % 100}"

let banner = ""
for _ in 0..3 { banner.push("*") }`,
          { goLabel: 'strings.go', bloodLabel: 'strings.blood' },
        ),
        keyPoints: [
          '`"$name"` inserts a binding; `"${expr}"` inserts any expression; `$$` is a literal `$`',
          'No `+` operator for `str`; use `push`, `push_str`, `join` or interpolation',
          'Short strings up to 23 bytes live inline in the 24-byte `str` value',
          '`.len()` is bytes; use `.chars()`, `.char_indices()` or `floor_char_boundary` for characters',
        ],
      },
      {
        title: 'The everyday arithmetic toolkit',
        kicker: 'Run it',
        body: [
          'This test is small enough to run in the browser interpreter. It changes a `u8` binding, widens it with a method, and checks interpolation. The browser runtime covers the teaching subset; the wrapped and checked overflow example above is verified separately against the 0.0.25 compiler.',
          'If you come from Go, notice what is absent: no `strconv`, no `fmt.Sprintf`, no `%` verbs and no `math` import for basic conversions. The operators and methods are part of the core language or the short `std.num` / `std.text` namespaces.',
        ],
        code: blood(
          `namespace valuesrun

fn next_level(level: u8) -> u8 { level + 1 }

test "checked arithmetic" {
    assert next_level(254) == 255
    let small: u8 = 200
    let wide = small.to_u64()
    assert wide + 100 == 300
}

test "interpolation" {
    let item = "tea"
    let cents: u64 = 350
    assert "$item: \${cents / 100}.\${cents % 100}" == "tea: 3.50"
}`,
          { runnable: true, label: 'values.blood' },
        ),
        keyPoints: [
          'A test block needs no `fails` row: `?` inside a test simply fails that test',
          'Use `std.num.parse_u64(text)` to turn text into a number; it fails rather than guesses',
          '`assert` prints both sides of a failed comparison, so tests rarely need print debugging',
        ],
      },
    ],
    checkpoint: {
      question: 'What happens when this function runs with `level = 255`? `fn next(level: u8) -> u8 { level + 1 }`',
      options: [
        'It returns 0 because unsigned integers wrap in every build mode',
        'It refuses to compile because `level + 1` can overflow',
        'It compiles, then traps at runtime with `integer_overflow` in every build mode',
        'It silently saturates at 255',
      ],
      answer: 2,
      explanation:
        'Overflow is a runtime trap (`integer_overflow`), not a compile error and not silent wrapping. Use `.wrapping_add(1)` for modulo arithmetic, `.saturating_add(1)` to clamp, or `.checked_add(1)` to get an `Option`.',
    },
    commands: [
      { label: 'Run one file as a script', command: 'blood run values.blood' },
      { label: 'Run only tests matching overflow', command: 'blood test -k overflow' },
      { label: 'Show the std manual page', command: 'blood guide std' },
    ],
  },
  {
    id: 'flow',
    order: 4,
    level: 'foundations',
    concept: 'Control flow',
    title: 'Functions, closures & expression flow',
    subtitle:
      '`if` and loops produce values, `loop` carries its state in the header, and closures are passed straight to calls without a `func` keyword.',
    minutes: 10,
    objectives: [
      'Translate Go functions, default-like options and early returns into Blood signatures.',
      'Use `if`, `for ... else` and `loop` as expressions instead of temporary variables.',
      'Pass capturing closures and comprehensions where Go uses anonymous functions.',
    ],
    diagram: 'flow',
    scenes: [
      {
        title: 'Functions end in a value',
        kicker: 'fn',
        body: [
          'Blood functions are introduced with `fn`. The last expression in the body is the result, so one-expression functions need no `return`. Early returns still exist for guard clauses. Parameters always have types, and the return type follows `->`.',
          'A parameter can have a default value, which Go only approximates with variadic options or separate constructors. For several settings, Blood convention puts them in a struct as the final parameter: the caller writes `rule("log", width: 8)`, and omitted fields take their defaults.',
        ],
        compare: compare(
          `func clamp(value, low, high int) int {
	if value < low {
		return low
	}
	if value > high {
		return high
	}
	return value
}

func greet(name string) string {
	return "hello, " + name
}`,
          `fn clamp(value: i64, low: i64, high: i64) -> i64 {
    if value < low { return low }
    if value > high { return high }
    value
}

fn greet(name: str, greeting: str = "hello") -> str {
    "$greeting, $name"
}

test "defaults" {
    assert greet("Ada") == "hello, Ada"
    assert greet("Ada", "welcome") == "welcome, Ada"
}`,
          { note: 'There is no `func` keyword and no `error` in the return tuple unless the signature says `fails`.' },
        ),
        keyPoints: [
          'Every parameter has a type; the return type is omitted for `()`',
          'Default parameter values are part of the signature and visible to callers',
          'A struct as the last parameter gives named settings: `rule("log", width: 8)`',
          '`return expr` leaves early; falling off the end returns the last expression',
        ],
      },
      {
        title: 'if is an expression',
        kicker: 'Decisions and matches',
        body: [
          'Go writes `if` as a statement and often needs a temporary variable plus a final return. In Blood, `if` and `else` branches produce values, so a whole decision chain can be one expression. There is no ternary operator because it would duplicate `if`.',
          'Conditions must be `bool`: zero, an empty string and an empty list are not false. Branch types must agree, which is where `Option` and enums make "this or nothing" explicit.',
        ],
        compare: compare(
          `func size(n int) string {
	if n < 10 {
		return "small"
	} else if n < 100 {
		return "medium"
	}
	return "large"
}`,
          `fn size(n: u64) -> str {
    if n < 10 { "small" } else if n < 100 { "medium" } else { "large" }
}

test "every branch has a value" {
    assert size(5) == "small"
    assert size(500) == "large"
}`,
          { runnable: true, note: 'Use `if` anywhere a value is expected.' },
        ),
        keyPoints: [
          'The condition is always a `bool`; `if count` is a type error',
          'An `if` chain with an `else` is an expression and must produce one common type',
          'Use `match` instead of long `else if` chains over enum shapes',
        ],
      },
      {
        title: 'Three loops, each with a purpose',
        kicker: 'for, while, loop',
        body: [
          '`for i in 0..n` counts up and stops before `n`; `1..=n` includes the endpoint. `while` repeats on a condition. `loop (x = start, y = start)` declares state in its header, and `continue(newValues)` starts the next round while `break value` leaves with a result, so loops can be pure expressions too.',
          'A search loop returns an `Option` with `for ... else`: `break .Some(found)` when it hits, and the `else` block runs only if the loop finishes without breaking. No sentinel `-1` and no "found" boolean.',
        ],
        compare: compare(
          `found := -1
for i := 0; i < len(prices); i++ {
	if prices[i] > limit {
		found = i
		break
	}
}
if found == -1 {
	return 0, false
}
return prices[found], true`,
          `fn first_over(prices: [u64], limit: u64) -> Option<u64> {
    for i in 0..prices.len() {
        if prices[i] > limit { break .Some(i) }
    } else {
        .None
    }
}

fn gcd(a: u64, b: u64) -> u64 {
    loop (x: u64 = a, y: u64 = b) {
        if y == 0 { break x }
        continue(y, x % y)
    }
}

test "first over and gcd" {
    assert first_over([3u64, 12, 9], 8) == .Some(1)
    assert gcd(48, 36) == 12
}`,
          { runnable: true, note: 'A `for` with an `else` is an expression; `loop` returns whatever `break` carries.' },
        ),
        keyPoints: [
          '`0..n` is half-open; `0..=n` includes `n`',
          'A `for` loop can have an `else` block that runs only when no `break` happened',
          '`while` is for a condition; `loop` is for state machines and recurrence',
          '`break value` and `continue(nextState)` replace flag variables',
        ],
      },
      {
        title: 'Closures and comprehensions',
        kicker: 'Passing behavior',
        body: [
          'A closure is written in braces: `{ a, b => b.cmp(a) }`. It is passed directly to the call that uses it, such as `sort_by`, `map`, `filter`, `retain` or `fork`. A closure stored in a variable may not capture its environment; capturing closures are passed straight to calls.',
          'Comprehensions build a `Vec` from a loop: `[w.len() for w in words]` and `[w.clone() for w in words if w.len() > 3]`. They replace many helper loops, and because they build a new list, the ownership of each element is explicit.',
        ],
        code: blood(
          `namespace closures

test "closures and comprehensions" {
    let words: Vec<str> = ["owl", "ant", "eagle"]
    let lengths = [w.len() for w in words]
    let long = [w.clone() for w in words if w.len() > 3]
    assert lengths == [3, 3, 5]
    assert long == ["eagle"]

    let scores: Vec<u64> = [31, 4, 15]
    scores.sort_by { a, b => b.cmp(a) }
    assert scores[0] == 31
}`,
          { label: 'closures.blood', runnable: false },
        ),
        keyPoints: [
          'Closure syntax is `{ params => body }`; inferred parameters can be omitted as `{ x => ... }`',
          '`xs.map`, `filter`, `fold`, `sort_by` and `for_each` take closures',
          'A stored `fn(T) -> R` value must not capture local state',
          'Comprehensions create a new `Vec`; use a `mut` loop to mutate in place',
        ],
      },
    ],
    checkpoint: {
      question: 'What does this function return for `first_even([3, 5, 8, 10])`? `for x in xs { if x % 2 == 0 { break .Some(x) } } else { .None }`',
      options: [
        '`.None`, because the loop ends after the last element',
        '`.Some(8)`, because `break` leaves the loop with that value',
        'A compile error: `break` cannot carry a value',
        '`.Some(10)`, because the last matching value wins',
      ],
      answer: 1,
      explanation:
        '`break .Some(x)` immediately ends the loop and makes the loop expression evaluate to `.Some(x)`. The `else` block only runs if the loop finishes without breaking. For `[3, 5, 8, 10]`, `8` is the first even number, so the result is `.Some(8)`.',
    },
    commands: [
      { label: 'Run tests for this lesson', command: 'blood test -k flow' },
      { label: 'List tests without running them', command: 'blood test --list' },
      { label: 'Re-run only last failures', command: 'blood test --failed' },
    ],
  },
  {
    id: 'model',
    order: 5,
    level: 'foundations',
    concept: 'Data modeling',
    title: 'Structs, enums & exhaustive match',
    subtitle:
      'Every field has a value, every shape has a name, and adding an enum variant sends the compiler to every `match` that needs a decision.',
    minutes: 10,
    objectives: [
      'Build structs with defaults and update them without silent sharing.',
      'Attach methods to a type with `fn Type.method` and a named first parameter.',
      'Model alternatives with enums and destructure them with exhaustive `match`, `is` and `let ... else`.',
    ],
    diagram: 'model',
    scenes: [
      {
        title: 'Structs start from explicit values',
        kicker: 'struct',
        body: [
          'A Go struct zero-initialises every field. Blood has no universal zero value: every field is either supplied at construction or has a default written in the struct. That removes "empty string means unset" bugs and makes `Order { item: "tea" }` valid only when the other fields have defaults.',
          'To copy an existing value with a few changes, spread the rest with `..old.clone()`. The spread takes the remaining fields for good, so the clone is required when `old` is still needed afterwards. `@derive(Eq)` lets you compare values with `==`.',
        ],
        compare: compare(
          `type Order struct {
	Item  string
	Qty   int
	Gift  bool
}

one := Order{Item: "tea", Qty: 1}
many := one
many.Qty = 12`,
          `@derive(Eq)
struct Order {
    item: str
    qty: u64 = 1
    gift: bool = false
}

test "copy, then change" {
    let one = Order { item: "tea" }
    let many = Order { qty: 12, ..one.clone() }
    assert one.qty == 1
    assert many.qty == 12
    assert one != many
}`,
          { note: 'Go copies the struct on assignment; Blood moves it unless the type opts into `Copy` or you call `.clone()`.' },
        ),
        keyPoints: [
          'A field with no default must be supplied in every struct literal',
          'Default field values are written in the struct definition',
          '`..old.clone()` fills omitted fields; `..old` moves them out of `old`',
          '`@derive(Eq)` generates `==` and `!=`; `@derive(Copy)` is only for fields that copy',
        ],
      },
      {
        title: 'Methods live on the type',
        kicker: 'fn Type.method',
        body: [
          'Instead of Go receiver lists, Blood declares a method as a function named `Type.method`, with the receiver as its first parameter. A read-only receiver is written `a: Account`; a mutating one is `mut a: Account`, and callers pass `mut` when they call it as a plain function.',
          'A function with no receiver value, such as `Account.open`, is called on the type itself and acts as a constructor. Inside the namespace where a struct is defined, fields are visible to these functions; private fields make a type opaque to other namespaces.',
        ],
        compare: compare(
          `type Account struct {
	Owner string
	Cents int
}

func (a *Account) Deposit(cents int) {
	a.Cents += cents
}

func NewAccount(owner string) *Account {
	return &Account{Owner: owner}
}`,
          `struct Account { owner: str, cents: u64 }

fn Account.open(owner: str) -> Account {
    Account { owner: owner.clone(), cents: 0 }
}

fn Account.deposit(mut a: Account, cents: u64) {
    a.cents += cents
}

test "methods" {
    let mine = Account.open("Ada")
    mine.deposit(500)
    assert mine.cents == 500
}`,
          { note: 'The first parameter says whether the method reads or changes the value.' },
        ),
        keyPoints: [
          'Declare methods outside `impl` as `fn Type.name(value: Type, ...)`',
          'Use `mut` on the receiver and at the call when the method changes the value',
          'A method with no value of the type is a type-level function, like a constructor',
          'Dot calls can stand in for `mut` or `move`; check the first parameter to see which',
        ],
      },
      {
        title: 'Enums replace tagged unions',
        kicker: 'enum',
        body: [
          'When a Go type is "one of these shapes", it usually becomes an interface, a struct with a `Kind` field, or a pointer that might be nil. Blood makes that choice an `enum`. Each variant can carry named fields or one positional value, and the type checker knows all variants.',
          'A `match` takes the enum apart and must handle every variant. Variants are written `.Cash` or `.Card(last4)` when the type is known from context. Guards with `if` and alternatives with `|` keep dense dispatch readable.',
        ],
        code: blood(
          `namespace model

enum Payment {
    Cash
    Card { last4: str }
    Transfer { bank: str, reference: str }
}

fn describe(p: Payment) -> str {
    match p {
        .Cash => "cash"
        .Card(last4) => "card ending $last4"
        .Transfer { bank, .. } => "transfer from $bank"
    }
}

@derive(Eq)
struct Order { item: str, qty: u64 = 1, gift: bool = false }

test "shapes and defaults" {
    assert describe(.Cash) == "cash"
    assert describe(.Card("4242")) == "card ending 4242"
    assert describe(.Transfer { bank: "First", reference: "A1" }) == "transfer from First"
    let one = Order { item: "tea" }
    let many = Order { qty: 12, ..one.clone() }
    assert one.qty == 1
    assert many.item == "tea" && many.qty == 12
}`,
          { runnable: true, label: 'payments.blood' },
        ),
        keyPoints: [
          'Variants may be unit (`.Cash`), tuple (`.Circle(u64)`) or struct-like (`.Card { last4: str }`)',
          '`match` arms use `.Variant` patterns; `..` ignores remaining fields',
          'Guards and alternatives: `.Char(c) if c >= \'0\' => ...`, `.Enter | .Tab => ...`',
          '`@derive(Copy)` is rejected if any field holds `str` or another non-copying type',
        ],
      },
      {
        title: 'Match covers everything',
        kicker: 'Exhaustiveness',
        body: [
          'Leaving out a variant is a compile error, not a runtime surprise. Adding `.Broken { since: u64 }` to this enum makes the compiler list every `match` that is now incomplete. A wildcard `_ => ...` is allowed, but it gives up that warning, so use it deliberately.',
          'For a single question, `is` checks a shape and binds its contents without a full `match`; `let ... else` does the same for one destructuring and exits the current block when it does not match.',
        ],
        compare: compare(
          `func go(l Light) bool {
	switch l {
	case Red:
		return false
	case Green:
		return true
	default:
		return false // Amber silently treated as stop
	}
}`,
          `enum Light { Red, Amber, Green }

fn go(l: Light) -> bool {
    match l {
        .Red => false
        .Green => true
    }
}

// rejected: non_exhaustive_match: no arm matches 'Amber'

fn length(line: Option<str>) -> u64 {
    let .Some(text) = line else { return 0 }
    text.len()
}`,
          { goLabel: 'light.go', bloodLabel: 'light.blood', note: 'The Go default silently absorbs future variants; Blood refuses to guess.' },
        ),
        keyPoints: [
          'No arm for a variant → `non_exhaustive_match` at compile time',
          'A guard `if` can add a condition to one arm; the unguarded arm still covers the rest',
          '`if value is .Some(text) && ...` tests and binds in one step',
          '`let .Some(text) = value else { return 0 }` extracts or exits the block',
          'Only add `_ => ...` when you truly want to treat all future variants the same way',
        ],
      },
    ],
    checkpoint: {
      question:
        'You add a new variant `.Broken { since: u64 }` to a `Status` enum. What happens to existing `match` expressions that do not handle it and have no wildcard arm?',
      options: [
        'They compile; unmatched values fall through to an implicit panic',
        'The compiler rejects each one with `non_exhaustive_match` until every arm is added',
        'Only tests fail at runtime when a `.Broken` value reaches them',
        'The compiler adds a default arm that returns `()`',
      ],
      answer: 1,
      explanation:
        'Exhaustiveness is checked at compile time. Every `match` on `Status` either needs an arm for `.Broken { .. }` or an explicit `_ =>` arm. That is the point: changing the model sends you to every decision that depends on it.',
    },
    commands: [
      { label: 'Run only model tests', command: 'blood test -k payments' },
      { label: 'Show the expanded form of a derive', command: 'blood show --expanded model.describe' },
    ],
  },
  {
    id: 'collections',
    order: 6,
    level: 'foundations',
    concept: 'Collections',
    title: 'Vec, Map, Set & slice views',
    subtitle:
      '`Vec` owns a growable list, `Map` remembers insertion order, `Set` answers whether a value was new, and `[T]` is a borrowed slice that works across all of them.',
    minutes: 10,
    objectives: [
      'Replace Go slices, maps and set-by-map idioms with Vec, Map and Set.',
      'Choose between `v[i]`, `get(i)?` and `get_view(i)` when reading a collection.',
      'Pass `[T]` to functions that only need to read a run of elements.',
    ],
    diagram: 'collections',
    scenes: [
      {
        title: 'Vec is an owned slice',
        kicker: 'Vec<T>',
        body: [
          'A `Vec<T>` is a growable list that owns its buffer. When the element type is known from the slot, a literal like `["ada", "grace"]` builds one. `push`, `pop`, `len`, `contains`, `sort` and `retain` are methods on the vector; `insert` takes the index first.',
          'Where Go passes `[]T` around and shares its backing array with every callee, Blood distinguishes the owner (`Vec<T>`) from the view (`[T]`). A function that only reads should take `[T]`, and then it accepts a `Vec`, a fixed array or any subslice.',
        ],
        compare: compare(
          `queue := []string{"ada", "grace"}
queue = append(queue, "edsger")
last := queue[len(queue)-1]
queue = queue[:len(queue)-1]`,
          `let queue: Vec<str> = ["ada", "grace"]
queue.push("edsger")
let last = queue.pop() ?? ""
let line = std.text.join(["a", "b"], ", ")

test "a list" {
    assert queue.len() == 2
    assert last == "edsger"
    assert queue.contains("grace")
}`,
          { goLabel: 'list.go', bloodLabel: 'list.blood' },
        ),
        keyPoints: [
          '`Vec<T>` owns its elements; `[T]` is a borrowed slice view',
          '`pop()` returns an `Option<T>`; `??` supplies a fallback',
          '`T` must implement `Clone` to clone a `Vec<T>`',
          'An array `[T; N]` carries its length in the type and has no heap buffer',
        ],
      },
      {
        title: 'Index, get, or get_view',
        kicker: 'Reading safely',
        body: [
          '`v[i]` is the fast path and returns a view of the element. If `i` is out of bounds, the whole program traps with `bounds_check`; there is no recoverable error. That is appropriate when the index is already proven by a loop or a check.',
          'When the index comes from outside, use `v.get(i)?`, which clones the element and fails with `std.NotFound`, or `v.get_view(i)`, which returns `.None` for a missing index and borrows the element when it exists. `Map.lookup(key)` similarly returns an `Option` for a missing key, while `Map.get(key)` fails with `NotFound`.',
        ],
        code: blood(
          `test "three ways to read" {
    let seats: Vec<str> = ["ada"]

    // 1. Trap on a missing index
    // let x = seats[4]

    // 2. Clone or fail with NotFound
    assert (seats.get(4) ?? "empty") == "empty"

    // 3. Borrow or get None
    assert seats.get_view(4) is .None

    let copy = seats.get(0)? 
    assert copy == "ada"
}`,
          { label: 'reading.blood', runnable: true },
        ),
        keyPoints: [
          '`v[i]` traps with `bounds_check` and returns a view of the slot',
          '`v.get(i)?` fails with `NotFound` and returns an owned clone',
          '`v.get_view(i)` returns `Option<view T>` and never traps on a missing index',
          'Map has the same shape: `lookup` → `Option`, `get` → fails `NotFound`',
        ],
      },
      {
        title: 'Map and Set replace the usual Go idioms',
        kicker: 'Map and Set',
        body: [
          '`Map<K, V>` stores a value under a key and keeps insertion order until a removal; `shift_remove` preserves order even then. A missing key is represented honestly: `lookup` returns `Option<V>`, and `get` fails with `std.NotFound`. New maps are made with `Map.new()` and the binding usually spells out its type.',
          'Go has no set type, so developers write `map[string]struct{}`. Blood ships `Set<T>`; `insert` returns `true` only when the value was new, which makes deduplication a one-liner. Keys for maps and values in sets need `Hash + Eq`, which `@derive(Hash, Eq)` provides for your own structs.',
        ],
        code: blood(
          `namespace collections

fn tally(words: [str]) -> Map<str, u64> {
    let counts: Map<str, u64> = Map.new()
    for word in words {
        let seen = counts.lookup(word) ?? 0
        counts.insert("$word", seen + 1)
    }
    counts
}

test "count words" {
    let counts = tally(["red", "blue", "red"])
    assert counts.len() == 2
    assert counts.lookup("red") == .Some(2)
    assert counts.lookup("green") == .None

    let tags: Set<str> = Set.new()
    assert tags.insert("new")
    assert !tags.insert("new")

    let scores: Vec<u64> = [31, 4, 15]
    scores.sort()
    assert scores == [4, 15, 31]
}`,
          { runnable: true, label: 'collections.blood' },
        ),
        keyPoints: [
          '`Map.new()` starts empty; annotate the binding or the first insert fixes key and value types',
          '`lookup` returns `Option<V>`, `contains` returns `bool`, `insert` replaces any old value',
          '`Set.insert` returns `true` when the value was not already present',
          '`sort()` is ascending; `sort_by { a, b => b.cmp(a) }` chooses another order',
          'Comprehensions build a new `Vec`: `[w.len() for w in words]`',
        ],
        note: '`sort`, `sort_by` and `retain` are part of 0.0.25; the browser interpreter covers `sort` but not every collection helper, so `retain` stays outside the runnable sample.',
      },
      {
        title: 'Slices are views, not copies',
        kicker: 'Borrowing a run',
        body: [
          'The type `[T]` is a borrowed run of elements. It is what a slice is in Go, without owning the backing storage. Pass `[u64]` to a function and callers can hand it a `Vec<u64>`, a fixed `[u64; 3]`, or a subslice like `list[1..3]`.',
          'Because `[T]` does not own the elements, it cannot outlive them. The compiler ties a returned view to whichever argument it came from, and refuses to mutate the owner while a live view still needs it. The next level slows down on exactly that rule. For now, prefer `[T]` in function parameters whenever you only need to read.',
        ],
        compare: compare(
          `func Sum(xs []int) int {
	total := 0
	for _, x := range xs {
		total += x
	}
	return total
}

list := []int{1, 2, 3, 4}
fmt.Println(Sum(list), Sum(list[1:3]))`,
          `fn sum(xs: [u64]) -> u64 {
    let total: u64 = 0
    for x in xs { total += x }
    total
}

test "one function, many sources" {
    let list: Vec<u64> = [1, 2, 3, 4]
    let fixed: [u64; 3] = [10, 20, 30]
    assert sum(list) == 10
    assert sum(list[1..3]) == 5
    assert sum(fixed) == 60
    assert sum(list[2..4]) == 7
}`,
          { goLabel: 'sum.go', bloodLabel: 'sum.blood', runnable: true, note: 'One `[u64]` parameter accepts Vec, array and subslices.' },
        ),
        keyPoints: [
          'Use `[T]` for read-only parameters; use `Vec<T>` when you own or resize',
          '`list[a..b]` is half-open; `list[a..]` can be written but the browser interpreter only supports bounded slices',
          'Fixed arrays `[T; N]` carry their length in the type and coerce to `[T]`',
          'To edit through a slice, see `view_of_mut()` in the Views lesson',
        ],
      },
    ],
    checkpoint: {
      question: 'Which expression reads `v[i]` and gives you `.None` instead of trapping or failing when `i` is out of bounds?',
      options: ['`v[i]`', '`v.get(i)?`', '`v.get_view(i)`', '`v.lookup(i)`'],
      answer: 2,
      explanation:
        '`v[i]` traps with `bounds_check`; `v.get(i)?` clones the element or fails with `NotFound`; `v.get_view(i)` returns `Option<view T>` — `.Some(view)` if present, `.None` if not.',
    },
    commands: [
      { label: 'Run the collections example', command: 'blood test -k collections' },
      { label: 'Show std collection names', command: "blood map 'std.*' --sig" },
    ],
  },
];
