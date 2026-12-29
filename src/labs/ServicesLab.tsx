import { useMemo, useState } from 'react';

type Ctx = 'test' | 'main';

interface LayerDef {
  id: string;
  label: string;
  kind: 'test' | 'live';
  note: string;
}

interface ServiceDef {
  id: string;
  short: string;
  call: string;
  defaultLayer?: string;
  layers: LayerDef[];
}

const SERVICES: Record<string, ServiceDef> = {
  fs: {
    id: 'std.sys.Fs',
    short: 'Fs',
    call: 'read_text("page_size.txt")',
    defaultLayer: 'systemfs',
    layers: [
      { id: 'memfs', label: 'std.sys.MemFs', kind: 'test', note: 'in-memory disk, fresh for each provide block' },
      { id: 'systemfs', label: 'std.sys.SystemFs', kind: 'live', note: 'the real filesystem' },
    ],
  },
  clock: {
    id: 'std.sys.Clock',
    short: 'Clock',
    call: 'now()',
    defaultLayer: 'clocklive',
    layers: [
      { id: 'clockfixed', label: 'std.sys.Clock.Fixed', kind: 'test', note: 'always returns 0' },
      { id: 'clocktest', label: 'std.sys.Clock.Test', kind: 'test', note: 'moves only when advance(...) is called' },
      { id: 'clocklive', label: 'std.sys.Clock.Live', kind: 'live', note: 'reads the real wall clock' },
    ],
  },
  stdio: {
    id: 'std.sys.Stdio',
    short: 'Stdio',
    call: 'write_out("...")',
    defaultLayer: 'systemstdio',
    layers: [
      { id: 'capture', label: 'std.sys.Stdio.Capture', kind: 'test', note: 'records output for assertions' },
      { id: 'systemstdio', label: 'std.sys.SystemStdio', kind: 'live', note: 'writes to the process terminal' },
    ],
  },
  rates: {
    id: 'Rates',
    short: 'Rates',
    call: 'usd_per("EUR")',
    layers: [
      { id: 'table', label: 'Rates.Table', kind: 'test', note: 'fixed table: EUR → 1.25' },
      { id: 'live', label: 'Rates.Live', kind: 'live', note: 'network-style table: EUR → 1.10' },
    ],
  },
};

interface ScenarioDef {
  id: string;
  label: string;
  tagline: string;
  blurb: string;
  services: string[];
  seedable?: boolean;
  header?: string;
  signature: (needs: string[], needsClause: string) => string;
  body: string[];
  doc: string;
}

const RATES_HEADER = `service Rates {
    fn usd_per(currency: str) -> f64;
}

layer Rates.Table: Rates {
    fn usd_per(currency: str) -> f64 {
        if currency == "EUR" { 1.25 } else { 1.0 }
    }
}

layer Rates.Live: Rates {
    fn usd_per(currency: str) -> f64 {
        if currency == "EUR" { 1.1 } else { 1.0 }
    }
}`;

