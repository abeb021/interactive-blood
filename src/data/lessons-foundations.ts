import type { LessonSeed } from './types';

export const FOUNDATIONS_LESSONS: LessonSeed[] = [
  {
    "id": "bridge",
    "order": 1,
    "level": "foundations",
    "concept": "Bridge",
    "title": "The Go → Blood map",
    "subtitle": "Where your Go habits map onto Blood, and where they stop.",
    "minutes": 9,
    "labId": "translator",
    "commands": [
      {
        "label": "Create a new Blood program",
        "command": "blood new hello"
      },
      {
        "label": "Type-check without building",
        "command": "blood check"
      },
      {
        "label": "Run tests beside the code",
        "command": "blood test"
      },
      {
        "label": "Build and run main",
        "command": "blood run"
      }
    ],
    "scenes": [
      {
        "title": "One program, two languages",
        "transcript": "Start with a Go program you already know. Blood swaps `package` and imports for a `namespace`, then calls every outside name in full. Look at `main`: `needs` lists `Stdio`, and `fails` lists `IoError`. No hidden plumbing.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "package main\n\nimport \"fmt\"\n\nfunc greeting(name string) string {\n\treturn \"Hello from \" + name + \", Blood!\"\n}\n\nfunc main() {\n\tfmt.Println(greeting(\"Go\"))\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "namespace hello\n\nfn greeting(name: str) -> str {\n    \"Hello from $name, Blood!\"\n}\n\npub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {\n    std.sys.Stdio.write_out(\"${greeting(\"Go\")}\\n\")?\n}\n\ntest \"greets a Go developer\" {\n    assert greeting(\"Go\") == \"Hello from Go, Blood!\"\n}",
            "runnable": true
          },
          "note": "No import, no semicolons, and the last expression is the return value."
        }
      },
      {
        "title": "The runtime model changed",
        "transcript": "Go leans on a garbage collector, shared slices and loose goroutines. Blood flips the defaults: one owner per value, visible `mut` and `move`, and tasks tied to a `scope`. Nothing cleans up behind your back.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "func main() {\n\tch := make(chan int, 2)\n\tgo func() { ch <- 20 }()\n\tgo func() { ch <- 22 }()\n\tfmt.Println(<-ch + <-ch)\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "fn total() -> u64 needs { std.tasks.Tasks } {\n    let values = scope {\n        let a = fork { 20u64 }\n        let b = fork { 22u64 }\n        [a.join_ok(), b.join_ok()]\n    }\n    values[0] + values[1]\n}\n\ntest \"two tasks, one scope\" {\n    provide { std.tasks.Tasks.Deterministic } {\n        assert total() == 42\n    }\n}"
          },
          "note": "The scope waits for both forks. Nothing escapes it, and no goroutine can leak."
        }
      },
      {
        "title": "The error and interface replacements",
        "transcript": "In Go, errors ride beside the value and mocks hide behind interfaces. Blood puts failures in the signature after `fails`, replaces `nil` with `Option`, and swaps test doubles for `service` layers. One operator, `??`, handles a missing file or a bad number.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "type Store interface {\n\tLoad(key string) (string, error)\n}\n\nfunc PageSize(s Store) (int, error) {\n\ttext, err := s.Load(\"page_size.txt\")\n\tif err != nil {\n\t\treturn 25, nil\n\t}\n\tn, err := strconv.Atoi(strings.TrimSpace(text))\n\tif err != nil {\n\t\treturn 25, nil\n\t}\n\treturn n, nil\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "service Store {\n    fn load(key: str) -> str fails { std.NotFound };\n}\n\nfn page_size() -> u64 needs { std.sys.Fs } {\n    let text = std.sys.Fs.read_text(\"page_size.txt\") ?? \"\"\n    std.num.parse_u64(text.trim()) ?? 25\n}\n\ntest \"the disk is a layer\" {\n    provide { std.sys.MemFs } {\n        std.sys.write_text(\"page_size.txt\", \"50\\n\")?\n        assert page_size() == 50\n    }\n}"
          },
          "note": "The `??` operator handles both a missing file and a bad number with one default."
        }
      },
      {
        "title": "Read a Blood file end to end",
        "transcript": "Here is a whole Blood file. `slug` is pure, so it needs nothing and is easy to test. `main` declares `Stdio` and `IoError`, then writes with `?` to pass failure upward. The `test` sits at the bottom, beside the code it checks.",
        "code": {
          "lang": "blood",
          "label": "slug.blood",
          "source": "namespace slug\n\nfn slug(title: str) -> str {\n    title.trim().replace(\" \", \"-\")\n}\n\npub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {\n    let line = slug(\"  Hello-Blood  \")\n    std.sys.Stdio.write_out(\"$line\\n\")?\n}\n\ntest \"a slug has no spaces\" {\n    assert slug(\"Hello World\") == \"Hello-World\"\n    assert slug(\"  Blood \") == \"Blood\"\n}",
          "runnable": true
        }
      }
    ],
    "checkpoint": {
      "question": "In Blood, what is the closest translation of Go's repeated `if err != nil { return err }` inside a function?",
      "options": [
        "Ignore the return value and let the runtime collect the error",
        "Call `panic()` and recover at `main`",
        "List the failure in `fails { ... }` and put `?` after the call",
        "Return `nil` and check it in the caller"
      ],
      "answer": 2,
      "explanation": "A failing function declares its failure types after `fails`, and `?` propagates a failure to the caller. The caller's signature must also list it, or the compiler reports `unhandled_failure`."
    }
  },
  {
    "id": "toolchain",
    "order": 2,
    "level": "foundations",
    "concept": "Toolchain",
    "title": "Projects, namespaces & packages",
    "subtitle": "One binary, namespaces, packages and builds.",
    "minutes": 9,
    "commands": [
      {
        "label": "Create a program package",
        "command": "blood new logscan"
      },
      {
        "label": "Fast type and ownership check",
        "command": "blood check"
      },
      {
        "label": "Run affected tests",
        "command": "blood test"
      },
      {
        "label": "Fix style and dead code",
        "command": "blood lint --fix"
      },
      {
        "label": "Outline namespaces and packages",
        "command": "blood map"
      },
      {
        "label": "Show a definition or callers",
        "command": "blood show --callers logscan.main"
      },
      {
        "label": "Open the built-in manual",
        "command": "blood guide"
      }
    ],
    "scenes": [
      {
        "title": "One binary instead of many tools",
        "transcript": "Blood folds the Go toolchain into one binary. `blood check` type-checks and checks ownership without building. `blood test` runs only tests whose answers could have changed. `blood run` builds and runs. Lint, docs and profiling live here too.",
        "code": {
          "lang": "bash",
          "label": "go → blood",
          "source": "# Go                              # Blood\ngo mod init example/app            blood new app && cd app\ngo build ./...                     blood check\ngo test ./...                      blood test\ngo run .                           blood run\ngo vet ./... && gofmt -l -w .      blood lint --fix\ngo doc fmt.Println                 blood guide std && blood show std.text\ngo tool pprof ./app                blood profile app.main --lines"
        }
      },
      {
        "title": "Namespaces, not import blocks",
        "transcript": "Go opens with a package and an import block. Blood opens a `namespace`; outside names are written in full, like `std.sys.Stdio.write_out`. Its `main` needs `Stdio` and fails on `IoError`. No imports also means no import cycles. Mark a definition `pub` to share it.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n\tfmt.Println(strings.ToUpper(\"blood\"))\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "namespace demo\n\nfn shout(word: str) -> str {\n    \"HELLO, $word\"\n}\n\npub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {\n    std.sys.Stdio.write_out(\"${shout(\"blood\")}\\n\")?\n}\n\ntest \"shouts a greeting\" {\n    assert shout(\"blood\") == \"HELLO, blood\"\n}",
            "runnable": true
          },
          "note": "`std` is a namespace, not a module you add to a require list."
        }
      },
      {
        "title": "The package manifest",
        "transcript": "Every project has a `package.blood` at its root. It names the package, its version and the `entry` point. `deps` declare which capabilities a dependency may use, and `grants` pass specific capabilities through. C libraries get an `ffi` block too.",
        "code": {
          "lang": "blood",
          "label": "package.blood",
          "source": "Package {\n    name: \"logscan\"\n    version: \"0.1.0\"\n    entry: \"logscan.main\"\n    deps: [\n        Dep { name: \"http\", source: .Blood, caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }\n    ]\n    grants: [\n        Grant { via: [\"http\", \"schedule\"], caps: [.Clock] }\n        Grant { via: [\"http\", \"tls\"], caps: [.Fs] }\n    ]\n}"
        }
      },
      {
        "title": "From source to a running program",
        "transcript": "`blood run` is for your edit loop. `blood build` makes the deliverable: a native binary, a C library, or WebAssembly with `--target wasm32-unknown-unknown`. Packages come from `blood pkg add`, so there is no separate module file to babysit.",
        "code": {
          "lang": "bash",
          "label": "terminal",
          "source": "blood new logscan\ncd logscan\nblood test\nblood build -o logscan\n./logscan < access.log\nblood build --release --target wasm32-unknown-unknown --emit cdylib -o logscan.wasm\nblood pkg add json"
        }
      }
    ],
    "checkpoint": {
      "question": "You changed one helper function in a large Blood package. What does plain `blood test` do?",
      "options": [
        "Runs every test in every dependency from scratch",
        "Runs only the tests whose results could have changed because they reach the edited definition",
        "Skips tests until `--force` is passed",
        "Runs only tests in files modified in the last commit"
      ],
      "answer": 1,
      "explanation": "Blood tracks which definitions each test reaches. `blood test` runs the tests that could be affected; use `--failed`, `-k`, `-x`, `--seeds` or `--replay` when you want a narrower or deeper run."
    }
  },
  {
    "id": "values",
    "order": 3,
    "level": "foundations",
    "concept": "Values",
    "title": "Bindings, numbers & text",
    "subtitle": "Bindings, fixed-width numbers, overflow and strings.",
    "minutes": 9,
    "labId": "overflow",
    "commands": [
      {
        "label": "Run one file as a script",
        "command": "blood run values.blood"
      },
      {
        "label": "Run only tests matching overflow",
        "command": "blood test -k overflow"
      },
      {
        "label": "Show the std manual page",
        "command": "blood guide std"
      }
    ],
    "scenes": [
      {
        "title": "let replaces var and :=",
        "transcript": "Forget `var` and `:=`. In Blood, `let` makes a mutable binding; there is no `let mut`. If something borrows the value, the compiler tracks that for you. Constants are top-level and always spell out their type.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "bindings.go",
            "source": "var lives int = 9\nlives -= 1\nname := \"Ada\"\nname = \"Grace\"\n\nconst MaxPlayers = 4"
          },
          "blood": {
            "lang": "blood",
            "label": "bindings.blood",
            "source": "let lives: u64 = 9\nlives -= 1\n\nlet name = \"Ada\"\nname = \"Grace\"\n\nconst MAX_PLAYERS: u64 = 4"
          },
          "note": "No `:=`, no `var`, and constants are spelled in caps by convention."
        }
      },
      {
        "title": "Numbers carry their width",
        "transcript": "Numbers know their width: `u8`, `i32`, `u64`, `f64`. Mixing widths is an error, so call `.to_u64()` instead of casting with `as`. Plain arithmetic traps on overflow in every build mode. Want wrapping? Ask with `.wrapping_add`. Want an `Option`? Use `.checked_sub`.",
        "code": {
          "lang": "blood",
          "label": "overflow.blood",
          "source": "namespace valuesfull\n\nconst MAX_LEVEL: u8 = 255\n\nfn next_level(level: u8) -> u8 { level + 1 }\n\ntest \"overflow is a method call away\" {\n    assert next_level(254) == 255\n    assert MAX_LEVEL.wrapping_add(1) == 0\n    assert (200u8.checked_sub(60) ?? 0) == 140\n}"
        }
      },
      {
        "title": "Text interpolates; it does not add",
        "transcript": "Strings are `str`, always UTF-8. Put a binding inside with `$name`, or an expression with `${...}`; write a literal dollar as `$$`. There is no plus operator for strings, so use `push` or `push_str`. And remember: `.len()` counts bytes, not characters.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "strings.go",
            "source": "item := \"tea\"\ncents := 350\nline := fmt.Sprintf(\"%s: %d.%02d\", item, cents/100, cents%100)\nbanner := \"\"\nfor i := 0; i < 3; i++ {\n\tbanner += \"*\"\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "strings.blood",
            "source": "let item = \"tea\"\nlet cents: u64 = 350\nlet line = \"$item: ${cents / 100}.${cents % 100}\"\n\nlet banner = \"\"\nfor _ in 0..3 { banner.push(\"*\") }"
          }
        }
      },
      {
        "title": "The everyday arithmetic toolkit",
        "transcript": "Time to run it. This small `test` changes a `u8`, widens it with `.to_u64()`, and builds text with interpolation. It needs no imports; the browser runner will execute it. From Go, notice what is gone: `strconv`, `fmt.Sprintf` and percent verbs.",
        "code": {
          "lang": "blood",
          "label": "values.blood",
          "source": "namespace valuesrun\n\nfn next_level(level: u8) -> u8 { level + 1 }\n\ntest \"checked arithmetic\" {\n    assert next_level(254) == 255\n    let small: u8 = 200\n    let wide = small.to_u64()\n    assert wide + 100 == 300\n}\n\ntest \"interpolation\" {\n    let item = \"tea\"\n    let cents: u64 = 350\n    assert \"$item: ${cents / 100}.${cents % 100}\" == \"tea: 3.50\"\n}",
          "runnable": true
        }
      }
    ],
    "checkpoint": {
      "question": "What happens when this function runs with `level = 255`? `fn next(level: u8) -> u8 { level + 1 }`",
      "options": [
        "It returns 0 because unsigned integers wrap in every build mode",
        "It refuses to compile because `level + 1` can overflow",
        "It compiles, then traps at runtime with `integer_overflow` in every build mode",
        "It silently saturates at 255"
      ],
      "answer": 2,
      "explanation": "Overflow is a runtime trap (`integer_overflow`), not a compile error and not silent wrapping. Use `.wrapping_add(1)` for modulo arithmetic, `.saturating_add(1)` to clamp, or `.checked_add(1)` to get an `Option`."
    }
  },
  {
    "id": "flow",
    "order": 4,
    "level": "foundations",
    "concept": "Control flow",
    "title": "Functions, closures & expression flow",
    "subtitle": "Functions, expression if, loops and closures.",
    "minutes": 10,
    "commands": [
      {
        "label": "Run tests for this lesson",
        "command": "blood test -k flow"
      },
      {
        "label": "List tests without running them",
        "command": "blood test --list"
      },
      {
        "label": "Re-run only last failures",
        "command": "blood test --failed"
      }
    ],
    "scenes": [
      {
        "title": "Functions end in a value",
        "transcript": "Functions start with `fn`. The last expression is the result, so a one-line function needs no `return` keyword. Guard clauses can still return early. Parameters always have types, and they can carry defaults: `greet(\"Ada\")` already knows the greeting.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "func clamp(value, low, high int) int {\n\tif value < low {\n\t\treturn low\n\t}\n\tif value > high {\n\t\treturn high\n\t}\n\treturn value\n}\n\nfunc greet(name string) string {\n\treturn \"hello, \" + name\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "fn clamp(value: i64, low: i64, high: i64) -> i64 {\n    if value < low { return low }\n    if value > high { return high }\n    value\n}\n\nfn greet(name: str, greeting: str = \"hello\") -> str {\n    \"$greeting, $name\"\n}\n\ntest \"defaults\" {\n    assert greet(\"Ada\") == \"hello, Ada\"\n    assert greet(\"Ada\", \"welcome\") == \"welcome, Ada\"\n}"
          },
          "note": "There is no `func` keyword and no `error` in the return tuple unless the signature says `fails`."
        }
      },
      {
        "title": "if is an expression",
        "transcript": "In Go, `if` is a statement, so you often declare a temporary and return at the end. In Blood, `if` produces a value. This `size` function is one expression with three branches. Conditions must be `bool`: zero and empty strings are not false.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "func size(n int) string {\n\tif n < 10 {\n\t\treturn \"small\"\n\t} else if n < 100 {\n\t\treturn \"medium\"\n\t}\n\treturn \"large\"\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "fn size(n: u64) -> str {\n    if n < 10 { \"small\" } else if n < 100 { \"medium\" } else { \"large\" }\n}\n\ntest \"every branch has a value\" {\n    assert size(5) == \"small\"\n    assert size(500) == \"large\"\n}",
            "runnable": true
          },
          "note": "Use `if` anywhere a value is expected."
        }
      },
      {
        "title": "Three loops, each with a purpose",
        "transcript": "`for i in 0..n` counts up and stops before `n`; `1..=n` includes the end. A `for` loop can have an `else` that runs only if it never breaks, which makes searching clean. When state changes every round, write it in the `loop` header and use `break value` or `continue`.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "found := -1\nfor i := 0; i < len(prices); i++ {\n\tif prices[i] > limit {\n\t\tfound = i\n\t\tbreak\n\t}\n}\nif found == -1 {\n\treturn 0, false\n}\nreturn prices[found], true"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "fn first_over(prices: [u64], limit: u64) -> Option<u64> {\n    for i in 0..prices.len() {\n        if prices[i] > limit { break .Some(i) }\n    } else {\n        .None\n    }\n}\n\nfn gcd(a: u64, b: u64) -> u64 {\n    loop (x: u64 = a, y: u64 = b) {\n        if y == 0 { break x }\n        continue(y, x % y)\n    }\n}\n\ntest \"first over and gcd\" {\n    assert first_over([3u64, 12, 9], 8) == .Some(1)\n    assert gcd(48, 36) == 12\n}",
            "runnable": true
          },
          "note": "A `for` with an `else` is an expression; `loop` returns whatever `break` carries."
        }
      },
      {
        "title": "Closures and comprehensions",
        "transcript": "A closure is just braces with parameters: `{ a, b => b.cmp(a) }`. Pass it straight to `sort_by`, `map` or `filter`; closures that capture locals cannot be stored in a variable. Comprehensions build a new `Vec`: `[w.len() for w in words if w.len() > 3]`.",
        "code": {
          "lang": "blood",
          "label": "closures.blood",
          "source": "namespace closures\n\ntest \"closures and comprehensions\" {\n    let words: Vec<str> = [\"owl\", \"ant\", \"eagle\"]\n    let lengths = [w.len() for w in words]\n    let long = [w.clone() for w in words if w.len() > 3]\n    assert lengths == [3, 3, 5]\n    assert long == [\"eagle\"]\n\n    let scores: Vec<u64> = [31, 4, 15]\n    scores.sort_by { a, b => b.cmp(a) }\n    assert scores[0] == 31\n}"
        }
      }
    ],
    "checkpoint": {
      "question": "What does this function return for `first_even([3, 5, 8, 10])`? `for x in xs { if x % 2 == 0 { break .Some(x) } } else { .None }`",
      "options": [
        "`.None`, because the loop ends after the last element",
        "`.Some(8)`, because `break` leaves the loop with that value",
        "A compile error: `break` cannot carry a value",
        "`.Some(10)`, because the last matching value wins"
      ],
      "answer": 1,
      "explanation": "`break .Some(x)` immediately ends the loop and makes the loop expression evaluate to `.Some(x)`. The `else` block only runs if the loop finishes without breaking. For `[3, 5, 8, 10]`, `8` is the first even number, so the result is `.Some(8)`."
    }
  },
  {
    "id": "model",
    "order": 5,
    "level": "foundations",
    "concept": "Data modeling",
    "title": "Structs, enums & exhaustive match",
    "subtitle": "Structs, methods, enums and exhaustive match.",
    "minutes": 10,
    "commands": [
      {
        "label": "Run only model tests",
        "command": "blood test -k payments"
      },
      {
        "label": "Show the expanded form of a derive",
        "command": "blood show --expanded model.describe"
      }
    ],
    "scenes": [
      {
        "title": "Structs start from explicit values",
        "transcript": "Go quietly zero-initialises every struct field. Blood refuses to guess: each field is supplied or has a default written in the struct. To copy with changes, spread the rest with `..one.clone()`. Derive `Eq` and `==` just works.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "type Order struct {\n\tItem  string\n\tQty   int\n\tGift  bool\n}\n\none := Order{Item: \"tea\", Qty: 1}\nmany := one\nmany.Qty = 12"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "@derive(Eq)\nstruct Order {\n    item: str\n    qty: u64 = 1\n    gift: bool = false\n}\n\ntest \"copy, then change\" {\n    let one = Order { item: \"tea\" }\n    let many = Order { qty: 12, ..one.clone() }\n    assert one.qty == 1\n    assert many.qty == 12\n    assert one != many\n}"
          },
          "note": "Go copies the struct on assignment; Blood moves it unless the type opts into `Copy` or you call `.clone()`."
        }
      },
      {
        "title": "Methods live on the type",
        "transcript": "There are no receivers in Blood. A method is a function named `Type.method` whose first parameter is the value, like `a: Account`. Write `mut a` when the method changes it. A function with no receiver, such as `Account.open`, acts as a constructor.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "main.go",
            "source": "type Account struct {\n\tOwner string\n\tCents int\n}\n\nfunc (a *Account) Deposit(cents int) {\n\ta.Cents += cents\n}\n\nfunc NewAccount(owner string) *Account {\n\treturn &Account{Owner: owner}\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "main.blood",
            "source": "struct Account { owner: str, cents: u64 }\n\nfn Account.open(owner: str) -> Account {\n    Account { owner: owner.clone(), cents: 0 }\n}\n\nfn Account.deposit(mut a: Account, cents: u64) {\n    a.cents += cents\n}\n\ntest \"methods\" {\n    let mine = Account.open(\"Ada\")\n    mine.deposit(500)\n    assert mine.cents == 500\n}"
          },
          "note": "The first parameter says whether the method reads or changes the value."
        }
      },
      {
        "title": "Enums replace tagged unions",
        "transcript": "When a value like `Payment` can be one of several shapes, use an `enum`. Each variant can be empty, tuple-like or named. Then `match` takes it apart, and you write a short arm for every shape. No interface, no `Kind` field, no nil pointer.",
        "code": {
          "lang": "blood",
          "label": "payments.blood",
          "source": "namespace model\n\nenum Payment {\n    Cash\n    Card { last4: str }\n    Transfer { bank: str, reference: str }\n}\n\nfn describe(p: Payment) -> str {\n    match p {\n        .Cash => \"cash\"\n        .Card(last4) => \"card ending $last4\"\n        .Transfer { bank, .. } => \"transfer from $bank\"\n    }\n}\n\n@derive(Eq)\nstruct Order { item: str, qty: u64 = 1, gift: bool = false }\n\ntest \"shapes and defaults\" {\n    assert describe(.Cash) == \"cash\"\n    assert describe(.Card(\"4242\")) == \"card ending 4242\"\n    assert describe(.Transfer { bank: \"First\", reference: \"A1\" }) == \"transfer from First\"\n    let one = Order { item: \"tea\" }\n    let many = Order { qty: 12, ..one.clone() }\n    assert one.qty == 1\n    assert many.item == \"tea\" && many.qty == 12\n}",
          "runnable": true
        }
      },
      {
        "title": "Match covers everything",
        "transcript": "Leave out a variant and the compiler stops you with `non_exhaustive_match`. That is why adding Amber later sends you straight to every `match` on `Light`. A wildcard `_` is allowed, but it gives up that warning. For one question, `is` and `let ... else` are lighter than a full match.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "light.go",
            "source": "func go(l Light) bool {\n\tswitch l {\n\tcase Red:\n\t\treturn false\n\tcase Green:\n\t\treturn true\n\tdefault:\n\t\treturn false // Amber silently treated as stop\n\t}\n}"
          },
          "blood": {
            "lang": "blood",
            "label": "light.blood",
            "source": "enum Light { Red, Amber, Green }\n\nfn go(l: Light) -> bool {\n    match l {\n        .Red => false\n        .Green => true\n    }\n}\n\n// rejected: non_exhaustive_match: no arm matches 'Amber'\n\nfn length(line: Option<str>) -> u64 {\n    let .Some(text) = line else { return 0 }\n    text.len()\n}"
          },
          "note": "The Go default silently absorbs future variants; Blood refuses to guess."
        }
      }
    ],
    "checkpoint": {
      "question": "You add a new variant `.Broken { since: u64 }` to a `Status` enum. What happens to existing `match` expressions that do not handle it and have no wildcard arm?",
      "options": [
        "They compile; unmatched values fall through to an implicit panic",
        "The compiler rejects each one with `non_exhaustive_match` until every arm is added",
        "Only tests fail at runtime when a `.Broken` value reaches them",
        "The compiler adds a default arm that returns `()`"
      ],
      "answer": 1,
      "explanation": "Exhaustiveness is checked at compile time. Every `match` on `Status` either needs an arm for `.Broken { .. }` or an explicit `_ =>` arm. That is the point: changing the model sends you to every decision that depends on it."
    }
  },
  {
    "id": "collections",
    "order": 6,
    "level": "foundations",
    "concept": "Collections",
    "title": "Vec, Map, Set & slice views",
    "subtitle": "Vec, Map, Set and borrowed slices.",
    "minutes": 10,
    "commands": [
      {
        "label": "Run the collections example",
        "command": "blood test -k collections"
      },
      {
        "label": "Show std collection names",
        "command": "blood map 'std.*' --sig"
      }
    ],
    "scenes": [
      {
        "title": "Vec is an owned slice",
        "transcript": "A `Vec<T>` is a growable list that owns its buffer. `push`, `pop` and `sort` live on the vector; `pop` returns an `Option`, so `??` supplies a fallback. When a function only needs to read, pass `[T]` instead: a borrowed slice view that accepts a `Vec`, an array or a range.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "list.go",
            "source": "queue := []string{\"ada\", \"grace\"}\nqueue = append(queue, \"edsger\")\nlast := queue[len(queue)-1]\nqueue = queue[:len(queue)-1]"
          },
          "blood": {
            "lang": "blood",
            "label": "list.blood",
            "source": "let queue: Vec<str> = [\"ada\", \"grace\"]\nqueue.push(\"edsger\")\nlet last = queue.pop() ?? \"\"\nlet line = std.text.join([\"a\", \"b\"], \", \")\n\ntest \"a list\" {\n    assert queue.len() == 2\n    assert last == \"edsger\"\n    assert queue.contains(\"grace\")\n}"
          }
        }
      },
      {
        "title": "Index, get, or get_view",
        "transcript": "Reading safely has three flavours. `v[i]` is fast and returns a view, but an out-of-bounds index traps with `bounds_check`. `v.get(i)?` clones or fails with `NotFound`. `v.get_view(i)` borrows and hands back an `Option`, never a trap.",
        "code": {
          "lang": "blood",
          "label": "reading.blood",
          "source": "test \"three ways to read\" {\n    let seats: Vec<str> = [\"ada\"]\n\n    // 1. Trap on a missing index\n    // let x = seats[4]\n\n    // 2. Clone or fail with NotFound\n    assert (seats.get(4) ?? \"empty\") == \"empty\"\n\n    // 3. Borrow or get None\n    assert seats.get_view(4) is .None\n\n    let copy = seats.get(0)? \n    assert copy == \"ada\"\n}",
          "runnable": true
        }
      },
      {
        "title": "Map and Set replace the usual Go idioms",
        "transcript": "`Map` stores values by key and keeps insertion order. `lookup` returns `Option`, while `get` fails with `NotFound` if the key is missing. Go has no set, so Blood ships `Set`: `insert` returns true only when the value was new. Keys need `Hash` and `Eq`; derive them for your structs.",
        "code": {
          "lang": "blood",
          "label": "collections.blood",
          "source": "namespace collections\n\nfn tally(words: [str]) -> Map<str, u64> {\n    let counts: Map<str, u64> = Map.new()\n    for word in words {\n        let seen = counts.lookup(word) ?? 0\n        counts.insert(\"$word\", seen + 1)\n    }\n    counts\n}\n\ntest \"count words\" {\n    let counts = tally([\"red\", \"blue\", \"red\"])\n    assert counts.len() == 2\n    assert counts.lookup(\"red\") == .Some(2)\n    assert counts.lookup(\"green\") == .None\n\n    let tags: Set<str> = Set.new()\n    assert tags.insert(\"new\")\n    assert !tags.insert(\"new\")\n\n    let scores: Vec<u64> = [31, 4, 15]\n    scores.sort()\n    assert scores == [4, 15, 31]\n}",
          "runnable": true
        }
      },
      {
        "title": "Slices are views, not copies",
        "transcript": "A slice `[T]` is a view, not a copy. One `sum` function accepts a `Vec`, a fixed array and a subslice without changing its signature. The compiler ties the view to its owner and stops mutation while it is alive. When you only read, ask for `[T]`.",
        "compare": {
          "go": {
            "lang": "go",
            "label": "sum.go",
            "source": "func Sum(xs []int) int {\n\ttotal := 0\n\tfor _, x := range xs {\n\t\ttotal += x\n\t}\n\treturn total\n}\n\nlist := []int{1, 2, 3, 4}\nfmt.Println(Sum(list), Sum(list[1:3]))"
          },
          "blood": {
            "lang": "blood",
            "label": "sum.blood",
            "source": "fn sum(xs: [u64]) -> u64 {\n    let total: u64 = 0\n    for x in xs { total += x }\n    total\n}\n\ntest \"one function, many sources\" {\n    let list: Vec<u64> = [1, 2, 3, 4]\n    let fixed: [u64; 3] = [10, 20, 30]\n    assert sum(list) == 10\n    assert sum(list[1..3]) == 5\n    assert sum(fixed) == 60\n    assert sum(list[2..4]) == 7\n}",
            "runnable": true
          },
          "note": "One `[u64]` parameter accepts Vec, array and subslices."
        }
      }
    ],
    "checkpoint": {
      "question": "Which expression reads `v[i]` and gives you `.None` instead of trapping or failing when `i` is out of bounds?",
      "options": [
        "`v[i]`",
        "`v.get(i)?`",
        "`v.get_view(i)`",
        "`v.lookup(i)`"
      ],
      "answer": 2,
      "explanation": "`v[i]` traps with `bounds_check`; `v.get(i)?` clones the element or fails with `NotFound`; `v.get_view(i)` returns `Option<view T>` — `.Some(view)` if present, `.None` if not."
    }
  }
];
