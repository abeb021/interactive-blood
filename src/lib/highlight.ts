/**
 * Lightweight syntax highlighting using the Blood website palette.
 * Classes: tk-k keyword, tk-t type, tk-f function, tk-a attribute,
 * tk-s string, tk-n number, tk-p punctuation, tk-c comment.
 */

export type TokenClass =
  | 'tk-a'
  | 'tk-c'
  | 'tk-f'
  | 'tk-k'
  | 'tk-n'
  | 'tk-p'
  | 'tk-s'
  | 'tk-t';

export interface HighlightToken {
  text: string;
  cls?: TokenClass;
}

type LangKind = 'blood' | 'go' | 'shell' | 'other';

const BLOOD_KEYWORDS = new Set([
  'all',
  'and',
  'as',
  'assert',
  'break',
  'catch',
  'const',
  'continue',
  'defer',
  'else',
  'enum',
  'errdefer',
  'export',
  'fail',
  'fails',
  'false',
  'fn',
  'for',
  'fork',
  'from',
  'if',
  'impl',
  'in',
  'is',
  'let',
  'linear',
  'loop',
  'match',
  'move',
  'mut',
  'namespace',
  'needs',
  'none',
  'not',
  'or',
  'priv',
  'provide',
  'pub',
  'race',
  'race_ok',
  'return',
  'scope',
  'self',
  'service',
  'spawn',
  'struct',
  'test',
  'trait',
  'true',
  'try',
  'type',
  'use',
  'view',
  'where',
  'while',
  'with',
]);

const GO_KEYWORDS = new Set([
  'break',
  'case',
  'chan',
  'const',
  'continue',
  'default',
  'defer',
  'else',
  'fallthrough',
  'for',
  'func',
  'go',
  'goto',
  'if',
  'import',
  'interface',
  'map',
  'package',
  'range',
  'return',
  'select',
  'struct',
  'switch',
  'type',
  'var',
  'nil',
  'true',
  'false',
  'iota',
]);

const SHELL_KEYWORDS = new Set([
  'case',
  'cd',
  'do',
  'done',
  'echo',
  'elif',
  'else',
  'esac',
  'export',
  'fi',
  'for',
  'function',
  'if',
  'in',
  'local',
  'return',
  'set',
  'source',
  'then',
  'while',
]);

const BLOOD_TYPES = new Set([
  'bool',
  'byte',
  'char',
  'f32',
  'f64',
  'i8',
  'i16',
  'i32',
  'i64',
  'i128',
  'isize',
  'str',
  'u8',
  'u16',
  'u32',
  'u64',
  'u128',
  'unit',
  'usize',
  'void',
]);

const GO_TYPES = new Set([
  'any',
  'bool',
  'byte',
  'comparable',
  'complex64',
  'complex128',
  'error',
  'float32',
  'float64',
  'int',
  'int8',
  'int16',
  'int32',
  'int64',
  'rune',
  'string',
  'uint',
  'uint8',
  'uint16',
  'uint32',
  'uint64',
  'uintptr',
]);

function langKind(lang: string): LangKind {
  const value = lang.toLowerCase();
  if (value === 'blood') return 'blood';
  if (value === 'go' || value === 'golang') return 'go';
  if (value === 'bash' || value === 'sh' || value === 'shell' || value === 'zsh') return 'shell';
  return 'other';
}

const isIdentStart = (ch: string) => /[A-Za-z_]/.test(ch);
const isIdentPart = (ch: string) => /[A-Za-z0-9_]/.test(ch);
const isDigit = (ch: string) => ch >= '0' && ch <= '9';
const isSpace = (ch: string) => /\s/.test(ch);

const NUMBER_RE =
  /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)(?:[iu](?:8|16|32|64|128|size)|f(?:32|64))?/;

const PUNCTUATION = new Set('{}()[].,;:+-*/%<>=!&|?^~\\'.split(''));

function scanLineComment(source: string, start: number): number {
  let i = start;
  while (i < source.length && source[i] !== '\n') i += 1;
  return i;
}

function scanBlockComment(source: string, start: number): number {
  const end = source.indexOf('*/', start + 2);
  return end === -1 ? source.length : end + 2;
}

function scanInterpolation(source: string, start: number): number {
  let i = start;
  let depth = 1;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === '"') {
      i = scanString(source, i, 'blood');
      continue;
    }
    if (ch === "'") {
      i = scanChar(source, i);
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      i = scanLineComment(source, i);
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      i = scanBlockComment(source, i);
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    i += 1;
  }
  return i;
}

function scanChar(source: string, start: number): number {
  let i = start + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === "'") return i + 1;
    if (ch === '\n') return start + 1;
    i += 1;
  }
  return source.length;
}