const SCENARIOS: ScenarioDef[] = [
  {
    id: 'page_size',
    label: 'page_size()',
    tagline: 'Fs → MemFs',
    blurb: 'Reads a page size from a file, falling back to 25. Provide MemFs to test both paths without touching disk.',
    services: ['fs'],
    seedable: true,
    doc: 'let text = std.sys.Fs.read_text("page_size.txt") ?? ""\nstd.num.parse_u64(text.trim()) ?? 25',
    signature: (_needs, clause) => `fn page_size() -> u64${clause} {`,
    body: [
      '    let text = std.sys.Fs.read_text("page_size.txt") ?? ""',
      '    std.num.parse_u64(text.trim()) ?? 25',
      '}',
    ],
  },
  {
    id: 'stamp',
    label: 'stamp(label)',
    tagline: 'Clock → Fixed / Test',
    blurb: 'Reads the clock. Swap Fixed, Test or Live to make the same function deterministic or real.',
    services: ['clock'],
    doc: 'fn stamp(label: str) -> str needs { std.sys.Clock } {\n    "$label at ${std.sys.Clock.now()}"\n}',
    signature: (_needs, clause) => `fn stamp(label: str) -> str${clause} {`,
    body: ['    "$label at \\${std.sys.Clock.now()}"', '}'],
  },
  {
    id: 'report',
    label: 'report()',
    tagline: 'Fs + Clock + Stdio',
    blurb: 'Three services in one signature. Under test, every layer can be replaced; in main, the defaults are wired in.',
    services: ['fs', 'clock', 'stdio'],
    seedable: true,
    doc: 'fn report() -> u64 needs { std.sys.Fs, std.sys.Clock, std.sys.Stdio } fails { std.sys.IoError }',
    signature: (_needs, clause) => `fn report() -> u64${clause} fails { std.sys.IoError } {`,
    body: [
      '    let text = std.sys.Fs.read_text("page_size.txt") ?? ""',
      '    let n = std.num.parse_u64(text.trim()) ?? 25',
      '    std.sys.Stdio.write_out("page_size=$n at \\${std.sys.Clock.now()}\\n")?',
      '    n',
      '}',
    ],
  },
  {
    id: 'rates',
    label: 'in_usd()',
    tagline: 'custom service · no default',
    blurb: 'A custom service has no default layer, so main cannot run it without an explicit provide. Tests always choose a layer.',
    services: ['rates'],
    header: RATES_HEADER,
    doc: 'fn in_usd(amount: f64, currency: str) -> f64 needs { Rates }',
    signature: (_needs, clause) => `fn in_usd(amount: f64, currency: str) -> f64${clause} {`,
    body: ['    amount * Rates.usd_per(currency)', '}'],
  },
];

function layerById(service: string, layerId: string): LayerDef {
  return SERVICES[service].layers.find((layer) => layer.id === layerId) ?? SERVICES[service].layers[0];
}

function initialChosen(): Record<string, string> {
  const chosen: Record<string, string> = {};
  Object.entries(SERVICES).forEach(([key, def]) => {
    chosen[key] = def.layers[0].id;
  });
  return chosen;
}

function initialChecked(scenario: ScenarioDef): Record<string, boolean> {
  const checked: Record<string, boolean> = {};
  Object.keys(SERVICES).forEach((key) => {
    checked[key] = scenario.services.includes(key);
  });
  return checked;
}

interface EvalResult {
  status: 'ok' | 'rejected' | 'no-default';
  title: string;
  message: string;
  output: string;
  assertion: string;
  effective: { service: string; layer: LayerDef | null; note: string }[];
  notes: string[];
}

function effectiveLayer(
  service: string,
  ctx: Ctx,
  chosen: Record<string, string>,
): LayerDef | null {
  const def = SERVICES[service];
  if (ctx === 'main') {
    return def.defaultLayer ? layerById(service, def.defaultLayer) : null;
  }
  return layerById(service, chosen[service]);
}

function wallNs(): string {
  return (BigInt(Date.now()) * 1_000_000n).toString();
}

