import type { Level } from './types';

export const LEVELS: Level[] = [
  {
    id: 'foundations',
    order: 1,
    code: 'L1',
    name: 'From Go to Blood',
    tagline: 'syntax, types & the standard toolbox',
    description:
      'Start from the Go you already write. Translate packages, bindings, functions, structs, enums, collections and tests into Blood, and notice where the familiar ideas stop.',
  },
  {
    id: 'ownership',
    order: 2,
    code: 'L2',
    name: 'Ownership & Effects',
    tagline: 'moves, views, failures, services & linear values',
    description:
      'Replace the garbage collector, nil checks, dependency injection and forgotten cleanups with things the compiler can prove: one owner, borrowed views, typed failures, service layers, traits and linear values.',
  },
  {
    id: 'systems',
    order: 3,
    code: 'L3',
    name: 'Concurrency & Proof',
    tagline: 'structured tasks, derives, verification & shipping',
    description:
      'Move beyond goroutines and WaitGroups to scoped tasks, let derives write JSON, CLI and HTTP code, test properties and model-check finite designs, then ship native and WebAssembly builds.',
  },
];
