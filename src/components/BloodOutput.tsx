import { formatRunMeta } from '../lib/bloodRuntime';
import type { BloodRunResult } from '../lib/bloodRuntime';

export function BloodOutput({
  result,
  showMeta = true,
  onEdit,
}: {
  result: BloodRunResult;
  showMeta?: boolean;
  onEdit?: () => void;
}) {
  const hasStreams = Boolean(result.stdout || result.stderr);
  const hasTests = result.tests.length > 0;
  return (
    <div className="run-output" role="status" aria-live="polite">
      <div className="run-output-head">
        <span className={`run-status ${result.ok ? 'is-ok' : 'is-bad'}`}>
          {result.timedOut ? 'timeout' : result.ok ? 'ok' : 'failed'}
        </span>
        {showMeta && <span className="anno anno-weak">{formatRunMeta(result)}</span>}
        {onEdit && (
          <button type="button" className="run-edit" onClick={onEdit}>
            edit in playground ↗
          </button>
        )}
      </div>

      {result.error && <pre className="run-line is-bad">error: {result.error}</pre>}

      {result.stdout && <pre className="run-stream">{result.stdout.replace(/\n$/, '')}</pre>}
      {result.stderr && (
        <pre className="run-stream is-stderr">{result.stderr.replace(/\n$/, '')}</pre>
      )}

      {hasTests && (
        <ul className="run-tests">
          {result.tests.map((test, index) => (
            <li key={`${test.title}-${index}`} className={test.passed ? 'is-ok' : 'is-bad'}>
              <span className="run-mark">{test.passed ? 'PASS' : 'FAIL'}</span>
              <span className="run-test-title">{test.title}</span>
              <span className="run-test-msg">{test.message}</span>
            </li>
          ))}
        </ul>
      )}

      {result.ok && !hasStreams && !hasTests && (
        <p className="run-empty">finished cleanly with no output.</p>
      )}
    </div>
  );
}