function evaluate(
  scenario: ScenarioDef,
  ctx: Ctx,
  checked: Record<string, boolean>,
  chosen: Record<string, string>,
  seed: boolean,
): EvalResult {
  const missing = scenario.services.find((service) => !checked[service]);
  if (missing) {
    const def = SERVICES[missing];
    return {
      status: 'rejected',
      title: 'service_wiring · rejected',
      message: `this call needs ${def.id}, which the enclosing definition does not hold. Write needs { ${def.id} } on it.`,
      output: '',
      assertion: '// not reached: the compiler stops at the call',
      effective: [],
      notes: ['A function may only call services listed in its own needs row.'],
    };
  }

  if (ctx === 'main') {
    const noDefault = scenario.services.find((service) => !SERVICES[service].defaultLayer);
    if (noDefault) {
      const def = SERVICES[noDefault];
      return {
        status: 'no-default',
        title: `no default layer for ${def.id}`,
        message: `${def.id} has no default layer, so main cannot wire it automatically. Provide a layer explicitly or run the function inside a test.`,
        output: '',
        assertion: '// not reached: main has no layer for ' + def.id,
        effective: scenario.services.map((service) => ({
          service,
          layer: effectiveLayer(service, ctx, chosen),
          note: SERVICES[service].defaultLayer
            ? layerById(service, SERVICES[service].defaultLayer).note
            : 'no default layer declared',
        })),
        notes: ['Only standard services with a default layer can be omitted in main.'],
      };
    }
  }

  const layers: Record<string, LayerDef> = {};
  scenario.services.forEach((service) => {
    layers[service] = effectiveLayer(service, ctx, chosen) as LayerDef;
  });

  const effective = scenario.services.map((service) => ({
    service,
    layer: layers[service],
    note: layers[service].note,
  }));

  if (scenario.id === 'page_size') {
    const fs = layers.fs.id;
    const size = fs === 'memfs' ? (seed ? 50 : 25) : 50;
    const where = fs === 'memfs' ? (seed ? 'MemFs with page_size.txt = "50\\n"' : 'MemFs with an empty disk') : 'SystemFs with page_size.txt = "50\\n"';
    return {
      status: 'ok',
      title: 'compiled ✓',
      message: '',
      output: `page_size() => ${size}`,
      assertion: `assert page_size() == ${size}`,
      effective,
      notes: [where, 'read_text(...) ?? "" handles the missing file; parse_u64(...) ?? 25 handles bad text.'],
    };
  }

  if (scenario.id === 'stamp') {
    const clock = layers.clock.id;
    if (clock === 'clockfixed') {
      return {
        status: 'ok',
        title: 'compiled ✓',
        message: '',
        output: 'stamp("saved") => "saved at 0"',
        assertion: 'assert stamp("saved") == "saved at 0"',
        effective,
        notes: ['Clock.Fixed always reports 0. The test never reads the wall clock.'],
      };
    }
    if (clock === 'clocktest') {
      return {
        status: 'ok',
        title: 'compiled ✓',
        message: '',
        output: 'stamp("saved") => "saved at 0"\nClock.Test.advance(1_001) → stamp("saved") => "saved at 1001"',
        assertion: 'assert stamp("saved") == "saved at 0"',
        effective,
        notes: [
          'Clock.Test moves only when told: std.sys.Clock.Test.advance(std.time.nanos(1_001)).',
          'A staleness test can jump 1 µs without sleeping.',
        ],
      };
    }
    const ns = wallNs();
    return {
      status: 'ok',
      title: 'compiled ✓',
      message: '',
      output: `stamp("saved") => "saved at ${ns}"`,
      assertion: 'assert stamp("saved").starts_with("saved at ")',
      effective,
      notes: ['Clock.Live reads the real wall clock in nanoseconds; the value changes on every run.'],
    };
  }

  if (scenario.id === 'report') {
    const fs = layers.fs.id;
    const clock = layers.clock.id;
    const stdio = layers.stdio.id;
    const size = fs === 'memfs' ? (seed ? 50 : 25) : 50;
    const time = clock === 'clocklive' ? wallNs() : clock === 'clocktest' ? '0 (until advance)' : '0';
    const numericTime = clock === 'clocklive' ? time : '0';
    const line = `page_size=${size} at ${numericTime}`;
    if (stdio === 'capture') {
      return {
        status: 'ok',
        title: 'compiled ✓',
        message: '',
        output: `Captured stdout:\n"${line}\\n"\nreport() => ${size}`,
        assertion: `assert std.sys.Stdio.Capture.stdout_text()? == "${line}\\n"`,
        effective,
        notes: [
          `Fs: ${layers.fs.label}${fs === 'memfs' ? (seed ? ' with page_size.txt = "50\\n"' : ' with an empty disk') : ''}`,
          `Clock: ${layers.clock.label} → ${clock === 'clocktest' ? '0 before advance' : time}`,
          'Stdio.Capture records write_out so the test can assert on the exact text.',
        ],
      };
    }
    return {
      status: 'ok',
      title: 'compiled ✓',
      message: '',
      output: `Printed to process stdout:\n${line}\nreport() => ${size}`,
      assertion: '// report() returns the page size after writing one line',
      effective,
      notes: [
        'SystemStdio writes to the real terminal rather than capturing output.',
        clock === 'clocklive' ? 'Clock.Live was read at the moment this lab evaluated.' : 'Clock is deterministic (0).',
      ],
    };
  }

  const rates = layers.rates.id;
  const value = rates === 'table' ? '10.0' : '8.8';
  return {
    status: 'ok',
    title: 'compiled ✓',
    message: '',
    output: `in_usd(8.0, "EUR") => ${value}`,
    assertion: `assert in_usd(8.0, "EUR") == ${value}`,
    effective,
    notes: [
      rates === 'table'
        ? 'Rates.Table: 8.0 × 1.25 = 10.0, no network involved.'
        : 'Rates.Live: 8.0 × 1.10 = 8.8. In real code this layer could fetch live rates.',
      ctx === 'test' ? 'provide { Rates.Table } installs the layer for the test block only.' : '',
    ].filter(Boolean),
  };
}

