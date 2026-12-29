import { useEffect, useMemo, useState } from 'react';

type Door = 0 | 1 | 2;
type Action = 'inner' | 'outer';

const DOOR_NAMES = ['Shut', 'Cleared', 'Open'] as const;
const START = '0,0';
const BAD = '2,2';

interface StateNode {
  key: string;
  inner: Door;
  outer: Door;
  order: number;
  dist: number;
  bad: boolean;
}

interface ModelResult {
  nodes: StateNode[];
  byKey: Map<string, StateNode>;
  transitions: number;
  bad: StateNode | null;
  pathStates: string[];
  pathActions: Action[];
  verdict: 'Proved' | 'Violated';
}

function stateKey(inner: Door, outer: Door): string {
  return `${inner},${outer}`;
}

function advance(door: Door, other: Door, interlock: boolean): Door | null {
  if (door === 0) return other === 2 ? null : 1;
  if (door === 1) return interlock && other === 2 ? null : 2;
  return 0;
}

function step(inner: Door, outer: Door, action: Action, interlock: boolean): { inner: Door; outer: Door } | null {
  if (action === 'inner') {
    const next = advance(inner, outer, interlock);
    return next === null ? null : { inner: next, outer };
  }
  const next = advance(outer, inner, interlock);
  return next === null ? null : { inner, outer: next };
}

function explore(interlock: boolean): ModelResult {
  const dist = new Map<string, number>([[START, 0]]);
  const prev = new Map<string, { from: string; action: Action }>();
  const queue: string[] = [START];
  const order: string[] = [START];
  let transitions = 0;

  while (queue.length > 0) {
    const key = queue.shift() as string;
    const [inner, outer] = key.split(',').map(Number) as [Door, Door];
    for (const action of ['inner', 'outer'] as Action[]) {
      const next = step(inner, outer, action, interlock);
      if (!next) continue;
      transitions += 1;
      const nextKey = stateKey(next.inner, next.outer);
      if (!dist.has(nextKey)) {
        dist.set(nextKey, (dist.get(key) ?? 0) + 1);
        prev.set(nextKey, { from: key, action });
        queue.push(nextKey);
        order.push(nextKey);
      }
    }
  }

  const nodes: StateNode[] = order.map((key, index) => {
    const [inner, outer] = key.split(',').map(Number) as [Door, Door];
    return {
      key,
      inner,
      outer,
      order: index,
      dist: dist.get(key) ?? 0,
      bad: key === BAD,
    };
  });
  const byKey = new Map(nodes.map((node) => [node.key, node]));
  const bad = byKey.get(BAD) ?? null;

  let pathStates: string[] = [];
  let pathActions: Action[] = [];
  if (bad) {
    const states: string[] = [BAD];
    const actions: Action[] = [];
    let cursor = BAD;
    while (cursor !== START) {
      const stepBack = prev.get(cursor);
      if (!stepBack) break;
      actions.unshift(stepBack.action);
      states.unshift(stepBack.from);
      cursor = stepBack.from;
    }
    pathStates = states;
    pathActions = actions;
  }

  return {
    nodes,
    byKey,
    transitions,
    bad,
    pathStates,
    pathActions,
    verdict: bad ? 'Violated' : 'Proved',
  };
}

