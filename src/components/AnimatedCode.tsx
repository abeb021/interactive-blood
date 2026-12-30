import { useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import type { AnimatedCodeDef, CodeAnnotation, CodeLineDef } from '../data/types';
import { resolveTemplate } from '../data/animate';
import { highlight } from '../lib/highlight';
import type { HighlightToken } from '../lib/highlight';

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

const LINE_HEIGHT_EM = 1.78;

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

function LineContent({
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
  if (matchIndex < 0) return <LineContent text={text} lang={lang} />;
  const end = matchIndex + annotation.pattern.length;
  return (
    <>
      {renderRange(tokens, 0, matchIndex)}
      <mark
        key={`${annotation.kind}-${annotation.pattern}`}
        className={`code-annotation is-${annotation.kind}`}
        data-annotation={annotation.kind}
      >
        {renderRange(tokens, matchIndex, end)}
      </mark>
      {renderRange(tokens, end, text.length)}
    </>
  );
}

export function AnimatedCode({ code, step }: { code: AnimatedCodeDef; step: number }) {
  const frame = useMemo(() => frameAtStep(code, step), [code, step]);
  const previousFrame = useMemo(() => (step > 0 ? frameAtStep(code, step - 1) : null), [code, step]);
  const morphedLineIds = useMemo(() => {
    const morphed = new Set<string>();
    if (!previousFrame) return morphed;
    for (const line of code.lines) {
      if (!frame.revealed.has(line.id) || !previousFrame.revealed.has(line.id)) continue;
      const current = resolveTemplate(line.template, frame.slots);
      const previous = resolveTemplate(line.template, previousFrame.slots);
      if (current !== previous) morphed.add(line.id);
    }
    return morphed;
  }, [code.lines, frame, previousFrame]);
  const visibleIds = useMemo(
    () => code.lines.filter((line) => frame.revealed.has(line.id)).map((line) => line.id),
    [code.lines, frame.revealed],
  );
  const lastY = useRef(new Map<string, number>());
  visibleIds.forEach((id, index) => lastY.current.set(id, index));

  const visibleText = new Map<string, string>();
  for (const line of code.lines) {
    if (frame.revealed.has(line.id)) visibleText.set(line.id, resolveTemplate(line.template, frame.slots));
  }

  const resolvedAnnotations = new Map<string, CodeAnnotation>();
  let freeUsed = false;
  for (const line of code.lines) {
    if (!frame.revealed.has(line.id)) continue;
    const text = visibleText.get(line.id) ?? '';
    let annotation = frame.annotations.find(
      (entry) => entry.line === line.id && text.includes(entry.pattern),
    );
    if (!annotation && !freeUsed) {
      annotation = frame.annotations.find((entry) => !entry.line && text.includes(entry.pattern));
      if (annotation) freeUsed = true;
    }
    if (annotation) resolvedAnnotations.set(line.id, annotation);
  }

  const focusSet = frame.focus ? new Set(frame.focus) : null;
  const heightEm = Math.max(1, visibleIds.length) * LINE_HEIGHT_EM;

  const annotationEntry =
    [...resolvedAnnotations.entries()].find(([, entry]) => entry.kind === 'cursor') ??
    [...resolvedAnnotations.entries()][0];
  const cursorLineId =
    annotationEntry?.[0] ??
    code.lines.find((line) => frame.revealed.has(line.id) && (!focusSet || focusSet.has(line.id)))?.id ??
    visibleIds[0];
  const cursorRow = cursorLineId ? visibleIds.indexOf(cursorLineId) : -1;
  const previousRevealed = previousFrame?.revealed ?? null;
  let revealOrder = 0;

  return (
    <div className="animated-code" data-step={step} data-steps={code.flow.length}>
      <pre className="animated-code-pre" tabIndex={0} aria-label={`${code.label} animated code`}>
        <code className="animated-code-lines" style={{ height: `${heightEm}em` }}>
          {code.lines.map((line) => {
            const visible = frame.revealed.has(line.id);
            const text = resolveTemplate(line.template, frame.slots);
            const visibleIndex = visibleIds.indexOf(line.id);
            const y = visible ? visibleIndex : (lastY.current.get(line.id) ?? 0);
            const dimmed = visible && focusSet !== null && !focusSet.has(line.id);
            const annotation = visible ? resolvedAnnotations.get(line.id) : undefined;
            const isNew = visible && (!previousRevealed || !previousRevealed.has(line.id));
            const revealDelay = isNew ? Math.min(revealOrder, 14) * (previousRevealed ? 0.09 : 0.05) : 0;
            if (isNew) revealOrder += 1;
            return (
              <span
                key={line.id}
                className={`animated-code-line${visible ? ' is-visible' : ' is-hidden'}${
                  dimmed ? ' is-dimmed' : ''
                }${morphedLineIds.has(line.id) ? ' is-morphed' : ''}`}
                data-line-id={line.id}
                data-visible={visible ? 'true' : 'false'}
                aria-hidden={!visible}
                style={{
                  transform: `translateY(${y * LINE_HEIGHT_EM}em)`,
                  opacity: visible ? (dimmed ? 0.52 : 1) : 0,
                  filter: visible ? 'blur(0px)' : 'blur(3px)',
                  transitionDelay: `${revealDelay}s`,
                }}
              >
                <span key={`${line.id}-${text}`} className="animated-code-line-text">
                  {visible ? (
                    <LineContent text={text || ' '} lang={code.lang} annotation={annotation} />
                  ) : (
                    text || ' '
                  )}
                </span>
              </span>
            );
          })}
          {cursorRow >= 0 && (
            <span
              className="code-cursor-follow"
              aria-hidden="true"
              style={{
                transform: `translateY(${cursorRow * LINE_HEIGHT_EM + 0.14}em)`,
              }}
            />
          )}
        </code>
      </pre>
    </div>
  );
}
