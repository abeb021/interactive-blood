import type { LessonSeed } from './types';
import { blood, compare, shell } from './snippets';

export const SYSTEMS_LESSONS: LessonSeed[] = [
  {
    id: 'tasks',
    order: 13,
    level: 'systems',
    concept: 'Concurrency',
    title: 'Structured concurrency: scope, fork, all & race',
    subtitle:
      'Tasks cannot outlive the block that started them. Lexical scopes, linear task handles and typed results replace loose goroutines, WaitGroups and context plumbing.',
    minutes: 12,
    objectives: [
      'Rewrite `go f()` plus a WaitGroup as `scope` with `fork` and `join`.',
      'Use `all`, `race` and `race_ok` for fixed sets of concurrent work.',
      'Swap `PoolTasks` for `Tasks.Deterministic` in tests and explain how cancellation and timeouts work.',
    ],
    diagram: 'tasks',
    scenes: [
      {
        title: 'From go f() to scope and fork',
        kicker: 'Tasks have a parent',
        body: [
          'A goroutine is fire-and-forget: the language does not tie it to the function that started it, so leaks and shutdown races become the programmer\'s job. In Blood, concurrent work is created inside a `scope`. The scope does not return until every task it started has finished, failed or been cancelled and joined.',
          '`fork { expr }` starts a task and returns a linear `Task` handle. The compiler requires every handle to be joined or cancelled, so forget a `join` and the program does not compile. `join` returns a `Result`; `join_ok` is the short form for work that cannot fail. `max_concurrency = 2` caps how many tasks in the scope run at once.',
        ],
        compare: compare(
          `var wg sync.WaitGroup
results := make([]int, 3)
for i, n := range []int{2, 3, 4} {
	wg.Add(1)
	go func(i, n int) {
		defer wg.Done()
		results[i] = n * n
	}(i, n)
}
wg.Wait()
fmt.Println(results[0] + results[1] + results[2])`,
          `fn work(n: u64) -> u64 { n * n }

test "at most two at a time" {
    provide { std.tasks.Tasks.Deterministic } {
        let total = scope(max_concurrency = 2) {
            let a = fork { work(2) }
            let b = fork { work(3) }
            let c = fork { work(4) }
            a.join_ok() + b.join_ok() + c.join_ok()
        }
        assert total == 29
    }
}`,
          { goLabel: 'squares.go', bloodLabel: 'squares.blood', output: 'ok · 1 test passed', runnable: false, note: 'No WaitGroup: the scope waits, and each fork returns a task that must be joined.' },
        ),
        keyPoints: [
          'A task cannot outlive the scope that started it',
          '`fork` returns a linear `Task`: join it or cancel it, or the compiler refuses',
          '`join` gives a `Result`; `join_ok()` unwraps work that cannot fail',
          '`scope(max_concurrency = 2)` takes an integer literal; for a runtime limit use `std.tasks.for_n_bounded`',
          '`par_map(items) { x => ... }` runs per-item work and returns results in the original order',
        ],
      },
      {
        title: 'all, race and race_ok',
        kicker: 'A fixed set of tasks',
        body: [
          'Most concurrent code has a fixed shape. `all { a, b }` runs every arm and returns a tuple of their values. If one arm fails, the others are cancelled and waited for before that failure propagates. `race { a, b }` takes the first outcome, failure included; `race_ok { a, b }` takes the first success and returns the last failure only if every arm fails.',
          'Losers are always cancelled and allowed to finish their cleanup before the block returns. That is the structured-concurrency promise: when `race` hands you a value, no losing task is still running behind your back.',
        ],
        code: blood(
          `namespace pricing

struct Offline { host: str }

fn price(host: str) -> u64 fails { Offline } {
    if host == "down" { fail Offline { host: host.clone() } }
    host.len() * 10
}

fn total(a: str, b: str) -> u64 needs { std.tasks.Tasks } fails { Offline, std.tasks.Cancelled } {
    let (x, y) = all { price(a)?, price(b)? }
    x + y
}

test "both answers" {
    provide { std.tasks.Tasks.Deterministic } {
        assert total("east", "west")? == 80
    }
}

test "one failure cancels the other arm" {
    provide { std.tasks.Tasks.Deterministic } {
        assert (total("east", "down") ?? 0) == 0
    }
}`,
          { label: 'pricing.blood', output: 'ok · 2 tests passed', runnable: false },
        ),
        keyPoints: [
          '`all { a, b }` → tuple of every value; the first failure cancels the rest and is re-raised',
          '`race { a, b }` → first outcome; a failure can win the race',
          '`race_ok { fail Miss {}, 42 }` → first success, or the last failure if all fail',
          'In every case, losing arms are cancelled and awaited before the block returns',
          'The test layer `std.tasks.Tasks.Deterministic` makes scheduling repeatable',
        ],
      },
      {
        title: 'Time limits, channels and cancellation',
        kicker: 'Replacing context',
        body: [
          'Go passes a `context.Context` through every function that might block. In Blood, cancellation comes from the scope that started the work. `with_timeout(std.time.seconds(1)) { ... }` cancels its body when time is up, waits for it to stop, and fails with `std.tasks.Timeout`. The deterministic test layer can make an hour-long sleep finish instantly.',
          'For explicit message passing, `std.sync.Channel<T>` is the channel type; combined with scopes, a blocked receive is cancelled when its scope ends. Some operations need their own limit: a task waiting in `Semaphore.acquire` or `Latch.wait` only stops if that wait has a timeout. In WebAssembly, tasks run one at a time, so a blocking channel receive in one task that waits for another task will never finish; use `try_recv` there.',
        ],
        code: blood(
          `test "the faster replica responds first" {
    provide { std.tasks.Tasks.Deterministic } {
        let source = race {
            { std.tasks.sleep(std.time.millis(40))?; "primary" },
            { std.tasks.sleep(std.time.millis(10))?; "replica" },
        }
        assert source == "replica"
    }
}

fn bounded_fetch(ids: Vec<u64>) -> Vec<u64> needs { std.tasks.Tasks } {
    provide { std.tasks.PoolTasks } {
        std.tasks.par_map(ids) { id => id * 2 }
    }
}`,
          { label: 'deadlines.blood', output: 'ok · VM test passes', runnable: false },
        ),
        keyPoints: [
          '`with_timeout(duration) { ... }` cancels and waits, then fails with `std.tasks.Timeout`',
          '`std.sync.Channel<T>` passes values between tasks; scope exit cancels blocked operations',
          '`Semaphore.acquire` and `Latch.wait` need their own time limit to unblock',
          'In WebAssembly, tasks run one after another; avoid a task waiting on another task',
          'Use `provide { std.tasks.PoolTasks }` in `main` and `Tasks.Deterministic` in tests',
        ],
      },
      {
        title: 'Same code, different task layer',
        kicker: 'Run it on the real pool',
        body: [
          'Task code declares `needs { std.tasks.Tasks }`; the layer decides what a task actually is. With `std.tasks.PoolTasks`, tasks run on a pool of operating-system threads. With `std.tasks.Tasks.Deterministic`, a seed fixes the order and tests can reproduce failures with `--replay`. The same functions run under either layer.',
          '`std.tasks.par_map` is the shortcut for mapping a function over a list in parallel while preserving input order. `std.tasks.for_n_bounded(n, limit)` does the same when the task body needs the index. For everything else, `scope` with `fork` and `join` is the primitive.',
        ],
        code: blood(
          `namespace tasks

fn work(n: u64) -> u64 { n * n }

test "at most two at a time" {
    provide { std.tasks.Tasks.Deterministic } {
        let total = scope(max_concurrency = 2) {
            let a = fork { work(2) }
            let b = fork { work(3) }
            let c = fork { work(4) }
            a.join_ok() + b.join_ok() + c.join_ok()
        }
        assert total == 29
    }
}

test "same order, whoever finishes first" {
    provide { std.tasks.Tasks.Deterministic } {
        let words: Vec<str> = ["a", "bc", "d"]
        let scores = std.tasks.par_map(words) { w => w.len() }
        assert scores == [1, 2, 1]
    }
}`,
          { label: 'tasks.blood', output: 'ok · 2 tests passed on native 0.0.25', runnable: false },
        ),
        keyPoints: [
          '`PoolTasks` uses real threads; `Tasks.Deterministic` makes scheduling reproducible',
          '`par_map` returns results in input order, not completion order',
          '`blood test --engine vm` uses the deterministic layer with a simulated clock',
          'A test taking `seed: u64` runs once per seed; `--seeds 1000` explores more schedules',
          'A leaked goroutine from Go has no Blood equivalent: every task is attached to a scope',
        ],
      },
    ],
    checkpoint: {
      question: 'Inside `let (x, y) = all { price(a)?, price(b)? }`, the call for `a` fails. What happens to the task for `b`?',
      options: [
        'It keeps running in the background and its result is discarded',
        'It is cancelled, the block waits for it to finish cleanup, and then the failure from `a` is propagated',
        'The whole process aborts immediately with no cleanup',
        'The failure is ignored and `x` receives a zero value',
      ],
      answer: 1,
      explanation:
        'An `all` block cancels and awaits its remaining arms when one arm fails, then propagates that failure. No task outlives the block. `race` differs: there the failure can win; `race_ok` keeps waiting for a success.',
    },
    commands: [
      { label: 'Run the concurrency examples', command: 'blood test -k tasks' },
      { label: 'Try more schedules in the VM', command: 'blood test --seeds 1000 --engine vm' },
      { label: 'Replay one failing schedule', command: 'blood test --replay <TOKEN> --engine vm' },
    ],
  },
  {
    id: 'derive',
    order: 14,
    level: 'systems',
    concept: 'Derives',
    title: 'Derives, JSON & HTTP services',
    subtitle:
      'Describe the shape once and let the compiler write JSON codecs, typed HTTP routes, clients, links and CLI parsers from your types.',
    minutes: 12,
    objectives: [
      'Use `@derive(std.Json)` with field attributes and explain what the generated decoder validates.',
      'Read an HTTP service with `@derive(http.Api)` and test it through an in-memory loopback.',
      'Know which derives the standard library and packages provide, and when to write your own.',
    ],
    diagram: 'derive',
    scenes: [
      {
        title: 'JSON from the shape of your type',
        kicker: '@derive(std.Json)',
        body: [
          'In Go you annotate fields with `json:"..."` tags and rely on reflection at run time. Blood runs a derive while compiling: `@derive(std.Json, Eq)` reads the struct and writes an encoder and decoder that match its fields. Nested structs, `Vec` and `Option` work without extra declarations.',
          'Field attributes tune the generated code: `@std.Json(rename: "has_rings")` changes a wire name and `@std.Json(omit_empty: true)` drops a field that is `.None`. The generated decoder validates types as it reads, so a wrong JSON type is a failure with a field path, not a silently zeroed value.',
        ],
        compare: compare(
          `type Track struct {
	Title   string \`json:"title"\`
	Seconds int    \`json:"seconds"\`
}

type Album struct {
	Name   string  \`json:"name"\`
	Tracks []Track \`json:"tracks"\`
	Year   *int    \`json:"year,omitempty"\`
}

b, err := json.Marshal(album)`,
          `@derive(std.Json, Eq)
struct Track { title: str, seconds: u64 }

@derive(std.Json, Eq)
struct Album { name: str, tracks: Vec<Track>, year: Option<u64> }

test "round trip" {
    let album = Album {
        name: "Blue",
        tracks: [Track { title: "Carey", seconds: 183 }],
        year: .Some(1971),
    }
    let text = std.json.encode(album)
    assert text == r#"{"name":"Blue","tracks":[{"title":"Carey","seconds":183}],"year":1971}"#
    assert std.json.decode<Album>(text)? == album
}`,
          { goLabel: 'album.go', bloodLabel: 'album.blood', output: 'ok · 1 test passed', runnable: false, note: 'No tags, no reflection, no `omitempty` pointer trick: `Option` and `omit_empty` say what is optional.' },
        ),
        keyPoints: [
          '`@derive(std.Json)` generates `std.json.encode(value)` and `std.json.decode<T>(text)` support',
          '`Option<T>` fields are omitted when `.None`; unknown input fields are skipped',
          'Missing fields fail unless they have a default or are `Option`',
          'Attributes: `@std.Json(rename: "...")`, `@std.Json(omit_empty: true)`',
          '`std.json.parse`/`decode` return failures with field-level messages, not partial values',
        ],
      },
      {
        title: 'Good errors for data you do not control',
        kicker: 'Decode failures and Cursor',
        body: [
          'When data comes from outside, a vague "invalid JSON" message wastes time. A decode failure carries where it happened, what type it expected and what it found. Calling `bad.format_in(text)` turns that into a message naming the field and showing the offending snippet.',
          'For documents whose shape you do not control, or when you need only two values from a huge payload, `std.json.Cursor` walks the text in place without building a tree. Each step returns a failure if the field is missing or has the wrong type, so `?` chains read naturally. `std.json.Value` holds an arbitrary document when you need to keep it.',
        ],
        code: blood(
          `@derive(std.Json)
struct Track { title: str, seconds: u64 }

fn explain(text: str) -> str {
    try {
        let t = std.json.decode<Track>(text)?
        "ok: \${t.title}"
    } catch {
        bad => bad.format_in(text)
    }
}

test "the message points at the problem" {
    assert explain(r#"{"title":"Carey","seconds":183}"#) == "ok: Carey"
    let message = explain(r#"{"title":"Carey","seconds":"long"}"#)
    assert message.contains("seconds")
}

fn first_repo(text: str) -> str fails { std.json.Bad } {
    let doc = std.json.Cursor.new(text)
    let repo = doc.field("items")?.index(0)?
    let stars = repo.field("stars")?.as_u64()?
    "\${repo.field("name")?.as_str()?} has $stars"
}`,
          { label: 'json_errors.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          'Decode failures know what they expected, what they found, and where',
          '`format_in(source)` produces a human-readable message pointing at the field',
          '`std.json.Cursor` reads a large or unknown document without building a tree',
          '`std.json.format_pretty(compact)` pretty-prints compact JSON in two-space indents',
          'Other formats have packages too: CBOR, MessagePack, TOML, YAML, CSV, Protobuf, Parquet',
        ],
      },
      {
        title: 'HTTP is a service with routes',
        kicker: '@derive(http.Api)',
        body: [
          'An HTTP API in Blood is a service whose operations carry route attributes. `@derive(http.Api)` writes four things: a layer that turns requests into service calls, a typed URL builder, a typed client, and request validation from the function signatures. Path parameters and query values are decoded before your code runs, so `/books/seven` gets a 404 without calling `book`.',
          'Tests call the whole stack in memory: provide the API layer and `http.Call.Loopback`, then make a request with `http.call(.Get, "/books/7")`. The same service can be served for real by providing `std.sys.Host` and the app layer and calling `http.serve(8080)`. The `http` package is a dependency in `package.blood`; browser examples here are read-only because they need that package.',
        ],
        code: blood(
          `namespace shelf

@derive(std.Json, Eq)
pub struct Book { id: u64, title: str }

@derive(http.Api)
pub service Shelf {
    @http.get(path: "/books/{id}")
    fn book(id: u64) -> Book

    @http.get(path: "/health")
    fn health() -> str
}

layer Shelf.Fixed: Shelf {
    fn book(id: u64) -> Book { Book { id, title: "Volume $id" } }
    fn health() -> str { "ok" }
}

test "call it like a browser would" {
    provide { Shelf.Fixed, Shelf.Http.App, http.Call.Loopback } {
        assert http.call(.Get, "/health").status == 200
        assert http.call(.Get, "/books/7").status == 200
        let client = Shelf.Http.Client { base: "http://local" }
        assert client.book(7)? == Book { id: 7, title: "Volume 7" }
        assert http.call(.Get, "/books/seven").status == 404
        assert http.call(.Get, "/nowhere").status == 404
    }
}

test "links are typed" {
    let url = Shelf.Http.Url {}
    assert url.book(7) == "/books/7"
}`,
          {
            label: 'shelf.blood',
            output: 'ok · 2 tests passed (with the http package)',
            runnable: false,
          },
        ),
        note: '`package.blood` for the example declares `Dep { name: "http", source: .Blood, caps: [...] }` and matching grants. Blood\'s TLS and cryptography are pre-alpha and unaudited; do not expose this to the public internet yet.',
        keyPoints: [
          '`@derive(http.Api)` on a `service` generates `Service.Http.App`, `.Client`, `.Url` and route validation',
          '`@http.get(path: "/books/{id}")` binds path parameters to typed function parameters',
          '`http.call(.Get, "/path")` with `http.Call.Loopback` tests the full request path without a socket',
          'Serve for real with `provide { std.sys.Host, Shelf.Fixed, Shelf.Http.App }` and `http.serve(8080)`',
          'A request that cannot be parsed as the declared parameter type returns 404 before running service code',
        ],
      },
      {
        title: 'CLI parsers, column stores and more',
        kicker: 'More derives',
        body: [
          'The same pattern covers command-line programs. Describe options as a struct, annotate fields for short flags and help text, and `@derive(cli.Command)` writes the parser. Doc comments on fields become `--help` text. `cli.parse<Greet>(["-n", "2", "--loud"])` parses an argument array in tests; `cli.run<Greet> { g => ... }` reads real arguments in `main`.',
          'Other common derives include `std.SoA` (store struct fields in separate column lists), `std.Draw` (random values for property tests), `std.BitFlags` (bit masks), `sql.Row`/`sql.Table` (database rows), `sql.Patch`, `abi.C`, `std.Name`/`std.FromName` and `std.Show`/`Default`. A derive is just a Blood function that reads a type and returns code, so a package can ship its own.',
        ],
        code: blood(
          `/// Greets someone, politely.
@derive(Copy, cli.Command)
struct Greet {
    /// How many times to say it
    @cli.Command(short: "n")
    times: u64 = 1
    /// Say it loudly
    @cli.Command(short: "l")
    loud: bool = false
}

fn lines(g: Greet) -> str {
    let word = if g.loud { "HELLO" } else { "hello" }
    let out = ""
    for _ in 0..g.times { out.push("$word\\n") }
    out
}

test "options from arguments" {
    assert lines(cli.parse<Greet>([])?) == "hello\\n"
    assert lines(cli.parse<Greet>(["-n", "2", "--loud"])?) == "HELLO\\nHELLO\\n"
}

test "a bad number is refused" {
    assert (try cli.parse<Greet>(["--times", "lots"])) is .Err(_)
}`,
          { label: 'greet_cli.blood', output: 'ok · 2 tests passed (with the cli package)', runnable: false },
        ),
        keyPoints: [
          '`@derive(cli.Command)` turns a struct into options, help text and validation',
          'Field doc comments become `--help` descriptions; `@cli.Command(short: "n")` adds a short flag',
          '`std.SoA` stores each field in its own column while you push whole structs',
          '`sql.Row`, `sql.Table`, `sql.Patch`, `std.BitFlags`, `std.Draw` cover databases, flags and random test data',
          'Write your own derive as an ordinary Blood function when the shape is project-specific',
        ],
      },
    ],
    checkpoint: {
      question: 'What does `@derive(std.Json)` give your type?',
      options: [
        'A struct tag that a runtime reflection library reads when encoding',
        'Generated encode/decode code that validates input types and reports field-level failures',
        'Only pretty-printing; you still write the encoder by hand',
        'A network client for any URL that returns this type',
      ],
      answer: 1,
      explanation:
        'The derive runs at compile time and writes the encoder and decoder from the type\'s fields. Decoding checks types and required fields while reading, and a failure names the field and expected type instead of zero-filling it. HTTP clients and servers come from `@derive(http.Api)` on a service.',
    },
    commands: [
      { label: 'Run JSON examples', command: 'blood test -k json' },
      { label: 'Inspect generated code for a type', command: 'blood show --expanded Album' },
      { label: 'Show package docs', command: 'blood map pkg/http' },
    ],
  },
  {
    id: 'prove',
    order: 15,
    level: 'systems',
    concept: 'Verification',
    title: 'Tests, property tests & model checking',
    subtitle:
      'Tests live beside code, property tests hunt for counterexamples and shrink them, and a model checker can visit every reachable state of a finite design.',
    minutes: 12,
    objectives: [
      'Write inline tests and pick the right `blood test` filter.',
      'Turn a rule into a property test with `std.Tape` and read a shrunk counterexample.',
      'Describe the four functions of a `verify.Model` and what each verdict does and does not prove.',
    ],
    diagram: 'prove',
    labId: 'model',
    scenes: [
      {
        title: 'Tests are part of the language',
        kicker: 'test, assert, blood test',
        body: [
          'A test is a top-level item: `test "a sentence that names the behavior" { ... }`. It needs no separate file, no `Test` prefix and no assertion library; `assert` checks a boolean, and a failed comparison prints both sides. Tests can use `?` freely: if a call fails, the test fails with that failure.',
          '`blood test` runs the tests whose results could have changed, because it tracks which definitions each test reaches. Filter with `-k`, stop at the first failure with `-x`, list with `--list`, re-run with `--failed`, and loop with `--seeds` or `--fuzz`. `provide` gives a test deterministic services without extra libraries.',
        ],
        compare: compare(
          `// slug_test.go
func TestSlug(t *testing.T) {
	got := Slug("Hello World")
	if got != "Hello-World" {
		t.Fatalf("got %q", got)
	}
}`,
          `fn slug(title: str) -> str {
    title.trim().replace(" ", "-")
}

test "a slug has no spaces" {
    assert slug("Hello World") == "Hello-World"
    assert slug("  Blood ") == "Blood"
}

test "a table of cases" {
    let cases: Vec<(str, str)> = [
        ("go lang", "go-lang"),
        (" already-slugged ", "already-slugged"),
    ]
    for c in cases {
        assert slug(c.0) == c.1
    }
}`,
          { goLabel: 'slug_test.go', bloodLabel: 'slug.blood', runnable: true, note: 'No `_test.go` file and no testing package: tests sit under the code they check.' },
        ),
        keyPoints: [
          '`test "name" { assert ... }` is an item; release builds leave tests out',
          '`blood test` skips tests whose dependencies have not changed',
          'Filters: `-k TEXT`, `--failed`, `-x`, `--list`; searches: `--seeds N`, `--fuzz 30s`, `--replay TOKEN`',
          '`?` inside a test fails the test with that failure, no `fails` row needed',
          'Sibling files ending in `_tests.blood` keep large test suites out of the main file',
        ],
      },
      {
        title: 'Property tests search for the input you forgot',
        kicker: 'std.Tape',
        body: [
          'An example test checks cases you thought of. A property test states a rule and lets the computer generate the inputs. Add `(seed: u64, mut random: std.Tape)` to a test, draw lengths and values from `random`, and assert the rule. Blood tries several seeds; when one fails, it shrinks the input to a small counterexample and prints a `--replay` command.',
          'For example, `page_count(rows) = rows / 25` looks right until `rows = 1`: one row needs a page and gets zero. The property `page_count(rows) * 25 >= rows` finds that immediately and shrinks the failing input to 1. For your own enums and structs, add `@derive(std.Draw)` so `random.draw<Action>()` can generate whole actions.',
        ],
        code: blood(
          `namespace propsrun

fn reversed(xs: [u64]) -> Vec<u64> {
    let out: Vec<u64> = []
    for i in 0..xs.len() { out.push(xs[xs.len() - 1 - i]) }
    out
}

test "reversing twice changes nothing" (seed: u64, mut random: std.Tape) {
    let xs: Vec<u64> = []
    for _ in 0..random.pick(20) { xs.push(random.pick(1000)) }
    assert reversed(reversed(xs)) == xs
}

fn page_count(rows: u64) -> u64 { (rows + 24) / 25 }

test "all rows fit on the pages" (seed: u64, mut random: std.Tape) {
    let rows = random.pick(1000)
    assert page_count(rows) * 25 >= rows
}`,
          { label: 'properties.blood', runnable: true },
        ),
        keyPoints: [
          '`test "rule" (seed: u64, mut random: std.Tape)` turns a test into a property test',
          '`random.pick(n)` chooses a number; `random.draw<T>()` needs `@derive(std.Draw)` for your types',
          'On failure Blood shrinks to a small input and prints `blood test --replay \'TOKEN\' --engine vm`',
          'The browser interpreter tries about 48 property trials; `blood test --seeds 1000 --fuzz 30s` searches longer',
          'Useful shapes: there-and-back, fast-equals-simple, nothing-lost, never-crashes, invariant-after-actions',
        ],
        note: 'Change `page_count` to `rows / 25` and the second property fails with a concrete row count. On the real toolchain the failure is shrunk to 1.',
      },
      {
        title: 'Model checking visits every reachable state',
        kicker: 'verify.Model',
        body: [
          'Property tests sample. A model checker is exhaustive within a finite model: it starts from `init`, asks `actions` what can happen in each state, follows `step` to the next state, and calls `check` to flag bad states. The airlock below has two doors that are `Shut`, `Cleared` or `Open`. With `interlock: true`, both doors can never be open together. Without it, the checker finds the path every time.',
          'A verdict is not a boolean. `Proved` means every reachable state was visited and none is bad. `Bounded` means the search hit a limit (not a proof), `Sampled` means random trials passed (evidence), `Violated` comes with a path to a bad state, and `Unknown` says it could not decide. A proof is about the model; `conform` checks that the implementation replays the model step by step.',
        ],
        code: blood(
          `namespace airlock

@derive(Copy, Eq, Ord, Hash)
enum Door { Shut, Cleared, Open }

@derive(Copy, Eq, Ord, Hash)
struct State { inner: Door, outer: Door }

@derive(Copy, Eq, Ord, Hash)
enum Action { Inner, Outer }

@derive(Copy)
struct Airlock { interlock: bool }

fn advance(door: Door, other: Door, interlock: bool) -> Option<Door> {
    match door {
        .Shut => if other == .Open { .None } else { .Some(.Cleared) }
        .Cleared => if interlock && other == .Open { .None } else { .Some(.Open) }
        .Open => .Some(.Shut)
    }
}

impl verify.Named<Action> for Airlock {
    fn action_name(_m: Self, a: Action) -> str { if a == .Inner { "inner" } else { "outer" } }
}

impl verify.Model<State, Action> for Airlock {
    fn init(_m: Self, mut out: Vec<State>) {
        out.push(State { inner: .Shut, outer: .Shut })
    }

    fn actions(m: Self, s: State, mut out: Vec<Action>) {
        for a in [Action.Inner, .Outer] {
            if verify.Model.step(m, s, a) is .Some(_) { out.push(a) }
        }
    }

    fn step(m: Self, s: State, a: Action) -> Option<State> {
        match a {
            .Inner => .Some(State { inner: advance(s.inner, s.outer, m.interlock)?, outer: s.outer })
            .Outer => .Some(State { inner: s.inner, outer: advance(s.outer, s.inner, m.interlock)? })
        }
    }

    fn check(_m: Self, s: State, mut broken: Vec<verify.FailureId>) {
        if s.inner == .Open && s.outer == .Open {
            broken.push(verify.FailureId.invariant("airlock", .Custom("both open")))
        }
    }
}

test "with the interlock, both doors are never open" {
    let model = verify.spec<Airlock, State, Action>(Airlock { interlock: true })
    assert model.try_explore(.{ name: "airlock" }).verdict is .Proved { .. }
}

test "without it, the checker finds the way in" {
    let model = verify.spec<Airlock, State, Action>(Airlock { interlock: false })
    assert model.try_explore(.{ name: "airlock" }).verdict is .Violated { .. }
}`,
          {
            label: 'airlock.blood',
            output: 'ok · interlock ON → Proved; interlock OFF → Violated',
            runnable: false,
          },
        ),
        note: 'The `verify` package is a dependency in `package.blood` for this example. Open the Model Lab to explore a small state graph yourself.',
        keyPoints: [
          '`verify.Model` has four functions: `init`, `actions`, `step`, `check`',
          '`try_explore(...).verdict` is `Proved`, `Bounded`, `Sampled`, `Violated` or `Unknown`',
          'A `Violated` result includes a path from an initial state to a bad state',
          '`conform` closes the gap between the model and the real implementation',
          '`verify` also covers liveness, linearizability, simulation and mutation checks',
        ],
      },
      {
        title: 'A verification ladder you can adopt Monday',
        kicker: 'Habits that transfer from Go',
        body: [
          'Start with the examples you already write as table-driven Go tests: in Blood, put the cases in a `Vec` and loop inside a `test`. For each module that touches the outside world, add a `provide` block with `MemFs`, `Clock.Fixed` or `Stdio.Capture` so tests stay fast and deterministic.',
          'Next, pick one invariant per data structure or parser and express it as a property test with `std.Tape`. Finally, for any small protocol or state machine — locks, retries, checkout steps, feature gates — write a `verify.Model`. You do not need a proof for everything; the ladder lets you spend effort where a missed state would actually hurt.',
        ],
        code: shell(
          `blood test                       # tests affected by recent edits
blood test -k parser             # names containing "parser"
blood test --failed              # only what failed last time
blood test -x                    # stop at the first failure
blood test --seeds 1000          # more property-test seeds
blood test --fuzz 30s            # search properties for 30 seconds
blood test --engine vm           # deterministic tasks + simulated clock
blood test --replay 'TOKEN' --engine vm`,
          'verification loop',
        ),
        keyPoints: [
          'Example test → property test → model check, in that order',
          'Use `provide` layers instead of mocks, sleeps and temporary directories',
          'Prefer a small exhaustive model over a large sampled one when the state space is finite',
          'Remember what a verdict means: `Proved` is about the model, `Sampled` is evidence, `Bounded` is not a proof',
        ],
      },
    ],
    checkpoint: {
      question: 'What is the difference between a property test using `std.Tape` and a `verify.Model` check?',
      options: [
        'They are the same thing; `verify` is only a different syntax for `std.Tape`',
        'A property test samples generated inputs and reports a failing example; a model check explores all reachable states of a finite model and can prove an invariant or return a counterexample path',
        'A property test proves the program correct; a model checker only benchmarks it',
        'A model check runs only in the browser; property tests run only on native targets',
      ],
      answer: 1,
      explanation:
        'Property tests search a sample of inputs from `std.Tape` (with more seeds or fuzzing time for confidence). A model checker explores every state reachable from `init` through `actions` and `step`; if none violates `check` and the search completes, it returns `Proved` for that model — not automatically for the whole program.',
    },
    commands: [
      { label: 'Run all tests', command: 'blood test' },
      { label: 'Search more property-test seeds', command: 'blood test --seeds 1000' },
      { label: 'Use deterministic tasks and clock', command: 'blood test --engine vm' },
      { label: 'Replay one failing case', command: 'blood test --replay <TOKEN> --engine vm' },
    ],
  },
  {
    id: 'systems',
    order: 16,
    level: 'systems',
    concept: 'Systems',
    title: 'Bytes, C ABI, Wasm & the capstone',
    subtitle:
      'Where Blood drops close to the metal: explicit bytes, gated unsafe, C calls as services, and one toolchain that targets native and WebAssembly.',
    minutes: 12,
    objectives: [
      'Handle binary data with `[u8]` slices, `Bytes` buffers and `str` conversions.',
      'Declare a C function as an `extern service`, export a Blood function, and explain the manifest and safety rules.',
      'Start the capstone: a Go-style log analyzer ported to Blood with tests, properties and a WebAssembly build.',
    ],
    diagram: 'systems',
    scenes: [
      {
        title: 'Bytes and text, side by side',
        kicker: 'Bytes',
        body: [
          '`str` is always valid UTF-8; `[u8]` is a borrowed run of bytes, and `Vec<u8>` owns one. Go converts between `string` and `[]byte` with copies or compiler tricks; Blood makes the move explicit. `std.text.into_bytes(move word)` consumes a string and, on native builds, can reuse its storage. Going back is fallible: `bytes.to_str()?` checks UTF-8.',
          'For building binary data, `std.bytes.Bytes.with_capacity(64)` gives a reusable buffer. `clear()` empties it without freeing the allocation, so a loop that formats many lines asks the allocator once. Reading and writing through raw pointers is not needed for any of this.',
        ],
        compare: compare(
          `word := "naïve"
raw := []byte(word)
fmt.Println(len(raw)) // 6

for _, b := range raw {
	fmt.Printf("%02x ", b)
}`,
          `test "keep the UTF-8 bytes" {
    let word = "naïve"
    let bytes = std.text.into_bytes(move word)
    assert bytes.len() == 6
    assert bytes.to_str()? == "naïve"
}

fn widest(rows: [[u64; 3]]) -> u64 {
    let line = std.bytes.Bytes.with_capacity(64)
    let best: u64 = 0
    for row in rows {
        line.clear()
        for n in row { line.push_u64(n); line.push_byte(' ') }
        best = std.num.max(best, line.len())
    }
    best
}`,
          { goLabel: 'bytes.go', bloodLabel: 'bytes.blood', output: 'ok · tests pass', runnable: false, note: 'Reusing one `Bytes` buffer avoids allocating once per row.' },
        ),
        keyPoints: [
          '`str` is UTF-8 text; `[u8]` is a byte slice; `Vec<u8>` owns a byte buffer',
          '`std.text.into_bytes(move text)` consumes the string and may reuse its storage',
          '`bytes.to_str()` is fallible because not every byte sequence is UTF-8',
          '`std.bytes.Bytes.with_capacity(n)` + `.clear()` reuses one buffer across iterations',
          'Short strings (≤ 23 bytes) live inline inside the 24-byte `str`; `@budget(max_heap_allocs: 0)` can prove a helper does not allocate',
        ],
      },
      {
        title: 'C is a service; exports are attributes',
        kicker: 'FFI',
        body: [
          'Calling C is never hidden. Declare an `extern service` with the C symbol names, and any function that calls it lists that service in `needs`. The package manifest must declare the symbols and link libraries; a downloaded dependency cannot call C unless its consumer sets `allow_ffi: true`. A slice passes to C as a pointer and length.',
          'Going the other way, `@export("name")` makes a Blood function visible to C or JavaScript. Exported functions take concrete types and cannot have a `fails` row, so they handle failures inside and return a status code. `@repr(C)` fixes a struct\'s layout like C\'s, and `@derive(abi.C)` prints its C declaration so the two sides cannot drift.',
        ],
        code: blood(
          `extern service Zlib {
    fn crc32(start: u64, data: [u8]) -> u64 = "crc32";
}

fn checksum(data: [u8]) -> u64 needs { Zlib } {
    Zlib.crc32(0, data)
}

@export("add_scores")
pub fn add_scores(scores: [u32]) -> u64 {
    let total: u64 = 0
    for s in scores { total += s.to_u64() }
    total
}

@repr(C)
@derive(abi.C, Copy)
pub struct Vertex {
    position: simd<f32, 4>
    color: u32
}`,
          { label: 'ffi.blood', output: 'compiled with links: ["z"]', runnable: false },
        ),
        keyPoints: [
          '`extern service Name { fn c_name(args) -> Ret = "symbol"; }` declares C functions',
          'Calling code lists the extern service in `needs`; the manifest lists symbols and libraries',
          '`@export("name")` exposes a concrete Blood function; it cannot declare `fails`',
          '`@repr(C)` fixes layout; `@derive(abi.C)` generates the matching C declaration',
          'Pointer types: `std.ffi.Ptr<T>`, `std.ffi.MutPtr<T>`, `std.ffi.CStr` (`c"text"`), `std.ffi.CSize`',
          'Dereferencing a raw pointer requires `std.Unsafe`, available only to a local package that declares `ffi`',
        ],
        note: 'From Go you may know cgo, where calls hide behind a C pseudo-package. Blood keeps the declaration, the `needs` entry and the manifest link visible in three places so a native call cannot appear by accident.',
      },
      {
        title: 'One compiler, native and WebAssembly',
        kicker: 'Targets and artifacts',
        body: [
          'Go cross-compiles with `GOOS` and `GOARCH`. Blood uses `--target` with short names such as `linux-x64`, `macos-arm64`, `windows-x64` or `wasm32-unknown-unknown`, plus `wasm32-wasip1` for WASI runtimes. Native builds produce executables; `--emit cdylib`, `--emit staticlib` and `--emit-header` produce libraries and headers for other languages.',
          'For the browser, export functions with `@export` and build a cdylib named `.wasm`. JavaScript allocates through `blood_alloc`, passes slices as `(pointer, length)`, reads the result, and frees with `blood_free`. The `u64`/`i64` boundary uses `BigInt`. WebAssembly builds need `wasm-ld`; set `BLOOD_WASM_LD` if it is not on `PATH`.',
        ],
        code: shell(
          `# Native release build
blood build --release -o logscan

# WebAssembly for a browser worker
blood build logscan --target wasm32-unknown-unknown --emit cdylib --opt s -o logscan.wasm

# Build for a WASI runtime instead
blood build logscan --target wasm32-wasip1 -o logscan.wasi.wasm`,
          'terminal',
        ),
        keyPoints: [
          'Targets: `linux-x64`, `linux-arm64`, `macos-arm64`, `windows-x64`, `wasm32-unknown-unknown`, `wasm32-wasip1` and more',
          '`--emit cdylib|staticlib|exe|ir` plus `--emit-header` covers C callers and libraries',
          '`@export("name")` is required for a cdylib or WebAssembly entry; `--opt s` minimizes size',
          'WebAssembly builds need `wasm-ld`; `blood_alloc`/`blood_free` manage buffers from JavaScript',
          '`blood build --target wasm32-wasip1` gives WASI stdin/stdout but not the rest of the OS',
        ],
        note: 'Blood\'s published WebAssembly benchmark modules are small, but Blood is pre-alpha: std.crypto and pkg/tls are unaudited and the language still changes between releases.',
      },
      {
        title: 'Capstone: port a Go log analyzer to Blood',
        kicker: 'Build it',
        body: [
          'Your capstone is a small command-line tool in the spirit of Go\'s log-processing one-liners. It reads access-log lines from stdin or a file, splits each line into `level`, `path` and optional `ms`, counts requests by level and path, prints a summary and returns a `u8` exit code. Build it in four passes: pure parsing with tests, `MemFs`/`Stdio.Capture` integration tests, a property test, then a WebAssembly build if you want a browser demo.',
          'The runnable snippet is the parsing core, and it works in the browser interpreter too. From here, add a `main` that reads stdin, a `Map<str, u64>` tally, `@derive(cli.Command)` for flags such as `--top`, and a `verify.Model` for a retry or rate-limit rule if you add one. The official sources linked below are the next stops after this book.',
        ],
        code: blood(
          `namespace logparse

struct Entry { level: str, path: str, ms: u64 = 0 }

fn parse(line: str) -> Entry {
    let parts = line.split(" ")
    let level = if parts.len() > 0 { parts[0] } else { "INFO" }
    let path = if parts.len() > 1 { parts[1] } else { "/" }
    let ms = if parts.len() > 2 { std.num.parse_u64(parts[2]) ?? 0 } else { 0 }
    Entry { level: "\${level}", path: "\${path}", ms }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    let e = parse("WARN /api/orders 42")
    let lvl = e.level
    let path = e.path
    let ms = e.ms
    std.sys.Stdio.write_out("level=$lvl path=$path ms=$ms\\n")?
}

test "parses a line" {
    let e = parse("WARN /api/orders 42")
    assert e.level == "WARN"
    assert e.path == "/api/orders"
    assert e.ms == 42
    assert parse("INFO /health").ms == 0
}`,
          { runnable: true, label: 'logparse.blood' },
        ),
        keyPoints: [
          'Start with a pure `parse` function and tests; add effects at the edges',
          'Use `Map<str, u64>` for counts and `Vec` + `sort_by` for a top-N report',
          'Test `main`-adjacent code with `MemFs`, `Stdio.Capture` and `Clock.Fixed`',
          'Finish with a property test such as "parse never traps on arbitrary lines" and a clean `--release` build',
        ],
        note: 'Next stops: The Blood Book (blood-lang-book.netlify.app) for package-level guides, Hemomancy (hemomancy.com) for graded exercises, the official guide in anomalyco/blood, and this repo\'s README for adding lessons and labs.',
      },
    ],
    checkpoint: {
      question: 'Why can an `@export` function not declare `fails { ... }`?',
      options: [
        'Because exported functions are always pure and cannot call other functions',
        'Because C and JavaScript callers have no Blood failure channel; the function must handle failures and return a status code or sentinel instead',
        'Because exported functions may only return `u8`',
        'Because failures are only allowed inside tests',
      ],
      answer: 1,
      explanation:
        'The export boundary is a plain ABI. A C or JavaScript caller cannot receive a typed Blood failure, so exported functions take concrete types, handle their failures internally, and report status through their return value. `@export` also requires concrete types and the manifest must list the exported symbol.',
    },
    commands: [
      { label: 'Run capstone parsing tests', command: 'blood test -k logparse' },
      { label: 'Run the program on a log file', command: 'blood run -- access.log' },
      { label: 'Build an optimized native binary', command: 'blood build --release -o logscan' },
      { label: 'Build a browser WebAssembly module', command: 'blood build logscan --target wasm32-unknown-unknown --emit cdylib -o logscan.wasm' },
    ],
  },
];
