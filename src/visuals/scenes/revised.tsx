import {
  Block,
  COLORS,
  CellRow,
  HexNode,
  Machine,
  MiniLabel,
  Stage,
  Store,
  Wire,
} from '../engine';
import type { VisualProps } from '../registry';

const clamp = (step: number, max: number) => Math.max(0, Math.min(max, step));
const CAM = { pos: [10.4, 9, 10.2] as [number, number, number], target: [0, 0.45, 0.1] as [number, number, number], zoom: 47 };

/* ───────────────────────── 01 · Bridge ───────────────────────── */

export function BridgeVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'Go and Blood start from the same place: a main function, a helper and printed output. Blood drops imports and makes effects explicit in the signature.',
    'The blood binary runs one pipeline — check, test, build — and can emit a native executable, a library or a WebAssembly module from the same source.',
    'The runtime model shifts: no tracing garbage collector, no hidden slice sharing. Ownership, failures, services and scopes move into the type system.',
    'What ships: a native executable or a .wasm cdylib. Go\'s errors, goroutines and interfaces became fails, scopes and services.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'Go idea', tone: 'blue' },
        { label: 'Blood toolchain', tone: 'accent' },
        { label: 'Blood model', tone: 'ok' },
        { label: 'artifacts', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-4.0, 0, -1.7]} size={[1.45, 0.8, 1.1]} label="Go source" sub="package main · import fmt" tone="blue" active status="active" />
          <Machine pos={[-3.5, 0, 1.65]} size={[1.45, 0.8, 1.1]} label="Blood source" sub="namespace hello · Stdio" tone="accent" active status="active" />
          <Machine pos={[-0.15, 0, 0]} size={[1.75, 1.05, 1.4]} label="blood" sub="one toolchain" active={false} />
          <Wire from={[-3.15, 0.68, -1.35]} to={[-1.15, 0.82, -0.2]} active bend={0.25} packets={1} />
          <Wire from={[-2.65, 0.68, 1.35]} to={[-1.15, 0.82, 0.2]} active bend={0.25} packets={1} />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-2.75, 0, 0.1]} size={[2.0, 1.05, 1.5]} label="blood check · test · build" sub="one pipeline" active status="active" />
          <Machine pos={[1.9, 0, -1.45]} size={[1.65, 0.85, 1.15]} label="native executable" sub="linux · macos · windows" tone="ok" active={false} />
          <HexNode pos={[2.15, 0, 1.5]} radius={0.78} height={0.56} label=".wasm cdylib" sub="browser worker" tone="warn" active={false} />
          <Wire from={[-1.65, 0.82, -0.35]} to={[0.95, 0.72, -1.15]} active bend={-0.25} packets={1} />
          <Wire from={[-1.65, 0.7, 0.6]} to={[1.25, 0.66, 1.28]} active bend={0.25} packets={1} />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.0, 0, 0.2]} size={[1.85, 0.9, 1.3]} label="ownership" sub="one owner · moves checked" tone="accent" active status="active" />
          <Machine pos={[0.0, 0, 0.2]} size={[1.85, 0.9, 1.3]} label="fails" sub="errors written in the signature" tone="accent" active status="ok" />
          <Machine pos={[3.0, 0, 0.2]} size={[1.85, 0.9, 1.3]} label="services & scopes" sub="effects and tasks you can see" tone="accent" active status="ok" />
          <Wire from={[-2.05, 0.7, 0.2]} to={[-0.95, 0.7, 0.2]} active bend={0.18} packets={1} />
          <Wire from={[0.95, 0.7, 0.2]} to={[2.05, 0.7, 0.2]} active bend={0.18} packets={1} />
          <MiniLabel pos={[0, 0.2, 2.2]} text="the compiler replaces the garbage collector and hidden sharing" tone="muted" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-2.55, 0, 0.1]} size={[1.7, 0.9, 1.3]} label="blood build" sub="--release --target" active status="active" />
          <HexNode pos={[0.65, 0, -1.45]} radius={0.76} height={0.56} label="native exe" sub="logscan" tone="ok" active={false} />
          <HexNode pos={[2.25, 0, 1.45]} radius={0.76} height={0.56} label=".wasm cdylib" sub="logscan.wasm" tone="warn" active={false} />
          <Wire from={[-1.65, 0.75, -0.15]} to={[-0.15, 0.65, -1.15]} active bend={-0.25} packets={1} />
          <Wire from={[-1.55, 0.65, 0.55]} to={[1.35, 0.62, 1.22]} active bend={0.25} packets={1} />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 03 · Values ───────────────────────── */

export function ValuesVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'let introduces a mutable binding. let lives: u64 = 9 can change; const MAX: u8 = 255 cannot and needs a written type.',
    'A literal takes its width from the slot it fills. u8, u64, i64 and f64 are distinct types; mixing them needs an explicit .to_u64() conversion.',
    'Ordinary integer arithmetic traps on overflow in every build mode. wrapping_add and checked_add make wrap-around or fallibility visible by name.',
    'str is 24 bytes of UTF-8; short strings live inline. Interpolate with $name or ${...}; grow with push because there is no + for strings.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'binding', tone: 'blue' },
        { label: 'typed slot', tone: 'accent' },
        { label: 'trap gate', tone: 'bad' },
        { label: 'text', tone: 'ok' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-1.8, 0, -1.65]} size={[1.85, 0.75, 1.1]} label="const MAX: u8 = 255" sub="typed · fixed" tone="warn" active={false} />
          <CellRow start={[-2.65, 0, 0.9]} count={3} values={['9', '8', '7']} active={[0, 1]} size={[0.62, 0.62, 0.62]} label="let lives: u64" />
          <MiniLabel pos={[-1.8, 0.15, 2.05]} text="let is mutable by default · no let mut" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.25, 0, 0.1]} size={[1.75, 0.75, 1.15]} label="u8" sub="0 .. 255" active={false} />
          <Machine pos={[-1.08, 0, 0.1]} size={[1.75, 0.75, 1.15]} label="u64" sub="len · index" active status="active" />
          <Machine pos={[1.08, 0, 0.1]} size={[1.75, 0.75, 1.15]} label="i64" sub="signed" active={false} />
          <Machine pos={[3.25, 0, 0.1]} size={[1.75, 0.75, 1.15]} label="f64" sub="fraction" active={false} />
          <MiniLabel pos={[0, 0.2, 1.95]} text="a literal takes its width from the slot · mixing widths needs .to_u64()" tone="accent" />
        </>
      )}

      {s === 2 && (
        <>
          <HexNode pos={[-2.55, 0, 0.25]} radius={0.88} height={0.62} label="255u8 + 1" sub="trap: integer_overflow" tone="bad" active />
          <Machine pos={[1.45, 0, -1.45]} size={[2.05, 0.72, 1.05]} label="wrapping_add(1)" sub="→ 0 · wraps on purpose" tone="warn" active={false} />
          <Machine pos={[1.45, 0, 1.35]} size={[2.05, 0.72, 1.05]} label="checked_add(1)" sub="→ .None · no trap" tone="ok" active={false} />
          <Wire from={[-1.75, 0.72, -0.1]} to={[0.4, 0.68, -1.2]} active={false} bend={-0.25} packets={0} />
          <Wire from={[-1.75, 0.68, 0.6]} to={[0.4, 0.65, 1.12]} active={false} bend={0.25} packets={0} />
          <MiniLabel pos={[0.1, 0.2, 2.45]} text="intent is visible in the method name" tone="accent" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-2.1, 0, 0.15]} size={[1.85, 0.82, 1.2]} label="str" sub="UTF-8 · 24 bytes" tone="ok" active status="ok" />
          <Machine pos={[1.75, 0, -1.35]} size={[2.35, 0.7, 1.05]} label={'\"$item · ${expr}\"'} sub="interpolation · no + operator" tone="ok" active={false} />
          <Machine pos={[1.75, 0, 1.35]} size={[2.35, 0.7, 1.05]} label="line.push(...)" sub="grow a string in place" tone="ok" active={false} />
          <Wire from={[-1.15, 0.7, -0.15]} to={[0.55, 0.65, -1.1]} active={false} bend={-0.25} packets={0} />
          <Wire from={[-1.15, 0.65, 0.5]} to={[0.55, 0.65, 1.1]} active={false} bend={0.25} packets={0} />
          <MiniLabel pos={[0.1, 0.2, 2.45]} text="short strings (≤ 23 bytes) live inside the str value" tone="muted" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 04 · Flow ───────────────────────── */

