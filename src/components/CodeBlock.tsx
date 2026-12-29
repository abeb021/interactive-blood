import { useEffect, useRef, useState } from 'react';
import type { CodeBlock as CodeBlockData } from '../data/types';
import { BOOK } from '../book';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunResult, BloodRunMode } from '../lib/bloodRuntime';
import { openInPlayground } from '../lib/playground';
import { BloodOutput } from './BloodOutput';

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const copy = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return { copied, copy };
}

export function CodeBlock({
  block,
  label,
  compact = false,
}: {
  block: CodeBlockData;
  label?: string;
  compact?: boolean;
}) {
  const { copied, copy } = useCopy();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<BloodRunResult | null>(null);
  const [mode, setMode] = useState<BloodRunMode>(() => detectBloodMode(block.source));

  useEffect(() => {
    setPhase('idle');
    setResult(null);
    setMode(detectBloodMode(block.source));
  }, [block.source]);

  const run = async (nextMode: BloodRunMode = mode) => {
    setPhase('running');
    setResult(null);
    const res = await runBlood(block.source, nextMode);
    setResult(res);
    setPhase('done');
  };

  const showRun = Boolean(block.runnable);
  const canPickMode = /\bfn\s+main\s*\(/.test(block.source) && /(^|\n)\s*test\s+"/.test(block.source);

  return (
    <div className={`codeblock-wrap${compact ? ' is-compact' : ''}`}>
      <figure className="codeblock">
        <figcaption className="codeblock-head">
          <span className="anno codeblock-label">{label ?? block.label ?? block.lang}</span>
          <span className="codeblock-actions">
            {showRun && (
              <>
                {canPickMode && (
                  <select
                    className="codeblock-mode"
                    aria-label="What to run"
                    value={mode}
                    onChange={(event) => setMode(Number(event.target.value) as BloodRunMode)}
                    disabled={phase === 'running'}
                  >
                    <option value={0}>main + tests</option>
                    <option value={1}>main only</option>
                    <option value={2}>tests only</option>
                  </select>
                )}
                <button
                  type="button"
                  className="codeblock-run"
                  onClick={() => void run()}
                  disabled={phase === 'running'}
                >
                  {phase === 'running' ? 'running…' : '▶ run'}
                </button>
                <button
                  type="button"
                  className="codeblock-copy"
                  onClick={() => openInPlayground(block.source)}
                >
                  edit ↗
                </button>
              </>
            )}
            <button
              type="button"
              className="codeblock-copy"
              onClick={() => void copy(block.source)}
              aria-live="polite"
            >
              {copied ? 'copied ✓' : 'copy'}
            </button>
          </span>
        </figcaption>
        <pre tabIndex={0} aria-label={`${label ?? block.label ?? block.lang} code sample`}>
          <code>{block.source}</code>
        </pre>
      </figure>
      {block.runnable && phase === 'done' && result && (
        <BloodOutput result={result} onEdit={() => openInPlayground(block.source)} />
      )}
      {block.runnable && phase === 'idle' && (
        <p className="codeblock-run-hint">
          Runs in a throwaway browser worker via the teaching interpreter. Compiler verification: Blood{' '}
          {BOOK.bloodVersion}.
        </p>
      )}
    </div>
  );
}
