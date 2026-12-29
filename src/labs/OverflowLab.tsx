import { useMemo, useState } from 'react';

type IntType = 'u8' | 'u16' | 'u32' | 'u64' | 'i8' | 'i16' | 'i32' | 'i64';
type Op = 'add' | 'sub' | 'mul' | 'div' | 'rem';
type Mode = 'plain' | 'wrapping' | 'checked' | 'saturating';

interface TypeInfo {
  label: IntType;
  bits: number;
  signed: boolean;
  min: bigint;
  max: bigint;
  method: string;
  opWord: string;
}

const TYPES: IntType[] = ['u8', 'u16', 'u32', 'u64', 'i8', 'i16', 'i32', 'i64'];

function typeInfo(type: IntType): TypeInfo {
  const signed = type.startsWith('i');
  const bits = Number(type.slice(1));
  const mod = 1n << BigInt(bits);
  const min = signed ? -(mod >> 1n) : 0n;
  const max = signed ? (mod >> 1n) - 1n : mod - 1n;
  return { label: type, bits, signed, min, max, method: type, opWord: '' };
}

const OPS: { id: Op; symbol: string; word: string; method: string }[] = [
  { id: 'add', symbol: '+', word: 'add', method: 'add' },
  { id: 'sub', symbol: '-', word: 'sub', method: 'sub' },
  { id: 'mul', symbol: '*', word: 'mul', method: 'mul' },
  { id: 'div', symbol: '/', word: 'div', method: 'div' },
  { id: 'rem', symbol: '%', word: 'rem', method: 'rem' },
];

const MODES: { id: Mode; label: string; syntax: string; hint: string }[] = [
  { id: 'plain', label: 'plain operator', syntax: 'a + b', hint: 'Traps on overflow in every build mode.' },
  { id: 'wrapping', label: 'wrapping_*', syntax: 'a.wrapping_add(b)', hint: 'Wraps modulo 2ᵇⁱᵗˢ on purpose.' },
  { id: 'checked', label: 'checked_* ?? 0', syntax: 'a.checked_add(b) ?? 0', hint: 'Returns .None on overflow; ?? supplies 0.' },
  { id: 'saturating', label: 'saturating_*', syntax: 'a.saturating_add(b)', hint: 'Clamps to the type’s min or max.' },
];

const SAMPLES: { label: string; type: IntType; op: Op; a: string; b: string; mode: Mode }[] = [
  { label: 'u8 · 255 + 1', type: 'u8', op: 'add', a: '255', b: '1', mode: 'plain' },
  { label: 'u8 · wrapping', type: 'u8', op: 'add', a: '255', b: '1', mode: 'wrapping' },
  { label: 'i8 · -128 - 1', type: 'i8', op: 'sub', a: '-128', b: '1', mode: 'plain' },
  { label: 'u64 · 20 / 6', type: 'u64', op: 'div', a: '20', b: '6', mode: 'plain' },
  { label: 'u64 · 7 / 0', type: 'u64', op: 'div', a: '7', b: '0', mode: 'plain' },
  { label: 'u32 · 65536 * 65536', type: 'u32', op: 'mul', a: '65536', b: '65536', mode: 'plain' },
];

interface EvalResult {
  valid: boolean;
  inputError?: string;
  trap?: string;
  result?: bigint;
  kind: 'value' | 'trap' | 'fallback' | 'saturate';
  tag: string;
  expr: string;
  detail: string;
  goNote: string;
  wrappedFrom?: bigint;
}

function parseLiteral(text: string, info: TypeInfo): { ok: true; value: bigint } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!/^-?[0-9]+$/.test(trimmed)) {
    return { ok: false, error: `"${text}" is not an integer literal` };
  }
  if (!info.signed && trimmed.startsWith('-')) {
    return { ok: false, error: `${info.label} is unsigned and cannot hold a negative number` };
  }
  const value = BigInt(trimmed);
  if (value < info.min || value > info.max) {
    return {
      ok: false,
      error: `${trimmed} is outside ${info.label} (${info.min} .. ${info.max})`,
    };
  }
  return { ok: true, value };
}

function wrap(value: bigint, info: TypeInfo): bigint {
  const mod = 1n << BigInt(info.bits);
  let v = ((value % mod) + mod) % mod;
  if (info.signed && v >= mod >> 1n) v -= mod;
  return v;
}

function clamp(value: bigint, info: TypeInfo): bigint {
  if (value < info.min) return info.min;
  if (value > info.max) return info.max;
  return value;
}

