import type { ComponentType } from 'react';

export type LevelId = string;

export interface Level {
  id: LevelId;
  order: number;
  code: string;
  name: string;
  tagline: string;
  summary: string;
  description: string;
}

export interface CodeBlock {
  lang: string;
  label?: string;
  source: string;
  /** Inline "Run" is offered only when this is true and the browser interpreter supports the sample. */
  runnable?: boolean;
  /** Optional expected output shown when a sample cannot run in the browser interpreter. */
  output?: string;
}

/** The same job in Go and Blood, shown side by side. */
export interface CodeCompare {
  go: CodeBlock;
  blood: CodeBlock;
  note?: string;
}

export interface Scene {
  title: string;
  kicker?: string;
  body: string[];
  code?: CodeBlock;
  compare?: CodeCompare;
  keyPoints?: string[];
  note?: string;
}

export interface Checkpoint {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface CommandHint {
  label: string;
  command: string;
}

export interface Lesson {
  id: string;
  order: number;
  level: LevelId;
  concept: string;
  title: string;
  subtitle: string;
  minutes: number;
  objectives: string[];
  /** Key in the visual registry (src/visuals/registry.tsx). */
  diagram: string;
  scenes: Scene[];
  checkpoint: Checkpoint;
  /** Optional key in the lab registry (src/labs/registry.tsx). */
  labId?: string;
  commands?: CommandHint[];
}

export interface LabEntry {
  id: string;
  title: string;
  level: LevelId;
  concept: string;
  blurb: string;
  component: ComponentType;
}
