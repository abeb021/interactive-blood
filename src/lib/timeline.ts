/**
 * Deterministic, voice-free reading timeline.
 *
 * There is no audio in this book. Word timings are derived from transcript
 * character counts so narration, step triggers and code animations follow one
 * reproducible clock that can be paused, scrubbed or stepped by hand.
 */

export interface WordTiming {
  /** Display text, including attached punctuation. */
  text: string;
  /** Lower-cased match key with surrounding punctuation stripped. */
  plain: string;
  start: number;
  end: number;
  /** Global word index in the section transcript. */
  index: number;
  blockIndex: number;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  listItem?: boolean;
}

export interface TranscriptBlock {
  index: number;
  listItem: boolean;
  words: WordTiming[];
}

export interface ParsedTranscript {
  blocks: TranscriptBlock[];
  words: WordTiming[];
}

export interface FlowTiming {
  at: string;
  nth?: number;
  after?: string;
  offset?: number;
  triggerIndex?: number;
}

export interface Timeline {
  blocks: TranscriptBlock[];
  words: WordTiming[];
  duration: number;
  /** Time of each animation flow step, in flow order. */
  stepTimes: number[];
}

interface Segment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

interface RawWord {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
}

export function normalizeWord(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[^a-z0-9_]+/, '')
    .replace(/[^a-z0-9_]+$/, '');
}

function parseInline(text: string): RawWord[] {
  const segments: Segment[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index) });
    const token = match[0];
    if (token.startsWith('**')) {
      segments.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith('`')) {
      segments.push({ text: token.slice(1, -1), code: true });
    } else {
      segments.push({ text: token.slice(1, -1), italic: true });
    }
    last = match.index + token.length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });

  const words: RawWord[] = [];
  for (const segment of segments) {
    const parts = segment.text.match(/\S+/g);
    if (!parts) continue;
    for (const part of parts) {
      words.push({
        text: part,
        ...(segment.bold ? { bold: true } : {}),
        ...(segment.italic ? { italic: true } : {}),
        ...(segment.code ? { code: true } : {}),
      });
    }
  }
  return words;
}

/** Split a Markdown transcript into paragraphs, list items and styled words. */
export function parseTranscript(transcript: string): ParsedTranscript {
  const blocks: TranscriptBlock[] = [];
  const words: WordTiming[] = [];
  const lines = transcript.replace(/\r\n?/g, '\n').split('\n');

  const rawBlocks: { listItem: boolean; text: string }[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (!paragraph.length) return;
    rawBlocks.push({ listItem: false, text: paragraph.join(' ') });
    paragraph = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      continue;
    }
    const listMatch = /^[-*]\s+(.*)$/.exec(line);
    if (listMatch) {
      flushParagraph();
      rawBlocks.push({ listItem: true, text: listMatch[1] });
    } else {
      paragraph.push(line);
    }
  }
  flushParagraph();

  let cursor = 0;
  rawBlocks.forEach((raw) => {
    const rawWords = parseInline(raw.text);
    if (!rawWords.length) return;
    const blockIndex = blocks.length;
    const block: TranscriptBlock = { index: blockIndex, listItem: raw.listItem, words: [] };
    rawWords.forEach((rawWord) => {
      const plain = normalizeWord(rawWord.text);
      const chars = Math.max(1, Math.min(plain.length || rawWord.text.length, 16));
      const base = 0.19 + chars * 0.037;
      const isCode = Boolean(rawWord.code);
      let duration = Math.min(0.92, Math.max(0.23, isCode ? base * 1.12 : base));
      if (/[.!?]$/.test(rawWord.text)) duration += 0.2;
      else if (/[,;:]$/.test(rawWord.text)) duration += 0.09;
      if (rawWord.italic) duration += 0.03;
      const word: WordTiming = {
        text: rawWord.text,
        plain,
        start: cursor,
        end: cursor + duration,
        index: words.length,
        blockIndex,
        ...(rawWord.bold ? { bold: true } : {}),
        ...(rawWord.italic ? { italic: true } : {}),
        ...(rawWord.code ? { code: true } : {}),
        ...(raw.listItem ? { listItem: true } : {}),
      };
      cursor += duration + 0.018;
      words.push(word);
      block.words.push(word);
    });
    if (block.words.length) {
      cursor += 0.2;
      blocks.push(block);
    }
  });

  return { blocks, words };
}

