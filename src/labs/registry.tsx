import type { LabEntry } from '../data/types';
import './labs.css';
import { TranslatorLab } from './TranslatorLab';
import { OwnershipLab } from './OwnershipLab';
import { FailuresLab } from './FailuresLab';
import { ServicesLab } from './ServicesLab';
import { OverflowLab } from './OverflowLab';
import { ModelLab } from './ModelLab';

export const LABS: Record<string, LabEntry> = {
  translator: {
    id: 'translator',
    title: 'Go → Blood Rosetta Lab',
    level: 'foundations',
    concept: 'Translation',
    blurb:
      'Pick a Go pattern — hello world, errors, interfaces, goroutines, slices, tests — and step through the Blood translation line by line with the reasoning for each change.',
    component: TranslatorLab,
  },
  overflow: {
    id: 'overflow',
    title: 'Overflow & Types Lab',
    level: 'foundations',
    concept: 'Numbers',
    blurb:
      'Pick a fixed-width integer, an operation and a handling strategy. Watch plain arithmetic trap, wrapping wrap, checked return .None and saturating clamp at the bounds.',
    component: OverflowLab,
  },
  ownership: {
    id: 'ownership',
    title: 'Ownership Lab',
    level: 'ownership',
    concept: 'Ownership',
    blurb:
      'Drive a Vec through read borrows, mut borrows, moves, clones and live views. Trigger use_after_move, live_view and cannot_mutate_immutable_borrow on demand and see how to recover.',
    component: OwnershipLab,
  },
  failures: {
    id: 'failures',
    title: 'Failure Flow Lab',
    level: 'ownership',
    concept: 'Failures',
    blurb:
      'Run a three-stage parser/validator/doubler with a failing input and switch between ?, ??, catch and try → Result. Then remove a failure from the fails row and watch the compiler stop you.',
    component: FailuresLab,
  },
  services: {
    id: 'services',
    title: 'Service Wiring Lab',
    level: 'ownership',
    concept: 'Services',
    blurb:
      'Toggle needs rows, choose MemFs, Clock.Fixed, Clock.Test, Stdio.Capture or Rates.Table, and switch between test and main. See service_wiring errors and missing default layers as they happen.',
    component: ServicesLab,
  },
  model: {
    id: 'model',
    title: 'Airlock Model Lab',
    level: 'systems',
    concept: 'Verification',
    blurb:
      'Explore the airlock state space with the interlock on and off. Step through reachable states and read the shortest counterexample path when both doors can be open at once.',
    component: ModelLab,
  },
};
