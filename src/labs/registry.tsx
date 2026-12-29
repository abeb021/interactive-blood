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
    title: 'Go to Blood Translation Lab',
    level: 'foundations',
    concept: 'Translation',
    blurb:
      'Translate eight Go patterns into Blood, one line at a time.',
    component: TranslatorLab,
  },
  overflow: {
    id: 'overflow',
    title: 'Overflow & Types Lab',
    level: 'foundations',
    concept: 'Numbers',
    blurb:
      'See how fixed-width integers trap, wrap, clamp or return .None.',
    component: OverflowLab,
  },
  ownership: {
    id: 'ownership',
    title: 'Ownership Lab',
    level: 'ownership',
    concept: 'Ownership',
    blurb:
      'Try each ownership operation and trigger the compiler errors safely.',
    component: OwnershipLab,
  },
  failures: {
    id: 'failures',
    title: 'Failure Flow Lab',
    level: 'ownership',
    concept: 'Failures',
    blurb:
      'Follow a failing value through ?, ??, catch and Result.',
    component: FailuresLab,
  },
  services: {
    id: 'services',
    title: 'Service Wiring Lab',
    level: 'ownership',
    concept: 'Services',
    blurb:
      'Toggle needs rows and swap layers to see the wiring break or work.',
    component: ServicesLab,
  },
  model: {
    id: 'model',
    title: 'Airlock Model Lab',
    level: 'systems',
    concept: 'Verification',
    blurb:
      'Explore an airlock model checker and find the shortest counterexample.',
    component: ModelLab,
  },
};
