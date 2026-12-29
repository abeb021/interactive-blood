import { useMemo, useState } from 'react';
import { CodeText } from '../components/CodeText';

type Strategy = 'propagate' | 'fallback' | 'catch' | 'result';

interface Failure {
  type: string;
  fields: string;
}

interface Outcome {
  ok: boolean;
  value?: number;
  failure?: Failure;
}

interface StepCard {
  index: number;
  call: string;
  outcome: Outcome | null;
  note: string;
}

const STRATEGIES: { id: Strategy; label: string; hint: string }[] = [
  { id: 'propagate', label: '? propagate', hint: 'let v = double(text)?' },
  { id: 'fallback', label: '?? 0', hint: 'let v = double(text) ?? 0' },
  { id: 'catch', label: 'catch', hint: 'try { double(text)? } catch { ... }' },
  { id: 'result', label: 'try → Result', hint: 'let r = try double(text)' },
];

const SAMPLES = ['20', '12', '150', 'abc', '0'];

const U64_MAX = 18446744073709551615n;

function simulate(input: string): { steps: StepCard[]; final: Outcome } {
  const text = input.trim();
  const parseFail = (type: string, fields = '..'): Outcome => ({ ok: false, failure: { type, fields } });
  let age: number | null = null;
  let parseStep: Outcome;
  if (!/^[0-9]+$/.test(text)) {
    parseStep = parseFail('std.Malformed');
  } else if (BigInt(text) > U64_MAX) {
    parseStep = parseFail('std.Overflow');
  } else {
    age = Number(text);
    parseStep = { ok: true, value: age };
  }

  if (!parseStep.ok || age === null) {
    return {
      steps: [
        {
          index: 1,
          call: `parse_age("${input}")`,
          outcome: parseStep,
          note: 'Text is trimmed and must be all digits that fit in a u64.',
        },
        { index: 2, call: 'check_adult(age)', outcome: null, note: 'Not reached: parse_age failed.' },
        { index: 3, call: 'double(text)', outcome: parseStep, note: 'The first failure wins; later stages are skipped.' },
      ],
      final: parseStep,
    };
  }

  let checkStep: Outcome;
  if (age < 18) {
    checkStep = { ok: false, failure: { type: 'TooYoung', fields: `age: ${age}` } };
  } else if (age > 120) {
    checkStep = { ok: false, failure: { type: 'TooOld', fields: `age: ${age}` } };
  } else {
    checkStep = { ok: true, value: age };
  }

  if (!checkStep.ok) {
    return {
      steps: [
        { index: 1, call: `parse_age("${input}")`, outcome: parseStep, note: 'Digits parsed into a u64 age.' },
        {
          index: 2,
          call: `check_adult(${age})`,
          outcome: checkStep,
          note:
            checkStep.failure?.type === 'TooYoung'
              ? 'age < 18 → fail TooYoung { age }'
              : 'age > 120 → fail TooOld { age }',
        },
        { index: 3, call: 'double(text)', outcome: checkStep, note: 'Not reached: check_adult failed.' },
      ],
      final: checkStep,
    };
  }

  const final: Outcome = { ok: true, value: age * 2 };
  return {
    steps: [
      { index: 1, call: `parse_age("${input}")`, outcome: parseStep, note: 'Digits parsed into a u64 age.' },
      { index: 2, call: `check_adult(${age})`, outcome: checkStep, note: '18 ≤ age ≤ 120, so the age passes through.' },
      { index: 3, call: `double(text)`, outcome: final, note: 'age * 2 — the value continues to the caller.' },
    ],
    final,
  };
}

function outcomeLabel(outcome: Outcome | null): string {
  if (outcome === null) return 'skipped';
  if (outcome.ok) return `.Ok(${outcome.value})`;
  return `.Err(${outcome.failure?.type}${outcome.failure?.fields && outcome.failure.fields !== '..' ? ` { ${outcome.failure.fields} }` : ' { .. }'})`;
}

function resultFor(strategy: Strategy, final: Outcome): { label: string; output: string; tone: 'ok' | 'bad' } {
  if (strategy === 'propagate') {
    return final.ok
      ? { label: 'main prints value', output: `result = ${final.value}`, tone: 'ok' }
      : { label: 'failure leaves main (exit 1)', output: `blood failure: ${final.failure?.type}`, tone: 'bad' };
  }
  if (strategy === 'fallback') {
    return final.ok
      ? { label: 'double(text) ?? 0', output: `result = ${final.value}`, tone: 'ok' }
      : { label: '?? supplies 0', output: 'result = 0', tone: 'ok' };
  }
  if (strategy === 'catch') {
    if (final.ok) return { label: 'try block succeeded', output: `double is ${final.value}`, tone: 'ok' };
    const type = final.failure?.type ?? '';
    const ageText = final.failure?.fields.replace(/^age:\s*/, '') ?? '';
    const message =
      type === 'std.Malformed'
        ? 'not a number'
        : type === 'std.Overflow'
          ? 'number too large'
          : type === 'TooYoung'
            ? `too young: ${ageText}`
            : `too old: ${ageText}`;
    return { label: `catch arm: ${type}`, output: `"${message}"`, tone: 'ok' };
  }
  return final.ok
    ? { label: 'Result stored as a value', output: `.Ok(${final.value})`, tone: 'ok' }
    : { label: 'Result stored as a value', output: outcomeLabel(final), tone: 'bad' };
}

