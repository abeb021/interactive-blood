import {
  normalizeWord,
  parseTranscript,
  resolveTriggerIndex,
  wordMatchesTrigger,
} from '../lib/timeline';
import type { WordTiming } from '../lib/timeline';
import type {
  AnimatedCodeDef,
  AnnotationKind,
  CodeAnnotation,
  CodeFlowStep,
  CodeLineDef,
  CodeSlotDef,
} from './types';

/** A piece of a line that starts in one form and morphs to its final form. */
export interface MorphSpec {
  /** Exact substring of the final source line. */
  find: string;
  /** What appears at that position before the morph step fires. */
  initial: string;
  /** Transcript word that triggers the morph. */
  at: string;
  nth?: number;
  label?: string;
}

export interface AnimateOptions {
  lang: string;
  label: string;
  transcript: string;
  runnable?: boolean;
  output?: string;
  morphs?: MorphSpec[];
}

const KEYWORD_ANNOTATIONS = [
  'fails',
  'needs',
  'mut',
  'move',
  '??',
  '?',
  'match',
  'provide',
  '@derive',
  'test',
  'fork',
  'scope',
  'defer',
  'errdefer',
  'fail',
  'try',
  'catch',
  'enum',
  'trait',
  'impl',
  'service',
  'linear',
  'freeze',
  'view',
  'async',
  'assert',
  'const',
  'let',
];

const ANNOTATION_KINDS: AnnotationKind[] = ['mark', 'glow', 'cursor', 'squiggle'];

const STOP_WORDS = new Set(
  `pub fn let const test struct enum trait impl service layer bundle namespace use if else for while loop match return break continue defer errdefer true false self Self str bool u8 u16 u32 u64 i8 i16 i32 i64 f32 f64 vec Vec Map Set Option Result view mut move fail fails needs provide with as is in not and or the a an to of`.split(
    /\s+/,
  ),
);

function isDeclLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^\s/.test(line)) return false;
  if (/^(@|\/\/\/|\/\/|\*|\}|\)|\]|\{|,)/.test(trimmed)) return false;
  return /^(pub\s+)?(fn|test|struct|enum|service|layer|bundle|trait|impl|linear|extern|const|type|namespace|package)\b/.test(
    trimmed,
  );
}

function isAttributeOrComment(line: string): boolean {
  return /^\s*(@|\/\/\/|\/\/)/.test(line);
}

/** Split source lines into logical declaration groups without changing line order. */
function groupLineIndexes(lines: string[], lang: string): number[][] {
  const nonEmpty = lines.length;
  if (nonEmpty === 0) return [];
  const trimmedStart = lines.join('\n').trimStart();

  // Manifest, shell, or single-block snippets reveal a line at a time.
  if (lang !== 'blood' || trimmedStart.startsWith('Package')) {
    const groups: number[][] = [];
    let pending: number[] = [];
    lines.forEach((line, index) => {
      if (!line.trim()) {
        pending.push(index);
        return;
      }
      groups.push([...pending, index]);
      pending = [];
    });
    if (pending.length && groups.length) groups[groups.length - 1].push(...pending);
    return groups.length ? groups : [lines.map((_, index) => index)];
  }

  const groups: number[][] = [];
  let current: number[] = [];
  let hasDecl = false;
  let pendingAttributes: number[] = [];

  lines.forEach((line, index) => {
    if (isDeclLine(line)) {
      if (hasDecl) {
        if (pendingAttributes.length) {
          // Attributes seen after a declaration belong to the next declaration,
          // so close the previous group first and start with those attributes.
          groups.push(current);
          current = [...pendingAttributes, index];
          pendingAttributes = [];
        } else {
          groups.push(current);
          current = [index];
        }
      } else {
        current.push(...pendingAttributes, index);
        pendingAttributes = [];
      }
      hasDecl = true;
      return;
    }
    if (isAttributeOrComment(line) && hasDecl) {
      pendingAttributes.push(index);
      return;
    }
    if (!hasDecl) {
      current.push(index);
      return;
    }
    current.push(index);
  });

  if (hasDecl) groups.push(current);
  if (pendingAttributes.length) {
    if (groups.length) groups[groups.length - 1].push(...pendingAttributes);
    else groups.push(pendingAttributes);
  }

  if (groups.length <= 1 && lines.length > 3) {
    // A single declaration: reveal in four-ish chunks so the right pane still steps.
    const chunkSize = Math.max(1, Math.ceil(lines.length / 4));
    const chunked: number[][] = [];
    for (let i = 0; i < lines.length; i += chunkSize) {
      chunked.push(lines.slice(i, i + chunkSize).map((_, offset) => i + offset));
    }
    return chunked;
  }
  return groups.length ? groups : [lines.map((_, index) => index)];
}


