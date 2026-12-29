export interface PlaygroundPreset {
  id: string;
  label: string;
  tagline: string;
  goNote: string;
  code: string;
}

export const PRESETS: PlaygroundPreset[] = [
  {
    id: 'hello',
    label: 'Hello, Blood',
    tagline: 'namespace · main · test',
    goNote:
      'No `package main`, no `import "fmt"`. `main` declares `needs { std.sys.Stdio }` and `fails { std.sys.IoError }`, and `?` passes a write failure up.',
    code: `namespace hello

fn greeting(name: str) -> str {
    "Hello from $name, Blood!"
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("\${greeting("Go")}\\n")?
}

test "greets a Go developer" {
    assert greeting("Go") == "Hello from Go, Blood!"
}`,
  },
  {
    id: 'values',
    label: 'Values & text',
    tagline: 'let · u8 · interpolation',
    goNote:
      '`let` is mutable by default (no `:=`, no `let mut`). Mixing numeric widths needs a `.to_u64()` call, and strings interpolate with `$name` instead of `+`.',
    code: `namespace valuesrun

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
  },
  {
    id: 'model',
    label: 'Enums & match',
    tagline: 'struct defaults · exhaustive match',
    goNote:
      'Enums replace tagged unions or interface sums; `match` must cover every variant. Struct fields need a value or a default, and methods are `fn Type.method(self, ...)`.',
    code: `namespace model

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
  },
  {
    id: 'collections',
    label: 'Vec, Map & Set',
    tagline: 'tally · insertion order · dedupe',
    goNote:
      '`Map<str, u64>` replaces `map[string]int`, `Set` replaces `map[string]struct{}`, and `lookup` gives an `Option` instead of a zero value plus a comma-ok flag.',
    code: `namespace collections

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
  },
  {
    id: 'ownership',
    label: 'Ownership',
    tagline: 'read · mut · move',
    goNote:
      'No garbage collector and no shared slice headers. `mut` at the call mirrors `mut` in the signature; after `seal(move names)`, `names` is unusable until reassigned.',
    code: `namespace ownership

fn count(names: Vec<str>) -> u64 { names.len() }

fn add_guest(mut names: Vec<str>) { names.push("guest") }

fn seal(move names: Vec<str>) -> str {
    std.text.join(names, ", ")
}

test "read, change, give away" {
    let names: Vec<str> = ["ada"]
    assert count(names) == 1

    add_guest(mut names)
    assert names.len() == 2

    let line = seal(move names)
    assert line == "ada, guest"
    // names is moved here; it cannot be used again
}`,
  },
  {
    id: 'views',
    label: 'Views & slices',
    tagline: 'one [u64] for Vec, array, subslice',
    goNote:
      '`[u64]` is Go\'s slice parameter, but it is always a borrow. `view str` lets a function return part of an input without copying or naming lifetimes.',
    code: `namespace views

fn sum(xs: [u64]) -> u64 {
    let total: u64 = 0
    for x in xs { total += x }
    total
}

fn longer(a: str, b: str) -> view str {
    if a.len() >= b.len() { a } else { b }
}

test "one function, many sources" {
    let list: Vec<u64> = [1, 2, 3, 4]
    let fixed: [u64; 3] = [10, 20, 30]
    assert sum(list) == 10
    assert sum(list[1..3]) == 5
    assert sum(fixed) == 60
    assert sum(list[2..4]) == 7

    let first = "tangerine"
    let second = "fig"
    assert longer(first, second) == "tangerine"
}`,
  },
  {
    id: 'failures',
    label: 'Failures',
    tagline: 'fails · ? · ?? · Option',
    goNote:
      '`(u64, error)` becomes `-> u64 fails { TooBig }`. `?` propagates, `??` supplies a default, and an absent value is `Option<T>` rather than a sentinel.',
    code: `namespace failrun

struct TooBig { n: u64 }

fn checked(n: u64) -> u64 fails { TooBig } {
    if n > 100 { fail TooBig { n } } else { n * 2 }
}

fn sum(a: str, b: str) -> u64 fails { std.Malformed, std.Overflow, TooBig } {
    let x = std.num.parse_u64(a)?
    let y = std.num.parse_u64(b)?
    checked(x)? + checked(y)?
}

test "fall back with ??" {
    assert (checked(5) ?? 0) == 10
    assert (checked(500) ?? 0) == 0
    assert (sum("2", "40") ?? 0) == 84
}

test "Option is for absence" {
    let empty: Vec<u64> = []
    let maybe: Option<u64> = if empty.is_empty() { .None } else { .Some(empty[0]) }
    assert (maybe ?? 7) == 7
}`,
  },
  {
    id: 'services',
    label: 'Services & MemFs',
    tagline: 'needs Fs · provide MemFs',
    goNote:
      'No `t.TempDir()` and no hand-written file interface: `page_size` declares `needs { std.sys.Fs }`, and each `provide { std.sys.MemFs }` block starts with a fresh in-memory disk.',
    code: `namespace services

fn page_size() -> u64 needs { std.sys.Fs } {
    let text = std.sys.Fs.read_text("page_size.txt") ?? ""
    std.num.parse_u64(text.trim()) ?? 25
}

test "from the file" {
    provide { std.sys.MemFs } {
        std.sys.write_text("page_size.txt", "50\\n")?
        assert page_size() == 50
    }
}

test "without the file" {
    provide { std.sys.MemFs } {
        assert page_size() == 25
    }
}`,
  },
  {
    id: 'properties',
    label: 'Property tests',
    tagline: 'std.Tape · seeds · shrinking',
    goNote:
      'Instead of writing a `FuzzXxx` target, add `(seed: u64, mut random: std.Tape)` to a test and state the invariant. Blood searches seeds and shrinks failing inputs.',
    code: `namespace propsrun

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
  },
  {
    id: 'logparse',
    label: 'Capstone parser',
    tagline: 'struct · split · interpolation',
    goNote:
      'The same shape as a Go log parser: split the line, parse the optional number, return a struct. Each field owns its own `str` via interpolation, so no hidden sharing.',
    code: `namespace logparse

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
  },
];
