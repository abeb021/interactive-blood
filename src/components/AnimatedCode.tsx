import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AnimatedCodeDef, CodeAnnotation, CodeLineDef } from '../data/types';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunResult } from '../lib/bloodRuntime';
import { highlight } from '../lib/highlight';
import type { HighlightToken } from '../lib/highlight';
import { openInPlayground } from '../lib/playground';
import { resolveTemplate } from '../data/animate';
import { BloodOutput } from './BloodOutput';
import { useCopy } from './CodeBlock';

export interface CodeFrame {
  revealed: Set<string>;
  focus: string[] | null;
  annotations: CodeAnnotation[];
  slots: Record<string, string>;
}

/** Compute the cumulative animation frame after `step` flow steps have fired. */
export function frameAtStep(code: AnimatedCodeDef, step: number): CodeFrame {
  const revealed = new Set(code.baseRevealed);
  let focus: string[] | null = code.baseFocus?.length ? [...code.baseFocus] : null;
  let annotations: CodeAnnotation[] = [];
  const slots: Record<string, string> = {};
  for (const [name, slot] of Object.entries(code.slots)) slots[name] = slot.initial;

  const applied = Math.max(0, Math.min(step, code.flow.length));
  for (let index = 0; index < applied; index += 1) {
    const flowStep = code.flow[index];
    flowStep.reveal?.forEach((id) => revealed.add(id));
    if (flowStep.focus !== undefined) focus = flowStep.focus.length ? [...flowStep.focus] : null;
    if (flowStep.annotations !== undefined) annotations = [...flowStep.annotations];
    if (flowStep.slots) {
      for (const [name, value] of Object.entries(flowStep.slots)) slots[name] = value;
    }
  }
  return { revealed, focus, annotations, slots };
}

interface PositionedToken extends HighlightToken {
  start: number;
  end: number;
}

function positionedTokens(text: string, lang: string): PositionedToken[] {
  let cursor = 0;
  return highlight(text, lang).map((token) => {
    const start = cursor;
    cursor += token.text.length;
    return { ...token, start, end: cursor };
  });
}

function renderRange(tokens: PositionedToken[], from: number, to: number) {
  const nodes: ReactNode[] = [];
  tokens.forEach((token, index) => {
    if (token.end <= from || token.start >= to) return;
    const start = Math.max(from, token.start) - token.start;
    const end = Math.min(to, token.end) - token.start;
    const text = token.text.slice(start, end);
    if (!text) return;
    nodes.push(
      token.cls ? (
        <span key={index} className={token.cls}>
          {text}
        </span>
      ) : (
        <span key={index}>{text}</span>
      ),
    );
  });
  return nodes;
}

function AnnotatedLineContent({
  text,
  lang,
  annotation,
}: {
  text: string;
  lang: string;
  annotation?: CodeAnnotation;
}) {
  const tokens = useMemo(() => positionedTokens(text, lang), [text, lang]);
  if (!annotation) {
    return (
      <>
        {tokens.map((token, index) =>
          token.cls ? (
            <span key={index} className={token.cls}>
              {token.text}
            </span>
          ) : (
            <span key={index}>{token.text}</span>
          ),
        )}
      </>
    );
  }
  const matchIndex = text.indexOf(annotation.pattern);
  if (matchIndex < 0) {
    return (
      <>
        {tokens.map((token, index) =>
          token.cls ? (
            <span key={index} className={token.cls}>
              {token.text}
            </span>
          ) : (
            <span key={index}>{token.text}</span>
          ),
        )}
      </>
    );
  }
  const end = matchIndex + annotation.pattern.length;
  return (
    <>
      {renderRange(tokens, 0, matchIndex)}
      <mark className={`code-annotation is-${annotation.kind}`} data-annotation={annotation.kind}>
        {renderRange(tokens, matchIndex, end)}
      </mark>
      {renderRange(tokens, end, text.length)}
    </>
  );
}

export function AnimatedCode({
  code,
  step,
}: {
  code: AnimatedCodeDef;
  step: number;
}) {
  const { copied, copy } = useCopy();
  const [phase, setPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [result, setResult] = useState<BloodRunResult | null>(null);
  const frame = useMemo(() => frameAtStep(code, step), [code, step]);

  const visibleLines = useMemo(() => {
    const lines = code.lines.filter((line) => frame.revealed.has(line.id));
    return lines.map((line) => ({
      line,
      text: resolveTemplate(line.template, frame.slots),
      hasSlot: line.template.includes('{{'),
    }));
  }, [code.lines, frame.revealed, frame.slots]);

  let freeAnnotationUsed = false;
  const resolvedAnnotations = new Map<string, CodeAnnotation>();
  for (const item of visibleLines) {
    let annotation = item.line.id
      ? frame.annotations.find((entry) => entry.line === item.line.id && item.text.includes(entry.pattern))
      : undefined;
    if (!annotation && !freeAnnotationUsed) {
      annotation = frame.annotations.find((entry) => !entry.line && item.text.includes(entry.pattern));
      if (annotation) freeAnnotationUsed = true;
    }
    if (annotation) resolvedAnnotations.set(item.line.id, annotation);
  }

  const run = async () => {
    if (!code.runnable || phase === 'running') return;
    setPhase('running');
    setResult(null);
    const res = await runBlood(code.source, detectBloodMode(code.source));
    setResult(res);
    setPhase('done');
  };

  const focusSet = frame.focus ? new Set(frame.focus) : null;
  const canEdit = code.lang === 'blood' && code.runnable;

  return (
    <div className="animated-code" data-step={step}>
      <div className="code-head">
        <span className="mono code-name">{code.label}</span>
        <div className="code-actions">
          {code.runnable && code.lang === 'blood' && (
            <>
              <button
                type="button"
                className="code-action is-run"
                onClick={() => void run()}
                disabled={phase === 'running'}
                title="Run the full example in a throwaway browser worker with a teaching interpreter."
              >
                {phase === 'running' ? 'Running…' : 'Run'}
              </button>
              {canEdit && (
                <button
                  type="button"
                  className="code-action"
                  onClick={() => openInPlayground(code.source)}
                  title="Open the full example in the Playground"
                >
                  Edit
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="code-action"
            onClick={() => void copy(code.source)}
            aria-live="polite"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="animated-code-pre" tabIndex={0} aria-label={`${code.label} animated code`}>
        <code>
          {visibleLines.map(({ line, text, hasSlot }) => {
            const dimmed = Boolean(focusSet && !focusSet.has(line.id));
            const annotation = resolvedAnnotations.get(line.id);
            return (
              <span
                key={line.id}
                className={`animated-code-line${dimmed ? ' is-dimmed' : ''}${hasSlot ? ' has-slot' : ''}`}
                data-line-id={line.id}
              >
                <span key={`${line.id}-${text}`} className="animated-code-line-text">
                  <AnnotatedLineContent text={text || ' '} lang={code.lang} annotation={annotation} />
                </span>
                {'\n'}
              </span>
            );
          })}
        </code>
      </pre>
      {phase === 'done' && result && <BloodOutput result={result} />}
    </div>
  );
}
