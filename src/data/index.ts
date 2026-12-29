import type { Lesson } from './types';
import { LEVELS } from './levels';
import { FOUNDATIONS_LESSONS } from './lessons-foundations';
import { OWNERSHIP_LESSONS } from './lessons-ownership';
import { SYSTEMS_LESSONS } from './lessons-systems';

export type { Lesson, Level, CodeCompare } from './types';
export { LEVELS } from './levels';

export const LESSONS: Lesson[] = [
  ...FOUNDATIONS_LESSONS,
  ...OWNERSHIP_LESSONS,
  ...SYSTEMS_LESSONS,
].sort((a, b) => a.order - b.order);
