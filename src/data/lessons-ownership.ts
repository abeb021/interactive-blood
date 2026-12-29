import type { LessonSeed } from './types';
import { blood, compare } from './snippets';

export const OWNERSHIP_LESSONS: LessonSeed[] = [
  {
    id: 'ownership',
    order: 7,
    level: 'ownership',
    concept: 'Ownership',
    title: 'Ownership: read, mutate, move',
    subtitle:
      'No garbage collector and no hidden sharing. A parameter says whether it borrows, changes or takes a value — and the call site says the same thing.',
    minutes: 11,
    objectives: [
      'Choose between `x: T`, `mut x: T` and `move x: T` for a function parameter.',
      'Predict where `mut` and `move` must be written at the call site.',
      'Explain why `use_after_move` happens and how `.clone()`, `Copy` and reassignment fix it.',
    ],
    diagram: 'ownership',
    labId: 'ownership',
    scenes: [
      {
        title: 'Three ways to pass a value',
        kicker: 'Borrow, change, take',
        body: [
          'In Go, passing a slice copies a small header that still points at shared backing storage. A callee can change what the caller sees, and the garbage collector keeps the storage alive as long as any copy exists. Blood replaces that with one owner and three explicit parameter modes.',
          'A plain parameter reads the value and leaves it with the caller. `mut` borrows it for the duration of the call and may change it; the caller keeps ownership but must write `mut` at the call. `move` transfers ownership to the callee; the caller no longer has the value. The call site mirrors the signature so the transfer is always visible.',
        ],
        compare: compare(
          `func addGuest(names []string) []string {
	return append(names, "guest")
}

names := []string{"ada"}
names = addGuest(names)
fmt.Println(len(names)) // 2`,
          `fn add_guest(mut names: Vec<str>) {
    names.push("guest")
}

test "the caller keeps ownership" {
    let names: Vec<str> = ["ada"]
    add_guest(mut names)
    assert names.len() == 2
    assert names[0] == "ada"
}`,
          { goLabel: 'guests.go', bloodLabel: 'guests.blood', runnable: true, note: 'Calling `add_guest(names)` without `mut` is a compile error.' },
        ),
        keyPoints: [
          '`x: T` — read borrow; caller keeps it; call as `f(x)`',
          '`mut x: T` — mutable borrow; caller keeps it and writes `f(mut x)`',
          '`move x: T` — ownership transfer; caller writes `f(move x)` and cannot use `x` afterwards',
          'Numbers, `bool` and copy structs (`@derive(Copy)`) copy freely even through `move`',
        ],
      },
      {
        title: 'A move is the last use of that name',
        kicker: 'After the move',
        body: [
          'Go lets you keep using a slice header after passing it anywhere; whether that is safe depends on capacity, aliasing and discipline. In Blood, after `seal(move names)` the binding `names` is moved. Using it again is rejected at compile time with `use_after_move`, before any code runs.',
          'The fix is a choice, not a runtime patch: call `.clone()` before the move if you need two owners, or assign a fresh value to `names` afterwards, which makes the name usable again. There is no `nil` slice left behind and nothing for a collector to trace.',
        ],
        compare: compare(
          `names := []string{"ada"}
other := names
other[0] = "grace"
fmt.Println(names[0]) // "grace": same backing array

names = append(names, "edsger")
// names and other may or may not still alias`,
          `fn seal(move names: Vec<str>) -> str {
    std.text.join(names, ", ")
}

test "the compiler stops a second use" {
    let names: Vec<str> = ["ada"]
    let line = seal(move names)
    assert line == "ada"
    // names.len()          // rejected: use_after_move
    names = ["grace"]       // a fresh value makes names usable again
    assert names.len() == 1
}`,
          { goLabel: 'alias.go', bloodLabel: 'move.blood', runnable: false, note: 'Blood has no shared slice header: `other := names` would itself move the vector.' },
        ),
        keyPoints: [
          'After `f(move x)`, `x` is unusable until assigned a fresh value',
          '`.clone()` makes an independent deep copy for non-linear types',
          'Reassigning a moved binding is allowed and gives it a new value',
          'Assigning `let b = a` moves `a` for non-Copy types; use `a.clone()` for two owners',
        ],
      },
      {
        title: 'Borrows are checked too',
        kicker: 'Loops, fields and clones',
        body: [
          'A read-only parameter cannot call a mutating method; the compiler says `cannot_mutate_immutable_borrow` and tells you to declare `mut` in the signature. A `mut` borrow must leave the value in one piece when it returns, so moving a field out requires putting a replacement back with `std.mem.take` or `std.mem.replace`.',
          'Loops follow the same three modes: `for w in words` reads each item, `for w in mut words` lets the body modify each one, and `for w in move words` consumes the collection and hands each element to the loop. While a view is live, the owner cannot be mutated or moved.',
        ],
        code: blood(
          `struct Inbox { pending: Vec<str> }

fn drain(mut inbox: Inbox) -> Vec<str> {
    std.mem.take(mut inbox.pending)
}

test "take leaves an empty value behind" {
    let inbox = Inbox { pending: ["hi", "yo"] }
    let got = drain(mut inbox)
    assert got.len() == 2
    assert inbox.pending.len() == 0
}

test "three kinds of loop" {
    let words: Vec<str> = ["a", "b"]
    for w in words { assert w.len() == 1 }
    for w in mut words { w.push("!") }
    assert words[0] == "a!"
    let kept: Vec<str> = []
    for w in move words { kept.push(w) }
    assert kept.len() == 2
}`,
          { label: 'borrows.blood', runnable: false },
        ),
        keyPoints: [
          'Only `mut` parameters and `mut` borrows may call methods that change the value',
          '`std.mem.take(mut field)` moves a field out and leaves its default/empty value in place',
          '`for x in xs` reads, `for x in mut xs` edits, `for x in move xs` consumes',
          'The compiler reports the first conflict; fix the signature or finish using the borrow first',
        ],
        note: 'Blood\'s ownership checker is still pre-alpha and its security notes list known gaps. The rules here are the model to program against, not a formal guarantee for hostile code.',
      },
      {
        title: 'Run it: read, change, give away',
        kicker: 'Memory without a collector',
        body: [
          'This is the whole ownership story in one test. `count` reads the guest list and returns its length. `add_guest` borrows it mutably and pushes one name. `seal` takes ownership, joins the names into a new string, and lets the original vector be freed when the function returns.',
          'Notice that no `free`, no `runtime.GC` and no `sync.Pool` appears. The compiler inserts the free at the end of `seal`, and checks statically that nobody could still be looking at the vector.',
        ],
        code: blood(
          `namespace ownership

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
          { runnable: true, label: 'ownership.blood' },
        ),
        keyPoints: [
          'One owner at a time; the owner frees the value deterministically',
          'Reads borrow, mutations are marked `mut`, transfers are `move`',
          '`Copy` types are the exception: they copy bit by bit instead of moving',
        ],
      },
    ],
    checkpoint: {
      question:
        'A function is declared `fn add_guest(mut names: Vec<str>)`. Which statement about calling `add_guest(mut names)` from a test is true?',
      options: [
        'Ownership moves into `add_guest`; the test cannot use `names` afterwards',
        '`add_guest` may change the vector; the test keeps ownership and must mark its call with `mut names`',
        'The call clones `names` automatically, so the two sides never alias',
        'The call is a read borrow; writing `mut` at the call is optional',
      ],
      answer: 1,
      explanation:
        '`mut` is a mutable borrow. The caller keeps ownership and must write `mut` at the call so the possible change is visible. After the call returns, the caller can keep using `names` with whatever changes `add_guest` made.',
    },
    commands: [
      { label: 'Run the ownership example', command: 'blood test -k ownership' },
      { label: 'Check ownership without running', command: 'blood check' },
    ],
  },
  {
    id: 'views',
    order: 8,
    level: 'ownership',
    concept: 'Views',
    title: 'Views: slices & borrowed returns',
    subtitle:
      '`[T]` and `view str` let functions read data they do not own — and Blood tracks where the view came from without lifetime annotations.',
    minutes: 10,
    objectives: [
      'Use `[T]` and `view str` to return borrowed data without copying.',
      'Read `live_view` and `view_escapes` diagnostics and choose the right fix.',
      'Know when to use `get_view`, `to_owned`, `to_vec`, `view_of_mut` and byte-boundary helpers.',
    ],
    diagram: 'views',
    scenes: [
      {
        title: 'A view is a borrow you can pass around',
        kicker: '[T] and view str',
        body: [
          'A slice in Blood is written `[T]` and is always a view: it points at elements owned by somebody else. It can come from a `Vec<T>`, a fixed array `[T; N]`, or a range of either. A function that takes `[T]` works on all of them and never copies the buffer.',
          '`view str` is the same idea for text: a string that borrows bytes from an owner instead of owning them. A plain `str` parameter is already borrowed; `view str` matters when a function wants to return a piece of one of its inputs without copying.',
        ],
        code: blood(
          `namespace views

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
          { runnable: true, label: 'views.blood' },
        ),
        keyPoints: [
          '`[T]` accepts `Vec<T>`, `[T; N]` and slices; the elements stay with their owner',
          '`view str` returns a borrowed piece of an input; no allocation or copy',
          'The caller must keep the owner alive while the view is in use',
          '`view T from { param }` can name the source explicitly when inference is not enough',
        ],
      },
      {
        title: 'No lifetimes to write',
        kicker: 'Provenance is inferred',
        body: [
          'In Rust, `longer` needs a lifetime parameter tying the result to both inputs. Blood has no lifetime syntax: the compiler inspects the body and records which parameters a returned view may point into. Because either input might be returned here, `pick` keeps both `first` and `second` borrowed for as long as it is used.',
          'That inferred provenance is what powers the checks. If a view could outlive its owner, the compiler refuses. If the owner is changed while a view of it is still live, the compiler refuses. Normally you never write the lifetime; it is a property of the function body.',
        ],
        compare: compare(
          `func FirstWord(line string) string {
	for i, r := range line {
		if r == ' ' {
			return line[:i]
		}
	}
	return line
}

// The returned string shares line’s bytes. Nothing tracks that.`,
          `fn first_word(line: str) -> view str {
    for i in 0..line.len() {
        if line[i] == ' ' { return line[0..i] }
    }
    line
}

fn own_it(line: str) -> str {
    first_word(line).to_owned()
}

fn words(line: str) -> Vec<str> {
    line.split(" ").to_vec()
}`,
          { goLabel: 'firstword.go', bloodLabel: 'views.blood', note: '`to_owned()` turns a borrowed `view str` into an independent `str` when needed.' },
        ),
        keyPoints: [
          'No lifetime names; the compiler infers where each returned view comes from',
          'A view parameter can only be returned if the signature says so with `view`',
          'Use `.to_owned()` for a string copy and `.to_vec()` for a `Vec` copy from a slice',
          '`view_of()` and `view_of_mut()` create a slice view of a `Vec`',
        ],
      },
      {
        title: 'When the checker says no',
        kicker: 'live_view and view_escapes',
        body: [
          'Two diagnostics come up constantly. `live_view` means you tried to mutate or move an owner while a view of it was still needed, because the mutation might reallocate and invalidate the view. Finish with the view, clone what you need, or drop it first.',
          '`view_escapes` means a function tried to return a view of something it owns locally. The local is freed when the function returns, so the view would point at nothing. Either return an owned `str` (moving the value out) or take the data as a parameter and return `view str` from that parameter.',
        ],
        code: blood(
          `// rejected: live_view
fn grow() -> str {
    let names: Vec<str> = ["ada"]
    let first = names[0]       // first is a view into names
    names.push("grace")        // cannot mutate while first is live
    first.clone()
}

// accepted: finish with the view before mutating
fn grow_fixed() -> str {
    let names: Vec<str> = ["ada"]
    let first = names[0].clone()
    names.push("grace")
    first
}

// rejected: view_escapes
fn broken() -> view str {
    let local = std.text.join(["a", "b"], "-")
    local
}

// accepted: return an owned value, or hand a parameter back as a view
fn owned() -> str {
    std.text.join(["a", "b"], "-")
}`,
          { label: 'diagnostics.blood', runnable: false },
        ),
        keyPoints: [
          '`live_view`: mutate or move the owner after the view is no longer used',
          '`view_escapes`: return `str`/`Vec<T>` by value, or return a view of a parameter',
          '`.clone()` on a view produces an owned value; `to_owned()` does the same explicitly',
          'A view of a `Vec` element keeps the whole vector borrowed; clone early if you need to resize',
        ],
      },
      {
        title: 'Edit through a slice; read text safely',
        kicker: 'Mutability and bytes',
        body: [
          'A read-only slice cannot change its elements. To let a function edit in place, the caller makes a mutable view with `view_of_mut()` and passes it as `mut hits: [u64]`. The original `Vec` sees the changes, and the borrow checker still prevents anyone from resizing the vector during the call.',
          'Text has one more trap: `.len()` and slicing work in bytes. A multi-byte character such as `ï` can make a cut land inside a code point, which traps with `utf8_boundary`. Move the cut to a character boundary with `floor_char_boundary` before slicing, or iterate with `.chars()` / `.char_indices()`.',
        ],
        code: blood(
          `fn bump(mut hits: [u64]) { hits[0] += 1 }

test "edit through a slice" {
    let counts: Vec<u64> = [1, 2]
    let hits = counts.view_of_mut()
    bump(mut hits)
    assert counts[0] == 2
}

test "a slice cannot cut a character" {
    let word = "naïve"
    assert word.len() == 6
    let count: u64 = 0
    for _ in word.chars() { count += 1 }
    assert count == 5
    let end = word.floor_char_boundary(3)
    assert word[0..end] == "na"
}`,
          { label: 'mut_views.blood', runnable: false },
        ),
        keyPoints: [
          '`view_of_mut()` gives a mutable `[T]` view tied to its owner',
          '`.len()` counts UTF-8 bytes; `.chars()` yields code points',
          '`floor_char_boundary(n)` moves a byte index down to a safe cut',
          '`std.text.into_bytes(move text)` converts an owned string into bytes without a copy when possible',
        ],
      },
    ],
    checkpoint: {
      question:
        'Why does this function fail to compile? `fn broken() -> view str { let local = std.text.join(["a", "b"], "-"); local }`',
      options: [
        'A `view str` cannot be returned from any function',
        '`std.text.join` only works on `Vec<str>`, not an array',
        '`local` is owned by the function and is freed when it returns, so the returned view would point at freed memory (`view_escapes`)',
        'It needs a lifetime parameter written after `-> view str`',
      ],
      answer: 2,
      explanation:
        '`local` is a local owned value. Returning a view of it would leave a dangling borrow, so the compiler rejects it with `view_escapes`. Return an owned `str` instead (move `local` out), or accept the text as a parameter and return `view str` of that parameter. No lifetime syntax is needed.',
    },
    commands: [
      { label: 'Run the views example', command: 'blood test -k views' },
      { label: 'Show std text helpers', command: "blood map 'std.text.*' --sig" },
    ],
  },
  {
    id: 'failures',
    order: 9,
    level: 'ownership',
    concept: 'Failures',
    title: 'Failures without nil',
    subtitle:
      'Errors live in the signature. `?` passes a failure on, `??` supplies a default, `catch` must cover every failure, and traps stay separate from all of it.',
    minutes: 11,
    objectives: [
      'Declare failures with `fails { ... }` and propagate them with `?`.',
      'Choose between `??`, `catch`, `try`, `Option<T>` and `Result<T, E>`.',
      'Distinguish a recoverable failure from a trap such as an out-of-bounds index.',
    ],
    diagram: 'failures',
    labId: 'failures',
    scenes: [
      {
        title: 'From (T, error) to fails { E }',
        kicker: 'fail and ?',
        body: [
          'A Go function that can fail returns `(T, error)`, and every caller repeats `if err != nil`. Blood moves the error types into the signature after `fails`. `fail TooBig { n }` stops the current function with that failure value, and `?` after a call passes the same failure to the caller.',
          'A failure is an ordinary struct or enum, so it can carry whatever fields help the caller decide what to do. The compiler verifies that every `?` and `fail` is covered by the function\'s `fails` row. Forgetting one produces `unhandled_failure` right where the call is made.',
        ],
        compare: compare(
          `func checked(n int) (int, error) {
	if n > 100 {
		return 0, TooBig{n}
	}
	return n * 2, nil
}

v, err := checked(5)
if err != nil {
	return err
}
fmt.Println(v)`,
          `struct TooBig { n: u64 }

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
}`,
          { goLabel: 'checked.go', bloodLabel: 'checked.blood', runnable: true, note: 'No `if err != nil` blocks: `?` carries the failure and `fails` lists the possible types.' },
        ),
        keyPoints: [
          '`fails { TooBig }` is part of the function type; callers see every failure it may produce',
          '`fail TooBig { n }` raises a failure value; `?` propagates one from a call',
          '`?? fallback` handles any failure from a call, or `.None` from an `Option`',
          'The compiler\'s `unhandled_failure` names the missing type and where to add it',
        ],
      },
      {
        title: 'Decide with try and catch',
        kicker: 'Handling each failure',
        body: [
          'When a function wants to answer a failure itself, `try { ... } catch { ... }` runs a block and matches the failure that comes out. Each arm is a failure type pattern, such as `Empty {}` or `TooLong { max }`; all failures the block can raise must be covered. End with `_ => ?` to handle some failures and pass the rest upward.',
          'For a single call, skip the block and write `call() catch { ... }`. To turn a failure into a value you can store instead of raising it, prefix the call with `try`: `try checked(n)` has type `Result<u64, TooBig>` with `.Ok(v)` or `.Err(e)`.',
        ],
        code: blood(
          `struct Empty {}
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
          { label: 'usernames.blood', runnable: false },
        ),
        keyPoints: [
          '`try { ... } catch { ... }` is an expression and must cover every failure from the block',
          'Patterns destructure failure fields: `TooLong { max } => ...`',
          '`_ => ?` handles some failures and propagates all remaining ones',
          '`try` can also be a modifier: `try checked(n)` yields a `Result`',
          '`catch` arms on a single call: `parse(text) catch { _ => fail NotANumber { text } }`',
        ],
      },
      {
        title: 'Option, Result and the four ways to say no',
        kicker: 'Picking the right shape',
        body: [
          '`Option<T>` holds `.Some(x)` or `.None`; it is for ordinary absence, like a missing key. `?` also works on `Option`: if the value is `.None`, the enclosing function returns `.None`. `??` gives a fallback for an `Option` or for a failing call, but not for a `Result` value.',
          '`Result<T, E>` is a failure stored as a value. Blood\'s guidance is to reach for `fails` first, because it propagates with `?` and composes cleanly. Use `Result` when outcomes need to be collected in a list or sent somewhere, and `Option` only when absence is not an error.',
        ],
        code: blood(
          `struct TooBig { n: u64 }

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
          { label: 'options_results.blood', output: 'ok · 1 test passed' },
        ),
        keyPoints: [
          '`fails { E }` — nearly everything that can fail; propagates with `?` and handles with `??`/`catch`',
          '`Option<T>` — absence that is ordinary; `.Some` / `.None`; `??` works on it',
          '`Result<T, E>` — outcomes you keep; `.Ok` / `.Err`; produced by `try` and matched with `is` or `match`',
          '`?` works on both failures and `Option`; `??` does not accept a `Result`',
        ],
      },
      {
        title: 'Failures are not traps',
        kicker: 'What cannot be caught',
        body: [
          'A failure is part of a function\'s contract and some caller must handle it. A trap is a bug: index out of bounds, integer overflow, division by zero, a failed `assert`, or a violated `requires`/`ensures` contract. Traps stop the program immediately, cannot be caught, and skip `defer` cleanup.',
          'This maps to Go\'s split between returned errors and panics, but sharper: there is no `recover` for traps and no way to accidentally ignore a failure. `main` may return a `u8` exit code; an uncaught failure prints `blood failure: TypeName` and exits 1, while a trap exits 101.',
        ],
        compare: compare(
          `func main() {
	defer cleanup()
	xs := []int{1, 2}
	fmt.Println(xs[5]) // panic: index out of range
}`,
          `fn main() -> u8 {
    let xs: Vec<u64> = [1, 2]
    let i = xs.len() + 3
    xs[i]          // trap: bounds_check; no catch, no defer
    0
}`,
          { goLabel: 'trap.go', bloodLabel: 'trap.blood', note: 'A trap is not recoverable in Blood. Check the index or use `get_view` when the input is untrusted.' },
        ),
        keyPoints: [
          'Failures: `fail`, `?`, `??`, `catch`, `try` — checked and recoverable',
          'Traps: `bounds_check`, `integer_overflow`, `division_by_zero`, `assertion_failed`, contract violations',
          'Traps skip `defer`; do not use traps for expected error paths',
          'A `test` block needs no `fails` row: `?` inside a test fails that test',
        ],
      },
    ],
    checkpoint: {
      question: 'Which statement about `try checked(5)` and `??` is correct?',
      options: [
        '`try checked(5)` has type `u64`; `??` handles it like a call that can fail',
        '`try checked(5)` produces a `Result<u64, TooBig>`; `??` does not accept a `Result`',
        '`try checked(5)` catches the failure and returns 0 automatically',
        '`try checked(5)` only compiles inside a function with a `fails` row',
      ],
      answer: 1,
      explanation:
        '`try` turns a failing call into an ordinary `Result` value (`.Ok(5)` or `.Err(TooBig { .. })`). `??` works with failing calls and `Option`, but not with a `Result`; use `match`, `is`, or `catch` to handle a `Result`.',
    },
    commands: [
      { label: 'Run only failing tests from last time', command: 'blood test --failed' },
      { label: 'Stop at the first failing test', command: 'blood test -x' },
    ],
  },
  {
    id: 'services',
    order: 10,
    level: 'ownership',
    concept: 'Services',
    title: 'Services & layers: effects in the signature',
    subtitle:
      '`needs` says what a function may reach; `provide` decides which layer it gets. Tests swap the clock, disk and terminal without mocks or globals.',
    minutes: 12,
    objectives: [
      'Declare the outside services a function uses with `needs { ... }`.',
      'Write a `service` and a `layer`, then swap layers with `provide` in tests.',
      'Use standard test layers such as `MemFs`, `Clock.Fixed`, `Clock.Test` and `Stdio.Capture`.',
    ],
    diagram: 'services',
    labId: 'services',
    scenes: [
      {
        title: 'needs lists what a function can reach',
        kicker: 'Effects in the type',
        body: [
          'In Go, a function can call `time.Now`, read a file or write to stdout without telling you. Blood requires any such call to appear after `needs`, for example `needs { std.sys.Clock }`. A function with no `needs` row is pure: it cannot tell the time, touch the disk, print, or start tasks.',
          'Calling a service without listing it is a compile error, `service_wiring`, not a code-review comment. The compiler resolves service calls at compile time, so there is no runtime lookup table or dependency-injection container.',
        ],
        compare: compare(
          `func Stamp(label string) string {
	return fmt.Sprintf("%s at %d", label, time.Now().UnixNano())
}`,
          `fn stamp(label: str) -> str needs { std.sys.Clock } {
    "$label at \${std.sys.Clock.now()}"
}

test "a clock that always says zero" {
    provide { std.sys.Clock.Fixed } {
        assert stamp("saved") == "saved at 0"
    }
}`,
          { goLabel: 'stamp.go', bloodLabel: 'stamp.blood', runnable: true, note: 'The test supplies `Clock.Fixed`; `stamp` itself never names a particular clock.' },
        ),
        keyPoints: [
          '`needs { S1, S2 }` goes after the return type and before `fails`',
          'A missing service is a `service_wiring` compile error naming the call and the fix',
          'The caller of a function with `needs` must itself need or provide those services',
          'Tests can `provide` a layer directly without the function declaring anything new',
        ],
      },
      {
        title: 'Services, layers and provide',
        kicker: 'Your own seams',
        body: [
          'A `service` is a named list of operation signatures. A `layer` implements those operations for a particular situation, such as a fixed exchange-rate table or a live HTTP client. `provide { Layer } { ... }` installs a layer for a block, and every service call inside resolves to it.',
          'This is the dependency-injection seam where Go would use an interface plus a fake struct. The difference is that the function only names the service, and the test chooses the layer. One `layer` can be swapped for another without changing any caller, and each `provide` block gets fresh state.',
        ],
        code: blood(
          `namespace ratesdemo

service Rates {
    fn usd_per(currency: str) -> f64;
}

layer Rates.Table: Rates {
    fn usd_per(currency: str) -> f64 {
        if currency == "EUR" { 1.25 } else { 1.0 }
    }
}

fn in_usd(amount: f64, currency: str) -> f64 needs { Rates } {
    amount * Rates.usd_per(currency)
}

test "convert with a fixed table" {
    provide { Rates.Table } {
        assert in_usd(8.0, "EUR") == 10.0
        assert in_usd(8.0, "USD") == 8.0
    }
}`,
          { runnable: true, label: 'rates.blood' },
        ),
        keyPoints: [
          '`service Name { fn op(args) -> Ret; }` declares operations; each signature ends with a semicolon',
          '`layer Service.Kind: Service { fn op(...) { ... } }` implements them',
          'Layers are named `Service.Kind`: `.Live`, `.Memory`, `.Fixed`, `.Test` by convention',
          '`provide { Layer } { ... }` installs a layer for that block; layers tear down in reverse order',
        ],
      },
      {
        title: 'The standard library ships test layers',
        kicker: 'Swap the world',
        body: [
          'The standard services each come with real and test layers. `std.sys.Fs` can be `MemFs`, an in-memory file system where each `provide` starts empty, or `SystemFs` for the real disk. `std.sys.Clock` can be `Clock.Fixed` (always zero), `Clock.Test` (advances when told), or `Clock.Live`.',
          '`Stdio` has `Capture` to read back printed text, `Null` to discard it, and `Full`/`BrokenPipe` to simulate failures. `Random` has `Random.Fixed`; `Env` has `Env.Test`. For a Go developer this replaces `t.TempDir`, hand-written fakes and injecting `time.Now` as a function field.',
        ],
        code: blood(
          `fn page_size() -> u64 needs { std.sys.Fs } {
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
          { runnable: true, label: 'page_size.blood' },
        ),
        keyPoints: [
          '`MemFs`: in-memory disk, fresh for every `provide` block',
          '`Clock.Fixed` / `Clock.Test`: deterministic time; `Clock.Test.advance(...)` moves it',
          '`Stdio.Capture.stdout_text()?` reads back output; `Stdio.Full` and `Stdio.BrokenPipe` simulate failure',
          '`Random.Fixed`, `Env.Test` and `MemFs` remove the usual sources of flaky tests',
          'In `main`, services with a default layer such as `Stdio` are wired to the real implementation automatically',
        ],
      },
      {
        title: 'Layers can remember, wrap and bundle',
        kicker: 'In depth',
        body: [
          'A layer may take parameters and keep state with a `let` inside it; that state lives as long as its `provide` block. A layer may also need the same service it provides, which lets it sit in front of another layer, change some operations and pass the rest through with `..`. That is how logging, retry and caching layers are written.',
          'A `bundle` gives several layers one name, and a service can declare a default layer for `main`. The rules are small: a layer may fail in fewer ways than its service allows, never more; dependencies between layers are sorted for you; and layers clean up in reverse order.',
        ],
        code: blood(
          `service Store {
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
          { label: 'layers.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          'State inside a layer (`let used = Atomic.new(0u64)`) is fresh for each `provide`',
          'A layer that needs its own service wraps the layer below; `..` forwards unmentioned operations',
          '`pub service Greeter default Greeter.Plain { ... }` chooses the layer for `main`',
          '`bundle Name = { LayerA, LayerB }` groups layers for repeated `provide` blocks',
          'In `main`, services with a default layer are wired automatically; custom services need an explicit `provide`',
        ],
      },
    ],
    checkpoint: {
      question: 'What does `provide { std.sys.Clock.Fixed } { ... }` do inside a test?',
      options: [
        'Sets a global flag so `Clock.now()` returns zero for the rest of the process',
        'Installs the `Fixed` clock layer for that block only; calls inside resolve to it, and the previous layer is restored afterwards',
        'Copies the source of `Clock.Fixed` into the test and skips type checking',
        'Is only allowed in `main`; tests always use the real clock',
      ],
      answer: 1,
      explanation:
        '`provide` installs a layer for its lexical block. Service calls inside resolve to that layer at compile time, state is fresh per block, and layers tear down in reverse order when the block ends. Other tests and `main` keep their own layers.',
    },
    commands: [
      { label: 'Run the service examples', command: 'blood test -k "clock or file"' },
      { label: 'Show standard service signatures', command: "blood map 'std.sys.*' --sig" },
    ],
  },
  {
    id: 'generics',
    order: 11,
    level: 'ownership',
    concept: 'Generics',
    title: 'Generics, traits & derives',
    subtitle:
      'Type parameters, bounds, traits with default methods and compiler-generated derives cover most of what Go does with interfaces, type sets and code generation.',
    minutes: 11,
    objectives: [
      'Write generic functions with explicit trait bounds.',
      'Define traits with default methods, implement them for your types and use `Self`.',
      'Choose between a trait and a service, and know the derives Blood can write for a type.',
    ],
    diagram: 'generics',
    scenes: [
      {
        title: 'Type parameters with explicit bounds',
        kicker: 'fn name<T: Bound>',
        body: [
          'Go 1.18 brought type parameters, and Blood has them too. The syntax is close: `fn largest<T: std.Ord + std.Copy>(xs: [T]) -> Option<T>`. The bound lists exactly which capabilities the body may use. Without `std.Ord`, comparing `x > best` is a compile error; without `std.Copy`, keeping `best` while iterating is rejected.',
          'Blood specializes generic code for each set of concrete types, so a generic function costs what a hand-written one costs. There is no boxing, no type switch and no `any` unless you model it with an enum or trait object.',
        ],
        compare: compare(
          `func Largest[T cmp.Ordered](xs []T) (T, bool) {
	var best T
	if len(xs) == 0 {
		return best, false
	}
	best = xs[0]
	for _, x := range xs[1:] {
		if x > best {
			best = x
		}
	}
	return best, true
}`,
          `fn largest<T: std.Ord + std.Copy>(xs: [T]) -> Option<T> {
    if xs.is_empty() { return .None }
    let best = xs[0]
    for x in xs { if x > best { best = x } }
    .Some(best)
}

test "numbers of any kind" {
    assert largest([3u64, 9, 4]) == .Some(9)
    assert largest([-3i32, -9]) == .Some(-3)
    let none: Vec<u8> = []
    assert largest(none) == .None
}`,
          { runnable: true, note: 'The empty case is `.None` in the return type instead of a second boolean result.' },
        ),
        keyPoints: [
          'Type parameters come after the name: `struct Pair<A, B>`, `fn swap<A, B>(...)`',
          'Bounds list traits with `+`: `T: std.Ord + std.Copy`',
          'A bare `T` can be stored and moved, but not compared, cloned or printed',
          'A plain `T` promises discardability; use `T: ?Discard` to pass linear values through generics',
        ],
      },
      {
        title: 'Traits are interfaces with default bodies',
        kicker: 'trait and impl',
        body: [
          'A `trait` lists functions a type can provide. `Self` stands for the implementing type. Inside `impl Trait for Type`, methods are written as free functions whose first parameter is `Self`. A trait method may ship a default body, so implementers only override what differs.',
          'This replaces Go interfaces and embedding for static polymorphism. You cannot forget a method: `impl Shape for Square` must provide every function without a default. The compiler reports `trait_impl` errors with a hint naming the missing trait when a generic bound is not satisfied.',
        ],
        code: blood(
          `trait Shape {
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
          { label: 'shapes.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          '`trait Name { fn op(x: Self) -> Ret; ... }` declares a contract; default bodies need no semicolon-only form',
          '`impl Trait for Type { fn op(x: Self) -> Ret { ... } }` supplies the methods',
          '`Self` is reserved for the implementing type inside traits and impls',
          'Both files and types are statically dispatched; generic code is specialized per concrete type',
        ],
      },
      {
        title: 'Traits or services?',
        kicker: 'Two lists of functions',
        body: [
          'Both traits and services look like lists of function signatures, so the rule is about ownership of the idea. A trait belongs to a type: every `Square` has the same `area`. A service belongs to a situation: `main` uses the real clock, a test freezes it. If you would want to swap the implementation in a test, make it a service.',
          'For iteration, implement `std.Iter<T>` with a `next(mut self) -> Option<T>` method and your type works in `for` loops. For common boilerplate, reach for `@derive`: `Copy`, `Eq`, `Ord`, `Hash`, `Show`, `Default`, `std.Json`, `std.SoA`, `std.Draw`, `cli.Command`, `http.Api`, `sql.Row` and others write code from the shape of your type.',
        ],
        code: blood(
          `struct Countdown { n: u64 }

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
          { label: 'countdown.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          'Trait = property of a type; service = capability of the surrounding program',
          'Common traits: `Eq`, `Ord`, `Hash`, `Copy`, `Show` (`std.text.show`), `Default`, `Clone`, `Discard`, `Iter<T>`',
          '`Clone` is automatic for non-linear types whose fields are cloneable; it is not derived',
          '`@derive(std.Json)`, `@derive(cli.Command)`, `@derive(http.Api)`, `@derive(sql.Row)` write larger integrations',
        ],
      },
      {
        title: 'Write it once, specialize for free',
        kicker: 'Under the hood',
        body: [
          'When Blood compiles `largest([3u64, 9, 4])` and `largest([-3i32, -9])`, it emits a version for `u64` and a version for `i32`. The bounds are checked once per call site, and the generated code is as direct as if you had written two functions by hand.',
          'That is also why bounds matter: each operation on `T` must be backed by a trait method the compiler can resolve. The same machinery powers `@derive`, which is just a Blood function that reads a type and returns code. The later Derives lesson takes that apart.',
        ],
        code: blood(
          `struct Pair<A, B> { first: A, second: B }

fn swap<A, B>(move p: Pair<A, B>) -> Pair<B, A> {
    let Pair { first, second } = move p
    Pair { first: move second, second: move first }
}

test "works for any two types" {
    let p = swap(Pair { first: "one", second: 1u64 })
    assert p.first == 1
    assert p.second == "one"
}`,
          { label: 'pair.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          'Generic code is monomorphized: one specialized copy per concrete set of type arguments',
          'Trait bounds are the complete list of operations the body may perform on a type parameter',
          '`?Discard` relaxes the default `Discard` bound so linear types can pass through',
          '`blood show --expanded NAME` shows what derives and generics produced',
        ],
        note: 'No operator traits exist in 0.0.25 (`std.Add` and friends are not there yet); operators work on built-in numeric types, and custom comparison comes from `Eq`/`Ord` derives.',
      },
    ],
    checkpoint: {
      question: 'You need a time source that production uses as the real clock, while tests freeze it. Should it be a trait or a service?',
      options: [
        'A trait, because `Clock` is a type with a `now()` method',
        'A service, because the implementation depends on the situation (production vs test) and should be swapped with `provide`',
        'Neither; pass `time.Now` as a function parameter to every function',
        'A generic type parameter with `std.Copy`',
      ],
      answer: 1,
      explanation:
        'A trait belongs to a type and every value of that type behaves the same way. A service describes a capability of the program\'s environment; `main` uses `Clock.Live`, a test provides `Clock.Fixed` or `Clock.Test`. That is exactly what `std.sys.Clock` is.',
    },
    commands: [
      { label: 'Show the std trait names', command: "blood map 'std.*' --sig" },
      { label: 'Expand derives and generics for a name', command: 'blood show --expanded largest' },
    ],
  },
  {
    id: 'linear',
    order: 12,
    level: 'ownership',
    concept: 'Linear types',
    title: 'Linear values, defer & errdefer',
    subtitle:
      'Some things must be finished: files, locks, tasks. Mark them `linear` and the compiler refuses to let you forget or duplicate their cleanup.',
    minutes: 10,
    objectives: [
      'Declare a `linear struct` and consume it exactly once with `move`.',
      'Use `defer` for unconditional cleanup and `errdefer` for failure-only rollback.',
      'Explain why traps skip cleanup and why linear types have no `.clone()`.',
    ],
    diagram: 'linear',
    labId: 'ownership',
    scenes: [
      {
        title: 'Values that must be used exactly once',
        kicker: 'linear struct',
        body: [
          'Most values can be dropped whenever their owner goes away. A file descriptor, a lock guard or a task is different: dropping it without closing, unlocking or joining is a bug. Marking a struct `linear` makes the compiler check that every value is consumed exactly once.',
          'Constructing and taking apart a linear value is restricted to the package and namespace that define it. Callers may borrow it to read fields, but to finish it they must hand it back with `move`. A linear value cannot be cloned, and a forgotten one produces `linear_not_consumed`; using one twice produces `use_after_move`.',
        ],
        compare: compare(
          `type Ticket struct{ Seat int }

func (t Ticket) Redeem() int { return t.Seat }

func Use() int {
	t := Ticket{Seat: 12}
	return t.Redeem() // easy to add a second call;
	// forgetting to redeem is also allowed
}`,
          `linear struct Ticket { seat: u64 }

fn Ticket.buy(seat: u64) -> Ticket { Ticket { seat } }

fn Ticket.redeem(move t: Ticket) -> u64 {
    let Ticket { seat } = move t
    seat
}

test "bought and redeemed" {
    let t = Ticket.buy(12)
    assert t.redeem() == 12
}`,
          { goLabel: 'ticket.go', bloodLabel: 'ticket.blood', output: 'ok · 1 test passed', runnable: false, note: 'A second `t.redeem()` or simply dropping `t` would be a compile error.' },
        ),
        keyPoints: [
          '`linear struct Ticket { ... }` — must be consumed exactly once on every exit path',
          'Taking it apart (`let Ticket { seat } = move t`) or passing it to `move` consumes it',
          'Only code in the defining package and namespace can construct or destructure a linear value',
          'A linear value has no `.clone()`; borrowing for reads is still allowed',
          'Standard library file handles, tasks, locks and shared handles are linear',
        ],
      },
      {
        title: 'defer runs on every way out',
        kicker: 'Cleanup, in reverse',
        body: [
          '`defer action` schedules an action for when the current scope ends, whether by falling off the end, `return`, `?`, `fail`, `break` or `continue`. Multiple defers run in last-in-first-out order, just like Go. A `defer` also counts as consuming a linear value, so cleanup can sit on the line next to acquisition.',
          'The argument expression is evaluated when `defer` is scheduled, not when it runs. That is the same rule as Go, and it is why `defer log.push("close")` pushes at scope exit while the string literal is already fixed. A defer inside a loop runs at the end of each iteration\'s block, not at function exit.',
        ],
        compare: compare(
          `func steps(log *[]string, stopEarly bool) {
	*log = append(*log, "open")
	defer func() { *log = append(*log, "close") }()
	if stopEarly {
		return
	}
	*log = append(*log, "work")
}`,
          `fn steps(mut log: Vec<str>, stop_early: bool) {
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
          { goLabel: 'steps.go', bloodLabel: 'steps.blood', runnable: true, note: 'No closure wrapper needed: `defer` takes the call directly.' },
        ),
        keyPoints: [
          'Defers run LIFO when the scope exits, including early returns, `?`, `fail`, `break` and `continue`',
          'Arguments to the deferred call are evaluated when `defer` is scheduled',
          '`defer` satisfies a linear value\'s consumption check',
          'Traps skip defers; traps mean the program state is no longer trustworthy',
        ],
      },
      {
        title: 'errdefer undoes half-finished work',
        kicker: 'Rollback on failure only',
        body: [
          'Some cleanup is needed only when the rest of the operation fails. `errdefer action` runs when the scope exits through a failure, but not when it returns normally. That makes rollback code local to the step it undoes instead of scattered across early returns.',
          'In the file example, `defer std.sys.Fs.close_quiet(move file)` schedules the handle\'s close unconditionally. The linear `file` is consumed by the defer, so the compiler knows it cannot leak even if `write_all` fails. In the reservation example, `errdefer` gives the seat back when the card is declined.',
        ],
        code: blood(
          `namespace booking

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
          { label: 'booking.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          '`errdefer` runs only when the scope exits by failing, not on success or plain return',
          'Use `defer` for close/unlock, `errdefer` for rollback of partial work',
          '`try { ... } catch { Type { .. } => ... }` turns the different exits into one value',
          'Cleanup ordered with `defer` is guaranteed even when `?` leaves early',
        ],
      },
      {
        title: 'Opening a file safely',
        kicker: 'Putting it together',
        body: [
          'Opening a file returns a linear handle or fails with `std.sys.IoError`. The next line hands the handle to `defer close_quiet(move file)`, which consumes it. The write uses `?` to propagate any I/O failure; whether the write succeeds or fails, the close runs before `save` returns.',
          'In a test, `MemFs` replaces the real filesystem. This pattern — acquire, schedule close immediately, then work with `?` — is the Blood replacement for Go\'s `f, err := os.Open(...); if err != nil { ... }; defer f.Close()`.',
        ],
        code: blood(
          `namespace files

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
          { label: 'save.blood', output: 'ok · 1 test passed', runnable: false },
        ),
        keyPoints: [
          'Open returns a linear handle; `defer close_quiet(move file)` consumes it',
          'If `write_all` fails with `?`, the deferred close still runs',
          '`MemFs` makes the test deterministic and leaves no temporary files',
          'A `mut` borrow that moves a field must leave a replacement; use `std.mem.take` or `std.mem.replace`',
        ],
      },
    ],
    checkpoint: {
      question: 'A function pushes a seat, executes `errdefer { seats.pop() }`, and then returns normally without failing. What happens?',
      options: [
        'The `errdefer` runs at every exit, so the seat is removed',
        'The `errdefer` does not run because the scope did not exit through a failure',
        'The `errdefer` runs at the next function call that fails',
        'The compiler rejects `errdefer` unless there is also a plain `defer`',
      ],
      answer: 1,
      explanation:
        '`errdefer` is failure-only. On a normal return, the seat stays pushed; if the function fails later, the `errdefer` runs and removes it. A plain `defer` would run on every exit.',
    },
    commands: [
      { label: 'Run the defer example', command: 'blood test -k steps' },
      { label: 'Show file-system service operations', command: "blood map 'std.sys.Fs.*' --sig" },
    ],
  },
];
