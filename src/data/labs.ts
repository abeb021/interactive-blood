import type { LabMeta } from './types';

/** Lab metadata lives with lesson data so chapters can embed labs without importing React. */
export const LAB_META: Record<string, LabMeta> = {
  translator: {
    id: 'translator',
    title: 'Go to Blood Translation Lab',
    level: 'foundations',
    concept: 'Translation',
    blurb: 'Translate eight Go patterns into Blood, one line at a time.',
  },
  overflow: {
    id: 'overflow',
    title: 'Overflow & Types Lab',
    level: 'foundations',
    concept: 'Numbers',
    blurb: 'See how fixed-width integers trap, wrap, clamp or return .None.',
  },
  ownership: {
    id: 'ownership',
    title: 'Ownership Lab',
    level: 'ownership',
    concept: 'Ownership',
    blurb: 'Try each ownership operation and trigger the compiler errors safely.',
  },
  failures: {
    id: 'failures',
    title: 'Failure Flow Lab',
    level: 'ownership',
    concept: 'Failures',
    blurb: 'Follow a failing value through ?, ??, catch and Result.',
  },
  services: {
    id: 'services',
    title: 'Service Wiring Lab',
    level: 'ownership',
    concept: 'Services',
    blurb: 'Toggle needs rows and swap layers to see the wiring break or work.',
  },
  model: {
    id: 'model',
    title: 'Airlock Model Lab',
    level: 'systems',
    concept: 'Verification',
    blurb: 'Explore an airlock model checker and find the shortest counterexample.',
  },
};
