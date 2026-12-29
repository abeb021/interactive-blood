import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { BOOK } from '../book';
import { PRESETS } from '../data/playground';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunMode, BloodRunResult } from '../lib/bloodRuntime';
import { BloodOutput } from './BloodOutput';
import { CodeText } from './CodeText';
import { RichText } from './RichText';
import { useCopy } from './CodeBlock';

const MODE_LABEL: Record<BloodRunMode, string> = {
  0: 'main and tests',
  1: 'main only',
  2: 'tests only',
};

export function PlaygroundPage() {
  const firstPreset = PRESETS[0];
  const [presetId, setPresetId] = useState(firstPreset.id);
  const [code, setCode] = useState(firstPreset.code);
  const [mode, setMode] = useState<BloodRunMode>(() => detectBloodMode(firstPreset.code));
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<BloodRunResult | null>(null);
  const { copied, copy } = useCopy();
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);

  const activePreset = useMemo(
    () => PRESETS.find((item) => item.id === presetId) ?? firstPreset,
    [presetId, firstPreset],
  );

  const applyCode = (next: string, id: string) => {
    setCode(next);
    setMode(detectBloodMode(next));
    setPhase('idle');
    setResult(null);
    setPresetId(id);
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

  const syncScroll = () => {
    const editor = editorRef.current;
    const highlight = highlightRef.current;
    if (!editor || !highlight) return;
    highlight.scrollTop = editor.scrollTop;
    highlight.scrollLeft = editor.scrollLeft;
  };

  useLayoutEffect(syncScroll, [code]);

  const run = async () => {
    if (phase === 'running') return;
    setPhase('running');
    setResult(null);
    const res = await runBlood(code, mode, 6000);
    setResult(res);
    setPhase('done');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      const el = event.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(next);
      setPresetId('custom');
      setPhase('idle');
      setResult(null);
      window.requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 4;
      });
    }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void run();
    }
  };

  const lines = code.split('\n').length;
  const isCustom = presetId === 'custom';

  return (
    <div className="page">
      <header className="page-head">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="#/">All lessons</a>
          </nav>
          <h1>Playground</h1>
          <p className="page-lede">
            Edit Blood code and run it in a throwaway browser worker with a teaching interpreter.
          </p>
        </div>
      </header>

      <div className="container playground">
        <div className="pg-main">
          <div className="pg-toolbar">
            <label className="select-field">
              <span>Preset</span>
              <select
                value={presetId}
                onChange={(event) => {
                  const next = PRESETS.find((item) => item.id === event.target.value);
                  if (next) applyCode(next.code, next.id);
                }}
              >
                {isCustom && (
                  <option value="custom" disabled>
                    Custom snippet
                  </option>
                )}
                {PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="select-field">
              <span>Run</span>
              <select
                value={mode}
                onChange={(event) => setMode(Number(event.target.value) as BloodRunMode)}
                disabled={phase === 'running'}
              >
                {([0, 1, 2] as BloodRunMode[]).map((key) => (
                  <option key={key} value={key}>
                    {MODE_LABEL[key]}
                  </option>
                ))}
              </select>
            </label>

            <div className="pg-actions">
              <button type="button" className="btn btn-quiet" onClick={() => void copy(code)}>
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => applyCode(activePreset.code, activePreset.id)}
                disabled={!isCustom}
                title="Restore the selected preset"
              >
                Reset preset
              </button>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => void run()}
                disabled={phase === 'running'}
              >
                {phase === 'running' ? 'Running…' : 'Run'}
              </button>
            </div>
          </div>

          <label className="sr-only" htmlFor="pg-editor">
            Blood code
          </label>
          <div className="pg-editor-wrap">
            <pre ref={highlightRef} className="pg-highlight" aria-hidden="true">
              <code>
                <CodeText code={`${code}\n`} lang="blood" />
              </code>
            </pre>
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
              onScroll={syncScroll}
              onKeyDown={onKeyDown}
            />
          </div>
          <div className="pg-foot">
            <span>
              {lines} lines. Ctrl+Enter runs the code.
            </span>
          </div>

          <div className="pg-output">
            {result ? (
              <BloodOutput result={result} />
            ) : (
              <p className="pg-hint">
                {phase === 'running' ? 'Running in a fresh worker…' : 'Run the code to see output.'}
              </p>
            )}
          </div>
        </div>

        <aside className="pg-side">
          <section>
            <h2>Go to Blood</h2>
            <p>
              <RichText text={activePreset.goNote} />
            </p>
          </section>
          <section>
            <h2>Browser runtime</h2>
            <p>
              Each run starts a fresh worker with a step budget, a 6 second limit and no file or network access.
              The worker is stopped when the run ends.
            </p>
            <p>
              The interpreter covers a teaching subset of Blood. Advanced features such as scopes, linear types,
              traits and JSON derives are shown in the lessons with compiler-checked examples instead.
            </p>
            <p>
              To run Blood locally, install version {BOOK.bloodVersion} from the{' '}
              <a href="https://github.com/anomalyco/blood" target="_blank" rel="noopener noreferrer">
                Blood repository
              </a>
              .
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
