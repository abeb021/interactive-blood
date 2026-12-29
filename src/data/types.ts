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

/** The same job in Go and Blood. */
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

/** Source lesson content. Compiled into a guided Chapter with sections by chapters.ts. */
export interface LessonSeed {
  id: string;
  order: number;
  level: LevelId;
  concept: string;
  title: string;
  subtitle: string;
  minutes: number;
  objectives: string[];
  /** Key in the visual spec registry (src/visuals/specs.ts). */
  diagram: string;
  scenes: Scene[];
  checkpoint: Checkpoint;
  /** Optional key in the lab registry (src/labs/registry.tsx). */
  labId?: string;
  commands?: CommandHint[];
}

/* ── guided chapter model ─────────────────────────────────────────────── */

export type AnnotationKind = 'mark' | 'cursor' | 'glow' | 'squiggle';

export interface CodeAnnotation {
  /** Text within the line to highlight. */
  pattern: string;
  line?: string;
  kind: AnnotationKind;
}

export interface CodeLineDef {
  id: string;
  /** Line text; `{{slot}}` placeholders are replaced by the current slot value. */
  template: string;
}

export interface CodeSlotDef {
  initial: string;
  final: string;
}

export interface CodeFlowStep {
  /** Transcript word that triggers the step. */
  at: string;
  nth?: number;
  after?: string;
  offset?: number;
  /** Resolved word index cached at data-build time. */
  triggerIndex?: number;
  reveal?: string[];
  focus?: string[];
  annotations?: CodeAnnotation[];
  slots?: Record<string, string>;
  label?: string;
}

export interface AnimatedCodeDef {
  lang: string;
  label: string;
  /** Full final source. Run/Edit/Copy operate on this complete example. */
  source: string;
  lines: CodeLineDef[];
  slots: Record<string, CodeSlotDef>;
  baseRevealed: string[];
  baseFocus?: string[];
  flow: CodeFlowStep[];
  runnable?: boolean;
  output?: string;
}

export type SectionKind = 'content' | 'checkpoint' | 'lab';

export interface LabMeta {
  id: string;
  title: string;
  level: LevelId;
  concept: string;
  blurb: string;
}

export interface Section {
  id: string;
  title: string;
  kind: SectionKind;
  /** Markdown transcript read at a deterministic pace; drives word highlighting and code steps. */
  transcript: string;
  /** Final code example and its animated, word-triggered presentation. */
  code?: AnimatedCodeDef;
  /** Original Go/Blood comparison, when the scene had one. */
  compare?: CodeCompare;
  /** Index of the scene this section came from (0..3), used by the optional concept map. */
  sceneIndex?: number;
  labId?: string;
  checkpoint?: Checkpoint;
  commands?: CommandHint[];
}

export interface Chapter {
  id: string;
  order: number;
  level: LevelId;
  concept: string;
  title: string;
  subtitle: string;
  minutes: number;
  objectives: string[];
  diagram: string;
  labId?: string;
  commands?: CommandHint[];
  checkpoint: Checkpoint;
  sections: Section[];
}

export interface LabEntry extends LabMeta {
  component: ComponentType;
}
