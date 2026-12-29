import { useState } from 'react';

type LogKind = 'ok' | 'warn' | 'bad' | 'info';

interface LogEntry {
  text: string;
  kind: LogKind;
}

interface Verdict {
  ok: boolean;
  code: string;
  message: string;
}

interface OwnState {
  names: string[];
  hasNames: boolean;
  backup: string[] | null;
  view: boolean;
  sealed: string | null;
  log: LogEntry[];
  expr: string;
  verdict: Verdict;
}

const INITIAL: OwnState = {
  names: ['ada', 'guest'],
  hasNames: true,
  backup: null,
  view: false,
  sealed: null,
  log: [
    { text: 'let names: Vec<str> = ["ada"]  →  main owns one Vec', kind: 'info' },
    { text: 'add_guest(mut names)  →  names = ["ada", "guest"]', kind: 'ok' },
  ],
  expr: 'add_guest(mut names)',
  verdict: {
    ok: true,
    code: 'mut borrow returned',
    message: 'add_guest borrowed names mutably, pushed "guest", and handed ownership back. names is still the only owner — try the operations to change that.',
  },
};

function pushLog(log: LogEntry[], entry: LogEntry): LogEntry[] {
  return [entry, ...log].slice(0, 14);
}

function fail(state: OwnState, code: string, message: string, expr: string, logText: string): OwnState {
  return {
    ...state,
    expr,
    verdict: { ok: false, code, message },
    log: pushLog(state.log, { text: logText, kind: 'bad' }),
  };
}

function succeed(
  state: OwnState,
  code: string,
  message: string,
  expr: string,
  logText: string,
  patch: Partial<OwnState> = {},
  kind: LogKind = 'ok',
): OwnState {
  return {
    ...state,
    ...patch,
    expr,
    verdict: { ok: true, code, message },
    log: pushLog(state.log, { text: logText, kind }),
  };
}

