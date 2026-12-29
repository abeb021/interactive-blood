import { useEffect, useMemo, useRef, useState } from 'react';
import { BOOK } from '../book';
import { PRESETS } from '../data/playground';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunMode, BloodRunResult } from '../lib/bloodRuntime';
import { openInPlayground } from '../lib/playground';
import { BloodOutput } from './BloodOutput';
import { useCopy } from './CodeBlock';
import { PlateHead } from './PlateHead';

const MODE_LABEL: Record<BloodRunMode, string> = {
  0: 'main + tests',
  1: 'main only',
  2: 'tests only',
};

export function PlaygroundPage() {
  const preset = PRESETS[0];
  const [presetId, setPresetId] = useState(preset.id);
  const [code, setCode] = useState(preset.code);
  const [mode, setMode] = useState<BloodRunMode>(() => detectBloodMode(preset.code));
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<BloodRunResult | null>(null);
  const { copied, copy } = useCopy();
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const activePreset = useMemo(
    () => PRESETS.find((item) => item.id === presetId) ?? PRESETS[0],
    [presetId],
  );

  const applyCode = (next: string, id?: string) => {
    setCode(next);
    setMode(detectBloodMode(next));
    setPhase('idle');
    setResult(null);
    if (id) setPresetId(id);
  };

  useEffect(() => {
    const pending = (() => {
      try {
        const stored = sessionStorage.getItem(BOOK.playgroundKey);
        if (stored !== null) sessionStorage.removeItem(BOOK.playgroundKey);
        return stored;
      } catch {
        return null;
      }
    })();
    if (pending) {
      applyCode(pending, 'custom');
      return;
    }
    const onIncoming = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === 'string') applyCode(detail, 'custom');
    };
    window.addEventListener('blood:playground-code', onIncoming);
    return () => window.removeEventListener('blood:playground-code', onIncoming);
  }, []);

  const run = async () => {
    if (phase === 'running') return;
    setPhase('running');
    setResult(null);
    const res = await runBlood(code, mode, 5000);
    setResult(res);
    setPhase('done');
    window.setTimeout(() => {
      resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 50);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const el = event.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(next);
      window.requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void run();
    }
  };

  const selectPreset = (id: string) => {
    const next = PRESETS.find((item) => item.id === id);
    if (next) applyCode(next.code, id);
  };

  const lines = code.split('\n').length;

  return (
    <div className="playground-page">
      <section className="plate labs-hero" data-tone="base">
        <PlateHead
          num="PLAY"
          name="Blood Playground"
          meta={`browser interpreter · ${BOOK.bloodVersion} syntax`}
        />
        <div className="labs-hero-body">
          <div className="lesson-crumb anno anno-weak">
            <a href="#/">Cover</a> / playground
          </div>
          <h1 className="lesson-title">Blood Playground</h1>
          <p className="lead">
            Edit Blood code and run it in a throwaway Web Worker. Start from a Go-to-Blood preset or
            bring a snippet from any lesson with <span className="mono">edit ↗</span>.
          </p>
        </div>
      </section>

      <section className="plate lab-stage-plate" data-tone="ink">
        <div className="pg-shell">
          <div className="pg-main">
            <div className="pg-toolbar">
              <div className="pg-file">
                <span className="pg-file-dot" aria-hidden="true" />
                <span className="mono">{activePreset.id === 'custom' ? 'snippet.blood' : `${activePreset.id}.blood`}</span>
              </div>
              <div className="pg-tools">
                <label className="pg-mode">
                  <span className="sr-only">What to run</span>
                  <select
                    value={mode}
                    onChange={(event) => setMode(Number(event.target.value) as BloodRunMode)}
                    disabled={phase === 'running'}
                    aria-label="What to run"
                  >
                    {(Object.keys(MODE_LABEL) as unknown as BloodRunMode[]).map((key) => (
                      <option key={key} value={key}>
                        {MODE_LABEL[key]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="pg-btn pg-btn-ghost"
                  onClick={() => void copy(code)}
                >
                  {copied ? 'copied ✓' : 'copy'}
                </button>
                <button
                  type="button"
                  className="pg-btn pg-btn-ghost"
                  onClick={() => selectPreset(activePreset.id === 'custom' ? preset.id : activePreset.id)}
                >
                  reset
                </button>
                <button
                  type="button"
                  className="pg-btn pg-btn-primary"
                  onClick={() => void run()}
                  disabled={phase === 'running'}
                >
                  {phase === 'running' ? 'running…' : '▶ run'}
                </button>
              </div>
            </div>

            <label className="sr-only" htmlFor="pg-editor">
              Blood code editor
            </label>
            <textarea
              id="pg-editor"
              ref={editorRef}
              className="pg-editor"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setPresetId('custom');
                setPhase('idle');
                setResult(null);
                setMode(detectBloodMode(event.target.value));
              }}
              onKeyDown={onKeyDown}
            />
            <div className="pg-editor-foot">
              <span className="anno anno-weak">
                {lines} lines · {code.length} chars · tab inserts 4 spaces
              </span>
              <span className="anno anno-weak">ctrl/⌘ + enter runs</span>
            </div>

            <div className="pg-result" ref={resultRef}>
              <div className="pg-result-head">
                <span className="anno">output</span>
                <span className="anno anno-weak">
                  {result ? `${result.wallMs.toFixed(0)} ms wall` : 'not run yet'}
                </span>
              </div>
              {result ? (
                <BloodOutput result={result} onEdit={undefined} />
              ) : (
                <div className="pg-placeholder">
                  <p>
                    Press <span className="mono">run</span> to execute <span className="mono">{MODE_LABEL[mode]}</span> in a
                    fresh worker and terminate it when the run settles.
                  </p>
                  <p className="pg-placeholder-dim">
                    The browser runtime is the Blood-my-PHP teaching interpreter, not the native compiler.
                    Timeout is 5 seconds and memory is isolated per run.
                  </p>
                </div>
              )}
            </div>
            {phase === 'done' && result && activePreset.id !== 'custom' && (
              <p className="pg-source">
                Preset from <a href="#/lesson/bridge">lesson 01</a> and friends. Keep exploring in the{' '}
                <a href="#/labs">interactive labs</a>.
              </p>
            )}
          </div>

          <aside className="pg-side" aria-label="Presets and notes">
            <div className="pg-side-block">
              <div className="anno pg-side-title">presets</div>
              <div className="pg-presets">
                {PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`pg-preset${item.id === presetId ? ' is-active' : ''}`}
                    onClick={() => selectPreset(item.id)}
                    aria-pressed={item.id === presetId}
                  >
                    <span className="pg-preset-label">{item.label}</span>
                    <span className="pg-preset-tag">{item.tagline}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pg-side-block pg-note-card">
              <div className="anno pg-side-title">go → blood</div>
              <p>{activePreset.goNote}</p>
            </div>

            <div className="pg-side-block pg-note-card">
              <div className="anno pg-side-title">what runs here</div>
              <p>
                A fresh worker starts for every press, with a step budget, a 5 s wall-clock limit
                and no network or filesystem. The worker is terminated as soon as it finishes.
              </p>
              <p className="pg-note-dim">
                The interpreter covers the teaching subset of Blood. For the real compiler, use{' '}
                <a href="https://github.com/anomalyco/blood" target="_blank" rel="noopener noreferrer">
                  anomalyco/blood ↗
                </a>{' '}
                or see <a href="#/lesson/toolchain">lesson 02</a>.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

export function openSnippetInPlayground(code: string) {
  openInPlayground(code);
}
