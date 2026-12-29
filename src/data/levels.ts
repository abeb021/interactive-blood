import type { Level } from './types';

export const LEVELS: Level[] = [
  {
    id: 'foundations',
    order: 1,
    code: 'L1',
    name: 'From Go to Blood',
    tagline: 'syntax, types and the standard toolbox',
    summary:
      'Translate Go fundamentals into Blood: namespaces, bindings, functions, structs, enums, collections and tests.',
    description:
      'Start from the Go you already write. Translate packages, bindings, functions, structs, enums, collections and tests into Blood, and notice where the familiar ideas stop.',
  },
  {
    id: 'ownership',
    order: 2,
    code: 'L2',
    name: 'Ownership and effects',
    tagline: 'moves, views, failures, services and linear values',
    summary:
      'Replace the garbage collector, nil checks, dependency injection and forgotten cleanups with rules the compiler checks.',
    description:
      'Replace the garbage collector, nil checks, dependency injection and forgotten cleanups with things the compiler can prove: one owner, borrowed views, typed failures, service layers, traits and linear values.',
  },
  {
    id: 'systems',
    order: 3,
    code: 'L3',
    name: 'Concurrency and proof',
    tagline: 'structured tasks, derives, verification and builds',
    summary:
      'Use structured tasks, derived JSON and HTTP code, property tests, model checking and native or WebAssembly builds.',
    description:
      'Move beyond goroutines and WaitGroups to scoped tasks, let derives write JSON, CLI and HTTP code, test properties and model-check finite designs, then ship native and WebAssembly builds.',
  },
];