function runAction(state: OwnState, action: string): OwnState {
  switch (action) {
    case 'count': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'names was moved into seal and no longer has a value. Assign a fresh vector before reading it.',
          'count(names)',
          'count(names)  →  rejected: use_after_move',
        );
      }
      return succeed(
        state,
        'read borrow',
        'count borrowed names for the call only. Nothing changed, and ownership stayed with main.',
        'count(names)',
        `count(names) -> ${state.names.length} (read borrow ends)`,
        {},
        'info',
      );
    }
    case 'addGuest': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'names has been moved. There is no value to borrow mutably until a fresh vector is assigned.',
          'add_guest(mut names)',
          'add_guest(mut names)  →  rejected: use_after_move',
        );
      }
      if (state.view) {
        return fail(
          state,
          'live_view',
          'first still borrows names[0]. Mutating names could move the buffer, so finish with first (drop the view) or clone before pushing.',
          'add_guest(mut names)',
          'names.push("guest")  →  rejected: view `first` is still live',
        );
      }
      const names = [...state.names, 'guest'];
      return succeed(
        state,
        'mut borrow',
        'add_guest borrowed names mutably, pushed "guest", and returned ownership to main.',
        'add_guest(mut names)',
        `add_guest(mut names)  →  names = [${names.map((n) => `"${n}"`).join(', ')}]`,
        { names },
      );
    }
    case 'badMutate': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'names has been moved; there is nothing to borrow.',
          'fn add_guest_bad(names: Vec<str>) { names.push("guest") }',
          'cannot_mutate_immutable_borrow  →  also no value after move',
        );
      }
      return fail(
        state,
        'cannot_mutate_immutable_borrow',
        'A plain parameter is a read borrow. Declare `mut names: Vec<str>` in the signature, then callers pass `mut names`.',
        'fn add_guest_bad(names: Vec<str>) { names.push("guest") }',
        'add_guest_bad(names)  →  rejected: this argument is a read borrow',
      );
    }
    case 'seal': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'names was already moved. A second seal(move names) has nothing to take.',
          'let line = seal(move names)',
          'seal(move names)  →  rejected: use_after_move',
        );
      }
      if (state.view) {
        return fail(
          state,
          'live_view',
          'first is a view into names. Moving names while a view is live would leave first pointing at the old owner.',
          'let line = seal(move names)',
          'seal(move names)  →  rejected: view `first` is still live',
        );
      }
      const sealed = state.names.join(', ');
      return succeed(
        state,
        'moved',
        'seal took ownership with move. When seal returns, the vector is freed. main no longer has names.',
        'let line = seal(move names)',
        `seal(move names) -> "${sealed}" (names moved, caller has no value)`,
        { hasNames: false, sealed },
      );
    }
    case 'useAfterMove': {
      if (state.hasNames) {
        return succeed(
          state,
          'still owned',
          'names has not been moved, so reading its length is fine. Try seal(move names) first, then read it again.',
          'names.len()',
          `names.len()  →  ${state.names.length}`,
          {},
          'info',
        );
      }
      return fail(
        state,
        'use_after_move',
        'names was moved into seal. The compiler refuses this use; assign a fresh Vec to names or clone before a move.',
        'names.len()',
        'names.len()  →  rejected: use of moved value `names`',
      );
    }
    case 'clone': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'There is no names value left to clone. Clone before moving if you need two owners.',
          'let backup = names.clone()',
          'names.clone()  →  rejected: use_after_move',
        );
      }
      const backup = [...state.names];
      return succeed(
        state,
        'deep clone',
        'backup is an independent Vec. Changing one owner later cannot change the other.',
        'let backup = names.clone()',
        `let backup = names.clone()  →  two owners: names and backup`,
        { backup },
      );
    }
    case 'backupPush': {
      if (state.backup === null) {
        return fail(
          state,
          'no backup',
          'Clone names first so there is a second Vec to mutate.',
          'backup.push("extra")',
          'backup.push("extra")  →  no backup exists yet',
        );
      }
      const backup = [...state.backup, 'extra'];
      return succeed(
        state,
        'independent owner',
        'backup changed; names is untouched. Compare with Go, where two slice headers can still point at one backing array.',
        'backup.push("extra")',
        `backup.push("extra") -> backup = [${backup.map((n) => `"${n}"`).join(', ')}] (names unchanged)`,
        { backup },
      );
    }
    case 'startView': {
      if (!state.hasNames) {
        return fail(
          state,
          'use_after_move',
          'names has been moved, so there is no element to borrow.',
          'let first = names[0]',
          'let first = names[0]  →  rejected: use_after_move',
        );
      }
      if (state.view) {
        return succeed(
          state,
          'view already live',
          'first already borrows names[0]. While it is live, names cannot be mutated or moved.',
          'let first = names[0]',
          'first is already borrowing names[0]',
          {},
          'info',
        );
      }
      return succeed(
        state,
        'view live',
        'first is a view into names[0]. Try add_guest(mut names) or seal(move names) now: both are rejected until the view is dropped.',
        'let first = names[0]',
        `let first = names[0] -> first borrows names (value "${state.names[0] ?? ''}")`,
        { view: true },
        'warn',
      );
    }
    case 'dropView': {
      if (!state.view) {
        return succeed(
          state,
          'no live view',
          'There is no view to drop. Create one with `let first = names[0]` first.',
          '// first is no longer used',
          'no live view to drop',
          {},
          'info',
        );
      }
      return succeed(
        state,
        'view dropped',
        'first is no longer used, so the borrow ends. names can be mutated or moved again.',
        '// first is no longer used',
        'first is no longer used  →  names is free to mutate or move again',
        { view: false },
      );
    }
    case 'reassign': {
      const names = ['grace'];
      return succeed(
        state,
        'fresh value',
        'names now owns a brand-new vector. The old moved vector is gone; this binding is live again.',
        'names = ["grace"]',
        'names = ["grace"] -> a fresh owner (names is usable again)',
        { names, hasNames: true, view: false },
      );
    }
    default:
      return state;
  }
}

