export type DiagramTone = 'neutral' | 'accent' | 'good' | 'warn' | 'bad';

export interface DiagramNode {
  id: string;
  label: string;
  sub?: string;
  detail: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  steps: number[];
  tone?: DiagramTone;
}

export interface DiagramEdge {
  from: string;
  to: string;
  steps: number[];
  tone?: DiagramTone;
  label?: string;
  dashed?: boolean;
}

export interface DiagramSpec {
  title: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

interface NodeOptions {
  w?: number;
  h?: number;
  tone?: DiagramTone;
}

const node = (
  id: string,
  label: string,
  sub: string,
  detail: string,
  x: number,
  y: number,
  steps: number[],
  tone: DiagramTone = 'neutral',
  options: NodeOptions = {},
): DiagramNode => ({ id, label, sub, detail, x, y, steps, tone, w: 208, h: 92, ...options });

const edge = (
  from: string,
  to: string,
  steps: number[],
  tone: DiagramTone = 'neutral',
  label?: string,
  dashed = false,
): DiagramEdge => ({ from, to, steps, tone, label, dashed });

export const DIAGRAMS: Record<string, DiagramSpec> = {
  bridge: {
    title: 'From Go source to a Blood build',
    nodes: [
      node('go', 'Go source', 'package main + fmt', 'A Go program starts with a package clause and imports. Blood uses a namespace and full dotted names instead.', 140, 130, [0]),
      node('bloodsrc', 'Blood source', 'namespace + Stdio', 'There is no import block. Printing goes through std.sys.Stdio and stdout is listed in the function’s needs row.', 140, 290, [0], 'accent'),
      node('tool', 'blood', 'check, test, build', 'One toolchain checks names, ownership, failures and service wiring, then builds native code or WebAssembly.', 400, 210, [0, 1, 3], 'accent'),
      node('native', 'native build', 'executable', 'A standalone native executable built by blood build.', 660, 130, [1, 3], 'good'),
      node('wasm', 'wasm build', 'browser module', 'A WebAssembly cdylib that can be called from JavaScript and run in the browser.', 660, 290, [1, 3], 'warn'),
      node('ownership', 'ownership', 'one owner, checked moves', 'No tracing garbage collector. Every heap value has one owner and passing it on as a move is written at the call site.', 140, 210, [2], 'accent'),
      node('fails', 'fails', 'errors in the signature', 'A function lists its failure types after fails. The caller uses ? to propagate or ?? and catch to handle them.', 400, 210, [2], 'accent'),
      node('services', 'services + scopes', 'effects and tasks you can see', 'Outside effects such as a clock or file system are listed in needs. Tasks live inside a scope and cannot outlive it.', 660, 210, [2], 'accent'),
    ],
    edges: [
      edge('go', 'tool', [0], 'neutral'),
      edge('bloodsrc', 'tool', [0], 'accent'),
      edge('tool', 'native', [1, 3], 'good'),
      edge('tool', 'wasm', [1, 3], 'warn'),
      edge('ownership', 'fails', [2], 'accent'),
      edge('fails', 'services', [2], 'accent'),
    ],
  },

  toolchain: {
    title: 'One toolchain, names instead of imports',
    nodes: [
      node('main', 'main.blood', 'namespace logscan', 'A file opens a namespace. Every definition is called by its full dotted name, so there are no import statements.', 140, 130, [0]),
      node('rates', 'rates.blood', 'same package', 'One directory is one package, and a file can hold more than one namespace. Definitions can appear in any order.', 140, 290, [0]),
      node('check', 'blood check', 'types, ownership, effects', 'Checks names, types, ownership, failure rows and service wiring without producing an artifact.', 400, 130, [0, 1, 2, 3], 'accent'),
      node('test', 'blood test', 'affected tests only', 'Blood tracks which definitions each test reaches, so plain blood test skips tests whose result cannot have changed.', 660, 130, [1, 2], 'good'),
      node('build', 'blood build', 'native, wasm, library', 'Compiles the entry point into an executable, a shared library or a WebAssembly module.', 660, 290, [2, 3]),
      node('map', 'blood map + show', 'outline and definitions', 'blood map prints packages and signatures. blood show prints source, callers or the expanded form of a definition.', 400, 290, [3]),
    ],
    edges: [
      edge('main', 'check', [0]),
      edge('rates', 'check', [0]),
      edge('check', 'test', [1, 2], 'good'),
      edge('check', 'build', [2]),
      edge('test', 'build', [2], 'neutral'),
      edge('check', 'map', [3]),
    ],
  },

  values: {
    title: 'Bindings, widths, overflow and text',
    nodes: [
      node('let', 'let lives: u64 = 9', 'mutable binding', 'let introduces a binding that can be reassigned. Blood has no let mut.', 180, 130, [0], 'accent'),
      node('const', 'const MAX: u8 = 255', 'fixed, typed', 'A top-level const needs a written type and cannot change.', 180, 290, [0]),
      node('u8', 'u8', '0 to 255', 'Eight-bit unsigned integer.', 140, 210, [1]),
      node('u64', 'u64', 'lengths and indexes', 'Lengths and indexes are always u64. There is no usize.', 400, 210, [1], 'accent'),
      node('f64', 'f64', 'fractions', '64-bit floating point. Mixing numeric widths in arithmetic needs an explicit conversion such as .to_u64().', 660, 210, [1]),
      node('trap', '255u8 + 1', 'overflow trap', 'Ordinary integer arithmetic traps with integer_overflow in every build mode, including release.', 170, 210, [2], 'bad'),
      node('wrap', 'wrapping_add(1)', 'returns 0', 'Wrapping is opt-in and visible in the method name.', 470, 105, [2], 'good'),
      node('checked', 'checked_add(1)', 'returns .None', 'checked_add reports overflow as an Option, so the caller decides what happens next.', 620, 315, [2], 'warn'),
      node('str', 'str', 'UTF-8, 24 bytes', 'A string holds UTF-8 text. Text up to 23 bytes lives inline in the 24-byte value.', 170, 210, [3], 'good'),
      node('interp', 'interpolation', '$name and ${expr}', 'Variables go into text with $name; any expression goes in ${...}. There is no + operator for strings.', 580, 110, [3], 'accent'),
      node('push', 'line.push(...)', 'grow in place', 'Strings grow with push instead of concatenation.', 580, 320, [3]),
    ],
    edges: [
      edge('str', 'interp', [3], 'accent'),
      edge('str', 'push', [3]),
      edge('trap', 'wrap', [2], 'good', 'explicit wrap'),
      edge('trap', 'checked', [2], 'warn', 'explicit check'),
    ],
  },

  flow: {
    title: 'Functions, branches, loops and closures',
    nodes: [
      node('call', 'clamp(12, 0, 10)', 'arguments bind to parameters', 'A function call evaluates its arguments and binds them to typed parameters.', 160, 130, [0], 'accent'),
      node('result', '10', 'last expression returned', 'The last expression in a function body is its result. return still works for early exits.', 640, 130, [0], 'good'),
      node('ifnode', 'if', 'branches produce values', 'if is an expression. Its branches must have the same type.', 160, 300, [1], 'accent'),
      node('low', 'low', 'return low', 'This branch returns the lower bound.', 430, 110, [1]),
      node('value', 'value', 'return value', 'The middle branch returns the value unchanged.', 660, 250, [1], 'good'),
      node('high', 'high', 'return high', 'This branch returns the upper bound.', 430, 350, [1]),
      node('loop', 'loop (x = a, y = b)', 'state in the header', 'All state that changes lives in the loop header. continue writes the next values.', 180, 210, [2], 'good'),
      node('exit', 'break x', 'loop becomes a value', 'break leaves the loop with a value, so the loop itself is an expression.', 650, 120, [2]),
      node('step', 'continue(next)', 'next round', 'continue starts the next iteration with new state.', 650, 320, [2]),
      node('closure', '{ a, b => b.cmp(a) }', 'passed to a call', 'Closures are written in braces and passed straight to methods such as sort_by.', 170, 150, [3], 'warn'),
      node('listcomp', '[w.len() for w in words]', 'builds a new Vec', 'Comprehensions build a new list from a loop, with an optional if filter.', 620, 300, [3], 'accent'),
    ],
    edges: [
      edge('call', 'result', [0], 'good'),
      edge('ifnode', 'low', [1], 'neutral'),
      edge('ifnode', 'value', [1], 'good'),
      edge('ifnode', 'high', [1], 'neutral'),
      edge('loop', 'exit', [2], 'good'),
      edge('loop', 'step', [2], 'neutral'),
    ],
  },

  model: {
    title: 'Structs, methods, enums and match',
    nodes: [
      node('order', 'struct Order', 'fields need values or defaults', 'Every field must be supplied at construction or have a default in the struct definition.', 160, 150, [0], 'accent'),
      node('update', 'Order { qty: 12, .. }', '..old.clone() keeps the rest', 'Struct update syntax fills omitted fields from another value. Use ..old.clone() if old is still needed.', 640, 150, [0]),
      node('method', 'fn Account.deposit', 'mut a: Account, cents: u64', 'Methods are functions named after the type. The first parameter is the receiver, and mut marks a mutating receiver.', 160, 290, [1], 'accent'),
      node('account', 'Account', 'owner and cents', 'The receiver keeps any changes made through a mut borrow.', 640, 290, [1]),
      node('enum', 'enum Payment', 'three shapes', 'An enum is a value that has exactly one of several shapes.', 160, 210, [2, 3], 'accent'),
      node('cash', '.Cash', 'no data', 'A unit variant carries no data.', 640, 90, [2], 'good'),
      node('card', '.Card', '{ last4: str }', 'A struct-like variant carries named fields.', 640, 210, [2], 'good'),
      node('transfer', '.Transfer', '{ bank, reference }', 'Each variant has its own fields, so invalid combinations cannot be built.', 640, 330, [2], 'good'),
      node('match', 'match p', 'an arm for every variant', 'match takes the value apart by shape. Guards and or-patterns add conditions.', 410, 210, [3], 'warn'),
      node('missing', 'missing arm', 'non_exhaustive_match', 'Leaving out a variant is a compile error. Adding a variant sends the compiler to every match that needs a decision.', 660, 210, [3], 'bad'),
    ],
    edges: [
      edge('order', 'update', [0], 'accent', 'update'),
      edge('method', 'account', [1], 'accent', 'mut borrow'),
      edge('enum', 'cash', [2], 'good'),
      edge('enum', 'card', [2], 'good'),
      edge('enum', 'transfer', [2], 'good'),
      edge('enum', 'match', [3]),
      edge('match', 'missing', [3], 'bad', 'rejected'),
    ],
  },

  collections: {
    title: 'Vec, Map, Set and slice views',
    nodes: [
      node('vec', 'Vec<str>', 'push, pop, len = 3', 'A Vec owns a growable buffer. push appends, pop returns Option<T>, and len reports the element count.', 180, 150, [0], 'accent'),
      node('pop', 'pop()', 'returns Option<T>', 'pop removes the last element and returns .Some(value) or .None.', 630, 290, [0], 'good'),
      node('idx', 'v[i]', 'traps if missing', 'Indexing a missing slot traps with bounds_check and cannot be caught.', 180, 120, [1], 'bad'),
      node('get', 'v.get(i)?', 'clone or NotFound', 'get clones the element or fails with NotFound. It does not return a view.', 410, 300, [1], 'warn'),
      node('view', 'v.get_view(i)', 'Option<view T>', 'get_view returns .None when missing and a borrowed view when present. It never traps on a missing index.', 650, 120, [1], 'good'),
      node('map', 'Map<str, u64>', 'lookup returns Option<V>', 'Map stores values by key and keeps insertion order. lookup returns an Option; get fails with NotFound.', 180, 150, [2], 'accent'),
      node('set', 'Set<str>', 'one of each value', 'Set keeps unique values. insert returns true only when the value was new.', 640, 270, [2], 'good'),
      node('list', 'Vec<u64>', '1, 2, 3, 4', 'The owning list. It can be resized only when no view needs it.', 160, 130, [3], 'warn'),
      node('slice', '[u64] slice', 'list[1..3]', 'A slice is a borrowed run of elements. Ranges are half-open.', 410, 320, [3], 'warn'),
      node('sum', 'sum(xs: [u64])', 'returns 5, no copy', 'One function taking [u64] accepts a Vec, a fixed array or a subslice.', 660, 140, [3], 'good'),
    ],
    edges: [
      edge('vec', 'pop', [0], 'good', 'remove last'),
      edge('list', 'slice', [3], 'warn', 'view'),
      edge('slice', 'sum', [3], 'good', 'borrow'),
    ],
  },

  ownership: {
    title: 'Read, mutate, move and take',
    nodes: [
      node('owner', 'main owns names', 'Vec<str>', 'The caller owns the vector. Plain parameters borrow it for reading, mut borrows it for changes, and move transfers ownership.', 160, 210, [0], 'accent'),
      node('read', 'count(names)', 'read borrow', 'A read borrow cannot change the vector. The caller keeps ownership.', 640, 90, [0]),
      node('mutate', 'add_guest(mut names)', 'mut borrow', 'A mut borrow may change the vector. The caller keeps ownership and writes mut at the call.', 640, 210, [0], 'accent'),
      node('seal0', 'seal(move names)', 'takes ownership', 'A move gives the vector to the callee. The caller no longer has a value under that name.', 640, 330, [0], 'good'),
      node('gone', 'main: names moved', 'no value left', 'After the move, the caller cannot read, mutate or move names again.', 160, 210, [1], 'bad'),
      node('seal1', 'seal(move names)', 'owns the Vec now', 'The callee owns the vector and frees it when it returns.', 430, 210, [1], 'good'),
      node('returned', 'returned str', '"ada, guest"', 'seal returns a new string. The vector is freed when seal returns.', 680, 100, [1], 'good'),
      node('inbox', 'inbox', 'pending = ["hi", "yo"]', 'A struct that owns a Vec field.', 160, 110, [2]),
      node('taken', 'mem.take(mut inbox.pending)', 'mut borrow', 'std.mem.take moves the field out and leaves an empty Vec behind. The struct stays valid.', 420, 300, [2], 'accent'),
      node('got', 'got: Vec<str>', '["hi", "yo"]', 'The moved value now has a new owner.', 680, 110, [2], 'good'),
      node('owner3', 'main owns names', '[ada, guest]', 'The caller still owns names and can read, mutate or move it again.', 160, 210, [3], 'accent'),
      node('read3', 'count(names)', 'read, returns 2', 'Reading borrows names for the duration of the call only.', 640, 90, [3]),
      node('mutate3', 'add_guest(mut names)', 'mut, appends a guest', 'A mut borrow may change the vector, then ownership returns to the caller.', 640, 210, [3], 'accent'),
      node('seal3', 'seal(move names)', 'move, returns str', 'A move transfers ownership. The caller writes move at the call site.', 640, 330, [3], 'good'),
    ],
    edges: [
      edge('owner', 'read', [0]),
      edge('owner', 'mutate', [0], 'accent'),
      edge('owner', 'seal0', [0], 'good'),
      edge('seal1', 'returned', [1], 'good', 'returns'),
      edge('inbox', 'taken', [2], 'accent', 'field borrowed'),
      edge('taken', 'got', [2], 'good', 'moved out'),
      edge('owner3', 'read3', [3]),
      edge('owner3', 'mutate3', [3], 'accent'),
      edge('owner3', 'seal3', [3], 'good'),
    ],
  },

  views: {
    title: 'Borrowed slices and returned views',
    nodes: [
      node('list', 'list: Vec<u64>', '1, 2, 3, 4', 'The owner of the buffer. Slices view its elements without copying.', 160, 140, [0]),
      node('slice', 'list[1..3]', 'a slice view', 'A range produces a view into the list. Ranges are half-open.', 410, 320, [0], 'accent'),
      node('sum', 'sum(xs: [u64])', 'returns 5', 'One parameter type accepts a Vec, a fixed array or any subslice.', 660, 140, [0], 'good'),
      node('inputs', 'a and b', 'borrowed inputs', 'Both inputs are borrowed for the call. The compiler checks the function body to see which one the view may borrow.', 160, 320, [1]),
      node('longer', 'longer(a, b)', 'no lifetime names', 'The body returns whichever string is longer. Provenance is inferred, so no lifetime annotations are written.', 410, 190, [1], 'accent'),
      node('result', 'view str', 'points into a or b', 'The returned view keeps its source borrowed for as long as it is used.', 660, 110, [1], 'warn'),
      node('names', 'names: Vec<str>', 'first borrows names[0]', 'A live view of an element keeps the whole vector borrowed.', 170, 250, [2]),
      node('view', 'first: view', 'still in use', 'While first is still needed, its owner cannot be moved or changed.', 450, 110, [2], 'warn'),
      node('push', 'names.push(grace)', 'live_view: rejected', 'Pushing might reallocate the buffer, so the compiler refuses while a view is live.', 650, 330, [2], 'bad'),
      node('counts', 'counts: Vec<u64>', '[1, 2]', 'The owner of the buffer.', 170, 140, [3]),
      node('mutview', 'view_of_mut()', 'hits: [u64]', 'A mutable slice tied to its owner. The borrow checker still blocks resizing during the call.', 430, 320, [3], 'warn'),
      node('bump', 'bump(mut hits)', 'counts[0] becomes 2', 'Editing through the mutable view changes the vector in place.', 660, 140, [3], 'good'),
    ],
    edges: [
      edge('list', 'slice', [0], 'warn', 'borrow'),
      edge('slice', 'sum', [0], 'good'),
      edge('inputs', 'longer', [1], 'neutral'),
      edge('longer', 'result', [1], 'warn', 'returns'),
      edge('names', 'view', [2], 'warn', 'borrows'),
      edge('names', 'push', [2], 'bad', 'blocked', true),
      edge('counts', 'mutview', [3], 'warn', 'view_of_mut'),
      edge('mutview', 'bump', [3], 'good', 'mut borrow'),
    ],
  },

  failures: {
    title: 'Failures, catch, Option and Result',
    nodes: [
      node('call', 'checked(5)', 'returns u64', 'A call that can fail is still a normal expression. On success it produces its value.', 160, 130, [0], 'accent'),
      node('ok', '10', 'value continues', 'The success value continues without a second return value.', 640, 110, [0], 'good'),
      node('failcall', 'checked(500)', 'fails { TooBig }', 'The failure types are listed in the signature.', 160, 310, [0], 'bad'),
      node('failnode', 'fail TooBig', 'n = 500', 'fail stops the function with a typed failure value. The caller must handle it.', 640, 330, [0], 'bad'),
      node('failed', 'a failure', 'from checked(500)', 'The caller can either handle the failure or pass it on.', 140, 210, [1], 'bad'),
      node('fallback', '?? 0', 'use 0 as the result', '?? supplies a fallback for any failure from the call.', 440, 110, [1], 'good'),
      node('propagate', '?', 'pass to caller', '? sends the failure to the caller. The caller’s signature must list it in fails.', 640, 320, [1], 'accent'),
      node('call2', 'username(raw)', 'fails { Empty, TooLong }', 'Two failure types are declared in the signature.', 150, 120, [2]),
      node('catch', 'catch', 'an arm for every failure', 'catch matches failure types and destructures their fields. A missing type is a compile error.', 410, 210, [2], 'warn'),
      node('arm1', 'Empty => message', 'no fields', 'Each failure type gets its own arm.', 670, 100, [2], 'good'),
      node('arm2', 'TooLong => message', 'binds max', 'Fields can be bound in the pattern, such as TooLong { max }.', 670, 330, [2], 'good'),
      node('option', 'Option<T>', '.Some or .None', 'Option is for ordinary absence such as a missing key. ?? works on it and ? works on it.', 180, 130, [3], 'accent'),
      node('result', 'Result<T, E>', '.Ok or .Err', 'Result keeps a failure as a value, for example from try checked(n).', 180, 310, [3], 'accent'),
      node('trap', 'trap', 'bounds_check, overflow', 'Traps are bugs, not failures. catch cannot see them and defers do not run.', 630, 210, [3], 'bad'),
    ],
    edges: [
      edge('call', 'ok', [0], 'good'),
      edge('failcall', 'failnode', [0], 'bad', 'fail'),
      edge('failed', 'fallback', [1], 'good', 'handle here'),
      edge('failed', 'propagate', [1], 'accent', 'or here'),
      edge('call2', 'catch', [2], 'warn', 'failure'),
      edge('catch', 'arm1', [2], 'good'),
      edge('catch', 'arm2', [2], 'good'),
    ],
  },

  services: {
    title: 'Services, layers and provide',
    nodes: [
      node('fn', 'page_size()', 'needs { std.sys.Fs }', 'A function lists the outside services it may use in its signature.', 160, 140, [0], 'accent'),
      node('fs', 'std.sys.Fs', 'read_text, write_text', 'The standard file-system service. main wires the real SystemFs by default, and tests can provide MemFs.', 640, 140, [0]),
      node('missing', 'needs row omitted', 'service_wiring error', 'Calling a service without listing it in needs is a compile error, not a runtime surprise.', 430, 330, [0], 'bad'),
      node('caller', 'in_usd(8.0, EUR)', 'needs { Rates }', 'The caller names the service, never a particular layer.', 150, 210, [1], 'accent'),
      node('svc', 'service Rates', 'usd_per(currency)', 'A service lists operation signatures. Layers implement them for a situation.', 420, 210, [1], 'warn'),
      node('table', 'Rates.Table', 'EUR -> 1.25', 'A test layer with a fixed table. The same call returns 10.0.', 680, 110, [1], 'good'),
      node('live', 'Rates.Live', 'another day', 'A different layer could fetch live rates without changing the caller.', 680, 320, [1]),
      node('fn3', 'page_size()', 'called in a test', 'The function is unchanged; only the provided layer is different.', 160, 140, [2], 'accent'),
      node('provide', 'provide { MemFs }', 'block scope', 'provide installs a layer for its block. Layers tear down in reverse order when the block ends.', 420, 210, [2], 'good'),
      node('disk', 'MemFs with file', 'reads 50', 'This block wrote "50" into its in-memory disk first.', 680, 110, [2], 'good'),
      node('empty', 'fresh MemFs', 'reads 25', 'Each provide block starts with a fresh in-memory disk, so the next test sees no file and uses the fallback.', 680, 330, [2]),
      node('base', 'Store.Fixed', 'load returns a value', 'The inner layer answers requests.', 150, 330, [3]),
      node('loud', 'Store.Loud', 'needs { Store }, wraps it', 'A layer can need the same service it provides, change some operations and forward the rest with ..', 420, 200, [3], 'accent'),
      node('result', 'VALUE of a', 'load("a")', 'The outer layer answers first and changes the text returned by the inner layer.', 680, 90, [3], 'good'),
    ],
    edges: [
      edge('fn', 'fs', [0], 'accent', 'declared'),
      edge('fn', 'missing', [0], 'bad', 'forgotten', true),
      edge('caller', 'svc', [1], 'accent'),
      edge('svc', 'table', [1], 'good', 'provided by'),
      edge('svc', 'live', [1], 'neutral', 'or swap', true),
      edge('fn3', 'provide', [2], 'good', 'needs Fs'),
      edge('provide', 'disk', [2], 'good', 'seeded'),
      edge('provide', 'empty', [2], 'neutral', 'fresh block'),
      edge('base', 'loud', [3], 'accent', 'wrapped by'),
      edge('loud', 'result', [3], 'good'),
    ],
  },

  generics: {
    title: 'Generics, bounds, traits and derives',
    nodes: [
      node('in1', '[3u64, 9, 4]', 'u64', 'The same generic function accepts any element type.', 150, 120, [0]),
      node('in2', '[-3i32, -9]', 'i32', 'Each concrete type gets its own specialized version.', 150, 320, [0]),
      node('largest', 'largest<T>', 'returns Option<T>', 'A type parameter is a placeholder for a type. The body may only use what its bounds allow.', 410, 210, [0], 'accent'),
      node('out', '.Some(best)', 'or .None', 'The result is an Option, so an empty input needs no second boolean return value.', 670, 210, [0], 'good'),
      node('fn1', 'largest<T>', 'x > best, keep best', 'Comparisons need std.Ord. Keeping a value while iterating needs std.Copy.', 180, 210, [1], 'accent'),
      node('ord', 'std.Ord', 'comparison and sorting', 'Add std.Ord to the bound to use > or sort values of T.', 640, 110, [1], 'warn'),
      node('copy', 'std.Copy', 'keep a value while looping', 'A bare T can be moved, but not copied. Add std.Copy when the body needs to keep a value.', 640, 320, [1], 'warn'),
      node('square', 'Square', 'impl Shape', 'An impl supplies the trait methods for one concrete type.', 150, 120, [2]),
      node('circle', 'Circle', 'impl Shape', 'Methods with default bodies in the trait can be left out of an impl.', 150, 320, [2]),
      node('trait', 'trait Shape', 'area(s), name(s)', 'A trait lists functions a type can provide. Self stands for the implementing type.', 410, 210, [2], 'warn'),
      node('describe', 'describe<T: Shape>', 'one version per type', 'Generic code is specialized for each concrete type, so it costs what hand-written code costs.', 670, 210, [2], 'accent'),
      node('album', 'struct Album', '@derive(std.Json, Eq)', 'A derive runs at compile time and reads the shape of the type.', 160, 210, [3], 'accent'),
      node('gen', 'derive function', 'reads the type, returns code', 'A derive is an ordinary Blood function, so packages can ship their own.', 420, 210, [3], 'warn'),
      node('json', 'encode / decode JSON', 'validates input', 'The generated decoder validates field types and reports the field path when decoding fails.', 690, 90, [3], 'good'),
      node('eq', '== and cmp', 'generated', 'Eq, Ord and Hash compare or hash values field by field.', 690, 210, [3], 'good'),
      node('cli', 'cli.Command', 'parser and help', 'Derives also cover CLI options, column stores, database rows, bit flags and random test data.', 690, 330, [3], 'good'),
    ],
    edges: [
      edge('in1', 'largest', [0]),
      edge('in2', 'largest', [0]),
      edge('largest', 'out', [0], 'good'),
      edge('fn1', 'ord', [1], 'warn', 'bound'),
      edge('fn1', 'copy', [1], 'warn', 'bound'),
      edge('square', 'trait', [2]),
      edge('circle', 'trait', [2]),
      edge('trait', 'describe', [2], 'accent'),
      edge('album', 'gen', [3], 'warn'),
      edge('gen', 'json', [3], 'good'),
      edge('gen', 'eq', [3], 'good'),
      edge('gen', 'cli', [3], 'good'),
    ],
  },

  linear: {
    title: 'Linear values, defer and errdefer',
    nodes: [
      node('ticket', 't: Ticket', 'linear, seat 12', 'A linear value must be consumed exactly once on every exit path.', 170, 130, [0], 'accent'),
      node('redeem', 't.redeem()', 'takes move t', 'Only code in the defining namespace can take a linear value apart.', 420, 260, [0], 'accent'),
      node('result', '12', 'ticket consumed', 'After redeem the ticket cannot be used again, and it has no clone method.', 680, 350, [0], 'good'),
      node('forget', 't unused', 'linear_not_consumed', 'Dropping a linear value without consuming it is a compile error.', 170, 120, [1], 'bad'),
      node('twice', 'redeem twice', 'use_after_move', 'Using a linear value twice is rejected just like any other move.', 170, 330, [1], 'bad'),
      node('refuse', 'compiler refuses', 'fix every exit path', 'Consume the value on every return, failure and loop exit path.', 650, 220, [1], 'bad'),
      node('scope', 'exit scope', 'return, ?, fail, break', 'A defer runs when the scope ends for any normal reason: fallthrough, return, ?, fail, break or continue.', 160, 210, [2], 'warn'),
      node('defer', 'defer close', 'runs once on exit', 'Defers run last-in, first-out. Arguments are evaluated when defer is scheduled.', 650, 120, [2], 'good'),
      node('trap', 'trap', 'skips defers', 'A trap stops the program immediately. Cleanup does not run.', 650, 330, [2], 'bad'),
      node('reserve', 'reserve seat 5', 'pushes the seat first', 'Half-finished work: the seat is pushed before the card check.', 160, 140, [3], 'accent'),
      node('declined', 'fail Declined', 'card refused', 'The function exits through a failure.', 420, 320, [3], 'bad'),
      node('rollback', 'errdefer pop', 'seats back to [4]', 'errdefer runs only when the scope exits by failing. A normal return would keep the seat.', 670, 140, [3], 'warn'),
    ],
    edges: [
      edge('ticket', 'redeem', [0], 'accent'),
      edge('redeem', 'result', [0], 'good', 'consumes'),
      edge('forget', 'refuse', [1], 'bad'),
      edge('twice', 'refuse', [1], 'bad'),
      edge('scope', 'defer', [2], 'good', 'normal exit'),
      edge('scope', 'trap', [2], 'bad', 'trap', true),
      edge('reserve', 'declined', [3], 'bad', 'card fails'),
      edge('declined', 'rollback', [3], 'warn', 'rolls back'),
    ],
  },

  tasks: {
    title: 'Scopes, combinators and task layers',
    nodes: [
      node('scope', 'scope', 'max_concurrency = 2', 'A scope owns every task started inside it and does not return until all are joined, failed or cancelled.', 170, 210, [0], 'accent'),
      node('forka', 'fork a', 'work(2)', 'fork starts a task and returns a linear Task handle. A third fork waits for a free slot.', 450, 120, [0], 'accent'),
      node('forkb', 'fork b', 'work(3)', 'Every handle must be joined or cancelled before the scope ends.', 450, 310, [0], 'accent'),
      node('total', 'join + add', 'returns 29', 'join returns a Result. join_ok is the short form for infallible work.', 690, 210, [0], 'good'),
      node('all', 'all { a, b }', 'failure cancels the rest', 'all waits for every arm and returns a tuple. If one arm fails, the others are cancelled and awaited.', 130, 210, [1], 'accent'),
      node('race', 'race { a, b }', 'first outcome wins', 'race takes the first outcome, including a failure.', 400, 210, [1], 'warn'),
      node('raceok', 'race_ok { a, b }', 'first success wins', 'race_ok ignores failures until one arm succeeds, or returns the last failure.', 670, 210, [1], 'good'),
      node('timeout', 'with_timeout(1s)', 'cancels the body', 'with_timeout cancels its body when time is up, waits for cleanup, then fails with Timeout.', 160, 210, [2], 'warn'),
      node('winner', 'replica wins', '"replica"', 'The faster arm returns its value.', 440, 110, [2], 'good'),
      node('cancelled', 'loser cancelled', 'cleanup awaited', 'Losers are cancelled and allowed to finish cleanup before the block returns.', 650, 330, [2]),
      node('code', 'task code', 'needs { std.tasks.Tasks }', 'The task code names the service. The layer decides what a task actually is.', 160, 210, [3], 'accent'),
      node('pool', 'PoolTasks', 'threads in main', 'PoolTasks runs tasks on a pool of operating-system threads.', 640, 120, [3], 'good'),
      node('det', 'Tasks.Deterministic', 'seeded order in tests', 'The deterministic layer fixes the order by a seed so tests can replay failures.', 640, 320, [3], 'warn'),
    ],
    edges: [
      edge('scope', 'forka', [0], 'accent'),
      edge('scope', 'forkb', [0], 'accent'),
      edge('forka', 'total', [0], 'good'),
      edge('forkb', 'total', [0], 'good'),
      edge('timeout', 'winner', [2], 'good', 'first success'),
      edge('timeout', 'cancelled', [2], 'warn', 'cancels'),
      edge('code', 'pool', [3], 'good', 'provide in main'),
      edge('code', 'det', [3], 'warn', 'provide in tests'),
    ],
  },

  derive: {
    title: 'Derives write JSON, HTTP and CLI code',
    nodes: [
      node('album', 'struct Album', 'name, tracks, year', 'The struct is the source of truth. There are no JSON tags and no reflection at runtime.', 160, 210, [0], 'accent'),
      node('gen', '@derive(std.Json)', 'compile-time code', 'The derive runs while compiling and writes an encoder and a validating decoder.', 420, 210, [0], 'warn'),
      node('enc', 'encode', 'Album -> JSON', 'Encoding is generated from the fields.', 680, 110, [0], 'good'),
      node('dec', 'decode', 'JSON -> Result<Album>', 'Decoding checks field types and required fields, and reports where input is wrong.', 680, 330, [0], 'good'),
      node('fields', 'Album fields', 'rename, omit_empty, Option', 'Field attributes tune the generated code: rename changes a JSON key, omit_empty leaves a None out.', 160, 210, [1]),
      node('gen2', '@derive(std.Json)', 'reads the attributes', 'Attributes are part of the type, so the generated code cannot drift from it.', 420, 210, [1], 'warn'),
      node('out', 'JSON output', '"has_rings": false', 'The year field is omitted because it is .None and marked omit_empty.', 680, 210, [1], 'good'),
      node('shelf', 'service Shelf', '@http.get routes', 'An HTTP API is a normal service with route attributes on its operations.', 150, 140, [2], 'accent'),
      node('api', '@derive(http.Api)', 'routes plus signatures', 'The derive writes the route layer, typed client, URL builder and request validation.', 420, 300, [2], 'warn'),
      node('app', 'Shelf.Http.App', 'routing and decoding', 'Turns HTTP requests into service calls. Invalid path parameters return 404 before service code runs.', 680, 110, [2], 'good'),
      node('client', 'Client and Url', 'typed calls and links', 'Typed client and link builder generated from the same service.', 680, 330, [2], 'good'),
      node('greet', 'struct Greet', '@derive(cli.Command)', 'Options are fields. Doc comments become help text.', 160, 130, [3], 'accent'),
      node('cli', 'cli.Command', 'parser, help, errors', 'The derive writes argument parsing, help text and error messages.', 450, 130, [3], 'good'),
      node('soa', 'std.SoA', 'rows in, columns out', 'std.SoA stores each field in its own column while you still push whole values.', 160, 320, [3], 'warn'),
      node('columns', 'columns', 'one Vec per field', 'Useful for scans that sum one field across many rows.', 470, 320, [3], 'warn'),
    ],
    edges: [
      edge('album', 'gen', [0], 'warn'),
      edge('gen', 'enc', [0], 'good'),
      edge('gen', 'dec', [0], 'good'),
      edge('fields', 'gen2', [1], 'warn', 'attributes'),
      edge('gen2', 'out', [1], 'good'),
      edge('shelf', 'api', [2], 'warn', 'derive'),
      edge('api', 'app', [2], 'good'),
      edge('api', 'client', [2], 'good'),
      edge('greet', 'cli', [3], 'good'),
      edge('soa', 'columns', [3], 'warn'),
    ],
  },

  prove: {
    title: 'Tests, properties and model checking',
    nodes: [
      node('slug', 'slug(title)', 'pure function', 'A pure function has no needs row and is easy to test.', 160, 150, [0]),
      node('test', 'test { assert }', 'same file as the code', 'Tests are ordinary items beside the code. assert prints both sides when it fails.', 410, 280, [0], 'accent'),
      node('pass', 'PASS', 'affected tests only', 'blood test runs only the tests whose results could have changed.', 670, 120, [0], 'good'),
      node('tape', 'std.Tape', 'seeded random input', 'A test taking seed and mut random: std.Tape becomes a property test. random.pick chooses values.', 160, 210, [1], 'accent'),
      node('rule', 'property rule', 'for every generated input', 'State a rule that must always hold and let the tool search for a counterexample.', 430, 120, [1]),
      node('pass2', 'pass', 'many seeds', 'blood test tries several seeds. --seeds 1000 and --fuzz 30s search longer.', 690, 90, [1], 'good'),
      node('shrink', 'shrink', '525 -> 1, --replay', 'When an input fails, Blood shrinks it to a small counterexample and prints a replay command.', 670, 330, [1], 'warn'),
      node('model', 'airlock model', 'interlock: true', 'A finite model with init, actions, step and check.', 160, 210, [2], 'accent'),
      node('explore', 'try_explore', 'every reachable state', 'The model checker explores every state reachable from init.', 420, 210, [2]),
      node('proved', 'Proved', '8 of 9 states', 'Proved means the search completed and no reachable state is bad.', 680, 110, [2], 'good'),
      node('unreachable', 'open/open', 'never reached', 'With the interlock on, the state with both doors open is unreachable.', 680, 330, [2]),
      node('model2', 'airlock model', 'interlock: false', 'The same model with the interlock switched off.', 160, 210, [3], 'accent'),
      node('explore2', 'try_explore', 'finds a path', 'The checker follows every action that is allowed from each state.', 420, 210, [3]),
      node('violated', 'Violated', 'both doors open', 'Violated comes with a path from an initial state to a bad state.', 680, 110, [3], 'bad'),
      node('counter', 'counterexample', 'inner, outer, inner, outer', 'Four actions open both doors. conform can replay the model against the real code.', 680, 330, [3], 'warn'),
    ],
    edges: [
      edge('slug', 'test', [0]),
      edge('test', 'pass', [0], 'good'),
      edge('tape', 'rule', [1]),
      edge('rule', 'pass2', [1], 'good'),
      edge('rule', 'shrink', [1], 'warn', 'failing case'),
      edge('model', 'explore', [2]),
      edge('explore', 'proved', [2], 'good'),
      edge('explore', 'unreachable', [2], 'neutral', 'not reached', true),
      edge('model2', 'explore2', [3]),
      edge('explore2', 'violated', [3], 'bad'),
      edge('explore2', 'counter', [3], 'warn', 'path'),
    ],
  },

  systems: {
    title: 'Bytes, C boundaries and build targets',
    nodes: [
      node('text', 'str', 'UTF-8, 24 bytes', 'A string is always valid UTF-8 and is 24 bytes on a 64-bit machine.', 160, 130, [0]),
      node('tobytes', 'into_bytes(move text)', 'consumes the string', 'Takes ownership of the string and can reuse its storage on native builds.', 420, 320, [0], 'accent'),
      node('buffer', 'Bytes buffer', 'reuse with clear()', 'One buffer can format many rows in a loop: clear keeps its capacity.', 670, 130, [0], 'good'),
      node('zlib', 'extern service Zlib', 'crc32 = "crc32"', 'A C function is declared as an extern service. Calling it requires Zlib in needs.', 160, 120, [1], 'warn'),
      node('checksum', 'checksum(data)', 'needs { Zlib }', 'The manifest lists the C symbol and the library to link.', 480, 120, [1], 'accent'),
      node('fn', 'Blood function', 'concrete types only', 'An exported function handles failures internally and returns a status code.', 160, 320, [1]),
      node('exported', '@export("add_scores")', 'callable from C', 'Export makes the function visible to C or JavaScript. Exported functions cannot declare a fails row.', 500, 320, [1], 'good', { w: 252 }),
      node('source', 'logscan source', 'one codebase', 'The same source compiles for every supported target.', 160, 210, [2]),
      node('build', 'blood build', '--target, --opt', 'Build picks the target and output format.', 420, 210, [2], 'accent'),
      node('native', 'native executable', 'linux-x64', 'A native build for the host or a cross target such as macos-arm64 or linux-arm64.', 680, 110, [2], 'good'),
      node('wasm', 'wasm cdylib', 'wasm32-unknown-unknown', 'A WebAssembly module for the browser. wasm32-wasip1 is for WASI runtimes.', 680, 330, [2], 'warn'),
      node('input', 'log lines', 'stdin or file', 'The capstone reads access-log lines.', 100, 210, [3], 'neutral', { w: 164 }),
      node('parse', 'parse', 'pure and tested', 'Split each line into level, path and optional milliseconds.', 300, 210, [3], 'accent', { w: 164 }),
      node('tally', 'tally', 'count by level and path', 'Use a Map to count what the log contains.', 500, 210, [3], 'warn', { w: 164 }),
      node('report', 'report', 'capture in tests', 'Write the summary through Stdio and test it with Stdio.Capture.', 700, 210, [3], 'good', { w: 164 }),
    ],
    edges: [
      edge('text', 'tobytes', [0], 'accent', 'move'),
      edge('tobytes', 'buffer', [0], 'good', 'bytes'),
      edge('zlib', 'checksum', [1], 'warn', 'needs'),
      edge('fn', 'exported', [1], 'good', 'exports'),
      edge('source', 'build', [2]),
      edge('build', 'native', [2], 'good'),
      edge('build', 'wasm', [2], 'warn'),
      edge('input', 'parse', [3], 'accent'),
      edge('parse', 'tally', [3], 'warn'),
      edge('tally', 'report', [3], 'good'),
    ],
  },
};
