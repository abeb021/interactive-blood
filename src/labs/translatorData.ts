export interface TranslateStep {
  title: string;
  /** First Go line containing this text is highlighted. */
  goMatch: string;
  /** First Blood line containing this text is highlighted. */
  bloodMatch: string;
  body: string;
}

export interface TranslateSample {
  id: string;
  label: string;
  tagline: string;
  go: string;
  blood: string;
  steps: TranslateStep[];
}

export const TRANSLATE_SAMPLES: TranslateSample[] = [
  {
    id: 'hello',
    label: 'Hello, world',
    tagline: 'package → namespace · fmt → Stdio',
    go: `package main

import "fmt"

func greet(name string) string {
	return "Hello, " + name
}

func main() {
	fmt.Println(greet("Go"))
}`,
    blood: `namespace hello

fn greet(name: str) -> str {
    "Hello, $name"
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("\${greet("Go")}\\n")?
}

test "greets Go" {
    assert greet("Go") == "Hello, Go"
}`,
    steps: [
      {
        title: 'Names instead of imports',
        goMatch: 'package main',
        bloodMatch: 'namespace hello',
        body: 'A Go file opens with `package main` and imports the packages it calls. A Blood file opens a namespace and calls every external name through its full dotted path — no import block exists.',
      },
      {
        title: 'Same function, less ceremony',
        goMatch: 'func greet',
        bloodMatch: 'fn greet',
        body: '`fn` replaces `func`, types come after the parameter name, and the last expression in the block is the result. No explicit `return` is needed for a single expression.',
      },
      {
        title: 'Printing is a declared effect',
        goMatch: 'fmt.Println',
        bloodMatch: 'Stdio.write_out',
        body: '`fmt.Println` becomes `std.sys.Stdio.write_out`. Writing is an outside effect, so `main` lists `std.sys.Stdio` in `needs`. Writing can fail with `std.sys.IoError`, so that appears in `fails` and the call ends in `?`.',
      },
      {
        title: 'Tests live in the same file',
        goMatch: 'func main()',
        bloodMatch: 'test "greets Go"',
        body: 'There is no second `_test.go` file and no `testing` import. `test "name" { assert ... }` sits beside the function it checks, and `blood test` runs it.',
      },
    ],
  },
  {
    id: 'variables',
    label: 'Variables & types',
    tagline: ':= → let · []int → Vec<u64>',
    go: `package main

import "fmt"

func main() {
	lives := 9
	lives -= 1

	var port uint16 = 8080
	scores := []int{31, 4, 15}
	scores = append(scores, 99)

	fmt.Println(lives, port, len(scores))
}`,
    blood: `namespace vars

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    let lives: u64 = 9
    lives -= 1

    let port: u16 = 8080
    let scores: Vec<u64> = [31, 4, 15]
    scores.push(99)

    std.sys.Stdio.write_out("$lives $port \${scores.len()}\\n")?
}`,
    steps: [
      {
        title: 'let is mutable by default',
        goMatch: 'lives := 9',
        bloodMatch: 'let lives: u64 = 9',
        body: '`:=` and `var` both become `let`. A Blood binding can be reassigned without extra syntax; there is no `let mut`. The type can be inferred or written after a colon.',
      },
      {
        title: 'Widths are explicit types',
        goMatch: 'var port uint16 = 8080',
        bloodMatch: 'let port: u16 = 8080',
        body: 'Go\'s fixed-width integers carry over: `uint16` is `u16`, `int64` is `i64`, `float64` is `f64`. There is no `usize`: lengths and indices are `u64`, and mixing widths needs an explicit conversion such as `.to_u64()`.',
      },
      {
        title: 'Slice literal becomes Vec',
        goMatch: 'scores := []int{31, 4, 15}',
        bloodMatch: 'let scores: Vec<u64> = [31, 4, 15]',
        body: 'A growable list is `Vec<T>`. The literal looks like Go\'s slice literal and gets its element type from the binding. `append` is not a built-in here: the owner changes itself with `.push(99)`.',
      },
      {
        title: 'Print without fmt verbs',
        goMatch: 'fmt.Println(lives, port, len(scores))',
        bloodMatch: 'std.sys.Stdio.write_out',
        body: 'Instead of `fmt` verbs and a list of arguments, Blood interpolates values into one string: `$lives`, `$port`, and `${scores.len()}` for an expression. The trailing `\\n` is an ordinary escape.',
      },
    ],
  },
  {
    id: 'errors',
    label: 'Errors',
    tagline: '(T, error) → fails { E } · ?',
    go: `package main

import (
	"errors"
	"fmt"
)

var ErrTooBig = errors.New("too big")

func checked(n int) (int, error) {
	if n > 100 {
		return 0, ErrTooBig
	}
	return n * 2, nil
}

func main() {
	v, err := checked(5)
	if err != nil {
		fmt.Println("error:", err)
		return
	}
	fmt.Println(v)
}`,
    blood: `namespace errors

struct TooBig { n: u64 }

fn checked(n: u64) -> u64 fails { TooBig } {
    if n > 100 { fail TooBig { n } } else { n * 2 }
}

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError } {
    let v = checked(5) ?? 0
    std.sys.Stdio.write_out("$v\\n")?
}

test "both paths" {
    assert (checked(5) ?? 0) == 10
    assert (checked(500) ?? 0) == 0
}`,
    steps: [
      {
        title: 'The failure is a type, not a sentinel',
        goMatch: 'var ErrTooBig = errors.New("too big")',
        bloodMatch: 'struct TooBig { n: u64 }',
        body: 'In Go the error is often a package-level sentinel or a formatted string. In Blood each distinct failure is a struct or enum that can carry data — here the offending `n`. It is part of the function\'s type, not a global variable.',
      },
      {
        title: 'fails replaces the second return value',
        goMatch: 'func checked(n int) (int, error)',
        bloodMatch: 'fn checked(n: u64) -> u64 fails { TooBig }',
        body: 'The Blood signature returns `u64` and lists `TooBig` after `fails`. Callers can see every failure mode from the signature alone. `fail TooBig { n }` raises it; there is no error value to construct and return.',
      },
      {
        title: '?? handles it, ? propagates it',
        goMatch: 'if err != nil {',
        bloodMatch: 'checked(5) ?? 0',
        body: '`??` handles any failure from the call with a fallback value. Inside another function that returns `fails`, `checked(5)?` propagates the failure instead. There is no `if err != nil` block and no chance of using a zero result after a non-nil error.',
      },
      {
        title: 'Tests check both outcomes',
        goMatch: 'fmt.Println(v)',
        bloodMatch: 'test "both paths"',
        body: 'The test calls the function directly with an input that passes and one that fails. No mock error type, no string comparison against `"too big"`; `.Some`, `.Ok` or `??` express the expectation.',
      },
    ],
  },
  {
    id: 'services',
    label: 'Interfaces → services',
    tagline: 'interface + fake → service + layer + provide',
    go: `package main

import (
	"fmt"
	"time"
)

type Clock interface {
	Now() int64
}

type realClock struct{}

func (realClock) Now() int64 { return time.Now().UnixNano() }

func stamp(label string, c Clock) string {
	return fmt.Sprintf("%s at %d", label, c.Now())
}

func main() {
	fmt.Println(stamp("saved", realClock{}))
}`,
    blood: `namespace services

fn stamp(label: str) -> str needs { std.sys.Clock } {
    "$label at \${std.sys.Clock.now()}"
}

test "a clock that always says zero" {
    provide { std.sys.Clock.Fixed } {
        assert stamp("saved") == "saved at 0"
    }
}

pub fn main() needs { std.sys.Clock, std.sys.Stdio } fails { std.sys.IoError } {
    std.sys.Stdio.write_out("\${stamp("saved")}\\n")?
}`,
    steps: [
      {
        title: 'No interface, no clock parameter',
        goMatch: 'type Clock interface {',
        bloodMatch: 'fn stamp(label: str) -> str needs { std.sys.Clock }',
        body: 'Go defines an interface and threads a `Clock` argument through every caller. Blood declares the dependency in the signature after `needs`; the function just calls `std.sys.Clock.now()` and never names an implementation.',
      },
      {
        title: 'The test installs a layer, not a fake',
        goMatch: 'func stamp(label string, c Clock) string {',
        bloodMatch: 'provide { std.sys.Clock.Fixed }',
        body: 'Instead of writing a `fakeClock` struct and passing it in, the test wraps its body in `provide { std.sys.Clock.Fixed }`. Inside that block, `stamp` resolves to the fixed clock at compile time and always returns `"saved at 0"`.',
      },
      {
        title: 'main wires the real world',
        goMatch: 'func main() {',
        bloodMatch: 'pub fn main() needs { std.sys.Clock, std.sys.Stdio }',
        body: '`main` lists the services it needs. Standard services such as `Clock` and `Stdio` have default real layers, so the compiler wires them automatically; writing to the terminal still needs `Stdio` in the `needs` row.',
      },
      {
        title: 'Test clock variants are already in std',
        goMatch: 'fmt.Println(stamp("saved", realClock{}))',
        bloodMatch: 'assert stamp("saved") == "saved at 0"',
        body: '`Clock.Fixed` never moves, `Clock.Test` moves only when you call `advance`, and `Clock.Live` reads the wall clock. The same pattern exists for `Fs` (`MemFs`), `Stdio` (`Capture`) and `Random` (`Fixed`).',
      },
    ],
  },
  {
    id: 'slices',
    label: 'Slices & views',
    tagline: '[]int → [u64] · append → push / move',
    go: `package main

import "fmt"

func sum(xs []int) int {
	total := 0
	for _, x := range xs {
		total += x
	}
	return total
}

func main() {
	list := []int{1, 2, 3, 4}
	fmt.Println(sum(list), sum(list[1:3]))
}`,
    blood: `namespace views

fn sum(xs: [u64]) -> u64 {
    let total: u64 = 0
    for x in xs { total += x }
    total
}

fn add_guest(mut names: Vec<str>) { names.push("guest") }

test "one function, many sources" {
    let list: Vec<u64> = [1, 2, 3, 4]
    let fixed: [u64; 3] = [10, 20, 30]
    assert sum(list) == 10
    assert sum(list[1..3]) == 5
    assert sum(fixed) == 60
    assert sum(list[2..4]) == 7

    let names: Vec<str> = ["ada"]
    add_guest(mut names)
    assert names.len() == 2
}`,
    steps: [
      {
        title: 'The view is [T]',
        goMatch: 'func sum(xs []int) int {',
        bloodMatch: 'fn sum(xs: [u64]) -> u64 {',
        body: 'A Go slice parameter `[]int` becomes a Blood slice view `[u64]`. It borrows the elements; it does not own them and it cannot grow. The return type `u64` carries the total.',
      },
      {
        title: 'Same range loop, no underscore',
        goMatch: 'for _, x := range xs {',
        bloodMatch: 'for x in xs {',
        body: 'Values are yielded directly; there is no index/value pair unless you iterate over a range of indices. The loop body reads each borrowed element, and `total` is mutable without extra syntax.',
      },
      {
        title: 'One type for every source',
        goMatch: 'fmt.Println(sum(list), sum(list[1:3]))',
        bloodMatch: 'assert sum(list[1..3]) == 5',
        body: '`[u64]` accepts a `Vec<u64>`, a fixed `[u64; 3]` and a subslice using half-open ranges. Go also accepts slices and arrays, but Blood also makes the borrow explicit and rejects mutation while a view is alive.',
      },
      {
        title: 'Mutating needs mut, at both ends',
        goMatch: 'func main() {',
        bloodMatch: 'add_guest(mut names)',
        body: 'A function that changes a Vec declares `mut names` and callers write `add_guest(mut names)`. The caller keeps ownership; the borrow ends when the call returns. No hidden slice header aliases the caller\'s buffer.',
      },
    ],
  },
  {
    id: 'concurrency',
    label: 'Goroutines → scopes',
    tagline: 'go + WaitGroup → scope + fork + join',
    go: `package main

import (
	"fmt"
	"sync"
)

func square(n int) int { return n * n }

func main() {
	var wg sync.WaitGroup
	results := make([]int, 3)
	for i, n := range []int{2, 3, 4} {
		wg.Add(1)
		go func(i, n int) {
			defer wg.Done()
			results[i] = square(n)
		}(i, n)
	}
	wg.Wait()
	fmt.Println(results[0] + results[1] + results[2])
}`,
    blood: `namespace tasks

fn square(n: u64) -> u64 { n * n }

test "at most two at a time" {
    provide { std.tasks.Tasks.Deterministic } {
        let total = scope(max_concurrency = 2) {
            let a = fork { square(2) }
            let b = fork { square(3) }
            let c = fork { square(4) }
            a.join_ok() + b.join_ok() + c.join_ok()
        }
        assert total == 29
    }
}`,
    steps: [
      {
        title: 'Scope replaces the WaitGroup',
        goMatch: 'var wg sync.WaitGroup',
        bloodMatch: 'scope(max_concurrency = 2) {',
        body: 'A Go goroutine is not tied to the function that starts it, so you carry a `WaitGroup` and remember to call `Done`. A Blood `scope` owns every task started inside it and cannot finish until each one is joined, failed or cancelled.',
      },
      {
        title: 'fork returns a linear Task',
        goMatch: 'go func(i, n int) {',
        bloodMatch: 'let a = fork { square(2) }',
        body: '`fork { ... }` creates one task and returns a linear `Task` value. The closure captures only what it needs; no result slice and no index parameter are required because each fork has its own handle.',
      },
      {
        title: 'Joining is compulsory',
        goMatch: 'wg.Wait()',
        bloodMatch: 'a.join_ok() + b.join_ok() + c.join_ok()',
        body: 'Leaving a task unjoined is a compile error, not a leak you find in production. `join` returns a `Result` if the task can fail; `join_ok` is the short form for infallible work. The scope waits for all three before returning the total.',
      },
      {
        title: 'The test picks the scheduler',
        goMatch: 'fmt.Println(results[0] + results[1] + results[2])',
        bloodMatch: 'provide { std.tasks.Tasks.Deterministic }',
        body: 'Task code needs `std.tasks.Tasks`; this test provides the deterministic layer so the schedule is fixed by a seed. In `main` you provide `PoolTasks` for real threads. The same function works under both.',
      },
    ],
  },
  {
    id: 'modeling',
    label: 'Structs & enums',
    tagline: 'struct + switch → enum + exhaustive match',
    go: `package main

import "fmt"

type Payment struct {
	Kind   string
	Last4  string
	Bank   string
}

func describe(p Payment) string {
	switch p.Kind {
	case "cash":
		return "cash"
	case "card":
		return "card ending " + p.Last4
	default:
		return "transfer from " + p.Bank
	}
}

func main() {
	fmt.Println(describe(Payment{Kind: "card", Last4: "4242"}))
}`,
    blood: `namespace model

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

test "each shape" {
    assert describe(.Card("4242")) == "card ending 4242"
    assert describe(.Cash) == "cash"
}`,
    steps: [
      {
        title: 'One enum instead of a kind string',
        goMatch: 'type Payment struct {',
        bloodMatch: 'enum Payment {',
        body: 'The Go struct has every field for every kind, so `Cash` still carries empty `Last4` and `Bank`. A Blood enum lists the shapes: `Cash` has no data, `Card` carries `last4`, `Transfer` carries `bank` and `reference`.',
      },
      {
        title: 'Invalid combinations cannot be built',
        goMatch: 'Kind   string,',
        bloodMatch: 'Card { last4: str }',
        body: 'With an enum, a card without `last4` is not a representable value. There are no zero-value fields to remember and no `switch` that might forget a new kind.',
      },
      {
        title: 'match is exhaustive',
        goMatch: 'switch p.Kind {',
        bloodMatch: 'match p {',
        body: '`match p` takes the value apart by shape directly. The compiler checks that every variant has an arm; leaving one out is a `non_exhaustive_match` error, not a silent fall through to `default`.',
      },
      {
        title: 'Destructure, don\'t index',
        goMatch: 'return "card ending " + p.Last4',
        bloodMatch: '.Card(last4) => "card ending $last4"',
        body: 'Patterns bind fields by name: `.Card(last4)` for a tuple variant and `.Transfer { bank, .. }` for a struct variant, ignoring the rest. String interpolation replaces concatenation, and the test constructs values with `.Card("4242")`.',
      },
    ],
  },
  {
    id: 'testing',
    label: 'Tests',
    tagline: 'TestX(t *testing.T) → test "..." { assert }',
    go: `package slug_test

import (
	"strings"
	"testing"
)

func slug(s string) string {
	return strings.ReplaceAll(strings.TrimSpace(s), " ", "-")
}

func TestSlug(t *testing.T) {
	cases := map[string]string{
		"Hello World": "Hello-World",
		"  Blood ":    "Blood",
	}
	for in, want := range cases {
		if got := slug(in); got != want {
			t.Fatalf("slug(%q) = %q, want %q", in, got, want)
		}
	}
}`,
    blood: `namespace slug

fn slug(title: str) -> str {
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
    steps: [
      {
        title: 'Same file, no test package',
        goMatch: 'package slug_test',
        bloodMatch: 'namespace slug',
        body: 'A Go test lives in a separate `_test.go` file and imports the package under test. A Blood test is an ordinary item in the same file and namespace; release builds leave test items out.',
      },
      {
        title: 'No testing import or *testing.T',
        goMatch: 'func TestSlug(t *testing.T) {',
        bloodMatch: 'test "a slug has no spaces" {',
        body: 'The test gets a sentence instead of a `Test`-prefixed function. `assert` takes a boolean and prints both sides when it fails, so there is no `t.Fatalf` format string to maintain.',
      },
      {
        title: 'Table tests survive as loops',
        goMatch: 'cases := map[string]string{',
        bloodMatch: 'let cases: Vec<(str, str)> = [',
        body: 'Go developers often use a map or slice of cases with a name field. Blood keeps that habit with a `Vec` of tuples and a plain `for` loop. Use a struct instead of a tuple when a case needs a readable name.',
      },
      {
        title: 'Run only what could have changed',
        goMatch: 'for in, want := range cases {',
        bloodMatch: 'assert slug(c.0) == c.1',
        body: '`blood test` knows which definitions each test reaches and skips tests whose result cannot have changed. `-k`, `--failed`, `-x` and `--list` narrow or inspect a run, and `provide` swaps the outside world when needed.',
      },
    ],
  },
];