export function FlowVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A function call binds arguments to typed parameters. The last expression is the result; early return is still available for guards.',
    'if is an expression: every branch produces a value and the whole chain is returned directly. No temporary variable, no ternary operator.',
    'for counts a range, while repeats on a condition, and loop keeps its changing state in its header. break value makes a loop an expression too.',
    'Closures are written in braces and passed straight to a call, such as sort_by { a, b => b.cmp(a) }. Comprehensions build new lists with [expr for x in xs].',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'call + arguments', tone: 'blue' },
        { label: 'expression value', tone: 'accent' },
        { label: 'loop state', tone: 'ok' },
        { label: 'closure', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-2.4, 0, 0.15]} size={[2.0, 0.9, 1.3]} label="clamp(12, 0, 10)" sub="arguments → parameters" tone="blue" active status="active" />
          <Machine pos={[2.1, 0, 0.15]} size={[1.85, 0.8, 1.2]} label="-> 10" sub="last expression returned" tone="accent" active={false} />
          <Wire from={[-1.35, 0.72, 0.15]} to={[1.12, 0.68, 0.15]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0, 0.2, 1.95]} text="guards can still return early" tone="muted" />
        </>
      )}

      {s === 1 && (
        <>
          <HexNode pos={[-2.75, 0, 0.25]} radius={0.9} height={0.62} label="if" sub="value < low? value > high?" active />
          <Block pos={[1.55, 0, -1.85]} size={[1.65, 0.65, 0.95]} color={COLORS.bodyDeep} edgeColor={accent} active />
          <MiniLabel pos={[1.55, 0.98, -1.85]} text="return low" tone="accent" />
          <Block pos={[2.15, 0, 0.1]} size={[1.65, 0.65, 0.95]} color={COLORS.bodyAlt} edgeColor={accent} active />
          <MiniLabel pos={[2.15, 0.98, 0.1]} text="return value" tone="accent" />
          <Block pos={[1.55, 0, 2.05]} size={[1.65, 0.65, 0.95]} color={COLORS.bodyDeep} edgeColor={accent} active />
          <MiniLabel pos={[1.55, 0.98, 2.05]} text="return high" tone="accent" />
          <Wire from={[-1.85, 0.72, -0.1]} to={[0.68, 0.68, -1.6]} active bend={-0.25} packets={1} />
          <Wire from={[-1.82, 0.75, 0.3]} to={[1.28, 0.68, 0.1]} active bend={0.22} packets={1} />
          <Wire from={[-1.85, 0.72, 0.7]} to={[0.68, 0.68, 1.8]} active bend={0.25} packets={1} />
        </>
      )}

      {s === 2 && (
        <>
          <Store pos={[-2.75, 0, 0.2]} radius={0.7} height={0.95} label="for · while · loop" sub="state lives in the header" tone="ok" active status="active" />
          <Machine pos={[1.85, 0, 0.2]} size={[2.25, 0.88, 1.3]} label="loop (x = a, y = b)" sub="break x · continue(y, x % y)" tone="ok" active={false} />
          <Wire from={[-1.9, 0.72, 0.2]} to={[0.68, 0.72, 0.2]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.2, 2.2]} text="for … else runs only when nothing breaks" tone="ok" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-2.35, 0, 0.15]} size={[2.1, 0.85, 1.25]} label="{ a, b => b.cmp(a) }" sub="passed straight to sort_by" tone="warn" active status="active" />
          <Machine pos={[2.3, 0, 0.15]} size={[2.15, 0.85, 1.25]} label="[w.len() for w in words]" sub="comprehension · builds a new Vec" tone="accent" active={false} />
          <Wire from={[-1.25, 0.72, 0.15]} to={[1.18, 0.72, 0.15]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0, 0.2, 1.95]} text="no func keyword · no capture surprises" tone="muted" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 05 · Model ───────────────────────── */

export function ModelVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A struct groups named fields. Every field is supplied or has a default; ..old.clone() carries the rest into a new value.',
    'Methods are free functions named after the type. The first parameter is the receiver, and mut says whether the method may change it.',
    'An enum is one of several shapes, each with its own data. Where the type is known, variants are written .Cash, .Card(last4) or .Transfer { bank }.',
    'match must cover every variant, so adding a case sends the compiler to every decision that depends on it. is and let ... else handle a single shape.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'struct + methods', tone: 'blue' },
        { label: 'enum', tone: 'accent' },
        { label: 'match gate', tone: 'warn' },
        { label: 'variant', tone: 'ok' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-1.2, 0, 0.2]} size={[2.25, 0.95, 1.45]} label="struct Order" sub="item: str · qty = 1 · gift = false" tone="blue" active status="active" />
          <MiniLabel pos={[-1.2, 0.2, 2.15]} text="every field is supplied or defaulted · ..old.clone() updates" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-2.2, 0, 0.15]} size={[2.15, 0.9, 1.3]} label="fn Account.deposit" sub="mut a: Account, cents: u64" tone="blue" active status="active" />
          <Machine pos={[2.15, 0, 0.15]} size={[1.85, 0.85, 1.2]} label="Account" sub="owner · cents" active={false} />
          <Wire from={[-1.15, 0.72, 0.15]} to={[1.18, 0.65, 0.15]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.2, 2.0]} text="the receiver is the first parameter · mut at definition and call" tone="accent" />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-2.55, 0, 0.2]} size={[2.0, 0.9, 1.4]} label="enum Payment" sub="one value · three shapes" tone="accent" active status="active" />
          <Machine pos={[2.0, 0, -1.75]} size={[1.6, 0.6, 0.9]} label=".Cash" sub="no data" tone="ok" active={false} />
          <Machine pos={[2.55, 0, 0.1]} size={[1.6, 0.6, 0.9]} label=".Card" sub="{ last4: str }" tone="ok" active={false} />
          <Machine pos={[2.0, 0, 1.95]} size={[1.6, 0.6, 0.9]} label=".Transfer" sub="{ bank, reference }" tone="ok" active={false} />
          <Wire from={[-1.45, 0.7, -0.2]} to={[1.15, 0.6, -1.42]} active bend={-0.25} packets={0} />
          <Wire from={[-1.5, 0.72, 0.25]} to={[1.68, 0.6, 0.1]} active bend={0.2} packets={0} />
          <Wire from={[-1.45, 0.7, 0.65]} to={[1.15, 0.6, 1.62]} active bend={0.25} packets={0} />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-3.05, 0, 0.15]} size={[1.65, 0.8, 1.15]} label="enum Payment" sub="3 variants" active={false} />
          <Machine pos={[-0.15, 0, 0.15]} size={[1.65, 0.85, 1.25]} label="match p" sub="an arm for every variant" tone="warn" active status="active" />
          <HexNode pos={[2.85, 0, 0.15]} radius={0.88} height={0.62} label="missing arm" sub="non_exhaustive_match" tone="bad" active />
          <Wire from={[-2.15, 0.7, 0.15]} to={[-1.05, 0.7, 0.15]} active bend={0.2} packets={1} />
          <Wire from={[0.75, 0.72, 0.15]} to={[1.88, 0.7, 0.15]} active bend={0.22} packets={1} color="#8a3030" />
          <MiniLabel pos={[0, 0.2, 2.1]} text="add a variant → the compiler lists every match to update" tone="warn" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 06 · Collections ───────────────────────── */

