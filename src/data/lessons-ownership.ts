import type { LessonSeed } from './types';

export const OWNERSHIP_LESSONS: LessonSeed[] = [
  {
    "id": "ownership",
    "order": 7,
    "level": "ownership",
    "concept": "Ownership",
    "title": "Ownership: read, mutate, move",
    "subtitle": "One owner, explicit mut and move, no collector.",
    "minutes": 11,
    "labId": "ownership",
    "commands": [
      {
        "label": "Run the ownership example",
        "command": "blood test -k ownership"
      },
      {
        "label": "Check ownership without running",
        "command": "blood check"
      }
    ],
    "scenes": [
      {
        "title": "Three ways to pass a value",
        "transcript": "Blood has one owner and three ways to hand a value to a function. A plain parameter reads it. `mut` borrows it for the call, and the caller writes `mut` too. `move` gives ownership away. The call site always mirrors the signature.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "guests.go",
            "source": "func addGuest(names []string) []string {\n\treturn append(names, \"guest\")\n}\n\nnames := []string{\"ada\"}\nnames = addGuest(names)\nfmt.Println(len(names)) // 2"
          },
          "blood": {
            "lang": "blood",
            "label": "guests.blood",
            "source": "fn add_guest(mut names: Vec<str>) {\n    names.push(\"guest\")\n}\n\ntest \"the caller keeps ownership\" {\n    let names: Vec<str> = [\"ada\"]\n    add_guest(mut names)\n    assert names.len() == 2\n    assert names[0] == \"ada\"\n}",
            "runnable": true
          },
          "note": "Calling `add_guest(names)` without `mut` is a compile error."
        }
      },
      {
        "title": "A move is the last use of that name",
        "transcript": "After you move `names` into `seal`, the name is spent. Using it again is a compile error: `use_after_move`. If you need two owners, call `.clone()` before the move. Or assign a fresh value to `names` and carry on; there is no hidden shared header.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "alias.go",
            "source": "names := []string{\"ada\"}\nother := names\nother[0] = \"grace\"\nfmt.Println(names[0]) // \"grace\": same backing array\n\nnames = append(names, \"edsger\")\n// names and other may or may not still alias"
          },
          "blood": {
            "lang": "blood",
            "label": "move.blood",
            "source": "fn seal(move names: Vec<str>) -> str {\n    std.text.join(names, \", \")\n}\n\ntest \"the compiler stops a second use\" {\n    let names: Vec<str> = [\"ada\"]\n    let line = seal(move names)\n    assert line == \"ada\"\n    // names.len()          // rejected: use_after_move\n    names = [\"grace\"]       // a fresh value makes names usable again\n    assert names.len() == 1\n}",
            "runnable": false
          },
          "note": "Blood has no shared slice header: `other := names` would itself move the vector."
        }
      },
      {
        "title": "Borrows are checked too",
        "transcript": "Borrows are checked just as tightly. A read-only parameter cannot mutate, and the compiler says `cannot_mutate_immutable_borrow`. To move a field out, use `std.mem.take` or replace it. Loops have the same three modes: `for w in words` reads, `mut words` edits, `move words` consumes.",
        "code": {
          "lang": "blood",
          "label": "borrows.blood",
          "source": "struct Inbox { pending: Vec<str> }\n\nfn drain(mut inbox: Inbox) -> Vec<str> {\n    std.mem.take(mut inbox.pending)\n}\n\ntest \"take leaves an empty value behind\" {\n    let inbox = Inbox { pending: [\"hi\", \"yo\"] }\n    let got = drain(mut inbox)\n    assert got.len() == 2\n    assert inbox.pending.len() == 0\n}\n\ntest \"three kinds of loop\" {\n    let words: Vec<str> = [\"a\", \"b\"]\n    for w in words { assert w.len() == 1 }\n    for w in mut words { w.push(\"!\") }\n    assert words[0] == \"a!\"\n    let kept: Vec<str> = []\n    for w in move words { kept.push(w) }\n    assert kept.len() == 2\n}"
        }
      },
      {
        "title": "Run it: read, change, give away",
        "transcript": "Here is the whole ownership story in one test. `count` reads the guest list. `add_guest` borrows it mutably and pushes a name. `seal` takes ownership, joins the names, and frees the vector when it returns. No `free` call, no collector.",
        "code": {
          "lang": "blood",
          "label": "ownership.blood",
          "source": "namespace ownership\n\nfn count(names: Vec<str>) -> u64 { names.len() }\n\nfn add_guest(mut names: Vec<str>) { names.push(\"guest\") }\n\nfn seal(move names: Vec<str>) -> str {\n    std.text.join(names, \", \")\n}\n\ntest \"read, change, give away\" {\n    let names: Vec<str> = [\"ada\"]\n    assert count(names) == 1\n\n    add_guest(mut names)\n    assert names.len() == 2\n\n    let line = seal(move names)\n    assert line == \"ada, guest\"\n    // names is moved here; it cannot be used again\n}",
          "runnable": true
        }
      }
    ],
    "checkpoint": {
      "question": "A function is declared `fn add_guest(mut names: Vec<str>)`. Which statement about calling `add_guest(mut names)` from a test is true?",
      "options": [
        "Ownership moves into `add_guest`; the test cannot use `names` afterwards",
        "`add_guest` may change the vector; the test keeps ownership and must mark its call with `mut names`",
        "The call clones `names` automatically, so the two sides never alias",
        "The call is a read borrow; writing `mut` at the call is optional"
      ],
      "answer": 1,
      "explanation": "`mut` is a mutable borrow. The caller keeps ownership and must write `mut` at the call so the possible change is visible. After the call returns, the caller can keep using `names` with whatever changes `add_guest` made."
    }
  },
  {
    "id": "views",
    "order": 8,
    "level": "ownership",
    "concept": "Views",
    "title": "Views: slices & borrowed returns",
    "subtitle": "Borrowed slices and returns without lifetimes.",
    "minutes": 10,
    "commands": [
      {
        "label": "Run the views example",
        "command": "blood test -k views"
      },
      {
        "label": "Show std text helpers",
        "command": "blood map 'std.text.*' --sig"
      }
    ],
    "scenes": [
      {
        "title": "A view is a borrow you can pass around",
        "transcript": "A slice `[T]` is always a borrowed view, from a `Vec`, an array or another slice. `view str` does the same for text: `longer` returns a piece of an input without copying. The owner just has to stay alive while the view is in use.",
        "code": {
          "lang": "blood",
          "label": "views.blood",
          "source": "namespace views\n\nfn sum(xs: [u64]) -> u64 {\n    let total: u64 = 0\n    for x in xs { total += x }\n    total\n}\n\nfn longer(a: str, b: str) -> view str {\n    if a.len() >= b.len() { a } else { b }\n}\n\ntest \"one function, many sources\" {\n    let list: Vec<u64> = [1, 2, 3, 4]\n    let fixed: [u64; 3] = [10, 20, 30]\n    assert sum(list) == 10\n    assert sum(list[1..3]) == 5\n    assert sum(fixed) == 60\n    assert sum(list[2..4]) == 7\n\n    let first = \"tangerine\"\n    let second = \"fig\"\n    assert longer(first, second) == \"tangerine\"\n}",
          "runnable": true
        }
      },
      {
        "title": "No lifetimes to write",
        "transcript": "Rust makes you spell out lifetimes. Blood does not. The compiler reads `first_word` and records which inputs a returned view could point into. When you need independence, `.to_owned()` copies a string and `.to_vec()` copies a slice.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "firstword.go",
            "source": "func FirstWord(line string) string {\n\tfor i, r := range line {\n\t\tif r == ' ' {\n\t\t\treturn line[:i]\n\t\t}\n\t}\n\treturn line\n}\n\n// The returned string shares line’s bytes. Nothing tracks that."
          },
          "blood": {
            "lang": "blood",
            "label": "views.blood",
            "source": "fn first_word(line: str) -> view str {\n    for i in 0..line.len() {\n        if line[i] == ' ' { return line[0..i] }\n    }\n    line\n}\n\nfn own_it(line: str) -> str {\n    first_word(line).to_owned()\n}\n\nfn words(line: str) -> Vec<str> {\n    line.split(\" \").to_vec()\n}"
          },
          "note": "`to_owned()` turns a borrowed `view str` into an independent `str` when needed."
        }
      },
      {
        "title": "When the checker says no",
        "transcript": "Two errors come up often. `live_view` means you mutated the owner while a view still needed it; finish with the view or `clone` first. `view_escapes` means you tried to return a view of a local that dies when the function returns. Return an owned value instead.",
        "code": {
          "lang": "blood",
          "label": "diagnostics.blood",
          "source": "// rejected: live_view\nfn grow() -> str {\n    let names: Vec<str> = [\"ada\"]\n    let first = names[0]       // first is a view into names\n    names.push(\"grace\")        // cannot mutate while first is live\n    first.clone()\n}\n\n// accepted: finish with the view before mutating\nfn grow_fixed() -> str {\n    let names: Vec<str> = [\"ada\"]\n    let first = names[0].clone()\n    names.push(\"grace\")\n    first\n}\n\n// rejected: view_escapes\nfn broken() -> view str {\n    let local = std.text.join([\"a\", \"b\"], \"-\")\n    local\n}\n\n// accepted: return an owned value, or hand a parameter back as a view\nfn owned() -> str {\n    std.text.join([\"a\", \"b\"], \"-\")\n}"
        }
      },
      {
        "title": "Edit through a slice; read text safely",
        "transcript": "A read-only slice cannot edit. Make a mutable view with `counts.view_of_mut()` and pass it as `mut hits: [u64]`; the owner sees every change. Text has another sharp edge: `.len()` counts bytes. Use `chars()` to iterate characters and `floor_char_boundary()` before slicing.",
        "code": {
          "lang": "blood",
          "label": "mut_views.blood",
          "source": "fn bump(mut hits: [u64]) { hits[0] += 1 }\n\ntest \"edit through a slice\" {\n    let counts: Vec<u64> = [1, 2]\n    let hits = counts.view_of_mut()\n    bump(mut hits)\n    assert counts[0] == 2\n}\n\ntest \"a slice cannot cut a character\" {\n    let word = \"naïve\"\n    assert word.len() == 6\n    let count: u64 = 0\n    for _ in word.chars() { count += 1 }\n    assert count == 5\n    let end = word.floor_char_boundary(3)\n    assert word[0..end] == \"na\"\n}"
        }
      }
    ],
    "checkpoint": {
      "question": "Why does this function fail to compile? `fn broken() -> view str { let local = std.text.join([\"a\", \"b\"], \"-\"); local }`",
      "options": [
        "A `view str` cannot be returned from any function",
        "`std.text.join` only works on `Vec<str>`, not an array",
        "`local` is owned by the function and is freed when it returns, so the returned view would point at freed memory (`view_escapes`)",
        "It needs a lifetime parameter written after `-> view str`"
      ],
      "answer": 2,
      "explanation": "`local` is a local owned value. Returning a view of it would leave a dangling borrow, so the compiler rejects it with `view_escapes`. Return an owned `str` instead (move `local` out), or accept the text as a parameter and return `view str` of that parameter. No lifetime syntax is needed."
    }
  },
  {
    "id": "failures",
    "order": 9,
    "level": "ownership",
    "concept": "Failures",
    "title": "Failures without nil",
    "subtitle": "Errors in the signature; traps are separate.",
    "minutes": 11,
    "labId": "failures",
    "commands": [
      {
        "label": "Run only failing tests from last time",
        "command": "blood test --failed"
      },
      {
        "label": "Stop at the first failing test",
        "command": "blood test -x"
      }
    ],
    "scenes": [
      {
        "title": "From (T, error) to fails { E }",
        "transcript": "Go returns `(value, error)` and every caller checks `err != nil`. Blood writes the failure types right in the signature: `fails { TooBig }`. Use `?` and it passes a failure to the caller, or `??` to supply a fallback. The compiler checks nothing slips through.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "checked.go",
            "source": "func checked(n int) (int, error) {\n\tif n > 100 {\n\t\treturn 0, TooBig{n}\n\t}\n\treturn n * 2, nil\n}\n\nv, err := checked(5)\nif err != nil {\n\treturn err\n}\nfmt.Println(v)"
          },
          "blood": {
            "lang": "blood",
            "label": "checked.blood",
            "source": "struct TooBig { n: u64 }\n\nfn checked(n: u64) -> u64 fails { TooBig } {\n    if n > 100 { fail TooBig { n } } else { n * 2 }\n}\n\nfn sum(a: str, b: str) -> u64 fails { std.Malformed, std.Overflow, TooBig } {\n    let x = std.num.parse_u64(a)?\n    let y = std.num.parse_u64(b)?\n    checked(x)? + checked(y)?\n}\n\ntest \"fall back with ??\" {\n    assert (checked(5) ?? 0) == 10\n    assert (checked(500) ?? 0) == 0\n    assert (sum(\"2\", \"40\") ?? 0) == 84\n}",
            "runnable": true
          },
          "note": "No `if err != nil` blocks: `?` carries the failure and `fails` lists the possible types."
        }
      },
      {
        "title": "Decide with try and catch",
        "transcript": "When a function handles its own failure, use `try { ... } catch { ... }`. Each arm matches a failure type and pulls out fields, like `TooLong { max }`. Use `_ => ?` to pass the rest upward. A single call can use `catch`, or `try` to get a `Result`.",
        "code": {
          "lang": "blood",
          "label": "usernames.blood",
          "source": "struct Empty {}\nstruct TooLong { max: u64 }\n\nfn username(raw: str) -> str fails { Empty, TooLong } {\n    let name = raw.trim()\n    if name.is_empty() { fail Empty {} }\n    if name.len() > 8 { fail TooLong { max: 8 } }\n    name.clone()\n}\n\nfn message(raw: str) -> str {\n    try {\n        let name = username(raw)?\n        \"welcome, $name\"\n    } catch {\n        Empty {} => \"please type a name\"\n        TooLong { max } => \"at most $max bytes\"\n    }\n}\n\ntest \"each failure has an answer\" {\n    assert message(\" ada \") == \"welcome, ada\"\n    assert message(\"  \") == \"please type a name\"\n    assert message(\"bartholomew\") == \"at most 8 bytes\"\n}"
        }
      },
      {
        "title": "Option, Result and the four ways to say no",
        "transcript": "You have three ways to say no. `fails` for errors that propagate with `?`. `Option` for ordinary absence: `Some` or `None`, and `??` works here. `Result` for outcomes you keep and inspect later: `Ok` or `Err`. Reach for `fails` first; use `Result` when you need to store or collect outcomes.",
        "code": {
          "lang": "blood",
          "label": "options_results.blood",
          "source": "struct TooBig { n: u64 }\n\nfn checked(n: u64) -> u64 fails { TooBig } {\n    if n > 100 { fail TooBig { n } } else { n }\n}\n\nfn middle(xs: Vec<u64>) -> Option<u64> {\n    if xs.is_empty() { .None } else { .Some(xs[xs.len() / 2]) }\n}\n\nfn doubled_middle(xs: Vec<u64>) -> Option<u64> {\n    let m = middle(xs)?\n    .Some(m * 2)\n}\n\ntest \"store outcomes\" {\n    let outcomes = [try checked(n) for n in [5u64, 500, 50]]\n    let good: u64 = 0\n    for o in outcomes { if o is .Ok(_) { good += 1 } }\n    assert good == 2\n    assert outcomes[1] is .Err(_)\n    assert doubled_middle([1, 5, 9]) == .Some(10)\n    assert (middle([]) ?? 7) == 7\n}",
          "output": "ok · 1 test passed"
        }
      },
      {
        "title": "Failures are not traps",
        "transcript": "Failures are part of the contract, so someone can handle them. Traps are bugs: an out-of-bounds `bounds_check`, integer overflow, division by zero or a broken `assert`. You cannot catch a trap, and it skips `defer` cleanup. Test traps in development; handle failures in production.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "trap.go",
            "source": "func main() {\n\tdefer cleanup()\n\txs := []int{1, 2}\n\tfmt.Println(xs[5]) // panic: index out of range\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "trap.blood",
            "source": "fn main() -> u8 {\n    let xs: Vec<u64> = [1, 2]\n    let i = xs.len() + 3\n    xs[i]          // trap: bounds_check; no catch, no defer\n    0\n}"
          },
          "note": "A trap is not recoverable in Blood. Check the index or use `get_view` when the input is untrusted."
        }
      }
    ],
    "checkpoint": {
      "question": "Which statement about `try checked(5)` and `??` is correct?",
      "options": [
        "`try checked(5)` has type `u64`; `??` handles it like a call that can fail",
        "`try checked(5)` produces a `Result<u64, TooBig>`; `??` does not accept a `Result`",
        "`try checked(5)` catches the failure and returns 0 automatically",
        "`try checked(5)` only compiles inside a function with a `fails` row"
      ],
      "answer": 1,
      "explanation": "`try` turns a failing call into an ordinary `Result` value (`.Ok(5)` or `.Err(TooBig { .. })`). `??` works with failing calls and `Option`, but not with a `Result`; use `match`, `is`, or `catch` to handle a `Result`."
    }
  },
  {
    "id": "services",
    "order": 10,
    "level": "ownership",
    "concept": "Services",
    "title": "Services & layers: effects in the signature",
    "subtitle": "needs, layers and deterministic tests.",
    "minutes": 12,
    "labId": "services",
    "commands": [
      {
        "label": "Run the service examples",
        "command": "blood test -k \"clock or file\""
      },
      {
        "label": "Show standard service signatures",
        "command": "blood map 'std.sys.*' --sig"
      }
    ],
    "scenes": [
      {
        "title": "needs lists what a function can reach",
        "transcript": "A pure Blood function cannot read the clock, touch disk or print. Anything from outside must appear after `needs`, such as `std.sys.Clock`. Call it without declaring it and the compiler reports `service_wiring`. In tests, `provide` swaps the clock for a fixed one.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "stamp.go",
            "source": "func Stamp(label string) string {\n\treturn fmt.Sprintf(\"%s at %d\", label, time.Now().UnixNano())\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "stamp.blood",
            "source": "fn stamp(label: str) -> str needs { std.sys.Clock } {\n    \"$label at ${std.sys.Clock.now()}\"\n}\n\ntest \"a clock that always says zero\" {\n    provide { std.sys.Clock.Fixed } {\n        assert stamp(\"saved\") == \"saved at 0\"\n    }\n}",
            "runnable": true
          },
          "note": "The test supplies `Clock.Fixed`; `stamp` itself never names a particular clock."
        }
      },
      {
        "title": "Services, layers and provide",
        "transcript": "A `service` is a named list of operations. A `layer` implements them for one situation, like a fixed exchange table. `in_usd` asks for `Rates` in its `needs` row; it never names a particular table. `provide { Rates.Table }` installs that layer for the block.",
        "code": {
          "lang": "blood",
          "label": "rates.blood",
          "source": "namespace ratesdemo\n\nservice Rates {\n    fn usd_per(currency: str) -> f64;\n}\n\nlayer Rates.Table: Rates {\n    fn usd_per(currency: str) -> f64 {\n        if currency == \"EUR\" { 1.25 } else { 1.0 }\n    }\n}\n\nfn in_usd(amount: f64, currency: str) -> f64 needs { Rates } {\n    amount * Rates.usd_per(currency)\n}\n\ntest \"convert with a fixed table\" {\n    provide { Rates.Table } {\n        assert in_usd(8.0, \"EUR\") == 10.0\n        assert in_usd(8.0, \"USD\") == 8.0\n    }\n}",
          "runnable": true
        }
      },
      {
        "title": "The standard library ships test layers",
        "transcript": "The standard library ships real layers and test layers. `MemFs` is an empty in-memory disk for each `provide` block. `Clock` has `Fixed`, `Test` and `Live`; `Stdio` has `Capture` and `Null`. This `page_size` test replaces `t.TempDir`, injected time functions and handwritten fakes.",
        "code": {
          "lang": "blood",
          "label": "page_size.blood",
          "source": "fn page_size() -> u64 needs { std.sys.Fs } {\n    let text = std.sys.Fs.read_text(\"page_size.txt\") ?? \"\"\n    std.num.parse_u64(text.trim()) ?? 25\n}\n\ntest \"from the file\" {\n    provide { std.sys.MemFs } {\n        std.sys.write_text(\"page_size.txt\", \"50\\n\")?\n        assert page_size() == 50\n    }\n}\n\ntest \"without the file\" {\n    provide { std.sys.MemFs } {\n        assert page_size() == 25\n    }\n}",
          "runnable": true
        }
      },
      {
        "title": "Layers can remember, wrap and bundle",
        "transcript": "A layer can keep state and wrap another layer of the same service. `Store.Loud` calls `Store.load`, changes the answer, and forwards the rest with `..`. A `bundle` gives a whole stack one name: `bundle Demo = { Store.Fixed, Store.Loud }`. Layers run in order and tear down in reverse.",
        "code": {
          "lang": "blood",
          "label": "layers.blood",
          "source": "service Store {\n    fn load(key: str) -> str;\n    fn size() -> u64;\n}\n\nlayer Store.Fixed: Store {\n    fn load(key: str) -> str { \"value of $key\" }\n    fn size() -> u64 { 3 }\n}\n\nlayer Store.Loud: Store needs { Store } {\n    fn load(key: str) -> str { Store.load(key).replace(\"value\", \"VALUE\") }\n    ..\n}\n\nbundle Demo = { std.sys.Clock.Fixed, Store.Fixed, Store.Loud }\n\ntest \"the outer layer answers first\" {\n    provide { Demo } {\n        assert Store.load(\"a\") == \"VALUE of a\"\n        assert Store.size() == 3\n        assert std.sys.Clock.now() == 0\n    }\n}",
          "output": "ok · 1 test passed"
        }
      }
    ],
    "checkpoint": {
      "question": "What does `provide { std.sys.Clock.Fixed } { ... }` do inside a test?",
      "options": [
        "Sets a global flag so `Clock.now()` returns zero for the rest of the process",
        "Installs the `Fixed` clock layer for that block only; calls inside resolve to it, and the previous layer is restored afterwards",
        "Copies the source of `Clock.Fixed` into the test and skips type checking",
        "Is only allowed in `main`; tests always use the real clock"
      ],
      "answer": 1,
      "explanation": "`provide` installs a layer for its lexical block. Service calls inside resolve to that layer at compile time, state is fresh per block, and layers tear down in reverse order when the block ends. Other tests and `main` keep their own layers."
    }
  },
  {
    "id": "generics",
    "order": 11,
    "level": "ownership",
    "concept": "Generics",
    "title": "Generics, traits & derives",
    "subtitle": "Bounds, traits, derives and specialization.",
    "minutes": 11,
    "commands": [
      {
        "label": "Show the std trait names",
        "command": "blood map 'std.*' --sig"
      },
      {
        "label": "Expand derives and generics for a name",
        "command": "blood show --expanded largest"
      }
    ],
    "scenes": [
      {
        "title": "Type parameters with explicit bounds",
        "transcript": "Generics look familiar from Go. Write the type parameter and list exactly what it can do: `largest<T: std.Ord + std.Copy>`. `Ord` lets you compare values; `Copy` lets you keep one while iterating. The empty case returns `.None` instead of a second boolean.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "func Largest[T cmp.Ordered](xs []T) (T, bool) {\n\tvar best T\n\tif len(xs) == 0 {\n\t\treturn best, false\n\t}\n\tbest = xs[0]\n\tfor _, x := range xs[1:] {\n\t\tif x > best {\n\t\t\tbest = x\n\t\t}\n\t}\n\treturn best, true\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "fn largest<T: std.Ord + std.Copy>(xs: [T]) -> Option<T> {\n    if xs.is_empty() { return .None }\n    let best = xs[0]\n    for x in xs { if x > best { best = x } }\n    .Some(best)\n}\n\ntest \"numbers of any kind\" {\n    assert largest([3u64, 9, 4]) == .Some(9)\n    assert largest([-3i32, -9]) == .Some(-3)\n    let none: Vec<u8> = []\n    assert largest(none) == .None\n}",
            "runnable": true
          },
          "note": "The empty case is `.None` in the return type instead of a second boolean result."
        }
      },
      {
        "title": "Traits are interfaces with default bodies",
        "transcript": "A `trait` is an interface with a body. `Shape` requires `area`, but ships a default `name`. `impl Shape for Square` fills in the method; `Circle` keeps the default. Then `describe<T: Shape>` works for any type that implements the contract, with no runtime lookup.",
        "code": {
          "lang": "blood",
          "label": "shapes.blood",
          "source": "trait Shape {\n    fn area(s: Self) -> f64;\n    fn name(s: Self) -> str { \"shape\" }\n}\n\nstruct Square { side: f64 }\nstruct Circle { radius: f64 }\n\nimpl Shape for Square {\n    fn area(s: Self) -> f64 { s.side * s.side }\n    fn name(s: Self) -> str { \"square\" }\n}\n\nimpl Shape for Circle {\n    fn area(s: Self) -> f64 { 3.0 * s.radius * s.radius }\n}\n\nfn describe<T: Shape>(s: T) -> str {\n    \"a ${Shape.name(s)} of ${Shape.area(s).to_u64()}\"\n}\n\ntest \"each type answers for itself\" {\n    assert describe(Square { side: 3.0 }) == \"a square of 9\"\n    assert describe(Circle { radius: 2.0 }) == \"a shape of 12\"\n}",
          "output": "ok · 1 test passed"
        }
      },
      {
        "title": "Traits or services?",
        "transcript": "Traits and services look alike, so ask who owns the idea. A trait belongs to a type: every `Square` has an area. A service belongs to the situation: production uses the real clock, tests freeze it. This `Countdown` implements `std.Iter<T>`, so it works in a `for` loop.",
        "code": {
          "lang": "blood",
          "label": "countdown.blood",
          "source": "struct Countdown { n: u64 }\n\nimpl std.Iter<u64> for Countdown {\n    fn next(mut c: Self) -> Option<u64> {\n        if c.n == 0 { return .None }\n        c.n -= 1\n        .Some(c.n + 1)\n    }\n}\n\ntest \"a for loop over your type\" {\n    let seen: Vec<u64> = []\n    let down = Countdown { n: 3 }\n    for n in down { seen.push(n) }\n    assert seen == [3, 2, 1]\n}",
          "output": "ok · 1 test passed"
        }
      },
      {
        "title": "Write it once, specialize for free",
        "transcript": "Blood specializes generics for each concrete type, so `largest(u64)` and `largest(i32)` each get direct code. That is why bounds matter: every operation on `T` needs a trait behind it. `swap` works on any `Pair`, and `derive` uses the same machinery to write code from a type's shape.",
        "code": {
          "lang": "blood",
          "label": "pair.blood",
          "source": "struct Pair<A, B> { first: A, second: B }\n\nfn swap<A, B>(move p: Pair<A, B>) -> Pair<B, A> {\n    let Pair { first, second } = move p\n    Pair { first: move second, second: move first }\n}\n\ntest \"works for any two types\" {\n    let p = swap(Pair { first: \"one\", second: 1u64 })\n    assert p.first == 1\n    assert p.second == \"one\"\n}",
          "output": "ok · 1 test passed"
        }
      }
    ],
    "checkpoint": {
      "question": "You need a time source that production uses as the real clock, while tests freeze it. Should it be a trait or a service?",
      "options": [
        "A trait, because `Clock` is a type with a `now()` method",
        "A service, because the implementation depends on the situation (production vs test) and should be swapped with `provide`",
        "Neither; pass `time.Now` as a function parameter to every function",
        "A generic type parameter with `std.Copy`"
      ],
      "answer": 1,
      "explanation": "A trait belongs to a type and every value of that type behaves the same way. A service describes a capability of the program's environment; `main` uses `Clock.Live`, a test provides `Clock.Fixed` or `Clock.Test`. That is exactly what `std.sys.Clock` is."
    }
  },
  {
    "id": "linear",
    "order": 12,
    "level": "ownership",
    "concept": "Linear types",
    "title": "Linear values, defer & errdefer",
    "subtitle": "Use it once: linear values, defer and errdefer.",
    "minutes": 10,
    "labId": "ownership",
    "commands": [
      {
        "label": "Run the defer example",
        "command": "blood test -k steps"
      },
      {
        "label": "Show file-system service operations",
        "command": "blood map 'std.sys.Fs.*' --sig"
      }
    ],
    "scenes": [
      {
        "title": "Values that must be used exactly once",
        "transcript": "Some values must be finished: files, locks, tasks. Marking a struct like `Ticket` `linear` tells the compiler each value is consumed exactly once. Drop one and you get `linear_not_consumed`; use one twice and you get `use_after_move`. A linear value cannot be cloned.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "ticket.go",
            "source": "type Ticket struct{ Seat int }\n\nfunc (t Ticket) Redeem() int { return t.Seat }\n\nfunc Use() int {\n\tt := Ticket{Seat: 12}\n\treturn t.Redeem() // easy to add a second call;\n\t// forgetting to redeem is also allowed\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "ticket.blood",
            "source": "linear struct Ticket { seat: u64 }\n\nfn Ticket.buy(seat: u64) -> Ticket { Ticket { seat } }\n\nfn Ticket.redeem(move t: Ticket) -> u64 {\n    let Ticket { seat } = move t\n    seat\n}\n\ntest \"bought and redeemed\" {\n    let t = Ticket.buy(12)\n    assert t.redeem() == 12\n}",
            "runnable": false,
            "output": "ok · 1 test passed"
          },
          "note": "A second `t.redeem()` or simply dropping `t` would be a compile error."
        }
      },
      {
        "title": "defer runs on every way out",
        "transcript": "`defer` schedules cleanup for every way out: falling off the end, `return`, `?`, `fail`, `break` or `continue`. Defers run last-in, first-out. Arguments are evaluated when you schedule the call, and each defer inside a loop runs at the end of that iteration. Traps skip defers.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "steps.go",
            "source": "func steps(log *[]string, stopEarly bool) {\n\t*log = append(*log, \"open\")\n\tdefer func() { *log = append(*log, \"close\") }()\n\tif stopEarly {\n\t\treturn\n\t}\n\t*log = append(*log, \"work\")\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "steps.blood",
            "source": "fn steps(mut log: Vec<str>, stop_early: bool) {\n    log.push(\"open\")\n    defer log.push(\"close\")\n    if stop_early { return }\n    log.push(\"work\")\n}\n\ntest \"close always runs\" {\n    let a: Vec<str> = []\n    steps(mut a, false)\n    assert a == [\"open\", \"work\", \"close\"]\n\n    let b: Vec<str> = []\n    steps(mut b, true)\n    assert b == [\"open\", \"close\"]\n}",
            "runnable": true
          },
          "note": "No closure wrapper needed: `defer` takes the call directly."
        }
      },
      {
        "title": "errdefer undoes half-finished work",
        "transcript": "Sometimes cleanup is needed only when things go wrong. `errdefer` runs if the scope exits through a failure, and stays quiet on success. In `reserve`, pushing a seat and immediately scheduling `errdefer { seats.pop() }` makes rollback local. Declined card, seat returned.",
        "code": {
          "lang": "blood",
          "label": "booking.blood",
          "source": "namespace booking\n\nstruct Declined {}\n\nfn reserve(mut seats: Vec<u64>, seat: u64, card_ok: bool) fails { Declined } {\n    seats.push(seat)\n    errdefer { let _ = seats.pop() ?? 0 }\n    if !card_ok { fail Declined {} }\n}\n\ntest \"a declined card gives the seat back\" {\n    let seats: Vec<u64> = []\n    reserve(mut seats, 4, true)?\n    let refused = try {\n        reserve(mut seats, 5, false)?\n        false\n    } catch { Declined {} => true }\n    assert refused\n    assert seats == [4]\n}",
          "output": "ok · 1 test passed"
        }
      },
      {
        "title": "Opening a file safely",
        "transcript": "Opening a file returns a linear handle or fails with `IoError`. Hand that handle straight to `defer close_quiet(move file)` so the compiler knows it cannot leak. The write uses `?` to bubble up any error. Whether `save` succeeds or fails, close runs. `MemFs` makes the test deterministic.",
        "code": {
          "lang": "blood",
          "label": "save.blood",
          "source": "namespace files\n\nfn save(path: str, line: str) needs { std.sys.Fs } fails { std.sys.IoError } {\n    let file = std.sys.Fs.open(path, std.sys.OpenHow.Truncate)?\n    defer std.sys.Fs.close_quiet(move file)\n    std.sys.Fs.write_all(file, line)?\n}\n\ntest \"written and closed\" {\n    provide { std.sys.MemFs } {\n        save(\"/note.txt\", \"hello\")?\n        assert std.sys.Fs.read_text(\"/note.txt\")? == \"hello\"\n    }\n}",
          "output": "ok · 1 test passed"
        }
      }
    ],
    "checkpoint": {
      "question": "A function pushes a seat, executes `errdefer { seats.pop() }`, and then returns normally without failing. What happens?",
      "options": [
        "The `errdefer` runs at every exit, so the seat is removed",
        "The `errdefer` does not run because the scope did not exit through a failure",
        "The `errdefer` runs at the next function call that fails",
        "The compiler rejects `errdefer` unless there is also a plain `defer`"
      ],
      "answer": 1,
      "explanation": "`errdefer` is failure-only. On a normal return, the seat stays pushed; if the function fails later, the `errdefer` runs and removes it. A plain `defer` would run on every exit."
    }
  }
];
