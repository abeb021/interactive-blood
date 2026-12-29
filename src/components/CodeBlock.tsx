import { useEffect, useRef, useState } from 'react';
import type { CodeBlock as CodeBlockData } from '../data/types';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunResult, BloodRunMode } from '../lib/bloodRuntime';
import { openInPlayground } from '../lib/playground';
import { BloodOutput } from './BloodOutput';
import { CodeText } from './CodeText';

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
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return { copied, copy };
}

export function CodeBlock({ block }: { block: CodeBlockData }) {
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

  return (
    <div className="codeblock">
      <div className="code-head">
        <span className="mono code-name">{block.label ?? block.lang}</span>
        <div className="code-actions">
          {showRun && (
            <>
              <button
                type="button"
                className="code-action is-run"
                onClick={() => void run()}
                disabled={phase === 'running'}
                title="Runs in a throwaway browser worker with a teaching interpreter."
              >
                {phase === 'running' ? 'Running…' : 'Run'}
              </button>
              <button
                type="button"
                className="code-action"
                onClick={() => openInPlayground(block.source)}
                title="Open this code in the Playground"
              >
                Edit
              </button>
            </>
          )}
          <button
            type="button"
            className="code-action"
            onClick={() => void copy(block.source)}
            aria-live="polite"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre tabIndex={0} aria-label={`${block.label ?? block.lang} code`}>
        <code>
          <CodeText code={block.source} lang={block.lang} />
        </code>
      </pre>
      {phase === 'done' && result && <BloodOutput result={result} />}
    </div>
  );
}