export function CollectionsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'Vec<T> owns a growable buffer. push appends, pop returns Option<T>, and the literal takes its element type from the binding.',
    'Three ways to read an index: v[i] traps when missing, v.get(i)? clones or fails with NotFound, and v.get_view(i) returns an Option of a borrowed view.',
    'Map<K, V> stores values by key and keeps insertion order; lookup returns Option<V>. Set<T> keeps one of each value and insert returns whether it was new.',
    'A slice [T] is a view over a Vec, an array or part of either. It borrows elements and never owns them, so one sum(xs: [u64]) serves every source.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'Vec owner', tone: 'blue' },
        { label: 'Map', tone: 'accent' },
        { label: 'Set', tone: 'ok' },
        { label: 'slice view', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <CellRow start={[-2.9, 0, 0.35]} count={5} values={['ada', 'grace', 'edsger', '', '']} active={[0, 1, 2]} visibleCount={3} size={[0.64, 0.64, 0.64]} label="Vec<str>" />
          <MiniLabel pos={[-1.2, 0.15, 2.0]} text="push · pop -> Option<T> · len = 3 · owns its buffer" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.1, 0, 0.2]} size={[2.0, 0.82, 1.2]} label="v[i]" sub="trap: bounds_check" tone="accent" active status="active" />
          <Machine pos={[0.0, 0, 0.2]} size={[2.0, 0.82, 1.2]} label="v.get(i)?" sub="clone · fails NotFound" tone="ok" active={false} />
          <Machine pos={[3.1, 0, 0.2]} size={[2.0, 0.82, 1.2]} label="v.get_view(i)" sub="Option<view T> · no trap" tone="warn" active={false} />
          <MiniLabel pos={[0, 0.2, 2.0]} text="pick the failure behaviour you want at the call site" tone="muted" />
        </>
      )}

      {s === 2 && (
        <>
          <HexNode pos={[-2.3, 0, 0.2]} radius={0.92} height={0.64} label="Map<str, u64>" sub="red → 2 · blue → 1 · insertion order" tone="accent" active />
          <Machine pos={[2.15, 0, 0.2]} size={[2.0, 0.78, 1.2]} label="Set<str>" sub="insert(new) → true · one of each" tone="ok" active={false} />
          <MiniLabel pos={[0, 0.2, 2.1]} text="lookup(k) → Option<V> · get(k) fails NotFound" tone="accent" />
        </>
      )}

      {s === 3 && (
        <>
          <CellRow start={[-3.6, 0, 0.3]} count={4} values={['1', '2', '3', '4']} active={[1, 2]} size={[0.64, 0.64, 0.64]} label="Vec<u64> · list" />
          <Block pos={[-2.43, 0.8, 0.3]} size={[1.55, 0.08, 0.12]} color={COLORS.bodyDeep} edgeColor={accent} active shadow={false} />
          <Machine pos={[2.1, 0, 0.3]} size={[2.1, 0.82, 1.25]} label="sum(xs: [u64])" sub="borrows · no copy · returns 5" tone="warn" active status="active" />
          <Wire from={[-2.0, 0.95, 0.3]} to={[0.98, 0.72, 0.3]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.15, 2.15]} text="also works on [u64; N] and the whole Vec" tone="warn" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 07 · Ownership ───────────────────────── */

export function OwnershipVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'Three parameter modes: plain reads and keeps the value, mut borrows and may change it, move takes ownership for good. The call site repeats mut or move.',
    'After seal(move names), the vector belongs to seal. It returns a new string and frees the vector; the caller no longer has a value under that name.',
    'A mut borrow hands the value back changed. std.mem.take moves a field out of a struct and leaves its default behind, so the whole value stays valid.',
    'Read, change, give away: count reads, add_guest borrows mutably, seal takes ownership. Every step is visible in the signature and at the call site.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'owner', tone: 'blue' },
        { label: 'borrow', tone: 'accent' },
        { label: 'moved value', tone: 'ok' },
        { label: 'slice / field view', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Store pos={[-3.75, 0, 0.25]} radius={0.58} height={0.86} label="main · names" sub="Vec<str> · owner" tone="accent" active status="ok" />
          <Machine pos={[1.2, 0, -1.9]} size={[1.9, 0.72, 1.1]} label="count(names)" sub="read borrow · caller keeps" tone="accent" active status="active" />
          <Machine pos={[1.45, 0, 0.1]} size={[1.9, 0.72, 1.1]} label="add_guest(mut names)" sub="mut borrow · writes mut" tone="accent" active={false} />
          <Machine pos={[1.2, 0, 2.05]} size={[1.9, 0.72, 1.1]} label="seal(move names)" sub="move · takes ownership" tone="accent" active={false} />
          <Wire from={[-3.1, 0.68, -0.1]} to={[0.22, 0.62, -1.65]} active bend={-0.28} packets={1} />
          <Wire from={[-3.1, 0.65, 0.1]} to={[0.46, 0.62, 0.1]} active bend= {0.2} packets={1} />
          <Wire from={[-3.1, 0.68, 0.6]} to={[0.22, 0.62, 1.78]} active bend={0.28} packets={1} />
          <MiniLabel pos={[-3.75, 2.25, 0.25]} text="one owner · three ways to lend it" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Store pos={[-3.65, 0, 0.25]} radius={0.56} height={0.82} label="main · names" sub="moved — no value" tone="bad" dim status="bad" />
          <Machine pos={[-0.25, 0, 0.2]} size={[1.9, 0.82, 1.2]} label="seal(move names)" sub="takes ownership" tone="accent" active status="active" />
          <Machine pos={[2.9, 0, 0.2]} size={[1.95, 0.78, 1.15]} label="returned str" sub='"ada, guest" · vector freed here' tone="ok" active={false} />
          <Wire from={[-3.05, 0.68, 0.25]} to={[-1.25, 0.72, 0.2]} active bend={0.25} packets={2} />
          <Wire from={[0.75, 0.72, 0.2]} to={[1.88, 0.68, 0.2]} active bend={0.22} packets={1} />
          <MiniLabel pos={[0.1, 0.2, 2.05]} text="the binding names cannot be used until it gets a fresh value" tone="bad" />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.15, 0, 0.2]} size={[1.6, 0.8, 1.15]} label="inbox: Inbox" sub={'pending = ["hi", "yo"]'} active={false} />
          <Machine pos={[-0.05, 0, 0.2]} size={[1.85, 0.82, 1.2]} label="mem.take(mut inbox.pending)" sub="mut borrow · moves the Vec out" tone="accent" active status="active" />
          <Machine pos={[3.1, 0, 0.2]} size={[1.8, 0.78, 1.1]} label="got: Vec<str>" sub={'["hi", "yo"] · field left empty'} tone="ok" active={false} />
          <Wire from={[-2.25, 0.7, 0.2]} to={[-1.02, 0.7, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.92, 0.72, 0.2]} to={[2.18, 0.68, 0.2]} active bend={0.22} packets={1} />
          <MiniLabel pos={[-0.05, 0.2, 2.1]} text="std.mem.take moves a field out and leaves its default" tone="accent" />
        </>
      )}

      {s === 3 && (
        <>
          <Store pos={[-3.75, 0, 0.2]} radius={0.55} height={0.82} label="main · names" sub="Vec [ada, guest] · owner" tone="accent" active status="ok" />
          <Machine pos={[0.95, 0, -1.95]} size={[1.85, 0.68, 1.05]} label="count(names)" sub="read · -> 2" tone="accent" active={false} />
          <Machine pos={[1.45, 0, -0.05]} size={[1.85, 0.68, 1.05]} label="add_guest(mut names)" sub="mut · pushes another guest" tone="accent" active={false} />
          <Machine pos={[0.95, 0, 1.9]} size={[1.85, 0.68, 1.05]} label="seal(move names)" sub="move · returns str" tone="accent" active={false} />
          <Wire from={[-3.1, 0.65, -0.1]} to={[0.0, 0.6, -1.68]} active bend={-0.28} packets={1} />
          <Wire from={[-3.1, 0.62, 0.15]} to={[0.48, 0.6, -0.02]} active bend={0.2} packets={1} />
          <Wire from={[-3.1, 0.65, 0.55]} to={[0.0, 0.6, 1.62]} active bend={0.28} packets={1} />
          <MiniLabel pos={[0.1, 0.2, 2.55]} text="read · change · give away — all visible at the call site" tone="accent" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 08 · Views ───────────────────────── */

export function ViewsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    '[u64] is a borrowed slice. One sum(xs: [u64]) accepts a Vec, a fixed array and a subslice like list[1..3] without copying anything.',
    'A function can return a view of its inputs. The compiler infers which parameters the result may borrow, so there are no lifetime names to write.',
    'While a view is still needed, its owner cannot be pushed to or moved: live_view. If the view outlives a local owner, view_escapes.',
    'view_of_mut() gives a mutable slice tied to the owner. Editing through it changes the Vec in place, and the borrow checker still blocks resizing during the call.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'owner buffer', tone: 'blue' },
        { label: 'view', tone: 'accent' },
        { label: 'safe edit', tone: 'ok' },
        { label: 'rejected', tone: 'bad' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <CellRow start={[-3.7, 0, 0.3]} count={4} values={['1', '2', '3', '4']} active={[1, 2]} size={[0.64, 0.64, 0.64]} label="Vec<u64> · list" />
          <Block pos={[-2.43, 0.8, 0.3]} size={[1.55, 0.08, 0.12]} color={COLORS.bodyDeep} edgeColor={accent} active shadow={false} />
          <Machine pos={[2.05, 0, 0.3]} size={[2.15, 0.84, 1.25]} label="sum(xs: [u64])" sub="Vec · array · subslice" tone="accent" active status="active" />
          <Wire from={[-1.95, 0.98, 0.3]} to={[0.92, 0.72, 0.3]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.15, 2.1]} text="sum(list[1..3]) == 5 · borrows, no copy" tone="warn" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-4.0, 0, -1.3]} size={[1.05, 0.62, 0.9]} label="a" sub="str" active={false} />
          <Machine pos={[-4.0, 0, 1.45]} size={[1.05, 0.62, 0.9]} label="b" sub="str" active={false} />
          <Machine pos={[-0.6, 0, 0.1]} size={[2.0, 0.86, 1.25]} label="longer(a, b) -> view str" sub="returns a or b" tone="accent" active status="active" />
          <Machine pos={[2.75, 0, 0.1]} size={[1.8, 0.78, 1.15]} label="view str" sub="borrows a and b · no copy" tone="warn" active={false} />
          <Wire from={[-3.42, 0.62, -1.25]} to={[-1.65, 0.68, -0.1]} active bend={-0.25} packets={1} />
          <Wire from={[-3.42, 0.62, 1.4]} to={[-1.65, 0.68, 0.3]} active bend={0.25} packets={1} />
          <Wire from={[0.42, 0.72, 0.1]} to={[1.8, 0.65, 0.1]} active bend={0.22} packets={2} />
          <MiniLabel pos={[0, 0.2, 2.0]} text="the source is inferred from the body · no lifetimes written" tone="accent" />
        </>
      )}

      {s === 2 && (
        <>
          <CellRow start={[-3.0, 0, 0.3]} count={3} values={['ada']} active={[0]} visibleCount={1} size={[0.64, 0.64, 0.64]} label="Vec<str> · names" />
          <Block pos={[-2.22, 0.8, 0.3]} size={[0.72, 0.08, 0.12]} color={COLORS.bodyDeep} edgeColor={warnColor()} active shadow={false} />
          <Machine pos={[2.0, 0, 0.25]} size={[2.15, 0.82, 1.25]} label="names.push(grace)" sub="live_view · compile error" tone="bad" active status="bad" />
          <Wire from={[-1.82, 0.9, 0.3]} to={[0.88, 0.7, 0.27]} active={false} bend={-0.2} packets={0} color="#6a3030" />
          <MiniLabel pos={[0.1, 0.2, 2.05]} text="first still borrows names[0] · finish with it, or clone()" tone="bad" />
        </>
      )}

      {s === 3 && (
        <>
          <CellRow start={[-3.5, 0, 0.3]} count={4} values={['2', '2', '3', '4']} active={[0]} size={[0.64, 0.64, 0.64]} label="Vec<u64> · counts" />
          <Block pos={[-3.22, 0.8, 0.3]} size={[0.72, 0.08, 0.12]} color={COLORS.bodyDeep} edgeColor={COLORS.ok} active shadow={false} />
          <Machine pos={[2.05, 0, 0.3]} size={[2.2, 0.82, 1.25]} label="bump(mut hits: [u64])" sub="hits[0] += 1 · edit in place" tone="ok" active status="active" />
          <Wire from={[-2.82, 0.94, 0.3]} to={[0.92, 0.7, 0.3]} active bend={-0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.15, 2.05]} text="view_of_mut() · counts[0] becomes 2 · resizing stays blocked" tone="ok" />
        </>
      )}
    </Stage>
  );
}