function buildSource(
  scenario: ScenarioDef,
  ctx: Ctx,
  checked: Record<string, boolean>,
  chosen: Record<string, string>,
  evaluation: EvalResult,
): string {
  const needed = scenario.services.filter((service) => checked[service]);
  const clause = needed.length ? ` needs { ${needed.map((service) => SERVICES[service].id).join(', ')} }` : '';
  const lines: string[] = [];
  if (scenario.header) lines.push(scenario.header, '');
  lines.push(scenario.signature(needed.map((service) => SERVICES[service].id), clause), ...scenario.body);

  if (ctx === 'test') {
    const provided = scenario.services.map((service) => layerById(service, chosen[service]).label);
    lines.push(
      '',
      'test "wiring check" {',
      `    provide { ${provided.join(', ')} } {`,
      `        ${evaluation.assertion}`,
      '    }',
      '}',
    );
  } else {
    lines.push(
      '',
      '// main() gets the default real layers automatically:',
      ...scenario.services.map((service) => {
        const def = SERVICES[service];
        return def.defaultLayer
          ? `//   ${def.id} -> ${layerById(service, def.defaultLayer).label}`
          : `//   ${def.id} -> no default layer (provide a layer explicitly)`;
      }),
    );
  }
  return lines.join('\n');
}