const GROUPS: { title: string; items: { action: string; label: string; hint: string; danger?: boolean }[] }[] = [
  {
    title: 'Read',
    items: [{ action: 'count', label: 'count(names)', hint: 'fn count(names: Vec<str>) - read borrow' }],
  },
  {
    title: 'Mutate',
    items: [
      { action: 'addGuest', label: 'add_guest(mut names)', hint: 'fn add_guest(mut names: Vec<str>) - caller writes mut' },
      { action: 'badMutate', label: 'push through a read borrow', hint: 'fn add_guest_bad(names: Vec<str>) { names.push("guest") }', danger: true },
    ],
  },
  {
    title: 'Move',
    items: [
      { action: 'seal', label: 'seal(move names)', hint: 'fn seal(move names: Vec<str>) -> str - ownership transfers' },
      { action: 'useAfterMove', label: 'names.len()', hint: 'Use the name after a possible move' },
    ],
  },
  {
    title: 'Copy',
    items: [
      { action: 'clone', label: 'names.clone()', hint: 'Make a second independent owner' },
      { action: 'backupPush', label: 'backup.push("extra")', hint: 'Mutate only the clone' },
    ],
  },
  {
    title: 'Views',
    items: [
      { action: 'startView', label: 'let first = names[0]', hint: 'first is a live view into names' },
      { action: 'dropView', label: 'drop first', hint: 'The view is no longer used' },
    ],
  },
  {
    title: 'Fresh value',
    items: [{ action: 'reassign', label: 'names = ["grace"]', hint: 'Assign a new Vec after a move' }],
  },
];

export function OwnershipLab() {
  const [state, setState] = useState<OwnState>(INITIAL);
  const act = (action: string) => setState((prev) => runAction(prev, action));

  return (
    <div className="lab ownership">
      <div className="ol-layout">
        <div className="ol-stage">
          <p className={`ol-verdict ${state.verdict.ok ? 'is-ok' : 'is-bad'}`} role="status" aria-live="polite">
            <strong>
              {state.verdict.ok ? 'Accepted:' : 'Rejected:'} <code>{state.verdict.code}</code>.
            </strong>{' '}
            {state.verdict.message}
          </p>

          <div className="ol-vars">
            <section className="ol-var">
              <header className="ol-var-head">
                <h3>main.names</h3>
                <span className="ol-var-state">{state.hasNames ? 'Owned' : 'Moved'}</span>
              </header>
              {state.hasNames ? (
                <div className="ol-slots">
                  {state.names.map((name, index) => (
                    <span className="ol-slot" key={`${name}-${index}`}>
                      <span className="ol-slot-idx">{index}</span>
                      {name}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="ol-empty">No value. names was moved. Assign a new Vec to use it again.</p>
              )}
              {state.view && <p className="ol-view">first is borrowing names[0].</p>}
            </section>

            <div className="ol-var-row">
              <section className="ol-var">
                <h3>backup</h3>
                {state.backup ? (
                  <div className="ol-slots">
                    {state.backup.map((name, index) => (
                      <span className="ol-slot is-alt" key={`${name}-${index}`}>
                        {name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="ol-empty">Not created. Clone names to make a second owner.</p>
                )}
              </section>

              <section className="ol-var">
                <h3>Returned by seal</h3>
                {state.sealed === null ? (
                  <p className="ol-empty">Not called.</p>
                ) : (
                  <p className="ol-sealed">"{state.sealed}"</p>
                )}
              </section>
            </div>
          </div>

          <p className="ol-expr">
            <span>Last expression</span>
            <code>{state.expr}</code>
          </p>
        </div>

        <div className="ol-controls">
          <div className="ol-controls-head">
            <h3>Operations</h3>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setState(INITIAL)}
            >
              Reset
            </button>
          </div>
          {GROUPS.map((group) => (
            <section className="ol-group" key={group.title}>
              <h4>{group.title}</h4>
              <div className="ol-buttons">
                {group.items.map((item) => (
                  <button
                    key={item.action}
                    type="button"
                    className={`ol-op${item.danger ? ' is-danger' : ''}`}
                    onClick={() => act(item.action)}
                    title={item.hint}
                    aria-label={`${item.label}. ${item.hint}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="ol-log">
        <h3>Trace</h3>
        <ol>
          {state.log.map((entry, index) => (
            <li key={index} className={`is-${entry.kind}`}>
              <code>{entry.text}</code>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