const warnColor = () => '#ffd166';

/* ───────────────────────── 09 · Failures ───────────────────────── */

export function FailuresVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A function that can fail says so after fails. fail TooBig { n } stops with that value; ? sends it to the caller, whose signature must list it too.',
    'At the call site, ?? supplies a fallback for any failure, while ? propagates it to the caller. No result and error travel side by side.',
    'try { ... } catch { ... } matches each failure type and destructures its fields. If one type is missing, the compiler names it.',
    'Option holds Some or None for ordinary absence. Result holds Ok or Err when outcomes are stored. Traps such as bounds_check are bugs and bypass catch entirely.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'success', tone: 'ok' },
        { label: 'failure', tone: 'bad' },
        { label: 'handler', tone: 'accent' },
        { label: 'trap', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-2.75, 0, 0.1]} size={[1.9, 0.88, 1.3]} label="checked(n)" sub="-> u64 fails { TooBig }" tone="blue" active status="active" />
          <Machine pos={[1.7, 0, -1.3]} size={[1.75, 0.72, 1.1]} label=".Ok(10)" sub="value continues" tone="ok" active={false} />
          <Machine pos={[1.7, 0, 1.5]} size={[1.75, 0.72, 1.1]} label="fail TooBig" sub="n > 100" tone="bad" active={false} />
          <Wire from={[-1.78, 0.7, -0.2]} to={[0.78, 0.65, -1.08]} active={false} bend={-0.25} packets={0} color="#4c6b52" />
          <Wire from={[-1.78, 0.7, 0.45]} to={[0.78, 0.65, 1.28]} active={false} bend={0.25} packets={0} color="#6a3838" />
          <MiniLabel pos={[0, 0.2, 2.2]} text="the failure type is part of the signature" tone="accent" />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.15, 0, 0.1]} size={[1.75, 0.78, 1.15]} label="checked(500)" sub="fails { TooBig }" tone="blue" active={false} />
          <HexNode pos={[-0.25, 0, 0.15]} radius={0.86} height={0.62} label="?" sub="propagate or ?? fallback" tone="accent" active />
          <Machine pos={[2.65, 0, 0.1]} size={[1.95, 0.78, 1.2]} label="caller ?? 0" sub="or list TooBig in fails" tone="ok" active={false} />
          <Wire from={[-2.22, 0.68, 0.1]} to={[-1.15, 0.68, 0.15]} active bend={0.22} packets={2} color="#6a3838" />
          <Wire from={[0.65, 0.68, 0.15]} to={[1.62, 0.66, 0.1]} active bend={0.22} packets={1} />
          <MiniLabel pos={[0, 0.2, 2.0]} text="no second return value · no if err != nil block" tone="muted" />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.05, 0, 0.1]} size={[1.85, 0.8, 1.2]} label="username(raw)" sub="fails { Empty, TooLong }" tone="blue" active={false} />
          <HexNode pos={[-0.35, 0, 0.15]} radius={0.84} height={0.62} label="catch" sub="must cover every failure" tone="warn" active />
          <Machine pos={[2.65, 0, -1.25]} size={[1.9, 0.66, 1.0]} label="Empty {}" sub="=> message" tone="accent" active={false} />
          <Machine pos={[2.65, 0, 1.5]} size={[1.9, 0.66, 1.0]} label="TooLong { max }" sub="=> message" tone="accent" active={false} />
          <Wire from={[-2.05, 0.68, 0.1]} to={[-1.22, 0.68, 0.15]} active bend={0.22} packets={2} color="#6a3838" />
          <Wire from={[0.5, 0.68, -0.1]} to={[1.68, 0.62, -1.02]} active bend={-0.22} packets={1} />
          <Wire from={[0.5, 0.68, 0.4]} to={[1.68, 0.62, 1.27]} active bend={0.22} packets={1} />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-3.05, 0, 0.2]} size={[1.75, 0.8, 1.15]} label="Option<T>" sub=".Some(x) | .None" tone="accent" active={false} />
          <Machine pos={[0, 0, 0.2]} size={[1.75, 0.8, 1.15]} label="Result<T, E>" sub=".Ok(x) | .Err(e)" tone="accent" active={false} />
          <Machine pos={[3.05, 0, 0.2]} size={[1.75, 0.8, 1.15]} label="trap" sub="bounds_check · no catch" tone="warn" active status="active" />
          <MiniLabel pos={[0, 0.2, 2.0]} text="Option/Result are values · traps stop the program and skip defer" tone="muted" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 11 · Generics ───────────────────────── */