export function ServicesLab() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((item) => item.id === scenarioId) ?? SCENARIOS[0];
  const [ctx, setCtx] = useState<Ctx>('test');
  const [checked, setChecked] = useState<Record<string, boolean>>(() => initialChecked(SCENARIOS[0]));
  const [chosen, setChosen] = useState<Record<string, string>>(initialChosen);
  const [seed, setSeed] = useState(true);

  const selectScenario = (id: string) => {
    const next = SCENARIOS.find((item) => item.id === id);
    if (!next) return;
    setScenarioId(id);
    setChecked(initialChecked(next));
    setChosen(initialChosen());
    setSeed(true);
  };

  const evaluation = useMemo(
    () => evaluate(scenario, ctx, checked, chosen, seed),
    [scenario, ctx, checked, chosen, seed],
  );
  const source = useMemo(
    () => buildSource(scenario, ctx, checked, chosen, evaluation),
    [scenario, ctx, checked, chosen, evaluation],
  );

  const hasMemFs = scenario.services.includes('fs') && chosen.fs === 'memfs';

  return (
    <div className="lab-services">
      <div className="svc-tabs" role="tablist" aria-label="Wiring scenarios">
        {SCENARIOS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === scenarioId}
            className={`svc-tab${item.id === scenarioId ? ' is-active' : ''}`}
            onClick={() => selectScenario(item.id)}
          >
            <span className="svc-tab-label">{item.label}</span>
            <span className="svc-tab-tag">{item.tagline}</span>
          </button>
        ))}
      </div>

      <div className="svc-grid">
        <div className="svc-controls">
          <p className="svc-blurb">{scenario.blurb}</p>

          <div className="svc-context" role="group" aria-label="Caller context">
            <button
              type="button"
              className={`svc-ctx-btn${ctx === 'test' ? ' is-active' : ''}`}
              onClick={() => setCtx('test')}
              aria-pressed={ctx === 'test'}
            >
              <span className="anno">test</span>
              <span>provide {'{ chosen layers }'}</span>
            </button>
            <button
              type="button"
              className={`svc-ctx-btn${ctx === 'main' ? ' is-active' : ''}`}
              onClick={() => setCtx('main')}
              aria-pressed={ctx === 'main'}
            >
              <span className="anno">main</span>
              <span>default real layers</span>
            </button>
          </div>

          <div className="svc-list">
            {scenario.services.map((serviceKey) => {
              const def = SERVICES[serviceKey];
              const isChecked = Boolean(checked[serviceKey]);
              const effective = ctx === 'test' ? layerById(serviceKey, chosen[serviceKey]) : def.defaultLayer ? layerById(serviceKey, def.defaultLayer) : null;
              return (
                <div className={`svc-card${isChecked ? '' : ' is-missing'}`} key={serviceKey}>
                  <label className="svc-needs">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(event) =>
                        setChecked((prev) => ({ ...prev, [serviceKey]: event.target.checked }))
                      }
                    />
                    <span className="svc-needs-text">
                      <span className="anno anno-weak">needs</span>
                      <code>{def.id}</code>
                    </span>
                    <span className="svc-needs-state">{isChecked ? 'in signature' : 'omitted'}</span>
                  </label>

                  {ctx === 'test' ? (
                    <div className="svc-layers" role="group" aria-label={`${def.id} layer`}>
                      {def.layers.map((layer) => (
                        <label
                          key={layer.id}
                          className={`svc-layer${chosen[serviceKey] === layer.id ? ' is-active' : ''}${
                            layer.kind === 'live' ? ' is-live' : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name={`layer-${scenario.id}-${serviceKey}`}
                            checked={chosen[serviceKey] === layer.id}
                            onChange={() =>
                              setChosen((prev) => ({ ...prev, [serviceKey]: layer.id }))
                            }
                          />
                          <span className="svc-layer-body">
                            <span className="svc-layer-name">
                              <code>{layer.label}</code>
                              <span className={`svc-layer-kind is-${layer.kind}`}>{layer.kind}</span>
                            </span>
                            <span className="svc-layer-note">{layer.note}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="svc-main-layer">
                      {effective ? (
                        <>
                          <span className="anno anno-weak">main wires</span>
                          <code>{effective.label}</code>
                          <span className="svc-layer-note">{effective.note}</span>
                        </>
                      ) : (
                        <span className="svc-no-default">
                          No default layer declared — <code>main</code> cannot wire {def.id} automatically.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {scenario.seedable && (
            <label className={`fl-toggle svc-seed${hasMemFs ? '' : ' is-dim'}`}>
              <input
                type="checkbox"
                checked={seed}
                onChange={(event) => setSeed(event.target.checked)}
              />
              <span>
                <span className="fl-toggle-title">Seed <code>page_size.txt</code> with <code>50</code></span>
                <span className="fl-toggle-hint">
                  {hasMemFs
                    ? 'Only matters for MemFs; SystemFs reads the host demo file in both cases.'
                    : 'Only applies when the Fs layer is MemFs.'}
                </span>
              </span>
            </label>
          )}
        </div>

        <div className="svc-result">
          <div className={`svc-verdict is-${evaluation.status}`} role="status" aria-live="polite">
            <div className="svc-verdict-head">
              <span className="svc-verdict-mark" aria-hidden="true">
                {evaluation.status === 'ok' ? '✓' : '×'}
              </span>
              <span className="anno">{evaluation.title}</span>
            </div>
            {evaluation.status === 'ok' ? (
              <>
                <div className="svc-layers-active">
                  {evaluation.effective.map((item) => (
                    <span className="svc-chip" key={item.service}>
                      <span className="svc-chip-svc">{SERVICES[item.service].short}</span>
                      <span className="svc-chip-arrow" aria-hidden="true">→</span>
                      <code>{item.layer?.label}</code>
                    </span>
                  ))}
                </div>
                <pre className="svc-output">{evaluation.output}</pre>
              </>
            ) : (
              <>
                <p className="svc-verdict-msg">{evaluation.message}</p>
                {evaluation.status === 'no-default' && (
                  <div className="svc-layers-active">
                    {evaluation.effective.map((item) => (
                      <span className={`svc-chip${item.layer ? '' : ' is-missing'}`} key={item.service}>
                        <span className="svc-chip-svc">{SERVICES[item.service].short}</span>
                        <span className="svc-chip-arrow" aria-hidden="true">→</span>
                        <code>{item.layer ? item.layer.label : 'missing'}</code>
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
            {evaluation.notes.length > 0 && (
              <ul className="svc-notes">
                {evaluation.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="svc-code-panel">
            <div className="svc-code-head">
              <span className="anno">{ctx === 'test' ? 'test harness' : 'main wiring'} · {scenario.label}</span>
              <span className="anno anno-weak">Blood 0.0.25 syntax</span>
            </div>
            <pre className="svc-code" tabIndex={0} aria-label="Service wiring code">
              <code>{source}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
