import { useEffect, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { DIAGRAMS } from './specs';
import type { DiagramEdge, DiagramNode, DiagramTone } from './specs';
import './diagram.css';

const VIEW_W = 800;
const VIEW_H = 400;
const TONES: DiagramTone[] = ['neutral', 'accent', 'good', 'warn', 'bad'];

function wrapText(text: string, width: number, charWidth: number, ellipsis = false): string[] {
  const maxChars = Math.max(8, Math.floor((width - 24) / charWidth));
  if (text.length <= maxChars) return [text];
  const words = text.split(' ');
  let best: { a: string; b: string; score: number } | null = null;
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    if (a.length <= maxChars && b.length <= maxChars) {
      const score = Math.abs(a.length - b.length);
      if (!best || score < best.score) best = { a, b, score };
    }
  }
  if (best) return [best.a, best.b];
  if (text.length <= maxChars * 2) return [text.slice(0, maxChars).trimEnd(), text.slice(maxChars).trimStart()];
  const second = text.slice(maxChars, maxChars * 2);
  return [text.slice(0, maxChars).trimEnd(), `${ellipsis ? second.slice(0, -1).trimEnd() + '…' : second.trimEnd()}`];
}

function boundaryPoint(from: DiagramNode, to: DiagramNode): { x: number; y: number } {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const halfW = (from.w ?? 208) / 2 + 5;
  const halfH = (from.h ?? 92) / 2 + 5;
  const scale = Math.min(halfW / Math.abs(dx || 0.0001), halfH / Math.abs(dy || 0.0001));
  return { x: from.x + dx * scale, y: from.y + dy * scale };
}

function EdgeView({
  edge,
  nodesById,
}: {
  edge: DiagramEdge;
  nodesById: Map<string, DiagramNode>;
}) {
  const from = nodesById.get(edge.from);
  const to = nodesById.get(edge.to);
  if (!from || !to) return null;
  const start = boundaryPoint(from, to);
  const end = boundaryPoint(to, from);
  const tone = edge.tone ?? 'neutral';
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const labelWidth = edge.label ? edge.label.length * 6 + 12 : 0;
  const edgeLength = Math.hypot(end.x - start.x, end.y - start.y);
  const showLabel = Boolean(edge.label) && edgeLength > labelWidth + 12;
  return (
    <g className={`dg-edge tone-${tone}${edge.dashed ? ' is-dashed' : ''}`}>
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        markerEnd={`url(#dg-arrow-${tone})`}
      />
      {showLabel && edge.label && (
        <>
          <rect
            x={mid.x - labelWidth / 2}
            y={mid.y - 9}
            width={labelWidth}
            height={18}
            className="dg-edge-label-bg"
          />
          <text x={mid.x} y={mid.y + 4} textAnchor="middle" className="dg-edge-label">
            {edge.label}
          </text>
        </>
      )}
    </g>
  );
}

function NodeView({
  node,
  selected,
  onSelect,
}: {
  node: DiagramNode;
  selected: boolean;
  onSelect: () => void;
}) {
  const w = node.w ?? 208;
  const h = node.h ?? 92;
  const labelLines = wrapText(node.label, w, 9.9, true);
  const subLines = node.sub ? wrapText(node.sub, w, 6.5, true) : [];
  const tone = node.tone ?? 'neutral';
  const layout: Record<string, { label: number[]; sub: number[] }> = {
    '1-0': { label: [53], sub: [] },
    '1-1': { label: [38], sub: [64] },
    '1-2': { label: [31], sub: [53, 69] },
    '2-0': { label: [38, 59], sub: [] },
    '2-1': { label: [30, 51], sub: [72] },
    '2-2': { label: [24, 45], sub: [63, 78] },
  };
  const rows = layout[`${labelLines.length}-${Math.min(subLines.length, 2)}`] ?? layout['1-0'];

  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect();
    }
  };

  return (
    <g
      className={`dg-node tone-${tone}${selected ? ' is-selected' : ''}`}
      transform={`translate(${node.x - w / 2}, ${node.y - h / 2})`}
      role="button"
      tabIndex={0}
      aria-label={`${node.label}. ${node.detail}`}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={onKeyDown}
    >
      <rect className="dg-box" width={w} height={h} rx={4} />
      {labelLines.map((line, index) => (
        <text key={index} x={w / 2} y={rows.label[index] ?? 30} textAnchor="middle" className="dg-node-label">
          {line}
        </text>
      ))}
      {subLines.map((line, index) => (
        <text key={index} x={w / 2} y={rows.sub[index] ?? 63} textAnchor="middle" className="dg-node-sub">
          {line}
        </text>
      ))}
    </g>
  );
}