export function GenericsVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A generic function takes type parameters. largest<T>(xs: [T]) -> Option<T> works for u64, i32 or any future type without a type switch.',
    'Bounds list what the body may do with T. std.Ord allows comparisons; std.Copy lets best keep a value while iterating. Missing bounds are compile errors.',
    'Traits are contracts. A trait lists methods; an impl supplies them for one type. Methods with default bodies are optional to override.',
    'Derives run at compile time. @derive(std.Json, Eq, ...) reads the shape of a struct or enum and writes the encoder, comparison, parser or column store for you.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'type parameter', tone: 'blue' },
        { label: 'bound gate', tone: 'warn' },
        { label: 'impl', tone: 'accent' },
        { label: 'generated code', tone: 'ok' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-3.85, 0, -1.75]} size={[1.65, 0.58, 0.9]} label="[3u64, 9, 4]" active={false} />
          <Machine pos={[-3.85, 0, 0.15]} size={[1.65, 0.58, 0.9]} label="[-3i32, -9]" active={false} />
          <Machine pos={[-3.85, 0, 2.05]} size={[1.65, 0.58, 0.9]} label="Vec<u8> · []" active={false} />
          <Machine pos={[-0.35, 0, 0.15]} size={[2.05, 0.92, 1.4]} label="largest<T>(xs: [T])" sub="-> Option<T>" tone="blue" active status="active" />
          <Machine pos={[2.95, 0, 0.15]} size={[1.75, 0.75, 1.1]} label=".Some(best)" sub="or .None" tone="ok" active={false} />
          <Wire from={[-2.98, 0.6, -1.6]} to={[-1.48, 0.72, -0.2]} active bend={-0.22} packets={0} />
          <Wire from={[-2.98, 0.6, 0.15]} to={[-1.48, 0.72, 0.15]} active bend={0.18} packets={0} />
          <Wire from={[-2.98, 0.6, 1.9]} to={[-1.48, 0.72, 0.5]} active bend={0.22} packets={0} />
          <Wire from={[0.72, 0.72, 0.15]} to={[2.02, 0.66, 0.15]} active bend={0.22} packets={2} />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-2.6, 0, 0.15]} size={[1.95, 0.82, 1.25]} label="largest<T>" sub="x > best · keep best" tone="blue" active={false} />
          <HexNode pos={[1.9, 0, -1.55]} radius={0.88} height={0.62} label="std.Ord" sub="comparison · sorting" tone="warn" active />
          <HexNode pos={[1.9, 0, 1.95]} radius={0.88} height={0.62} label="std.Copy" sub="keep a value while looping" tone="warn" active={false} />
          <Wire from={[-1.58, 0.7, -0.15]} to={[0.98, 0.68, -1.2]} active bend={-0.25} packets={1} />
          <Wire from={[-1.58, 0.68, 0.45]} to={[0.98, 0.68, 1.62]} active bend={0.25} packets={1} />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.3, 0, -1.5]} size={[1.65, 0.78, 1.1]} label="Square" sub="impl Shape" tone="blue" active={false} />
          <Machine pos={[-3.3, 0, 1.65]} size={[1.65, 0.78, 1.1]} label="Circle" sub="impl Shape" tone="blue" active={false} />
          <HexNode pos={[-0.35, 0, 0.1]} radius={0.86} height={0.62} label="trait Shape" sub="area(s) · name(s)" tone="warn" active />
          <Machine pos={[2.7, 0, 0.1]} size={[1.95, 0.82, 1.2]} label="describe<T: Shape>" sub="one version per type" tone="accent" active={false} />
          <Wire from={[-2.35, 0.65, -1.25]} to={[-1.08, 0.68, -0.22]} active bend={-0.22} packets={1} />
          <Wire from={[-2.35, 0.65, 1.4]} to={[-1.08, 0.68, 0.4]} active bend={0.22} packets={1} />
          <Wire from={[0.55, 0.7, 0.1]} to={[1.72, 0.66, 0.1]} active bend={0.22} packets={2} />
          <MiniLabel pos={[0.2, 0.2, 2.25]} text="trait for a type · service for a situation" tone="muted" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-3.3, 0, 0.2]} size={[1.75, 0.86, 1.2]} label="struct Album" sub="@derive(std.Json, Eq)" tone="blue" active status="active" />
          <Machine pos={[-0.1, 0, 0.2]} size={[1.9, 0.9, 1.3]} label="derive function" sub="reads the type · returns code" tone="accent" active={false} />
          <Machine pos={[2.8, 0, -1.6]} size={[1.75, 0.6, 0.95]} label="encode / decode JSON" tone="ok" active={false} />
          <Machine pos={[3.55, 0, 0.25]} size={[1.75, 0.6, 0.95]} label="== · cmp · hash" tone="ok" active={false} />
          <Machine pos={[2.8, 0, 2.05]} size={[1.75, 0.6, 0.95]} label="cli.Command parser" tone="ok" active={false} />
          <Wire from={[-2.35, 0.7, 0.2]} to={[-1.15, 0.72, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.92, 0.72, -0.1]} to={[1.8, 0.6, -1.32]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.95, 0.72, 0.2]} to={[2.58, 0.6, 0.25]} active={false} bend={0.22} packets={0} />
          <Wire from={[0.92, 0.72, 0.5]} to={[1.8, 0.6, 1.78]} active={false} bend={0.25} packets={0} />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 12 · Linear ───────────────────────── */