export function wordMatchesTrigger(text: string, plain: string, trigger: string): boolean {
  const rawTrigger = trigger.trim().toLowerCase();
  if (!rawTrigger) return false;
  const lower = text.toLowerCase();
  // Symbol and punctuated triggers such as ?, ??, ->, ??
  if (/^[^a-z0-9_]+$/.test(rawTrigger)) {
    return lower.includes(rawTrigger);
  }
  const triggerPlain = normalizeWord(rawTrigger.replace(/^@/, ''));
  if (!triggerPlain) return false;
  if (plain === triggerPlain) return true;
  if (triggerPlain.length >= 3 && plain.startsWith(triggerPlain)) return true;
  if (plain.length >= 3 && triggerPlain.startsWith(plain)) return true;
  // Dotted / underscored names: match any meaningful component.
  const pieces = triggerPlain.split(/[._]/).filter((piece) => piece.length >= 3);
  if (pieces.length > 1 && pieces.includes(plain)) return true;
  return false;
}

/** Find the transcript word index for a flow trigger, or null when absent. */
export function resolveTriggerIndex(
  words: WordTiming[],
  trigger: { at: string; nth?: number; after?: string },
): number | null {
  if (!words.length) return null;
  const afterIndex = trigger.after
    ? (() => {
        const found = words.find((word) => wordMatchesTrigger(word.text, word.plain, trigger.after!));
        return found ? found.index : -1;
      })()
    : -1;
  const count = trigger.nth ?? 1;
  let matches = 0;
  for (const word of words) {
    if (word.index <= afterIndex) continue;
    if (wordMatchesTrigger(word.text, word.plain, trigger.at)) {
      matches += 1;
      if (matches === count) return word.index;
    }
  }
  return null;
}

/** Resolve all flow step times against the transcript; times are monotonic. */
export function resolveStepTimes(flow: readonly FlowTiming[], words: WordTiming[], duration: number): number[] {
  const times: number[] = [];
  let previous = -1;
  flow.forEach((step, flowIndex) => {
    let index: number | null =
      typeof step.triggerIndex === 'number' && step.triggerIndex >= 0 && step.triggerIndex < words.length
        ? step.triggerIndex
        : null;
    if (index === null) index = resolveTriggerIndex(words, step);
    let time: number;
    if (index !== null) {
      time = words[index].start + (step.offset ?? 0);
    } else {
      const fraction = (flowIndex + 1) / (flow.length + 1);
      time = duration * fraction + (step.offset ?? 0);
    }
    time = Math.max(0, Math.min(duration, time));
    if (time < previous) time = previous;
    previous = time;
    times.push(time);
  });
  return times;
}

export function buildTimeline(transcript: string, flow: readonly FlowTiming[] = []): Timeline {
  const parsed = parseTranscript(transcript);
  const duration = Math.max(1.2, (parsed.words[parsed.words.length - 1]?.end ?? 0) + 0.9);
  return {
    blocks: parsed.blocks,
    words: parsed.words,
    duration,
    stepTimes: resolveStepTimes(flow, parsed.words, duration),
  };
}

/** Number of flow steps that have fired at the current time (0 means base frame). */
export function activeStepAt(time: number, stepTimes: readonly number[]): number {
  let active = 0;
  for (const stepTime of stepTimes) {
    if (time + 0.0005 >= stepTime) active += 1;
    else break;
  }
  return active;
}

export function nextStepTime(time: number, stepTimes: readonly number[]): number | null {
  for (const stepTime of stepTimes) {
    if (stepTime > time + 0.05) return stepTime;
  }
  return null;
}

export function previousStepTime(time: number, stepTimes: readonly number[]): number | null {
  for (let index = stepTimes.length - 1; index >= 0; index -= 1) {
    if (stepTimes[index] < time - 0.05) return stepTimes[index];
  }
  return null;
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}