export function Diagram2D({ diagram, step }: { diagram: string; step: number }) {
  const spec = DIAGRAMS[diagram];
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(null);
  }, [step, diagram]);

  const nodesById = useMemo(
    () => new Map((spec?.nodes ?? []).map((node) => [node.id, node])),
    [spec],
  );
  const visibleNodes = useMemo(
    () => (spec?.nodes ?? []).filter((node) => node.steps.includes(step)),
    [spec, step],
  );
  const visibleEdges = useMemo(() => {
    const ids = new Set(visibleNodes.map((node) => node.id));
    return (spec?.edges ?? []).filter(
      (edge) => edge.steps.includes(step) && ids.has(edge.from) && ids.has(edge.to),
    );
  }, [spec, step, visibleNodes]);
  const mobileNodes = useMemo(
    () => [...visibleNodes].sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y)),
    [visibleNodes],
  );

  const selectedNode = selectedId ? nodesById.get(selectedId) : undefined;
  const activeSelected = selectedNode?.steps.includes(step) ? selectedNode : undefined;

  if (!spec) {
    return null;
  }

  const toggle = (id: string) => setSelectedId((current) => (current === id ? null : id));

  return (
    <div className="diagram">
      <div className="diagram-canvas">
        <svg
          className="diagram-svg"
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          role="group"
          aria-label={`${spec.title}. Step ${step + 1}.`}
        >
          <defs>
            {TONES.map((tone) => (
              <marker
                key={tone}
                id={`dg-arrow-${tone}`}
                viewBox="0 0 8 8"
                refX="7"
                refY="4"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L8,4 L0,8 z" className={`dg-arrow tone-${tone}`} />
              </marker>
            ))}
          </defs>
          <g className="dg-edges">
            {visibleEdges.map((edge, index) => (
              <EdgeView key={`${edge.from}-${edge.to}-${index}`} edge={edge} nodesById={nodesById} />
            ))}
          </g>
          <g className="dg-nodes">
            {visibleNodes.map((node) => (
              <NodeView
                key={`${step}-${node.id}`}
                node={node}
                selected={activeSelected?.id === node.id}
                onSelect={() => toggle(node.id)}
              />
            ))}
          </g>
        </svg>

        <div className="diagram-mobile" aria-label={`${spec.title}. Step ${step + 1}.`}>
          {mobileNodes.map((node) => {
            const selected = activeSelected?.id === node.id;
            return (
              <button
                key={`${step}-${node.id}`}
                type="button"
                className={`dg-flow-node tone-${node.tone ?? 'neutral'}${selected ? ' is-selected' : ''}`}
                onClick={() => toggle(node.id)}
                aria-pressed={selected}
              >
                <span className="dg-flow-label">{node.label}</span>
                {node.sub && <span className="dg-flow-sub">{node.sub}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="diagram-detail" aria-live="polite">
        {activeSelected ? (
          <p>
            <strong>{activeSelected.label}</strong> {activeSelected.detail}
          </p>
        ) : (
          <p className="is-hint">Select a block to see what it represents.</p>
        )}
      </div>
    </div>
  );
}
