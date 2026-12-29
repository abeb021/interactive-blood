import type { LessonSeed } from './types';

export const SYSTEMS_LESSONS: LessonSeed[] = [
  {
    "id": "tasks",
    "order": 13,
    "level": "systems",
    "concept": "Concurrency",
    "title": "Structured concurrency: scope, fork, all & race",
    "subtitle": "Scopes, forks, race and cancellation.",
    "minutes": 12,
    "commands": [
      {
        "label": "Run the concurrency examples",
        "command": "blood test -k tasks"
      },
      {
        "label": "Try more schedules in the VM",
        "command": "blood test --seeds 1000 --engine vm"
      },
      {
        "label": "Replay one failing schedule",
        "command": "blood test --replay <TOKEN> --engine vm"
      }
    ],
    "scenes": [
      {
        "title": "From go f() to scope and fork",
        "transcript": "A goroutine is fire-and-forget. Blood tasks live inside a `scope`, which does not return until every task finishes, fails or is cancelled. `fork` starts one and gives you a linear `Task` handle. `join` or cancel it; the compiler will not let you forget. `max_concurrency` caps how many run at once.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "squares.go",
            "source": "var wg sync.WaitGroup\nresults := make([]int, 3)\nfor i, n := range []int{2, 3, 4} {\n\twg.Add(1)\n\tgo func(i, n int) {\n\t\tdefer wg.Done()\n\t\tresults[i] = n * n\n\t}(i, n)\n}\nwg.Wait()\nfmt.Println(results[0] + results[1] + results[2])"
          },
          "blood": {
            "lang": "blood",
            "label": "squares.blood",
            "source": "fn work(n: u64) -> u64 { n * n }\n\ntest \"at most two at a time\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        let total = scope(max_concurrency = 2) {\n            let a = fork { work(2) }\n            let b = fork { work(3) }\n            let c = fork { work(4) }\n            a.join_ok() + b.join_ok() + c.join_ok()\n        }\n        assert total == 29\n    }\n}",
            "runnable": false,
            "output": "ok · 1 test passed"
          },
          "note": "No WaitGroup: the scope waits, and each fork returns a task that must be joined."
        }
      },
      {
        "title": "all, race and race_ok",
        "transcript": "For a fixed set of tasks, use `all`, `race` or `race_ok`. `all { a, b }` returns both values; if one fails, the other is cancelled and awaited. `race` takes the first outcome. `race_ok` waits for a success, or returns the last failure if all fail.",
        "code": {
          "lang": "blood",
          "label": "pricing.blood",
          "source": "namespace pricing\n\nstruct Offline { host: str }\n\nfn price(host: str) -> u64 fails { Offline } {\n    if host == \"down\" { fail Offline { host: host.clone() } }\n    host.len() * 10\n}\n\nfn total(a: str, b: str) -> u64 needs { std.tasks.Tasks } fails { Offline, std.tasks.Cancelled } {\n    let (x, y) = all { price(a)?, price(b)? }\n    x + y\n}\n\ntest \"both answers\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        assert total(\"east\", \"west\")? == 80\n    }\n}\n\ntest \"one failure cancels the other arm\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        assert (total(\"east\", \"down\") ?? 0) == 0\n    }\n}",
          "output": "ok · 2 tests passed"
        }
      },
      {
        "title": "Time limits, channels and cancellation",
        "transcript": "Cancellation comes from the scope that started the work, not a context passed through every function. `with_timeout` cancels and waits, then fails with `std.tasks.Timeout`. `Channel` passes values between tasks; a blocked receive ends when its scope ends. `Semaphore` and `Latch` waits need their own limit.",
        "code": {
          "lang": "blood",
          "label": "deadlines.blood",
          "source": "test \"the faster replica responds first\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        let source = race {\n            { std.tasks.sleep(std.time.millis(40))?; \"primary\" },\n            { std.tasks.sleep(std.time.millis(10))?; \"replica\" },\n        }\n        assert source == \"replica\"\n    }\n}\n\nfn bounded_fetch(ids: Vec<u64>) -> Vec<u64> needs { std.tasks.Tasks } {\n    provide { std.tasks.PoolTasks } {\n        std.tasks.par_map(ids) { id => id * 2 }\n    }\n}",
          "output": "ok · VM test passes"
        }
      },
      {
        "title": "Same code, different task layer",
        "transcript": "Your code asks for `std.tasks.Tasks`; the layer decides what a task is. `PoolTasks` uses real threads. `Tasks.Deterministic` fixes scheduling so failures replay with `--engine vm`. `par_map` maps items in parallel and returns results in input order. `scope` with `fork` remains the primitive.",
        "code": {
          "lang": "blood",
          "label": "tasks.blood",
          "source": "namespace tasks\n\nfn work(n: u64) -> u64 { n * n }\n\ntest \"at most two at a time\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        let total = scope(max_concurrency = 2) {\n            let a = fork { work(2) }\n            let b = fork { work(3) }\n            let c = fork { work(4) }\n            a.join_ok() + b.join_ok() + c.join_ok()\n        }\n        assert total == 29\n    }\n}\n\ntest \"same order, whoever finishes first\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        let words: Vec<str> = [\"a\", \"bc\", \"d\"]\n        let scores = std.tasks.par_map(words) { w => w.len() }\n        assert scores == [1, 2, 1]\n    }\n}",
          "output": "ok · 2 tests passed on native 0.0.25"
        }
      }
    ],
    "checkpoint": {
      "question": "Inside `let (x, y) = all { price(a)?, price(b)? }`, the call for `a` fails. What happens to the task for `b`?",
      "options": [
        "It keeps running in the background and its result is discarded",
        "It is cancelled, the block waits for it to finish cleanup, and then the failure from `a` is propagated",
        "The whole process aborts immediately with no cleanup",
        "The failure is ignored and `x` receives a zero value"
      ],
      "answer": 1,
      "explanation": "An `all` block cancels and awaits its remaining arms when one arm fails, then propagates that failure. No task outlives the block. `race` differs: there the failure can win; `race_ok` keeps waiting for a success."
    }
  },
  {
    "id": "derive",
    "order": 14,
    "level": "systems",
    "concept": "Derives",
    "title": "Derives, JSON & HTTP services",
    "subtitle": "Let the compiler write JSON, HTTP and CLI code.",
    "minutes": 12,
    "commands": [
      {
        "label": "Run JSON examples",
        "command": "blood test -k json"
      },
      {
        "label": "Inspect generated code for a type",
        "command": "blood show --expanded Album"
      },
      {
        "label": "Show package docs",
        "command": "blood map pkg/http"
      }
    ],
    "scenes": [
      {
        "title": "JSON from the shape of your type",
        "transcript": "Go leans on json tags and reflection. Blood runs a derive at compile time: `@derive(std.Json, Eq)` reads the `Album` struct and writes the codecs. Nested tracks and `Option` fields just work. `decode` validates types and points at the field that is wrong.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "album.go",
            "source": "type Track struct {\n\tTitle   string `json:\"title\"`\n\tSeconds int    `json:\"seconds\"`\n}\n\ntype Album struct {\n\tName   string  `json:\"name\"`\n\tTracks []Track `json:\"tracks\"`\n\tYear   *int    `json:\"year,omitempty\"`\n}\n\nb, err := json.Marshal(album)"
          },
          "blood": {
            "lang": "blood",
            "label": "album.blood",
            "source": "@derive(std.Json, Eq)\nstruct Track { title: str, seconds: u64 }\n\n@derive(std.Json, Eq)\nstruct Album { name: str, tracks: Vec<Track>, year: Option<u64> }\n\ntest \"round trip\" {\n    let album = Album {\n        name: \"Blue\",\n        tracks: [Track { title: \"Carey\", seconds: 183 }],\n        year: .Some(1971),\n    }\n    let text = std.json.encode(album)\n    assert text == r#\"{\"name\":\"Blue\",\"tracks\":[{\"title\":\"Carey\",\"seconds\":183}],\"year\":1971}\"#\n    assert std.json.decode<Album>(text)? == album\n}",
            "runnable": false,
            "output": "ok · 1 test passed"
          },
          "note": "No tags, no reflection, no `omitempty` pointer trick: `Option` and `omit_empty` say what is optional."
        }
      },
      {
        "title": "Good errors for data you do not control",
        "transcript": "Data from outside deserves a useful error. A JSON failure knows what it expected, what it found and where; `format_in(text)` points straight at the field. This `Track` decoder explains a bad field. For a huge or unknown document, `std.json.Cursor` walks the text without building a tree.",
        "code": {
          "lang": "blood",
          "label": "json_errors.blood",
          "source": "@derive(std.Json)\nstruct Track { title: str, seconds: u64 }\n\nfn explain(text: str) -> str {\n    try {\n        let t = std.json.decode<Track>(text)?\n        \"ok: ${t.title}\"\n    } catch {\n        bad => bad.format_in(text)\n    }\n}\n\ntest \"the message points at the problem\" {\n    assert explain(r#\"{\"title\":\"Carey\",\"seconds\":183}\"#) == \"ok: Carey\"\n    let message = explain(r#\"{\"title\":\"Carey\",\"seconds\":\"long\"}\"#)\n    assert message.contains(\"seconds\")\n}\n\nfn first_repo(text: str) -> str fails { std.json.Bad } {\n    let doc = std.json.Cursor.new(text)\n    let repo = doc.field(\"items\")?.index(0)?\n    let stars = repo.field(\"stars\")?.as_u64()?\n    \"${repo.field(\"name\")?.as_str()?} has $stars\"\n}",
          "output": "ok · 1 test passed"
        }
      },
      {
        "title": "HTTP is a service with routes",
        "transcript": "An HTTP API starts as a `service`. Put `@derive(http.Api)` on `Shelf` and `@http.get(path: \"/books/{id}\")` on each operation. The derive writes the server layer, a typed URL builder, a client and request validation. Test with `http.Call.Loopback`, no socket needed.",
        "code": {
          "lang": "blood",
          "label": "shelf.blood",
          "source": "namespace shelf\n\n@derive(std.Json, Eq)\npub struct Book { id: u64, title: str }\n\n@derive(http.Api)\npub service Shelf {\n    @http.get(path: \"/books/{id}\")\n    fn book(id: u64) -> Book\n\n    @http.get(path: \"/health\")\n    fn health() -> str\n}\n\nlayer Shelf.Fixed: Shelf {\n    fn book(id: u64) -> Book { Book { id, title: \"Volume $id\" } }\n    fn health() -> str { \"ok\" }\n}\n\ntest \"call it like a browser would\" {\n    provide { Shelf.Fixed, Shelf.Http.App, http.Call.Loopback } {\n        assert http.call(.Get, \"/health\").status == 200\n        assert http.call(.Get, \"/books/7\").status == 200\n        let client = Shelf.Http.Client { base: \"http://local\" }\n        assert client.book(7)? == Book { id: 7, title: \"Volume 7\" }\n        assert http.call(.Get, \"/books/seven\").status == 404\n        assert http.call(.Get, \"/nowhere\").status == 404\n    }\n}\n\ntest \"links are typed\" {\n    let url = Shelf.Http.Url {}\n    assert url.book(7) == \"/books/7\"\n}",
          "output": "ok · 2 tests passed (with the http package)"
        }
      },
      {
        "title": "CLI parsers, column stores and more",
        "transcript": "The same trick writes command-line parsers. Put `@derive(Copy, cli.Command)` on `Greet`, and field doc comments become help text. `@cli.Command(short: \"n\")` adds a short flag. `cli.parse<Greet>` reads an argument array in tests; `cli.run` runs `main`. Other derives cover SoA, Draw and SQL rows.",
        "code": {
          "lang": "blood",
          "label": "greet_cli.blood",
          "source": "/// Greets someone, politely.\n@derive(Copy, cli.Command)\nstruct Greet {\n    /// How many times to say it\n    @cli.Command(short: \"n\")\n    times: u64 = 1\n    /// Say it loudly\n    @cli.Command(short: \"l\")\n    loud: bool = false\n}\n\nfn lines(g: Greet) -> str {\n    let word = if g.loud { \"HELLO\" } else { \"hello\" }\n    let out = \"\"\n    for _ in 0..g.times { out.push(\"$word\\n\") }\n    out\n}\n\ntest \"options from arguments\" {\n    assert lines(cli.parse<Greet>([])?) == \"hello\\n\"\n    assert lines(cli.parse<Greet>([\"-n\", \"2\", \"--loud\"])?) == \"HELLO\\nHELLO\\n\"\n}\n\ntest \"a bad number is refused\" {\n    assert (try cli.parse<Greet>([\"--times\", \"lots\"])) is .Err(_)\n}",
          "output": "ok · 2 tests passed (with the cli package)"
        }
      }
    ],
    "checkpoint": {
      "question": "What does `@derive(std.Json)` give your type?",
      "options": [
        "A struct tag that a runtime reflection library reads when encoding",
        "Generated encode/decode code that validates input types and reports field-level failures",
        "Only pretty-printing; you still write the encoder by hand",
        "A network client for any URL that returns this type"
      ],
      "answer": 1,
      "explanation": "The derive runs at compile time and writes the encoder and decoder from the type's fields. Decoding checks types and required fields while reading, and a failure names the field and expected type instead of zero-filling it. HTTP clients and servers come from `@derive(http.Api)` on a service."
    }
  },
  {
    "id": "prove",
    "order": 15,
    "level": "systems",
    "concept": "Verification",
    "title": "Tests, property tests & model checking",
    "subtitle": "Inline tests, properties and model checking.",
    "minutes": 12,
    "labId": "model",
    "commands": [
      {
        "label": "Run all tests",
        "command": "blood test"
      },
      {
        "label": "Search more property-test seeds",
        "command": "blood test --seeds 1000"
      },
      {
        "label": "Use deterministic tasks and clock",
        "command": "blood test --engine vm"
      },
      {
        "label": "Replay one failing case",
        "command": "blood test --replay <TOKEN> --engine vm"
      }
    ],
    "scenes": [
      {
        "title": "Tests are part of the language",
        "transcript": "A Blood `test` is just an item: `test \"name\" { assert ... }`. No testing package and no `Test` prefix. Put a failure-prone call inside and `?` simply fails the test. This `slug` test sits under its function. `blood test` runs only tests whose dependencies changed.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "slug_test.go",
            "source": "// slug_test.go\nfunc TestSlug(t *testing.T) {\n\tgot := Slug(\"Hello World\")\n\tif got != \"Hello-World\" {\n\t\tt.Fatalf(\"got %q\", got)\n\t}\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "slug.blood",
            "source": "fn slug(title: str) -> str {\n    title.trim().replace(\" \", \"-\")\n}\n\ntest \"a slug has no spaces\" {\n    assert slug(\"Hello World\") == \"Hello-World\"\n    assert slug(\"  Blood \") == \"Blood\"\n}\n\ntest \"a table of cases\" {\n    let cases: Vec<(str, str)> = [\n        (\"go lang\", \"go-lang\"),\n        (\" already-slugged \", \"already-slugged\"),\n    ]\n    for c in cases {\n        assert slug(c.0) == c.1\n    }\n}",
            "runnable": true
          },
          "note": "No `_test.go` file and no testing package: tests sit under the code they check."
        }
      },
      {
        "title": "Property tests search for the input you forgot",
        "transcript": "An example test checks cases you remembered. A property test states a rule and lets the machine pick inputs. Add `(seed: u64, mut random: std.Tape)`, draw values with `random.pick` and `assert`. When one fails, Blood shrinks the input and prints a `--replay` command. This `page_count` property catches `rows = 1`.",
        "code": {
          "lang": "blood",
          "label": "properties.blood",
          "source": "namespace propsrun\n\nfn reversed(xs: [u64]) -> Vec<u64> {\n    let out: Vec<u64> = []\n    for i in 0..xs.len() { out.push(xs[xs.len() - 1 - i]) }\n    out\n}\n\ntest \"reversing twice changes nothing\" (seed: u64, mut random: std.Tape) {\n    let xs: Vec<u64> = []\n    for _ in 0..random.pick(20) { xs.push(random.pick(1000)) }\n    assert reversed(reversed(xs)) == xs\n}\n\nfn page_count(rows: u64) -> u64 { (rows + 24) / 25 }\n\ntest \"all rows fit on the pages\" (seed: u64, mut random: std.Tape) {\n    let rows = random.pick(1000)\n    assert page_count(rows) * 25 >= rows\n}",
          "runnable": true
        }
      },
      {
        "title": "Model checking visits every reachable state",
        "transcript": "Property tests sample; a model checker explores every reachable state of a finite model. `verify.Model` needs four functions: `init`, `actions`, `step` and `check`. `Airlock` models two doors; with the interlock, both cannot open together. Verdicts include `Proved`, `Violated` with a path, `Bounded` and `Unknown`.",
        "code": {
          "lang": "blood",
          "label": "airlock.blood",
          "source": "namespace airlock\n\n@derive(Copy, Eq, Ord, Hash)\nenum Door { Shut, Cleared, Open }\n\n@derive(Copy, Eq, Ord, Hash)\nstruct State { inner: Door, outer: Door }\n\n@derive(Copy, Eq, Ord, Hash)\nenum Action { Inner, Outer }\n\n@derive(Copy)\nstruct Airlock { interlock: bool }\n\nfn advance(door: Door, other: Door, interlock: bool) -> Option<Door> {\n    match door {\n        .Shut => if other == .Open { .None } else { .Some(.Cleared) }\n        .Cleared => if interlock && other == .Open { .None } else { .Some(.Open) }\n        .Open => .Some(.Shut)\n    }\n}\n\nimpl verify.Named<Action> for Airlock {\n    fn action_name(_m: Self, a: Action) -> str { if a == .Inner { \"inner\" } else { \"outer\" } }\n}\n\nimpl verify.Model<State, Action> for Airlock {\n    fn init(_m: Self, mut out: Vec<State>) {\n        out.push(State { inner: .Shut, outer: .Shut })\n    }\n\n    fn actions(m: Self, s: State, mut out: Vec<Action>) {\n        for a in [Action.Inner, .Outer] {\n            if verify.Model.step(m, s, a) is .Some(_) { out.push(a) }\n        }\n    }\n\n    fn step(m: Self, s: State, a: Action) -> Option<State> {\n        match a {\n            .Inner => .Some(State { inner: advance(s.inner, s.outer, m.interlock)?, outer: s.outer })\n            .Outer => .Some(State { inner: s.inner, outer: advance(s.outer, s.inner, m.interlock)? })\n        }\n    }\n\n    fn check(_m: Self, s: State, mut broken: Vec<verify.FailureId>) {\n        if s.inner == .Open && s.outer == .Open {\n            broken.push(verify.FailureId.invariant(\"airlock\", .Custom(\"both open\")))\n        }\n    }\n}\n\ntest \"with the interlock, both doors are never open\" {\n    let model = verify.spec<Airlock, State, Action>(Airlock { interlock: true })\n    assert model.try_explore(.{ name: \"airlock\" }).verdict is .Proved { .. }\n}\n\ntest \"without it, the checker finds the way in\" {\n    let model = verify.spec<Airlock, State, Action>(Airlock { interlock: false })\n    assert model.try_explore(.{ name: \"airlock\" }).verdict is .Violated { .. }\n}",
          "output": "ok · interlock ON → Proved; interlock OFF → Violated"
        }
      },
      {
        "title": "A verification ladder you can adopt Monday",
        "transcript": "Adopt verification in steps. Turn Go table tests into a `Vec` and a test loop. Add `provide` layers for disk, clock and stdio so tests stay deterministic. Then pick one invariant per parser for a property test. For a small protocol, write a `Model`.",
        "code": {
          "lang": "bash",
          "label": "verification loop",
          "source": "blood test                       # tests affected by recent edits\nblood test -k parser             # names containing \"parser\"\nblood test --failed              # only what failed last time\nblood test -x                    # stop at the first failure\nblood test --seeds 1000          # more property-test seeds\nblood test --fuzz 30s            # search properties for 30 seconds\nblood test --engine vm           # deterministic tasks + simulated clock\nblood test --replay 'TOKEN' --engine vm"
        }
      }
    ],
    "checkpoint": {
      "question": "What is the difference between a property test using `std.Tape` and a `verify.Model` check?",
      "options": [
        "They are the same thing; `verify` is only a different syntax for `std.Tape`",
        "A property test samples generated inputs and reports a failing example; a model check explores all reachable states of a finite model and can prove an invariant or return a counterexample path",
        "A property test proves the program correct; a model checker only benchmarks it",
        "A model check runs only in the browser; property tests run only on native targets"
      ],
      "answer": 1,
      "explanation": "Property tests search a sample of inputs from `std.Tape` (with more seeds or fuzzing time for confidence). A model checker explores every state reachable from `init` through `actions` and `step`; if none violates `check` and the search completes, it returns `Proved` for that model — not automatically for the whole program."
    }
  },
  {
    "id": "systems",
    "order": 16,
    "level": "systems",
    "concept": "Systems",
    "title": "Bytes, C ABI, Wasm & the capstone",
    "subtitle": "Bytes, C ABI, Wasm and a log-analyzer capstone.",
    "minutes": 12,
    "commands": [
      {
        "label": "Run capstone parsing tests",
        "command": "blood test -k logparse"
      },
      {
        "label": "Run the program on a log file",
        "command": "blood run -- access.log"
      },
      {
        "label": "Build an optimized native binary",
        "command": "blood build --release -o logscan"
      },
      {
        "label": "Build a browser WebAssembly module",
        "command": "blood build logscan --target wasm32-unknown-unknown --emit cdylib -o logscan.wasm"
      }
    ],
    "scenes": [
      {
        "title": "Bytes and text, side by side",
        "transcript": "`str` is always valid UTF-8. A `[u8]` is a borrowed run of bytes and `Vec<u8>` owns one. `into_bytes(move word)` consumes a string and may reuse its storage; going back with `.to_str()?` is fallible. For binary output, `Bytes.with_capacity` and `clear` reuse one buffer.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "bytes.go",
            "source": "word := \"naïve\"\nraw := []byte(word)\nfmt.Println(len(raw)) // 6\n\nfor _, b := range raw {\n\tfmt.Printf(\"%02x \", b)\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "bytes.blood",
            "source": "test \"keep the UTF-8 bytes\" {\n    let word = \"naïve\"\n    let bytes = std.text.into_bytes(move word)\n    assert bytes.len() == 6\n    assert bytes.to_str()? == \"naïve\"\n}\n\nfn widest(rows: [[u64; 3]]) -> u64 {\n    let line = std.bytes.Bytes.with_capacity(64)\n    let best: u64 = 0\n    for row in rows {\n        line.clear()\n        for n in row { line.push_u64(n); line.push_byte(' ') }\n        best = std.num.max(best, line.len())\n    }\n    best\n}",
            "runnable": false,
            "output": "ok · tests pass"
          },
          "note": "Reusing one `Bytes` buffer avoids allocating once per row."
        }
      },
      {
        "title": "C is a service; exports are attributes",
        "transcript": "Calling C is never hidden. Declare an `extern service` `Zlib` with its symbol name, then list `Zlib` in `needs`. The package manifest also names the library. Going the other way, `@export(\"add_scores\")` exposes a concrete function to C or JavaScript; it cannot declare `fails`. `@repr(C)` fixes layout.",
        "code": {
          "lang": "blood",
          "label": "ffi.blood",
          "source": "extern service Zlib {\n    fn crc32(start: u64, data: [u8]) -> u64 = \"crc32\";\n}\n\nfn checksum(data: [u8]) -> u64 needs { Zlib } {\n    Zlib.crc32(0, data)\n}\n\n@export(\"add_scores\")\npub fn add_scores(scores: [u32]) -> u64 {\n    let total: u64 = 0\n    for s in scores { total += s.to_u64() }\n    total\n}\n\n@repr(C)\n@derive(abi.C, Copy)\npub struct Vertex {\n    position: simd<f32, 4>\n    color: u32\n}",
          "output": "compiled with links: [\"z\"]"
        }
      },
      {
        "title": "One compiler, native and WebAssembly",
        "transcript": "Go cross-compiles with GOOS and GOARCH. Blood uses `--target`: linux-x64, macos-arm64, windows-x64 or wasm32-unknown-unknown; use wasm32-wasip1 for WASI. `--emit cdylib`, staticlib and `--emit-header` cover C callers. A browser module needs `@export` and wasm-ld, then JavaScript calls blood_alloc and blood_free.",
        "code": {
          "lang": "bash",
          "label": "terminal",
          "source": "# Native release build\nblood build --release -o logscan\n\n# WebAssembly for a browser worker\nblood build logscan --target wasm32-unknown-unknown --emit cdylib --opt s -o logscan.wasm\n\n# Build for a WASI runtime instead\nblood build logscan --target wasm32-wasip1 -o logscan.wasi.wasm"
        }
      },
      {
        "title": "Capstone: port a Go log analyzer to Blood",
        "transcript": "The capstone is a small log analyzer. `parse` turns one line into an `Entry` with level, path and optional milliseconds. Start pure and test it. Then add `main` with `std.sys.Stdio`, a `Map` for counts and a CLI derive. This parsing core runs right here.",
        "code": {
          "lang": "blood",
          "label": "logparse.blood",
          "source": "namespace logparse\n\nstruct Entry { level: str, path: str, ms: u64 = 0 }\n\nfn parse(line: str) -> Entry {\n    let parts = line.split(\" \")\n    let level = if parts.len() > 0 { parts[0] } else { \"INFO\" }\n    let path = if parts.len() > 1 { parts[1] } else { \"/\" }\n    let ms = if parts.len() > 2 { std.num.parse_u64(parts[2]) ?? 0 } else { 0 }\n    Entry { level: \"${level}\", path: \"${path}\", ms }\n}\n\npub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {\n    let e = parse(\"WARN /api/orders 42\")\n    let lvl = e.level\n    let path = e.path\n    let ms = e.ms\n    std.sys.Stdio.write_out(\"level=$lvl path=$path ms=$ms\\n\")?\n}\n\ntest \"parses a line\" {\n    let e = parse(\"WARN /api/orders 42\")\n    assert e.level == \"WARN\"\n    assert e.path == \"/api/orders\"\n    assert e.ms == 42\n    assert parse(\"INFO /health\").ms == 0\n}",
          "runnable": true
        }
      }
    ],
    "checkpoint": {
      "question": "Why can an `@export` function not declare `fails { ... }`?",
      "options": [
        "Because exported functions are always pure and cannot call other functions",
        "Because C and JavaScript callers have no Blood failure channel; the function must handle failures and return a status code or sentinel instead",
        "Because exported functions may only return `u8`",
        "Because failures are only allowed inside tests"
      ],
      "answer": 1,
      "explanation": "The export boundary is a plain ABI. A C or JavaScript caller cannot receive a typed Blood failure, so exported functions take concrete types, handle their failures internally, and report status through their return value. `@export` also requires concrete types and the manifest must list the exported symbol."
    }
  }
];
