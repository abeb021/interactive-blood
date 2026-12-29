import { FOUNDATIONS_LESSONS } from './lessons-foundations';
import { OWNERSHIP_LESSONS } from './lessons-ownership';
import { SYSTEMS_LESSONS } from './lessons-systems';
import { LAB_META } from './labs';
import { animateCode } from './animate';
import type { MorphSpec } from './animate';
import type { Chapter, LessonSeed, Section } from './types';

/** Hand-picked code morphs where a line visibly changes as the transcript reaches it. */
const MORPHS: Record<string, MorphSpec[]> = {
  'toolchain:1': [
    {
      find: 'needs { std.sys.Stdio } fails { std.sys.IoError }',
      initial: 'needs { std.sys.Stdio }',
      at: 'Printing',
      label: 'Add the failure row',
    },
  ],
  'values:1': [
    {
      find: 'level + 1',
      initial: 'level.wrapping_add(1)',
      at: 'traps',
      label: 'Wrap or trap',
    },
  ],
  'values:2': [
    {
      find: '"$item: ${cents / 100}.${cents % 100}"',
      initial: '"$item"',
      at: 'expression',
      label: 'Interpolate an expression',
    },
  ],
  'ownership:0': [
    {
      find: 'add_guest(mut names)',
      initial: 'add_guest(names)',
      at: 'caller',
      label: 'Mirror mut at the call',
    },
  ],
  'views:2': [
    {
      find: 'let first = names[0].clone()',
      initial: 'let first = names[0]',
      at: 'clone',
      label: 'Clone before mutating',
    },
  ],
  'failures:0': [
    {
      find: 'std.num.parse_u64(a)?',
      initial: 'std.num.parse_u64(a)',
      at: 'passes',
      label: 'Propagate with ?',
    },
  ],
  'services:1': [
    {
      find: 'fn in_usd(amount: f64, currency: str) -> f64 needs { Rates } {',
      initial: 'fn in_usd(amount: f64, currency: str) -> f64 {',
      at: 'needs',
      label: 'Declare the service',
    },
  ],
  'linear:1': [
    {
      find: 'defer log.push("close")',
      initial: 'log.push("close")',
      at: 'defers',
      label: 'Defer the cleanup',
    },
  ],
  'tasks:0': [
    {
      find: 'let a = fork { work(2) }',
      initial: 'let a = work(2)',
      at: 'fork',
      label: 'Run in a fork',
    },
  ],
  'derive:0': [
    {
      find: '@derive(std.Json, Eq)',
      initial: '@derive(Eq)',
      at: 'derive',
      label: 'Derive JSON',
    },
  ],
};

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function uniqueId(base: string, used: Set<string>): string {
  let id = slugify(base);
  let suffix = 2;
  while (used.has(id)) {
    id = `${slugify(base)}-${suffix}`;
    suffix += 1;
  }
  used.add(id);
  return id;
}

function transcriptFor(scene: LessonSeed['scenes'][number]): string {
  const parts: string[] = [...scene.body];
  if (scene.keyPoints?.length) {
    parts.push(scene.keyPoints.map((point) => `- ${point}`).join('\n'));
  }
  if (scene.compare?.note) parts.push(scene.compare.note);
  if (scene.note) parts.push(scene.note);
  return parts.join('\n\n');
}

function buildSections(seed: LessonSeed): Section[] {
  const used = new Set<string>();
  const sections: Section[] = [];

  seed.scenes.forEach((scene, sceneIndex) => {
    const transcript = transcriptFor(scene);
    const morphs = MORPHS[`${seed.id}:${sceneIndex}`];
    let code: Section['code'];
    if (scene.compare) {
      const blood = scene.compare.blood;
      code = animateCode(blood.source, {
        lang: blood.lang,
        label: blood.label ?? 'main.blood',
        transcript,
        runnable: blood.runnable,
        output: blood.output,
        morphs,
      });
    } else if (scene.code) {
      const block = scene.code;
      code = animateCode(block.source, {
        lang: block.lang,
        label: block.label ?? block.lang,
        transcript,
        runnable: block.runnable,
        output: block.output,
        morphs,
      });
    }
    sections.push({
      id: uniqueId(scene.title, used),
      title: scene.title,
      kind: 'content',
      transcript,
      ...(code ? { code } : {}),
      ...(scene.compare ? { compare: scene.compare } : {}),
      sceneIndex,
    });
  });

  if (seed.labId && LAB_META[seed.labId]) {
    const lab = LAB_META[seed.labId];
    sections.push({
      id: uniqueId(`lab-${lab.id}`, used),
      title: lab.title,
      kind: 'lab',
      labId: lab.id,
      transcript: `Time to try the rules yourself in the **${lab.title}**. The lab is embedded on the right; you can also open it as a full page from the link above it.\n\n${lab.blurb}\n\n- Change the inputs and watch the verdict or output update\n- Use the lab controls with the mouse or keyboard\n- Every lab is linked to this chapter and to the Labs index`,
    });
  }

  sections.push({
    id: uniqueId('checkpoint', used),
    title: 'Checkpoint',
    kind: 'checkpoint',
    transcript: `This chapter ends with one **checkpoint**. Answer it on the right to mark the chapter complete; your choice is saved in this browser.\n\n${seed.checkpoint.question}\n\n- Pick one option, then check your answer\n- A wrong answer explains what to reread without telling you the answer\n- A correct answer unlocks the explanation and marks the chapter complete`,
    checkpoint: seed.checkpoint,
    ...(seed.commands?.length ? { commands: seed.commands } : {}),
  });

  return sections;
}

const SEEDS: LessonSeed[] = [
  ...FOUNDATIONS_LESSONS,
  ...OWNERSHIP_LESSONS,
  ...SYSTEMS_LESSONS,
].sort((a, b) => a.order - b.order);

export const CHAPTERS: Chapter[] = SEEDS.map((seed) => ({
  id: seed.id,
  order: seed.order,
  level: seed.level,
  concept: seed.concept,
  title: seed.title,
  subtitle: seed.subtitle,
  minutes: seed.minutes,
  objectives: seed.objectives,
  diagram: seed.diagram,
  ...(seed.labId ? { labId: seed.labId } : {}),
  ...(seed.commands?.length ? { commands: seed.commands } : {}),
  checkpoint: seed.checkpoint,
  sections: buildSections(seed),
}));

/** Backwards-compatible alias used by labs and docs. */
export const LESSONS = CHAPTERS;