function lit(value: bigint, info: TypeInfo): string {
  return `${value < 0n ? `(${value})` : value}${info.label}`;
}

function evaluate(type: IntType, op: Op, aText: string, bText: string, mode: Mode): EvalResult {
  const info = typeInfo(type);
  const opDef = OPS.find((o) => o.id === op) ?? OPS[0];
  const aParsed = parseLiteral(aText, info);
  const bParsed = parseLiteral(bText, info);
  const expr = `${aParsed.ok ? lit(aParsed.value, info) : aText} ${opDef.symbol} ${bParsed.ok ? lit(bParsed.value, info) : bText}`;
  if (!aParsed.ok || !bParsed.ok) {
    return {
      valid: false,
      inputError: !aParsed.ok ? aParsed.error : !bParsed.ok ? bParsed.error : 'invalid input',
      kind: 'value',
      tag: 'input error',
      expr,
      detail: 'Each operand must be an integer literal that fits the chosen type before Blood can run the operation.',
      goNote: 'In Go this would fail at compile time too: the literal does not fit the type.',
    };
  }
  const a = aParsed.value;
  const b = bParsed.value;
  const effMode: Mode = op === 'div' || op === 'rem' ? 'plain' : mode;
  const isDiv = op === 'div' || op === 'rem';
  const mod = 1n << BigInt(info.bits);
  const goNoteBase = `Go with ${type === 'u64' ? 'uint64' : type === 'i64' ? 'int64' : type.replace('u', 'uint').replace('i', 'int')}: integer arithmetic wraps at the width — no trap.`;

  if (isDiv && b === 0n) {
    return {
      valid: true,
      trap: 'division_by_zero',
      kind: 'trap',
      tag: 'trap',
      expr,
      detail: `${op === 'div' ? 'Dividing' : 'Taking a remainder'} by zero is a trap in Blood. No catch runs and no value is produced.`,
      goNote: 'Go also panics for integer division by zero; both languages refuse to invent a result.',
    };
  }

  let math: bigint;
  if (op === 'add') math = a + b;
  else if (op === 'sub') math = a - b;
  else if (op === 'mul') math = a * b;
  else if (op === 'div') math = a / b;
  else math = a % b;

  const overflows = math < info.min || math > info.max;

  if (effMode === 'plain') {
    if (overflows) {
      return {
        valid: true,
        trap: 'integer_overflow',
        kind: 'trap',
        tag: 'trap',
        expr,
        detail: `The exact answer is ${math}, which is outside ${info.label} (${info.min} .. ${info.max}). Blood stops here with integer_overflow in every build mode.`,
        goNote: goNoteBase,
      };
    }
    return {
      valid: true,
      result: math,
      kind: 'value',
      tag: 'fits the type',
      expr,
      detail: `${math} is inside ${info.label} (${info.min} .. ${info.max}), so the operator returns it directly. Try a value at the edge to see the trap.`,
      goNote: goNoteBase,
    };
  }

  if (effMode === 'wrapping') {
    const wrapped = wrap(math, info);
    return {
      valid: true,
      result: wrapped,
      wrappedFrom: math,
      kind: 'value',
      tag: `wrapping_${opDef.word}`,
      expr: `${aParsed.ok ? lit(a, info) : aText}.wrapping_${opDef.word}(${bParsed.ok ? lit(b, info) : bText})`,
      detail: `The exact answer ${math} wraps modulo 2^${info.bits} = ${mod} to ${wrapped}. Intent is explicit in the method name; code reviewers can see it.`,
      goNote: goNoteBase,
    };
  }

  if (effMode === 'checked') {
    const fallback = 0n;
    return {
      valid: true,
      result: overflows ? fallback : math,
      kind: 'fallback',
      tag: overflows ? `.None ?? 0 → ${fallback}` : `.Some(${math})`,
      expr: `${lit(a, info)}.checked_${opDef.word}(${lit(b, info)}) ?? 0`,
      detail: overflows
        ? `checked_${opDef.word} detects the overflow and returns .None; ?? supplies 0. No trap occurs.`
        : `checked_${opDef.word} returns .Some(${math}); ?? unwraps it. No trap path is taken.`,
      goNote: goNoteBase,
    };
  }

  const clamped = clamp(math, info);
  return {
    valid: true,
    result: clamped,
    wrappedFrom: math,
    kind: overflows ? 'saturate' : 'value',
    tag: overflows ? `saturating_${opDef.word} · clamped` : `saturating_${opDef.word}`,
    expr: `${lit(a, info)}.saturating_${opDef.word}(${lit(b, info)})`,
    detail: overflows
      ? `The exact answer ${math} is clamped to the nearest bound, ${clamped}. This is useful for counters and pixels, not for money.`
      : `${math} is already in range, so saturating_${opDef.word} returns it unchanged.`,
    goNote: goNoteBase,
  };
}