function scanString(source: string, start: number, kind: LangKind): number {
  const quote = source[start];
  let i = start + 1;
  while (i < source.length) {
    const ch = source[i];
    if (quote !== '`' && ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === quote) return i + 1;
    if (kind === 'blood' && quote === '"' && ch === '$' && source[i + 1] === '{') {
      i = scanInterpolation(source, i + 2);
      continue;
    }
    if (kind !== 'shell' && quote !== '`' && ch === '\n') return i;
    i += 1;
  }
  return source.length;
}

function followedByParen(source: string, index: number): boolean {
  let i = index;
  while (i < source.length && (source[i] === ' ' || source[i] === '\t')) i += 1;
  return source[i] === '(';
}

function isTypeName(word: string, kind: LangKind): boolean {
  if (kind === 'blood' && BLOOD_TYPES.has(word)) return true;
  if (kind === 'go' && GO_TYPES.has(word)) return true;
  return /^[A-Z][A-Za-z0-9_]*$/.test(word);
}

function keywordsFor(kind: LangKind): Set<string> | null {
  if (kind === 'blood') return BLOOD_KEYWORDS;
  if (kind === 'go') return GO_KEYWORDS;
  if (kind === 'shell') return SHELL_KEYWORDS;
  return null;
}

export function highlight(source: string, lang: string): HighlightToken[] {
  const kind = langKind(lang);
  const keywords = keywordsFor(kind);
  const tokens: HighlightToken[] = [];
  let pending = '';

  const push = (text: string, cls?: TokenClass) => {
    if (!text) return;
    if (cls) {
      if (pending) {
        tokens.push({ text: pending });
        pending = '';
      }
      tokens.push({ text, cls });
    } else {
      pending += text;
    }
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    // Comments.
    if (kind === 'shell' && ch === '#' && (i === 0 || isSpace(source[i - 1]))) {
      const end = scanLineComment(source, i);
      push(source.slice(i, end), 'tk-c');
      i = end;
      continue;
    }
    if ((kind === 'blood' || kind === 'go' || kind === 'other') && ch === '/' && next === '/') {
      const end = scanLineComment(source, i);
      push(source.slice(i, end), 'tk-c');
      i = end;
      continue;
    }
    if ((kind === 'blood' || kind === 'go' || kind === 'other') && ch === '/' && next === '*') {
      const end = scanBlockComment(source, i);
      push(source.slice(i, end), 'tk-c');
      i = end;
      continue;
    }

    // Strings and character literals.
    if (ch === '"' || (kind === 'go' && ch === '`')) {
      const end = scanString(source, i, kind);
      push(source.slice(i, end), 'tk-s');
      i = end;
      continue;
    }
    if (ch === "'" && (kind === 'blood' || kind === 'go')) {
      const end = scanChar(source, i);
      push(source.slice(i, end), 'tk-s');
      i = end;
      continue;
    }

    // Attributes such as @derive, @export, @std.Json and @http.get.
    if (ch === '@' && isIdentStart(next ?? '')) {
      let end = i + 2;
      while (end < source.length && isIdentPart(source[end])) end += 1;
      push(source.slice(i, end), 'tk-a');
      i = end;
      continue;
    }

    // Numbers, including width suffixes such as u64 and f64.
    if (isDigit(ch)) {
      const match = NUMBER_RE.exec(source.slice(i));
      if (match) {
        push(match[0], 'tk-n');
        i += match[0].length;
        continue;
      }
    }

    // Identifiers: keywords, types, functions, or plain names.
    if (isIdentStart(ch)) {
      let end = i + 1;
      while (end < source.length && isIdentPart(source[end])) end += 1;
      const word = source.slice(i, end);
      if (keywords?.has(word)) {
        push(word, 'tk-k');
      } else if (isTypeName(word, kind)) {
        push(word, 'tk-t');
      } else if (followedByParen(source, end)) {
        push(word, 'tk-f');
      } else {
        push(word);
      }
      i = end;
      continue;
    }

    // Punctuation and operators.
    if (PUNCTUATION.has(ch)) {
      let end = i + 1;
      while (end < source.length && PUNCTUATION.has(source[end])) end += 1;
      push(source.slice(i, end), 'tk-p');
      i = end;
      continue;
    }

    // Whitespace and anything else stays in the default ink.
    if (isSpace(ch)) {
      let end = i + 1;
      while (end < source.length && isSpace(source[end])) end += 1;
      push(source.slice(i, end));
      i = end;
      continue;
    }

    push(ch);
    i += 1;
  }

  if (pending) tokens.push({ text: pending });
  return tokens;
}
