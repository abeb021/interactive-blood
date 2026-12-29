#!/usr/bin/env node
/**
 * Compiles and tests the book's standalone Blood examples with the real Blood toolchain.
 *
 * Usage:
 *   BLOOD_BIN=/path/to/blood npm run verify:blood
 *
 * The script bundles the chapter data with esbuild so it checks the same code the site shows.
 * Runnable section blocks sourced from chapter code animations, Playground presets and the compile-only examples in
 * src/data/verified.ts are all included. Inline fragments and deliberately broken listings
 * are not. Exit code 2 means the Blood compiler was not found.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BIN = process.env.BLOOD_BIN || 'blood';
const EXPECTED = '0.0.25';
const TIMEOUT = 30_000;

function run(args, cwd) {
  return spawnSync(BIN, args, {
    cwd,
    encoding: 'utf8',
    timeout: TIMEOUT,
    env: { ...process.env, NO_COLOR: '1' },
  });
}

const version = run(['--version'], ROOT);
if (version.error || version.status !== 0) {
  console.error(
    `Blood compiler not found (${BIN}). Install 0.0.25 from https://github.com/anomalyco/blood/releases and set BLOOD_BIN or PATH.`,
  );
  process.exit(2);
}
const versionLine = (version.stdout || version.stderr).trim().split('\n')[0];
if (!versionLine.includes(EXPECTED) && process.env.BLOOD_ALLOW_ANY_VERSION !== '1') {
  console.error(`Expected Blood ${EXPECTED}, found: ${versionLine}. Set BLOOD_ALLOW_ANY_VERSION=1 to try anyway.`);
  process.exit(2);
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'blood-book-verify-'));
const bundleDir = path.join(temp, 'bundle');
fs.mkdirSync(bundleDir, { recursive: true });

await build({
  entryPoints: [
    path.join(ROOT, 'src/data/index.ts'),
    path.join(ROOT, 'src/data/playground.ts'),
    path.join(ROOT, 'src/data/verified.ts'),
  ],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outdir: bundleDir,
  outExtension: { '.js': '.mjs' },
  logLevel: 'silent',
});

const { CHAPTERS } = await import(pathToFileURL(path.join(bundleDir, 'index.mjs')).href);
const { PRESETS } = await import(pathToFileURL(path.join(bundleDir, 'playground.mjs')).href);
const { VERIFIED_EXAMPLES } = await import(pathToFileURL(path.join(bundleDir, 'verified.mjs')).href);

function namespaceOf(code) {
  const match = code.match(/^namespace\s+([A-Za-z0-9_.]+)/m);
  return match ? match[1] : 'snippet_check';
}

const cases = [];
const seen = new Set();
function addCase(id, title, code, origin) {
  if (seen.has(code)) return;
  seen.add(code);
  cases.push({ id, title, code, origin });
}

CHAPTERS.forEach((chapter) => {
  chapter.sections.forEach((section) => {
    if (section.code?.lang === 'blood' && section.code.runnable) {
      addCase(
        `${chapter.id}:${section.id}`,
        section.code.label ?? chapter.title,
        section.code.source,
        'section code',
      );
    }
    if (section.compare?.blood?.runnable && section.compare.blood.lang === 'blood') {
      addCase(
        `${chapter.id}:${section.id}:compare`,
        `${chapter.title} (Go vs Blood)`,
        section.compare.blood.source,
        'compare',
      );
    }
  });
});
PRESETS.forEach((preset) => addCase(`preset:${preset.id}`, `Playground preset: ${preset.label}`, preset.code, 'preset'));
VERIFIED_EXAMPLES.forEach((example) => addCase(`verified:${example.id}`, example.title, example.code, 'compile-only'));

const failures = [];
let testRuns = 0;
let testCount = 0;

for (const [index, item] of cases.entries()) {
  const dir = path.join(temp, `case-${index}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'main.blood'), item.code);
  const ns = namespaceOf(item.code);
  fs.writeFileSync(
    path.join(dir, 'package.blood'),
    `Package {\n    name: "snippet_check"\n    version: "0.1.0"\n    entry: "${ns}.main"\n}\n`,
  );

  const check = run(['--no-color', 'check'], dir);
  const checkOut = `${check.stdout ?? ''}\n${check.stderr ?? ''}`.trim();
  if (check.error || check.status !== 0) {
    failures.push({ ...item, phase: 'check', output: check.error ? String(check.error) : checkOut });
    console.error(`FAIL check  ${item.id}`);
    continue;
  }

  const hasTests = /(^|\n)\s*test\s+"/.test(item.code);
  if (!hasTests) {
    console.log(`PASS check  ${item.id} — ${item.title}`);
    continue;
  }

  const test = run(['--no-color', 'test'], dir);
  const testOut = `${test.stdout ?? ''}\n${test.stderr ?? ''}`.trim();
  const counts = testOut.match(/picked=(\d+) executed=(\d+) passed=(\d+) failed=(\d+) skipped=(\d+) refused=(\d+)/);
  const ok = !test.error && test.status === 0 && counts && counts[4] === '0' && counts[6] === '0';
  if (!ok) {
    failures.push({ ...item, phase: 'test', output: test.error ? String(test.error) : testOut });
    console.error(`FAIL test   ${item.id}`);
    continue;
  }
  testRuns += 1;
  testCount += Number(counts[3]);
  console.log(`PASS check+test  ${item.id} — ${item.title} (${counts[3]} tests passed)`);
}

fs.rmSync(temp, { recursive: true, force: true });

if (failures.length > 0) {
  console.error(`\n${failures.length} of ${cases.length} examples failed against ${versionLine}:\n`);
  for (const failure of failures) {
    console.error(`--- ${failure.id} [${failure.phase}] ${failure.origin}: ${failure.title}`);
    console.error(failure.output.split('\n').slice(0, 24).join('\n'));
    console.error();
  }
  process.exit(1);
}

console.log(
  `\nVerified ${cases.length} standalone examples against ${versionLine}: all checks passed, ${testRuns} test runs (${testCount} tests) passed.`,
);