export function OverflowLab() {
  const [type, setType] = useState<IntType>('u8');
  const [op, setOp] = useState<Op>('add');
  const [mode, setMode] = useState<Mode>('plain');
  const [a, setA] = useState('255');
  const [b, setB] = useState('1');

  const info = typeInfo(type);
  const isDiv = op === 'div' || op === 'rem';
  const evaluation = useMemo(() => evaluate(type, op, a, b, mode), [type, op, a, b, mode]);

  const chooseType = (next: IntType) => {
    setType(next);
    const nextInfo = typeInfo(next);
    const coerce = (text: string): string => {
      const trimmed = text.trim();
      if (!/^-?[0-9]+$/.test(trimmed)) return '0';
      return clamp(BigInt(trimmed), nextInfo).toString();
    };
    setA((prev) => coerce(prev));
    setB((prev) => coerce(prev));
  };

  const chooseOp = (next: Op) => {
    setOp(next);
    if (next === 'div' || next === 'rem') setMode('plain');
  };

  const stepOperand = (which: 'a' | 'b', delta: 1n | -1n) => {
    const raw = which === 'a' ? a : b;
    const parsed = parseLiteral(raw, info);
    const current = parsed.ok ? parsed.value : 0n;
    const next = clamp(current + delta, info);
    if (which === 'a') setA(next.toString());
    else setB(next.toString());
  };

  const loadSample = (sample: (typeof SAMPLES)[number]) => {
    setType(sample.type);
    setOp(sample.op);
    setA(sample.a);
    setB(sample.b);
    setMode(sample.mode);
  };

  // Clamp displayed input values when a type switch leaves an old value out of range.
  const aCheck = parseLiteral(a, info);
  const bCheck = parseLiteral(b, info);

  const rangePercent = (() => {
    if (!evaluation.valid) return 0;
    const value = evaluation.result ?? 0n;
    const clamped = clamp(value, info);
    const span = info.max - info.min;
    if (span === 0n) return 50;
    return Number(((clamped - info.min) * 10000n) / span) / 100;
  })();

  const toneClass = !evaluation.valid
    ? 'is-bad'
    : evaluation.kind === 'trap'
      ? 'is-bad'
      : evaluation.kind === 'saturate'
        ? 'is-warn'
        : evaluation.kind === 'fallback'
          ? 'is-warn'
          : 'is-ok';

  return (
    <div className="lab-overflow">
      <div className="ov-grid">
        <div className="ov-controls">
          <div className="ov-field">
            <span className="anno">integer type</span>
            <div className="ov-chips" role="group" aria-label="Integer type">
              {TYPES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`ov-chip${type === item ? ' is-active' : ''}`}
                  onClick={() => chooseType(item)}
                  aria-pressed={type === item}
                >
                  {item}
                </button>
              ))}
            </div>
            <div className="ov-bounds">
              <span className="anno anno-weak">range of {type}</span>
              <code>
                {info.min.toString()} .. {info.max.toString()}
              </code>
            </div>
          </div>

          <div className="ov-field">
            <span className="anno">operation</span>
            <div className="ov-ops" role="group" aria-label="Operation">
              {OPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`ov-op${op === item.id ? ' is-active' : ''}`}
                  onClick={() => chooseOp(item.id)}
                  aria-pressed={op === item.id}
                >
                  <span className="ov-op-symbol">{item.symbol}</span>
                  <span className="ov-op-name">{item.word}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ov-field">
            <span className="anno">operands</span>
            <div className="ov-operands">
              <div className={`ov-operand${!aCheck.ok ? ' is-invalid' : ''}`}>
                <label className="anno anno-weak" htmlFor="ov-a">
                  a
                </label>
                <div className="ov-input-row">
                  <button type="button" className="ov-step" onClick={() => stepOperand('a', -1n)} aria-label="Decrease a by 1">
                    −
                  </button>
                  <input
                    id="ov-a"
                    className="ov-input"
                    value={a}
                    inputMode="numeric"
                    spellCheck={false}
                    onChange={(event) => setA(event.target.value)}
                  />
                  <button type="button" className="ov-step" onClick={() => stepOperand('a', 1n)} aria-label="Increase a by 1">
                    +
                  </button>
                </div>
              </div>
              <span className="ov-op-mid" aria-hidden="true">
                {OPS.find((item) => item.id === op)?.symbol}
              </span>
              <div className={`ov-operand${!bCheck.ok ? ' is-invalid' : ''}`}>
                <label className="anno anno-weak" htmlFor="ov-b">
                  b
                </label>
                <div className="ov-input-row">
                  <button type="button" className="ov-step" onClick={() => stepOperand('b', -1n)} aria-label="Decrease b by 1">
                    −
                  </button>
                  <input
                    id="ov-b"
                    className="ov-input"
                    value={b}
                    inputMode="numeric"
                    spellCheck={false}
                    onChange={(event) => setB(event.target.value)}
                  />
                  <button type="button" className="ov-step" onClick={() => stepOperand('b', 1n)} aria-label="Increase b by 1">
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="ov-field">
            <span className="anno">how to handle overflow</span>
            <div className="ov-modes" role="group" aria-label="Overflow handling">
              {MODES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`ov-mode${mode === item.id ? ' is-active' : ''}`}
                  onClick={() => setMode(item.id)}
                  aria-pressed={mode === item.id}
                  disabled={isDiv && item.id !== 'plain'}
                  title={isDiv && item.id !== 'plain' ? 'Division and remainder use the plain operator; zero always traps.' : item.hint}
                >
                  <span className="ov-mode-label">{item.label}</span>
                  <code>{item.syntax}</code>
                  <span className="ov-mode-hint">
                    {isDiv && item.id !== 'plain' ? 'Not offered for / or % in this lab; zero traps.' : item.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="ov-field">
            <span className="anno anno-weak">try a case</span>
            <div className="ov-samples" role="group" aria-label="Example cases">
              {SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  className="chip"
                  onClick={() => loadSample(sample)}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ov-stage">
          <div className="ov-expr-card">
            <span className="anno anno-weak">expression</span>
            <code className="ov-expr">{evaluation.expr}</code>
          </div>

          <div className={`ov-result ${toneClass}`} role="status" aria-live="polite">
            <div className="ov-result-head">
              <span className="anno">{evaluation.valid ? evaluation.tag : 'cannot evaluate'}</span>
              <span className="ov-result-type">{type}</span>
            </div>
            {evaluation.valid ? (
              evaluation.kind === 'trap' ? (
                <>
                  <div className="ov-result-big">trap: {evaluation.trap}</div>
                  <p className="ov-result-detail">{evaluation.detail}</p>
                </>
              ) : (
                <>
                  <div className="ov-result-big">{evaluation.result?.toString()}</div>
                  <p className="ov-result-detail">{evaluation.detail}</p>
                </>
              )
            ) : (
              <>
                <div className="ov-result-big">invalid operand</div>
                <p className="ov-result-detail">{evaluation.inputError}</p>
              </>
            )}
          </div>

          {evaluation.valid && (
            <div className="ov-range">
              <div className="ov-range-head">
                <span className="anno anno-weak">{info.min.toString()}</span>
                <span className="anno anno-weak">range of {type}</span>
                <span className="anno anno-weak">{info.max.toString()}</span>
              </div>
              <div className={`ov-range-track${evaluation.kind === 'trap' ? ' is-trap' : ''}`} aria-hidden="true">
                <i style={{ width: `${evaluation.kind === 'trap' ? 100 : Math.max(0, Math.min(100, rangePercent))}%` }} />
              </div>
              <p className="ov-range-caption">
                {evaluation.kind === 'trap'
                  ? 'The exact mathematical result falls outside this bar.'
                  : evaluation.kind === 'fallback' && evaluation.result === 0n
                    ? 'Overflow was caught: .None was replaced by 0.'
                    : `Result sits inside the ${type} range.`}
              </p>
            </div>
          )}

          <div className="ov-notes">
            <div className="ov-note">
              <div className="anno">go mental model</div>
              <p>{evaluation.goNote}</p>
            </div>
            <div className="ov-note">
              <div className="anno">blood rule</div>
              <p>
                Overflow is a trap in every build mode. To wrap, check, or clamp, call the named method:
                <code>wrapping_add</code>, <code>checked_add</code>, <code>saturating_add</code> (and the same for <code>sub</code> and <code>mul</code>).
                Explicit conversions such as <code>257u64.to_u8()</code> keep the low bits (→ 1).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
