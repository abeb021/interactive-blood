/**
 * Standalone Blood 0.0.25 examples used by scripts/verify-blood.mjs.
 * They are compile-checked (and tests run) against the real toolchain; they do not all run in
 * the browser interpreter. Runnable lesson blocks and Playground presets are added automatically
 * by the verification script from the lesson data.
 */
export interface VerifiedExample {
  id: string;
  title: string;
  code: string;
}

export const VERIFIED_EXAMPLES: VerifiedExample[] = [
  {
    id: 'values-overflow',
    title: 'Overflow traps, wrapping and checked methods',
    code: `namespace valuesfull

const MAX_LEVEL: u8 = 255

fn next_level(level: u8) -> u8 { level + 1 }

test "overflow is a method call away" {
    assert next_level(254) == 255
    assert MAX_LEVEL.wrapping_add(1) == 0
    assert (200u8.checked_sub(60) ?? 0) == 140
}`,
  },
  {
    id: 'closures-comprehensions',
    title: 'Closures and comprehensions',
    code: `namespace closures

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
  },
  {
    id: 'username-catch',
    title: 'try / catch over several failure types',
    code: `namespace usernames

struct Empty {}
struct TooLong { max: u64 }

fn username(raw: str) -> str fails { Empty, TooLong } {
    let name = raw.trim()
    if name.is_empty() { fail Empty {} }
    if name.len() > 8 { fail TooLong { max: 8 } }
    name.clone()
}

fn message(raw: str) -> str {
    try {
        let name = username(raw)?
        "welcome, $name"
    } catch {
        Empty {} => "please type a name"
        TooLong { max } => "at most $max bytes"
    }
}

test "each failure has an answer" {
    assert message(" ada ") == "welcome, ada"
    assert message("  ") == "please type a name"
    assert message("bartholomew") == "at most 8 bytes"
}`,
  },
  {
    id: 'options-results',
    title: 'Option, Result and try expressions',
    code: `namespace options

struct TooBig { n: u64 }

fn checked(n: u64) -> u64 fails { TooBig } {
    if n > 100 { fail TooBig { n } } else { n }
}

fn middle(xs: Vec<u64>) -> Option<u64> {
    if xs.is_empty() { .None } else { .Some(xs[xs.len() / 2]) }
}

fn doubled_middle(xs: Vec<u64>) -> Option<u64> {
    let m = middle(xs)?
    .Some(m * 2)
}

test "store outcomes" {
    let outcomes = [try checked(n) for n in [5u64, 500, 50]]
    let good: u64 = 0
    for o in outcomes { if o is .Ok(_) { good += 1 } }
    assert good == 2
    assert outcomes[1] is .Err(_)
    assert doubled_middle([1, 5, 9]) == .Some(10)
    assert (middle([]) ?? 7) == 7
}`,
  },
  {
    id: 'shapes-traits',
    title: 'Traits with default methods and generic bounds',
    code: `namespace shapes

trait Shape {
    fn area(s: Self) -> f64;
    fn name(s: Self) -> str { "shape" }
}

struct Square { side: f64 }
struct Circle { radius: f64 }

impl Shape for Square {
    fn area(s: Self) -> f64 { s.side * s.side }
    fn name(s: Self) -> str { "square" }
}

impl Shape for Circle {
    fn area(s: Self) -> f64 { 3.0 * s.radius * s.radius }
}

fn describe<T: Shape>(s: T) -> str {
    "a \${Shape.name(s)} of \${Shape.area(s).to_u64()}"
}

test "each type answers for itself" {
    assert describe(Square { side: 3.0 }) == "a square of 9"
    assert describe(Circle { radius: 2.0 }) == "a shape of 12"
}`,
  },
  {
    id: 'countdown-iterator',
    title: 'Implementing std.Iter for a for loop',
    code: `namespace countdown

struct Countdown { n: u64 }

impl std.Iter<u64> for Countdown {
    fn next(mut c: Self) -> Option<u64> {
        if c.n == 0 { return .None }
        c.n -= 1
        .Some(c.n + 1)
    }
}

test "a for loop over your type" {
    let seen: Vec<u64> = []
    let down = Countdown { n: 3 }
    for n in down { seen.push(n) }
    assert seen == [3, 2, 1]
}`,
  },
  {
    id: 'pair-generic',
    title: 'Generic struct with move semantics',
    code: `namespace pairdemo

struct Pair<A, B> { first: A, second: B }

fn swap<A, B>(move p: Pair<A, B>) -> Pair<B, A> {
    let Pair { first, second } = move p
    Pair { first: move second, second: move first }
}

test "works for any two types" {
    let p = swap(Pair { first: "one", second: 1u64 })
    assert p.first == 1
    assert p.second == "one"
}`,
  },
  {
    id: 'layers-wrap-bundle',
    title: 'Wrapping layers and a bundle',
    code: `namespace layers

service Store {
    fn load(key: str) -> str;
    fn size() -> u64;
}

layer Store.Fixed: Store {
    fn load(key: str) -> str { "value of $key" }
    fn size() -> u64 { 3 }
}

layer Store.Loud: Store needs { Store } {
    fn load(key: str) -> str { Store.load(key).replace("value", "VALUE") }
    ..
}

bundle Demo = { std.sys.Clock.Fixed, Store.Fixed, Store.Loud }

test "the outer layer answers first" {
    provide { Demo } {
        assert Store.load("a") == "VALUE of a"
        assert Store.size() == 3
        assert std.sys.Clock.now() == 0
    }
}`,
  },
  {
    id: 'ticket-defer-linear',
    title: 'Linear Ticket plus defer and errdefer',
    code: `namespace linear

linear struct Ticket { seat: u64 }

fn Ticket.buy(seat: u64) -> Ticket { Ticket { seat } }

fn Ticket.redeem(move t: Ticket) -> u64 {
    let Ticket { seat } = move t
    seat
}

test "bought and redeemed" {
    let t = Ticket.buy(12)
    assert t.redeem() == 12
}

fn steps(mut log: Vec<str>, stop_early: bool) {
    log.push("open")
    defer log.push("close")
    if stop_early { return }
    log.push("work")
}

test "close always runs" {
    let a: Vec<str> = []
    steps(mut a, false)
    assert a == ["open", "work", "close"]
    let b: Vec<str> = []
    steps(mut b, true)
    assert b == ["open", "close"]
}`,
  },
  {
    id: 'booking-errdefer',
    title: 'errdefer rolls back a reserved seat',
    code: `namespace booking

struct Declined {}

fn reserve(mut seats: Vec<u64>, seat: u64, card_ok: bool) fails { Declined } {
    seats.push(seat)
    errdefer { let _ = seats.pop() ?? 0 }
    if !card_ok { fail Declined {} }
}

test "a declined card gives the seat back" {
    let seats: Vec<u64> = []
    reserve(mut seats, 4, true)?
    let refused = try {
        reserve(mut seats, 5, false)?
        false
    } catch { Declined {} => true }
    assert refused
    assert seats == [4]
}`,
  },
  {
    id: 'file-save-defer',
    title: 'Linear file handle closed with defer',
    code: `namespace files

fn save(path: str, line: str) needs { std.sys.Fs } fails { std.sys.IoError } {
    let file = std.sys.Fs.open(path, std.sys.OpenHow.Truncate)?
    defer std.sys.Fs.close_quiet(move file)
    std.sys.Fs.write_all(file, line)?
}

test "written and closed" {
    provide { std.sys.MemFs } {
        save("/note.txt", "hello")?
        assert std.sys.Fs.read_text("/note.txt")? == "hello"
    }
}`,
  },
  {
    id: 'tasks-scope-race-parmap',
    title: 'Scopes, forks, race and par_map with the deterministic layer',
    code: `namespace tasks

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
}

test "the faster replica responds first" {
    provide { std.tasks.Tasks.Deterministic } {
        let source = race {
            { std.tasks.sleep(std.time.millis(40))?; "primary" },
            { std.tasks.sleep(std.time.millis(10))?; "replica" },
        }
        assert source == "replica"
    }
}`,
  },
  {
    id: 'tasks-all',
    title: 'all block cancels siblings when one arm fails',
    code: `namespace pricing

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
  },
  {
    id: 'json-album',
    title: 'JSON derive round trip',
    code: `namespace albumdemo

@derive(std.Json, Eq)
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
  },
  {
    id: 'json-errors',
    title: 'JSON decode errors and Cursor',
    code: `namespace jsonerrors

@derive(std.Json)
struct Track { title: str, seconds: u64 }

fn explain(text: str) -> str {
    try {
        let t = std.json.decode<Track>(text)?
        "ok: \${t.title}"
    } catch {
        bad => bad.format_in(text)
    }
}

fn first_repo(text: str) -> str fails { std.json.Bad } {
    let doc = std.json.Cursor.new(text)
    let repo = doc.field("items")?.index(0)?
    let stars = repo.field("stars")?.as_u64()?
    "\${repo.field("name")?.as_str()?} has $stars"
}

test "the message points at the problem" {
    assert explain(r#"{"title":"Carey","seconds":183}"#) == "ok: Carey"
    let message = explain(r#"{"title":"Carey","seconds":"long"}"#)
    assert message.contains("seconds")
    let text = r#"{"total":2,"items":[{"name":"blood","stars":9001},{"name":"other","stars":3}]}"#
    assert first_repo(text)? == "blood has 9001"
}`,
  },
  {
    id: 'property-reverse',
    title: 'Property test with random.draw<T>()',
    code: `namespace props

fn reversed(xs: [u64]) -> Vec<u64> {
    let out: Vec<u64> = []
    for i in 0..xs.len() { out.push(xs[xs.len() - 1 - i]) }
    out
}

test "reversing twice changes nothing" (seed: u64, mut random: std.Tape) {
    let xs: Vec<u64> = []
    for _ in 0..random.pick(20) { xs.push(random.draw<u64>()) }
    assert reversed(reversed(xs)) == xs
}`,
  },
  {
    id: 'fizz-wasm-source',
    title: 'WebAssembly-ready fizzbuzz source',
    code: `namespace fizz

pub fn word(n: u32) -> str {
    if n % 15 == 0 { "fizzbuzz" } else if n % 5 == 0 { "buzz" } else if n % 3 == 0 { "fizz" } else { "$n" }
}

/// Writes the word for n into out and returns its length.
pub fn write_word(n: u32, mut out: [u8]) -> u32 {
    let text = word(n)
    let bytes: [u8] = text
    for i in 0..bytes.len() { out[i] = bytes[i] }
    bytes.len().to_u32()
}

test "words" {
    assert word(9) == "fizz"
    assert word(30) == "fizzbuzz"
    assert word(7) == "7"
}`,
  },
];