export function LinearVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A linear value must be consumed exactly once. A Ticket is created by Ticket.buy and can only be finished by redeem(move t), which takes it apart.',
    'Forget to redeem it and the compiler reports linear_not_consumed. Try to use it twice and it reports use_after_move. There is no clone for a linear value.',
    'defer schedules a call for every way out of the scope, in LIFO order. Arguments are evaluated when defer is scheduled, and a defer satisfies the linear check.',
    'errdefer runs only when the scope leaves by failing. It is how partial work is rolled back: a reserved seat is popped when the card is declined.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'linear value', tone: 'accent' },
        { label: 'cleanup', tone: 'ok' },
        { label: 'compiler refusal', tone: 'bad' },
        { label: 'rollback', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <HexNode pos={[-3.65, 0, 0.2]} radius={0.82} height={0.6} label="t: Ticket" sub="linear · seat 12" tone="accent" active />
          <Machine pos={[-0.3, 0, 0.2]} size={[2.0, 0.86, 1.25]} label="t.redeem()" sub="fn redeem(move t: Ticket) -> u64" tone="accent" active={false} />
          <Machine pos={[2.9, 0, 0.2]} size={[1.8, 0.78, 1.15]} label="12" sub="ticket consumed · no clone" tone="ok" active={false} />
          <Wire from={[-2.8, 0.7, 0.2]} to={[-1.35, 0.72, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.72, 0.72, 0.2]} to={[1.98, 0.66, 0.2]} active bend={0.22} packets={1} />
        </>
      )}

      {s === 1 && (
        <>
          <HexNode pos={[-2.55, 0, 0.2]} radius={0.88} height={0.64} label="t unused" sub="linear_not_consumed" tone="bad" active />
          <HexNode pos={[0.6, 0, 0.2]} radius={0.88} height={0.64} label="redeem twice" sub="use_after_move" tone="bad" active={false} />
          <Machine pos={[3.55, 0, 0.2]} size={[1.5, 0.82, 1.15]} label="compiler says no" sub="consume on every path" tone="bad" active={false} />
          <MiniLabel pos={[0, 0.2, 2.0]} text="linear values have no clone() · one consumption per exit path" tone="bad" />
        </>
      )}

      {s === 2 && (
        <>
          <Store pos={[-2.7, 0, 0.2]} radius={0.68} height={0.92} label="exit scope" sub="return · fail · ? · break" tone="warn" active />
          <Machine pos={[1.85, 0, 0.2]} size={[2.35, 0.78, 1.15]} label="defer close" sub="log.push(close) · LIFO order" tone="ok" active={false} />
          <Wire from={[-1.85, 0.7, 0.2]} to={[0.62, 0.72, 0.2]} active bend={0.25} packets={2} />
          <MiniLabel pos={[0.1, 0.2, 2.0]} text="a trap skips defers · normal exits always run them" tone="bad" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-3.15, 0, 0.15]} size={[1.9, 0.82, 1.2]} label="reserve(seats, 5, false)" sub="fails { Declined }" tone="blue" active status="active" />
          <Machine pos={[-0.15, 0, 0.15]} size={[1.55, 0.4, 1.0]} label="fail Declined" tone="bad" active={false} />
          <Machine pos={[2.4, 0, 0.15]} size={[2.1, 0.78, 1.15]} label="errdefer: seats.pop()" sub="rollback · seats = [4]" tone="warn" active={false} />
          <Wire from={[-2.0, 0.7, 0.15]} to={[-1.0, 0.62, 0.15]} active bend={0.22} packets={2} color="#6a3838" />
          <Wire from={[0.65, 0.55, 0.15]} to={[1.15, 0.66, 0.15]} active={false} bend={0.22} packets={0} color="#6a5a30" />
          <MiniLabel pos={[0, 0.2, 2.05]} text="normal return keeps seat 5 · only a failing exit runs errdefer" tone="warn" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 13 · Tasks ───────────────────────── */

