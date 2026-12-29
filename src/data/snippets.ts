import type { CodeBlock, CodeCompare } from './types';

export function go(source: string, label = 'main.go'): CodeBlock {
  return { lang: 'go', label, source: source.trim() };
}

export function blood(
  source: string,
  options: { label?: string; runnable?: boolean; output?: string } = {},
): CodeBlock {
  return {
    lang: 'blood',
    label: options.label ?? 'main.blood',
    source: source.trim(),
    runnable: options.runnable,
    output: options.output,
  };
}

export function shell(source: string, label = 'terminal', lang = 'bash'): CodeBlock {
  return { lang, label, source: source.trim() };
}

export function compare(
  goSource: string,
  bloodSource: string,
  options: {
    goLabel?: string;
    bloodLabel?: string;
    runnable?: boolean;
    output?: string;
    note?: string;
    goLang?: string;
    bloodLang?: string;
  } = {},
): CodeCompare {
  return {
    go: { lang: options.goLang ?? 'go', label: options.goLabel ?? 'main.go', source: goSource.trim() },
    blood: {
      lang: options.bloodLang ?? 'blood',
      label: options.bloodLabel ?? 'main.blood',
      source: bloodSource.trim(),
      runnable: options.runnable,
      output: options.output,
    },
    note: options.note,
  };
}
