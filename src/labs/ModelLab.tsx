import { useEffect, useMemo, useState } from 'react';
import { CodeText } from '../components/CodeText';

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

function step(
  inner: Door,
  outer: Door,
  action: Action,
  interlock: boolean,
): { inner: Door; outer: Door } | null {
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
      const previous = prev.get(cursor);
      if (!previous) break;
      actions.unshift(previous.action);
      states.unshift(previous.from);
      cursor = previous.from;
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
  const verdictClass = complete ? result.verdict.toLowerCase() : 'exploring';

  return (
    <div className="lab model">
      <div className="mdl-layout">
        <div className="mdl-controls">
          <div className="mdl-switch-row">
            <div>
              <label className="field-label" htmlFor="mdl-interlock">
                Interlock
              </label>
              <p className="field-help">
                {interlock
                  ? 'A cleared door checks the other door again before it opens.'
                  : 'Doors open without rechecking the other side.'}
              </p>
            </div>
            <button
              id="mdl-interlock"
              type="button"
              role="switch"
              aria-checked={interlock}
              className={`switch${interlock ? ' is-on' : ''}`}
              onClick={() => setInterlock((value) => !value)}
            >
              <span className="switch-knob" aria-hidden="true" />
              <span className="sr-only">{interlock ? 'Turn interlock off' : 'Turn interlock on'}</span>
            </button>
          </div>

          <div className="mdl-actions">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setExplored(1)}
              disabled={explored <= 1}
            >
              Reset exploration
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setExplored((value) => Math.min(total, value + 1))}
              disabled={complete}
            >
              Next state
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setExplored(total)}
              disabled={complete}
            >
              Show all
            </button>
          </div>
          <p className="mdl-progress">
            Visited {Math.min(explored, total)} of {total} reachable states.
          </p>

          <details className="mdl-details">
            <summary>Model code</summary>
            <pre>
              <code>
                <CodeText
                  code={`let model = verify.spec<Airlock, State, Action>(
    Airlock { interlock: ${interlock} }
)
model.try_explore(.{ name: "airlock" }).verdict`}
                  lang="blood"
                />
              </code>
            </pre>
          </details>
        </div>

        <div className="mdl-board">
          <p className="mdl-caption">Rows show the inner door. Columns show the outer door.</p>
          <div className="mdl-grid" role="table" aria-label="Airlock reachable states">
            <div className="mdl-corner" role="columnheader" />
            {DOOR_NAMES.map((name) => (
              <div className="mdl-col-head" role="columnheader" key={`col-${name}`}>
                {name}
              </div>
            ))}
            {[0, 1, 2].map((innerValue) => (
              <div className="mdl-row-group" role="row" key={`row-${innerValue}`}>
                <div className="mdl-row-head" role="rowheader">
                  {DOOR_NAMES[innerValue]}
                </div>
                {[0, 1, 2].map((outerValue) => {
                  const key = stateKey(innerValue as Door, outerValue as Door);
                  const node = result.byKey.get(key);
                  const discovered = node ? node.order < explored : false;
                  const isPath = complete && Boolean(result.bad) && pathIndex.has(key);
                  const isBad = key === BAD;
                  const isStart = key === START;
                  const stepNumber = pathIndex.get(key);
                  const status = !node
                    ? 'Unreachable'
                    : !discovered
                      ? 'Not visited'
                      : isPath
                        ? `Step ${(stepNumber ?? 0) + 1}`
                        : isStart
                          ? 'Start'
                          : 'Reachable';
                  return (
                    <div
                      key={key}
                      role="cell"
                      aria-label={`Inner ${DOOR_NAMES[innerValue]}, outer ${DOOR_NAMES[outerValue]}: ${status}${isBad && discovered ? ', both doors open' : ''}`}
                      className={`mdl-cell${!node ? ' is-unreachable' : !discovered ? ' is-pending' : ' is-reached'}${
                        isPath ? ' is-path' : ''
                      }${isStart ? ' is-start' : ''}`}
                    >
                      <span className="mdl-cell-status">{status}</span>
                      {isBad && discovered && <span className="mdl-cell-note">Both open</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className={`mdl-verdict is-${verdictClass}`} role="status" aria-live="polite">
            <div>
              <h3>{complete ? result.verdict : `Exploring ${explored} of ${total}`}</h3>
              <p>
                {!complete
                  ? 'Step through states in discovery order, or show all to read the verdict.'
                  : result.verdict === 'Proved'
                    ? 'Every reachable state was visited and none has both doors open.'
                    : 'A reachable state has both doors open. The highlighted cells show the shortest path to it.'}
              </p>
            </div>
            <dl className="mdl-stats">
              <div>
                <dt>States reached</dt>
                <dd>
                  {Math.min(explored, total)} of {total}
                </dd>
              </div>
              <div>
                <dt>Transitions checked</dt>
                <dd>{result.transitions}</dd>
              </div>
              <div>
                <dt>Shortest bad path</dt>
                <dd>{result.bad ? `${result.pathStates.length - 1} actions` : 'None'}</dd>
              </div>
            </dl>
          </div>

          {complete && result.verdict === 'Violated' && (
            <div className="mdl-path">
              <h4>Counterexample</h4>
              <ol>
                {result.pathActions.map((action, index) => (
                  <li key={`${action}-${index}`}>
                    <code>{action}</code>
                  </li>
                ))}
              </ol>
              <p>
                Both doors are cleared while shut, then opened without a second check. The invariant fails
                after {result.pathActions.length} actions.
              </p>
            </div>
          )}

          {complete && result.verdict === 'Proved' && (
            <div className="mdl-path">
              <h4>Why it holds</h4>
              <p>
                A door can only open after passing through Cleared while the other door is not Open. With the
                interlock, that check repeats at the opening step, so both doors can never be Open together.
              </p>
            </div>
          )}
        </div>
      </div>

      <p className="lab-note">
        A Proved verdict covers this finite model only. The <code>conform</code> check relates a model back to
        its implementation and runs with the real Blood toolchain, outside this browser lab.
      </p>
    </div>
  );
}