export function TasksVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A scope starts and owns its tasks. fork returns a linear Task handle; the scope does not finish until every task is joined, failed or cancelled.',
    'all waits for every arm and gives a tuple; a failure cancels the rest. race takes the first outcome, including a failure. race_ok waits for the first success.',
    'Losers are cancelled and awaited before the block returns. with_timeout cancels its body on expiry and fails with Timeout when cleanup has finished.',
    'Task code declares needs { std.tasks.Tasks }; the layer decides what runs. PoolTasks uses threads; Tasks.Deterministic fixes the order by seed for tests.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'scope', tone: 'blue' },
        { label: 'task handle', tone: 'accent' },
        { label: 'result', tone: 'ok' },
        { label: 'cancelled', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Store pos={[-3.95, 0, 0.15]} radius={0.5} height={0.78} label="main" sub="caller" tone="blue" active={false} />
          <Machine pos={[-1.75, 0, -1.35]} size={[1.35, 0.68, 0.95]} label="fork a" sub="work(2)" tone="accent" active />
          <Machine pos={[-1.75, 0, 0.3]} size={[1.35, 0.68, 0.95]} label="fork b" sub="work(3)" tone="accent" active={false} />
          <Machine pos={[-1.75, 0, 1.95]} size={[1.35, 0.68, 0.95]} label="fork c" sub="work(4) · queued" tone="accent" active={false} />
          <Machine pos={[2.1, 0, 0.3]} size={[1.8, 0.8, 1.2]} label="join + add" sub="scope returns 29" tone="ok" active={false} />
          <Wire from={[-3.45, 0.58, 0.15]} to={[-2.48, 0.62, 0.3]} active={false} bend={0.2} packets={0} />
          <Wire from={[-1.03, 0.68, -1.2]} to={[1.15, 0.66, 0.05]} active bend={-0.25} packets={1} />
          <Wire from={[-1.03, 0.68, 0.3]} to={[1.15, 0.68, 0.3]} active bend={0.2} packets={1} />
          <Wire from={[-1.03, 0.68, 1.8]} to={[1.15, 0.66, 0.55]} active bend={0.25} packets={1} />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.05, 0, 0.2]} size={[1.95, 0.82, 1.2]} label="all" sub="tuple · failure cancels rest" tone="accent" active />
          <Machine pos={[0, 0, 0.2]} size={[1.95, 0.82, 1.2]} label="race" sub="first outcome wins" tone="warn" active={false} />
          <Machine pos={[3.05, 0, 0.2]} size={[1.95, 0.82, 1.2]} label="race_ok" sub="first success wins" tone="ok" active={false} />
          <MiniLabel pos={[0, 0.2, 2.05]} text="losers are cancelled and awaited before the block returns" tone="muted" />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.3, 0, -1.8]} size={[1.5, 0.66, 0.95]} label="task A" sub="sleep 40ms" tone="blue" active={false} />
          <Machine pos={[-3.3, 0, 1.8]} size={[1.5, 0.66, 0.95]} label="task B" sub="sleep 10ms" tone="blue" active={false} />
          <Machine pos={[0.05, 0, 0]} size={[1.7, 0.84, 1.2]} label="race_ok" sub="timeout 1s · first success" tone="accent" active />
          <Machine pos={[3.0, 0, -1.8]} size={[1.7, 0.66, 1.0]} label="replica wins" sub='"replica"' tone="ok" active={false} />
          <Machine pos={[3.0, 0, 1.85]} size={[1.7, 0.66, 1.0]} label="loser cancelled" sub="cleanup awaited" tone="warn" active={false} />
          <Wire from={[-2.55, 0.65, -1.6]} to={[-0.78, 0.68, -0.15]} active bend={-0.22} packets={1} />
          <Wire from={[-2.55, 0.65, 1.62]} to={[-0.78, 0.68, 0.15]} active bend={0.22} packets={1} />
          <Wire from={[0.88, 0.68, -0.1]} to={[2.15, 0.62, -1.55]} active bend={-0.22} packets={1} />
          <Wire from={[0.88, 0.64, 0.2]} to={[2.15, 0.62, 1.58]} active bend={0.22} packets={1} color="#6a5a30" />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-3.35, 0, 0.2]} size={[1.6, 0.82, 1.2]} label="task code" sub="needs { std.tasks.Tasks }" tone="blue" active />
          <HexNode pos={[-0.65, 0, 0.2]} radius={0.82} height={0.6} label="std.tasks.Tasks" sub="who runs the tasks?" tone="accent" active={false} />
          <Machine pos={[2.55, 0, -1.45]} size={[1.85, 0.66, 1.0]} label="PoolTasks" sub="OS threads · main" tone="ok" active={false} />
          <Machine pos={[2.65, 0, 1.8]} size={[1.85, 0.66, 1.0]} label="Tasks.Deterministic" sub="seeded order · tests" tone="warn" active={false} />
          <Wire from={[-2.55, 0.7, 0.2]} to={[-1.48, 0.68, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.17, 0.66, -0.1]} to={[1.62, 0.6, -1.2]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.17, 0.68, 0.45]} to={[1.72, 0.6, 1.52]} active={false} bend={0.25} packets={0} />
          <MiniLabel pos={[0.1, 0.2, 2.55]} text="swap the layer in tests · keep the task code" tone="accent" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 14 · Derives ───────────────────────── */

export function DeriveVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'A struct is the single source of truth. @derive(std.Json) runs at compile time and writes both the encoder and the validating decoder.',
    'Field attributes tune the generated code: rename maps a field to another JSON key, omit_empty drops a None, Option marks a field as optional.',
    '@derive(http.Api) on a service generates the server layer, typed client, URL builder and parameter validation from the route and function signatures.',
    'The same idea covers CLI options, column stores, database rows, bit flags and random test data. Write your own derive when the boilerplate is project-specific.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'source type', tone: 'blue' },
        { label: 'derive / attributes', tone: 'accent' },
        { label: 'generated code', tone: 'ok' },
        { label: 'verify', tone: 'warn' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-3.4, 0, 0.2]} size={[1.85, 0.88, 1.25]} label="struct Album" sub="name · tracks · year" tone="blue" active />
          <Machine pos={[-0.25, 0, 0.2]} size={[1.85, 0.9, 1.3]} label="@derive(std.Json)" sub="compile-time code generation" tone="accent" active={false} />
          <Machine pos={[2.85, 0, -1.3]} size={[1.85, 0.74, 1.1]} label="encode(album)" sub="-> JSON text" tone="ok" active={false} />
          <Machine pos={[2.85, 0, 1.55]} size={[1.85, 0.74, 1.1]} label="decode<Album>(text)" sub="-> Result · validates fields" tone="ok" active={false} />
          <Wire from={[-2.45, 0.7, 0.2]} to={[-1.2, 0.72, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.7, 0.72, -0.05]} to={[1.9, 0.65, -1.05]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.7, 0.72, 0.45]} to={[1.9, 0.65, 1.3]} active={false} bend={0.25} packets={0} />
        </>
      )}

      {s === 1 && (
        <>
          <Machine pos={[-3.15, 0, 0.2]} size={[1.85, 0.86, 1.25]} label="Album fields" sub="rename · omit_empty · Option" tone="blue" active />
          <Machine pos={[-0.15, 0, 0.2]} size={[1.85, 0.9, 1.3]} label="derive(std.Json)" sub="attributes change generated code" tone="accent" active={false} />
          <Machine pos={[2.95, 0, 0.2]} size={[1.85, 0.82, 1.2]} label="JSON output" sub='{"has_rings":false} · note omitted' tone="ok" active={false} />
          <Wire from={[-2.2, 0.7, 0.2]} to={[-1.1, 0.72, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.8, 0.72, 0.2]} to={[2.0, 0.66, 0.2]} active bend={0.22} packets={1} />
          <MiniLabel pos={[0.2, 0.2, 2.0]} text="the decoder reports the field path when a type is wrong" tone="accent" />
        </>
      )}

      {s === 2 && (
        <>
          <Machine pos={[-3.45, 0, 0.2]} size={[1.85, 0.88, 1.25]} label="@derive(http.Api)" sub="service Shelf · @http.get routes" tone="blue" active />
          <HexNode pos={[-0.55, 0, 0.2]} radius={0.8} height={0.6} label="http.Api" sub="routes + signatures" tone="accent" active={false} />
          <Machine pos={[3.15, 0, -1.75]} size={[1.85, 0.64, 1.0]} label="Shelf.Http.App" sub="routing + decoding" tone="ok" active={false} />
          <Machine pos={[3.15, 0, 1.9]} size={[1.85, 0.64, 1.0]} label="Client · Url" sub="typed calls and links" tone="ok" active={false} />
          <Wire from={[-2.45, 0.7, 0.2]} to={[-1.38, 0.68, 0.2]} active bend={0.2} packets={2} />
          <Wire from={[0.25, 0.66, -0.1]} to={[2.15, 0.6, -1.45]} active={false} bend={-0.22} packets={0} />
          <Wire from={[0.25, 0.66, 0.5]} to={[2.15, 0.6, 1.6]} active={false} bend={0.22} packets={0} />
        </>
      )}

      {s === 3 && (
        <>
          <Machine pos={[-2.7, 0, -0.25]} size={[1.95, 0.82, 1.25]} label="struct Greet" sub="@derive(Copy, cli.Command)" tone="blue" active />
          <Machine pos={[2.4, 0, -0.25]} size={[1.95, 0.82, 1.25]} label="cli.Command" sub="parse · help · errors" tone="accent" active={false} />
          <Wire from={[-1.65, 0.7, -0.25]} to={[1.35, 0.68, -0.25]} active bend={0.25} packets={2} />
          <MiniLabel pos={[-2.0, 0.2, 1.55]} text="more: Show · Default · Ord · Hash · Draw · sql.Row" tone="muted" />
        </>
      )}
    </Stage>
  );
}

