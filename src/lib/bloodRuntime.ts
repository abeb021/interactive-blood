export type BloodRunMode = 0 | 1 | 2;

export interface BloodTestReport {
  title: string;
  passed: boolean;
  message: string;
  steps?: number;
}

export interface BloodRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error: string;
  steps: number;
  tests: BloodTestReport[];
  execMs: number;
  wallMs: number;
  timedOut?: boolean;
}

/** 0 = main + tests, 1 = main only, 2 = tests only. */
export function detectBloodMode(code: string): BloodRunMode {
  const hasMain = /\bfn\s+main\s*\(/.test(code);
  const hasTests = /(^|\n)\s*test\s+"/.test(code);
  if (hasMain && hasTests) return 0;
  if (hasTests) return 2;
  return 1;
}

export function bloodWorkerUrl(): string {
  return new URL('blood-runtime/sandbox-worker.js', document.baseURI).href;
}

/**
 * Runs Blood code in a freshly spawned Web Worker and terminates it when the run settles.
 * The worker hosts the MIT-licensed Blood-my-PHP browser interpreter (an educational
 * subset of Blood), not the native compiler. Examples are verified separately by
 * `npm run verify:blood` against Blood 0.0.25.
 */
export function runBlood(
  code: string,
  mode: BloodRunMode = detectBloodMode(code),
  timeoutMs = 4500,
): Promise<BloodRunResult> {
  return new Promise((resolve) => {
    const started = performance.now();
    let worker: Worker;
    try {
      worker = new Worker(bloodWorkerUrl());
    } catch (err) {
      resolve({
        ok: false,
        stdout: '',
        stderr: '',
        error: err instanceof Error ? err.message : String(err),
        steps: 0,
        tests: [],
        execMs: 0,
        wallMs: performance.now() - started,
      });
      return;
    }

    let settled = false;
    const finish = (result: Omit<BloodRunResult, 'wallMs'>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      resolve({ ...result, wallMs: performance.now() - started });
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        stdout: '',
        stderr: '',
        error: `This run took longer than ${(timeoutMs / 1000).toFixed(1)} s. The worker was stopped. Check for an infinite loop or a wait that never completes.`,
        steps: 0,
        tests: [],
        execMs: timeoutMs,
        timedOut: true,
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as
        | { type: 'stage'; stage: string }
        | { type: 'done'; result: Omit<BloodRunResult, 'wallMs' | 'execMs'>; execMs: number }
        | { type: 'error'; message?: string };
      if (!msg || msg.type === 'stage') return;
      if (msg.type === 'done') {
        finish({
          ok: Boolean(msg.result.ok),
          stdout: msg.result.stdout ?? '',
          stderr: msg.result.stderr ?? '',
          error: msg.result.error ?? '',
          steps: msg.result.steps ?? 0,
          tests: msg.result.tests ?? [],
          execMs: msg.execMs ?? 0,
        });
      } else {
        finish({
          ok: false,
          stdout: '',
          stderr: '',
          error: msg.message ?? 'The browser worker crashed.',
          steps: 0,
          tests: [],
          execMs: performance.now() - started,
        });
      }
    };

    worker.onerror = (event) => {
      finish({
        ok: false,
        stdout: '',
        stderr: '',
        error: event.message || 'The Blood worker could not be loaded.',
        steps: 0,
        tests: [],
        execMs: 0,
      });
    };

    worker.postMessage({ code, mode });
  });
}

export function formatRunMeta(result: BloodRunResult): string {
  const parts = [
    `${result.steps.toLocaleString()} steps`,
    `${result.execMs.toFixed(1)} ms`,
    'worker terminated',
  ];
  return parts.join(' · ');
}