/** Merge adjacent groups so a section never needs more than `maxGroups` reveal chunks. */
function mergeGroups(groups: number[][], maxGroups: number): number[][] {
  if (groups.length <= maxGroups) return groups;
  const merged: number[][] = [];
  const totalLines = groups.reduce((sum, group) => sum + group.length, 0);
  let lineCursor = 0;
  let groupIndex = 0;
  for (let chunk = 0; chunk < maxGroups; chunk += 1) {
    const target = Math.round(((chunk + 1) * totalLines) / maxGroups);
    const bucket: number[] = [];
    while (groupIndex < groups.length) {
      bucket.push(...groups[groupIndex]);
      lineCursor += groups[groupIndex].length;
      groupIndex += 1;
      if (lineCursor >= target && chunk < maxGroups - 1) break;
    }
    if (bucket.length) merged.push(bucket);
  }
  while (groupIndex < groups.length) {
    merged[merged.length - 1].push(...groups[groupIndex]);
    groupIndex += 1;
  }
  return merged;
}

function candidateTokens(group: string[]): string[] {
  const scored: { token: string; score: number }[] = [];
  const text = group.join('\n');
  // Names declared or used in tests first.
  for (const match of text.matchAll(/(?:fn|struct|enum|service|trait|layer|bundle|test)\s+"?([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const token = match[1];
    if (!STOP_WORDS.has(token)) scored.push({ token, score: 0 });
  }
  for (const match of text.matchAll(/test\s+"([^"]+)"/g)) {
    for (const word of match[1].split(/[^A-Za-z0-9_]+/)) {
      if (word.length >= 3 && !STOP_WORDS.has(word.toLowerCase())) scored.push({ token: word, score: 1 });
    }
  }
  for (const match of text.matchAll(/[A-Za-z_][A-Za-z0-9_]{2,}/g)) {
    const token = match[0];
    if (STOP_WORDS.has(token)) continue;
    const keyword = KEYWORD_ANNOTATIONS.find((item) => normalizeWord(item) === token.toLowerCase());
    scored.push({ token, score: keyword ? 2 : 3 });
  }
  const seen = new Set<string>();
  return scored
    .sort((a, b) => a.score - b.score)
    .filter((item) => {
      const key = item.token.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((item) => item.token);
}

function pickTrigger(
  words: WordTiming[],
  group: string[],
  previousIndex: number,
  expectedIndex: number,
): { triggerIndex: number; at: string } {
  const candidates = candidateTokens(group);
  const total = Math.max(1, words.length);
  const span = total / 4;
  const radius = Math.max(4, Math.round(span * 1.5));
  let best: { index: number; token: string; distance: number } | null = null;
  for (const token of candidates) {
    for (let index = previousIndex + 1; index < words.length; index += 1) {
      const word = words[index];
      if (!wordMatchesTrigger(word.text, word.plain, token)) continue;
      const distance = Math.abs(index - expectedIndex);
      if (distance > radius) continue;
      if (!best || distance < best.distance || (distance === best.distance && index < best.index)) {
        best = { index, token, distance };
      }
    }
  }
  if (best) return { triggerIndex: best.index, at: best.token };
  const index = Math.min(words.length - 1, Math.max(previousIndex + 1, expectedIndex));
  return { triggerIndex: index, at: words[index]?.plain || 'the' };
}

function pickAnnotation(group: number[], lines: string[], lineIds: string[]): CodeAnnotation | undefined {
  const groupSet = new Set(group);
  for (const keyword of KEYWORD_ANNOTATIONS) {
    for (const lineIndex of group) {
      if (lines[lineIndex].includes(keyword)) {
        return {
          pattern: keyword,
          line: lineIds[lineIndex],
          kind: ANNOTATION_KINDS[lineIndex % ANNOTATION_KINDS.length],
        };
      }
    }
  }
  for (const lineIndex of group) {
    const match = /[A-Za-z_][A-Za-z0-9_]{2,}/.exec(lines[lineIndex]);
    if (match && !STOP_WORDS.has(match[0]) && groupSet.has(lineIndex)) {
      return {
        pattern: match[0],
        line: lineIds[lineIndex],
        kind: ANNOTATION_KINDS[lineIndex % ANNOTATION_KINDS.length],
      };
    }
  }
  return undefined;
}

/**
 * Turn a Blood (or shell/Go) source block into a word-triggered code animation.
 *
 * Each top-level declaration is revealed as its trigger word is read, focused
 * while the other lines dim, and annotated with a mark, glow, squiggle or
 * cursor. Optional morphs replace a slot inside a line at a chosen word.
 */
export function animateCode(sourceInput: string, options: AnimateOptions): AnimatedCodeDef {
  const source = sourceInput.trim();
  const lines = source.split('\n');
  const lineIds = lines.map((_, index) => `L${index}`);
  const flow: { step: CodeFlowStep; order: number }[] = [];
  let order = 0;

  const morphs = options.morphs ?? [];
  const maxGroups = morphs.length === 0 ? 4 : Math.max(1, 4 - morphs.length);
  const groups = mergeGroups(groupLineIndexes(lines, options.lang), maxGroups);
  const parsed = parseTranscript(options.transcript);
  const words = parsed.words;

  // Base frame starts with the first logical group revealed and focused.
  const baseRevealed = (groups[0] ?? []).map((index) => lineIds[index]);
  const baseFocus = [...baseRevealed];

  let previousTriggerIndex = -1;
  for (let groupIndex = 1; groupIndex < groups.length; groupIndex += 1) {
    const group = groups[groupIndex];
    const expected = Math.min(
      words.length - 1,
      Math.round((words.length * groupIndex) / Math.max(1, groups.length)),
    );
    const trigger = pickTrigger(
      words,
      group.map((index) => lines[index]),
      previousTriggerIndex,
      expected,
    );
    previousTriggerIndex = trigger.triggerIndex;
    const annotation = pickAnnotation(group, lines, lineIds);
    flow.push({
      order: order++,
      step: {
        at: trigger.at,
        triggerIndex: trigger.triggerIndex,
        reveal: group.map((index) => lineIds[index]),
        focus: group.map((index) => lineIds[index]),
        annotations: annotation ? [annotation] : [],
      },
    });
  }

  // Apply morphs as slots in line templates.
  const templates = [...lines];
  const slots: Record<string, CodeSlotDef> = {};
  // Which group reveals which line → trigger index of that reveal.
  const groupTriggerById = new Map<string, number>();
  for (const item of flow) {
    for (const lineId of item.step.reveal ?? []) groupTriggerById.set(lineId, item.step.triggerIndex ?? 0);
  }

  morphs.forEach((morph, morphIndex) => {
    const lineIndex = templates.findIndex((template) => template.includes(morph.find));
    if (lineIndex < 0) {
      throw new Error(`animateCode: morph target not found in source: ${morph.find}`);
    }
    const slotName = `slot${morphIndex}`;
    const lineId = lineIds[lineIndex];
    templates[lineIndex] = templates[lineIndex].replace(morph.find, `{{${slotName}}}`);
    slots[slotName] = { initial: morph.initial, final: morph.find };
    let triggerIndex = resolveTriggerIndex(words, { at: morph.at, nth: morph.nth });
    if (triggerIndex === null) {
      triggerIndex = Math.floor((words.length * (morphIndex + 1)) / (morphs.length + 1));
    }
    const revealAt = groupTriggerById.get(lineId);
    if (typeof revealAt === 'number' && triggerIndex < revealAt) triggerIndex = revealAt;
    flow.push({
      order: order++,
      step: {
        at: morph.at,
        nth: morph.nth,
        triggerIndex,
        reveal: [lineId],
        focus: [lineId],
        slots: { [slotName]: morph.find },
        label: morph.label,
      },
    });
  });

  const codeLines: CodeLineDef[] = templates.map((template, index) => ({
    id: lineIds[index],
    template,
  }));

  // Final step: clear spotlight so the complete example reads as one listing.
  if (words.length && flow.length < 4) {
    const lastIndex = words.length - 1;
    flow.push({
      order: order++,
      step: {
        at: words[lastIndex].plain || words[lastIndex].text,
        triggerIndex: lastIndex,
        focus: [],
        annotations: [],
        label: 'Full example',
      },
    });
  }

  flow.sort((a, b) => (a.step.triggerIndex ?? 0) - (b.step.triggerIndex ?? 0) || a.order - b.order);

  // Validate that the final slot values reconstruct the exact source we run and verify.
  const reconstructed = codeLines
    .map((line) =>
      line.template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => slots[name]?.final ?? `{{${name}}}`),
    )
    .join('\n');
  if (reconstructed !== source) {
    throw new Error(`animateCode: final code does not match source for ${options.label}`);
  }

  return {
    lang: options.lang,
    label: options.label,
    source,
    lines: codeLines,
    slots,
    baseRevealed,
    baseFocus,
    flow: flow.map((item) => item.step),
    runnable: options.runnable,
    output: options.output,
  };
}

/** Resolve a line template with the given slot values. */
export function resolveTemplate(template: string, slots: Record<string, string | undefined>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => slots[name] ?? '');
}