export function ModelLab() {
  const [interlock, setInterlock] = useState(true);
  const result = useMemo(() => explore(interlock), [interlock]);
  const [explored, setExplored] = useState(result.nodes.length);

  useEffect(() => {
    setExplored(result.nodes.length);
  }, [result]);

  const total = result.nodes.length;
  const complete = explored >= total;
  const pathIndex = new Map(result.pathStates.map((key, index) => [key, index]));

  return (
    <div className="lab-model">
      <div className="mdl-controls">
        <div className="mdl-switch-card">
          <div className="mdl-switch-copy">
            <span className="anno">design switch</span>
            <code>interlock: {String(interlock)}</code>
            <p>
              When on, a <code>Cleared</code> door checks the other door again at the moment of opening. Switch it off to see
              the failure the checker finds.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={interlock}
            aria-label="Interlock enabled"
            className={`mdl-switch${interlock ? ' is-on' : ' is-off'}`}
            onClick={() => setInterlock((value) => !value)}
          >
            <span className="mdl-switch-knob" aria-hidden="true" />
          </button>
        </div>

        <div className="mdl-actions">
          <button
            type="button"
            className="lab-action lab-action--ghost"
            onClick={() => setExplored(1)}
            disabled={explored <= 1}
          >
            ↺ reset exploration
          </button>
          <button
            type="button"
            className="lab-action lab-action--primary"
            onClick={() => setExplored((value) => Math.min(total, value + 1))}
            disabled={complete}
          >
            explore next state →
          </button>
          <button
            type="button"
            className="lab-action lab-action--ghost"
            onClick={() => setExplored(total)}
            disabled={complete}
          >
            show all
          </button>
        </div>

        <div className="mdl-code-card">
          <div className="anno anno-weak">blood model</div>
          <pre className="mdl-code">
            <code>{`let model = verify.spec<Airlock, State, Action>(
    Airlock { interlock: ${interlock} }
)
model.try_explore(.{ name: "airlock" }).verdict`}</code>
          </pre>
        </div>

        <p className="mdl-footnote">
          The checker explores every state reachable from <code>(Shut, Shut)</code>. A <code>Proved</code> verdict covers this
          finite model only; <code>conform</code> is what relates it back to the implementation. In the browser lab the
          exploration runs in JavaScript with the same transition function as the Blood example.
        </p>
      </div>

      <div className="mdl-board">
        <div className="mdl-board-head">
          <div>
            <div className="anno anno-weak">state space · 3 × 3</div>
            <h3 className="mdl-board-title">Airlock doors</h3>
          </div>
          <div className="mdl-legend">
            <span><i className="mdl-dot is-init" /> initial</span>
            <span><i className="mdl-dot is-reach" /> reachable</span>
            <span><i className="mdl-dot is-bad" /> invariant broken</span>
            <span><i className="mdl-dot is-path" /> counterexample</span>
          </div>
        </div>

        <div className="mdl-grid-wrap">
          <div className="mdl-axis-top anno anno-weak">outer door →</div>
          <div className="mdl-grid" role="table" aria-label="Airlock reachable states">
            <div className="mdl-corner anno anno-weak" role="columnheader">
              inner ↓
            </div>
            {DOOR_NAMES.map((name) => (
              <div className="mdl-col-head" role="columnheader" key={`col-${name}`}>
                <span className="anno">{name}</span>
              </div>
            ))}
            {[0, 1, 2].map((innerValue) => (
              <div className="mdl-row-group" role="row" key={`row-${innerValue}`} style={{ display: 'contents' }}>
                <div className="mdl-row-head" role="rowheader">
                  <span className="anno">{DOOR_NAMES[innerValue]}</span>
                </div>
                {[0, 1, 2].map((outerValue) => {
                  const key = stateKey(innerValue as Door, outerValue as Door);
                  const node = result.byKey.get(key);
                  const discovered = node ? node.order < explored : false;
                  const isPath = complete && Boolean(result.bad) && pathIndex.has(key);
                  const isBad = key === BAD;
                  const isStart = key === START;
                  const stepNo = pathIndex.get(key);
                  return (
                    <div
                      key={key}
                      role="cell"
                      aria-label={`inner ${DOOR_NAMES[innerValue]}, outer ${DOOR_NAMES[outerValue]}: ${!node ? 'unreachable' : !discovered ? 'not yet visited' : isPath ? `counterexample step ${stepNo}` : 'reachable'}`}
                      className={`mdl-cell${!node ? ' is-unreachable' : !discovered ? ' is-pending' : ' is-reached'}${
                        isBad ? ' is-bad' : ''
                      }${isPath ? ' is-path' : ''}${isStart ? ' is-start' : ''}`}
                    >
                      <div className="mdl-cell-top">
                        <span className="mdl-cell-name">
                          {DOOR_NAMES[innerValue]} / {DOOR_NAMES[outerValue]}
                        </span>
                        {isStart && <span className="mdl-cell-badge">init</span>}
                        {isPath && <span className="mdl-cell-badge is-path">{stepNo}</span>}
                      </div>
                      <div className="mdl-cell-status">
                        {!node ? (
                          'unreachable'
                        ) : !discovered ? (
                          'not yet visited'
                        ) : isBad ? (
                          'both doors open'
                        ) : (
                          `depth ${node.dist}`
                        )}
                      </div>
                      {node && discovered && isBad && <span className="mdl-cell-tag">invariant broken</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className={`mdl-verdict is-${complete ? result.verdict.toLowerCase() : 'running'}`} role="status" aria-live="polite">
          <div className="mdl-verdict-main">
            <div className="anno">{complete ? 'verdict' : 'exploring'}</div>
            <div className="mdl-verdict-word">
              {complete ? result.verdict : `BFS ${explored}/${total}`}
            </div>
            <p>
              {!complete
                ? 'Step through states in discovery order, or show all to read the verdict.'
                : result.verdict === 'Proved'
                  ? 'Every reachable state was visited and none has both doors Open. With interlock = true, the bad state is unreachable.'
                  : 'A reachable state has both doors Open. The highlighted cells are the shortest counterexample path from (Shut, Shut).'}
            </p>
          </div>
          <div className="mdl-stats">
            <div>
              <span className="mdl-stat-num">
                {complete ? total : explored}
                <small> / 9</small>
              </span>
              <span className="anno anno-weak">states reached</span>
            </div>
            <div>
              <span className="mdl-stat-num">{result.transitions}</span>
              <span className="anno anno-weak">transitions checked</span>
            </div>
            <div>
              <span className="mdl-stat-num">{result.bad ? result.pathStates.length - 1 : '—'}</span>
              <span className="anno anno-weak">shortest bad path</span>
            </div>
          </div>
        </div>

        {complete && result.verdict === 'Violated' && (
          <div className="mdl-path" aria-label="Counterexample actions">
            <span className="anno anno-weak">counterexample</span>
            <div className="mdl-path-chain">
              {result.pathActions.map((action, index) => (
                <span className="mdl-path-step" key={`${action}-${index}`}>
                  <span className="mdl-path-n">{index + 1}</span>
                  <code>{action}</code>
                  {index < result.pathActions.length - 1 && <span className="mdl-path-arrow" aria-hidden="true">→</span>}
                </span>
              ))}
            </div>
            <p className="mdl-path-note">
              inner clears, outer clears, inner opens, outer opens. Nothing checks the other door at the second opening, so the
              invariant fails after {result.pathActions.length} actions.
            </p>
          </div>
        )}

        {complete && result.verdict === 'Proved' && (
          <div className="mdl-path is-proved">
            <span className="anno anno-weak">why it holds</span>
            <p className="mdl-path-note">
              To open a door, it must pass through <code>Cleared</code> while the other door is not <code>Open</code>. With the
              interlock, that check repeats at the opening step, so both doors can never be <code>Open</code> together.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