/* ───────────────────────── 15 · Prove ───────────────────────── */

export function ProveVisual({ step, total, accent }: VisualProps) {
  const s = clamp(step, 3);
  const captions = [
    'Tests live beside the code. assert checks a condition and prints both sides on failure; blood test runs only tests whose results could have changed.',
    'A property test draws inputs from std.Tape. When a rule fails, the counterexample is shrunk to a small input and a replay token is printed.',
    'A model checker explores every state reachable from init. With the interlock on, both doors are never open, so the bad state is unreachable: Proved.',
    'With the interlock removed, the same checker finds the path to both doors open: Violated. The verdict is only as good as the model; conform checks the code against it.',
  ];
  return (
    <Stage
      accent={accent}
      step={step}
      total={total}
      caption={captions[s]}
      legend={[
        { label: 'example test', tone: 'blue' },
        { label: 'generated input', tone: 'warn' },
        { label: 'proved', tone: 'ok' },
        { label: 'violated', tone: 'bad' },
      ]}
      camera={CAM}
    >
      {s === 0 && (
        <>
          <Machine pos={[-3.2, 0, 0.2]} size={[1.75, 0.84, 1.2]} label="slug(title)" sub="pure function" tone="blue" active={false} />
          <Machine pos={[-0.1, 0, 0.2]} size={[1.95, 0.88, 1.3]} label="test ... { assert }" sub="same file · same namespace" tone="accent" active />
          <Machine pos={[2.95, 0, 0.2]} size={[1.8, 0.78, 1.15]} label="PASS" sub="affected tests only" tone="ok" active={false} />
          <Wire from={[-2.32, 0.7, 0.2]} to={[-1.12, 0.72, 0.2]} active bend={0.22} packets={1} />
          <Wire from={[0.92, 0.72, 0.2]} to={[2.0, 0.66, 0.2]} active bend={0.22} packets={1} />
        </>
      )}

      {s === 1 && (
        <>
          <Store pos={[-3.45, 0, 0.2]} radius={0.6} height={0.88} label="std.Tape" sub="seed → random draws" tone="accent" active />
          <Machine pos={[-0.45, 0, 0.2]} size={[1.95, 0.86, 1.3]} label="property rule" sub="for all generated xs" tone="blue" active={false} />
          <Machine pos={[2.65, 0, -1.25]} size={[1.75, 0.72, 1.05]} label="pass · many seeds" tone="ok" active={false} />
          <HexNode pos={[2.65, 0, 1.55]} radius={0.78} height={0.56} label="shrink" sub="525 → 1 · --replay" tone="warn" active={false} />
          <Wire from={[-2.8, 0.7, 0.2]} to={[-1.48, 0.72, 0.2]} active bend={0.22} packets={2} />
          <Wire from={[0.58, 0.7, -0.05]} to={[1.68, 0.64, -1.02]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.58, 0.7, 0.45]} to={[1.82, 0.64, 1.3]} active={false} bend={0.25} packets={0} color="#6a5a30" />
        </>
      )}

      {s >= 2 && (
        <>
          <Machine
            pos={[-3.1, 0, 0.15]}
            size={[1.85, 0.86, 1.25]}
            label="airlock model"
            sub={s === 2 ? 'interlock: true' : 'interlock: false'}
            tone="blue"
            active
          />
          <HexNode
            pos={[-0.1, 0, 0.15]}
            radius={0.86}
            height={0.62}
            label="try_explore"
            sub={s === 2 ? 'visits every reachable state' : 'BFS searches for a counterexample'}
            tone="accent"
            active
          />
          <Machine
            pos={[2.95, 0, -1.15]}
            size={[1.85, 0.72, 1.08]}
            label={s === 2 ? 'Proved' : 'Violated'}
            sub={s === 2 ? '8 of 9 states · no bad state' : 'both doors open is reachable'}
            tone={s === 2 ? 'ok' : 'bad'}
            active={false}
          />
          <Machine
            pos={[2.95, 0, 1.55]}
            size={[1.85, 0.72, 1.08]}
            label={s === 2 ? 'open/open' : 'counterexample'}
            sub={s === 2 ? 'never reached' : 'inner → outer → inner → outer'}
            tone={s === 2 ? 'default' : 'warn'}
            active={false}
          />
          <Wire from={[-2.15, 0.7, 0.15]} to={[-0.98, 0.68, 0.15]} active bend={0.22} packets={2} />
          <Wire from={[0.78, 0.66, -0.05]} to={[2.0, 0.62, -0.9]} active={false} bend={-0.25} packets={0} />
          <Wire from={[0.78, 0.66, 0.38]} to={[2.0, 0.62, 1.28]} active={false} bend={0.25} packets={0} color={s === 2 ? '#4a4a4a' : '#8a3030'} />
          <MiniLabel
            pos={[0.1, 0.2, 2.45]}
            text={s === 2 ? 'with the interlock, both doors can never be open at once' : 'without it, four actions open both doors'}
            tone={s === 2 ? 'ok' : 'bad'}
          />
        </>
      )}
    </Stage>
  );
}