export function FailuresLab() {
  const [input, setInput] = useState('20');
  const [strategy, setStrategy] = useState<Strategy>('propagate');
  const [forgetTooYoung, setForgetTooYoung] = useState(false);

  const doublesFails = forgetTooYoung
    ? 'std.Malformed, std.Overflow, TooOld'
    : 'std.Malformed, std.Overflow, TooYoung, TooOld';

  const source = `namespace agecheck

struct TooYoung { age: u64 }
struct TooOld { age: u64 }

fn parse_age(text: str) -> u64 fails { std.Malformed, std.Overflow } {
    std.num.parse_u64(text.trim())?
}

fn check_adult(age: u64) -> u64 fails { TooYoung, TooOld } {
    if age < 18 { fail TooYoung { age } }
    if age > 120 { fail TooOld { age } }
    age
}

fn double(text: str) -> u64 fails { ${doublesFails} } {
    let age = parse_age(text)?
    check_adult(age)? * 2
}

test "wiring" {
    let r = double("${input.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}")
}`;

  const simulation = useMemo(() => simulate(input), [input]);
  const result = useMemo(() => resultFor(strategy, simulation.final), [strategy, simulation.final]);
  const failedStep = simulation.steps.find((step) => step.outcome && !step.outcome.ok);
  const activeStrategy = STRATEGIES.find((item) => item.id === strategy) ?? STRATEGIES[0];

  return (
    <div className="lab failures">
      <div className="fl-layout">
        <div className="fl-controls">
          <div className="field">
            <label className="field-label" htmlFor="fl-input">
              Input
            </label>
            <input
              id="fl-input"
              className="text-input"
              value={input}
              maxLength={24}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => setInput(event.target.value)}
            />
            <div className="text-options" role="group" aria-label="Sample inputs">
              {SAMPLES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className={input === sample ? 'is-active' : ''}
                  onClick={() => setInput(sample)}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="fl-strategy-label">
              Handler
            </span>
            <div className="segmented" role="group" aria-labelledby="fl-strategy-label">
              {STRATEGIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={strategy === item.id ? 'is-active' : ''}
                  onClick={() => setStrategy(item.id)}
                  aria-pressed={strategy === item.id}
                  title={item.hint}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="field-help">
              <code>{activeStrategy.hint}</code>
            </p>
          </div>

          <label className="check">
            <input
              type="checkbox"
              checked={forgetTooYoung}
              onChange={(event) => setForgetTooYoung(event.target.checked)}
            />
            <span>
              Remove <code>TooYoung</code> from <code>double</code>&apos;s fails row
            </span>
          </label>
        </div>

        <div className="fl-code">
          <div className="code-head">
            <span className="mono code-name">agecheck.blood</span>
            <span className={`compile-state ${forgetTooYoung ? 'is-bad' : 'is-ok'}`}>
              {forgetTooYoung ? 'Rejected: unhandled_failure' : 'Compiles'}
            </span>
          </div>
          <pre className="fl-code-body" tabIndex={0} aria-label="Blood example">
            <code>
              <CodeText code={source} lang="blood" />
            </code>
          </pre>
          {forgetTooYoung && (
            <p className="compile-error" role="alert">
              <code>double</code> uses <code>?</code> on <code>check_adult</code>, which can fail with{' '}
              <code>TooYoung</code>. Add it to the fails row, or handle it with <code>try</code> and{' '}
              <code>catch</code>. The program does not compile, whatever the input is.
            </p>
          )}
        </div>
      </div>

      <div className="fl-flow">
        <ol className="fl-steps" aria-label="Pipeline steps">
          {simulation.steps.map((step) => {
            const reached = step.outcome !== null;
            const ok = step.outcome?.ok ?? false;
            return (
              <li
                key={step.index}
                className={`fl-step${!reached ? ' is-skipped' : ok ? ' is-ok' : ' is-bad'}`}
              >
                <code className="fl-step-call">{step.call}</code>
                <span className="fl-step-outcome">
                  {reached ? outcomeLabel(step.outcome) : 'Not reached'}
                </span>
                <p>{step.note}</p>
              </li>
            );
          })}
        </ol>

        <div className={`fl-result is-${forgetTooYoung ? 'bad' : result.tone}`}>
          <h3>{forgetTooYoung ? 'Build failed' : result.label}</h3>
          {forgetTooYoung ? (
            <p>Fix the fails row before running. Nothing was executed.</p>
          ) : (
            <>
              <p className="fl-output">{result.output}</p>
              <p>
                {failedStep
                  ? `${failedStep.call} stopped with ${outcomeLabel(failedStep.outcome)}. ${
                      strategy === 'propagate'
                        ? 'The failure left main.'
                        : strategy === 'fallback'
                          ? 'The fallback replaced it with 0.'
                          : strategy === 'catch'
                            ? 'catch matched that failure type.'
                            : 'The Result value was stored without raising.'
                    }`
                  : `Every step returned a value. The computation ended as ${outcomeLabel(simulation.final)}.`}
              </p>
            </>
          )}
        </div>
      </div>

      <p className="lab-note">
        Traps bypass catch and skip defers. An out-of-bounds index or overflow stops the program immediately.
        Try the <a href="#/labs/overflow">Overflow Lab</a>.
      </p>
    </div>
  );
}
