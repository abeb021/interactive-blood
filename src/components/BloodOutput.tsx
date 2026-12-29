import type { BloodRunResult } from '../lib/bloodRuntime';

export function BloodOutput({ result }: { result: BloodRunResult }) {
  const tests = result.tests;
  const failedTests = tests.filter((test) => !test.passed);
  const allTestsPassed = tests.length > 0 && failedTests.length === 0;
  const hasStreams = Boolean(result.stdout || result.stderr);

  return (
    <div className="run-output" role="status" aria-live="polite">
      {result.error && <p className="run-error">{result.error}</p>}

      {result.stdout && <pre className="run-stream">{result.stdout.replace(/\n$/, '')}</pre>}
      {result.stderr && <pre className="run-stream is-stderr">{result.stderr.replace(/\n$/, '')}</pre>}

      {allTestsPassed && (
        <p className="run-summary">
          {tests.length === 1 ? 'Test passed.' : `${tests.length} tests passed.`}
        </p>
      )}

      {failedTests.length > 0 && (
        <ul className="run-tests">
          {failedTests.map((test, index) => (
            <li key={`${test.title}-${index}`}>
              <span className="run-test-mark">Failed</span>
              <span>{test.title}</span>
              {test.message && <span className="run-test-msg">{test.message}</span>}
            </li>
          ))}
        </ul>
      )}

      {result.ok && !hasStreams && tests.length === 0 && (
        <p className="run-summary">Finished without output.</p>
      )}
    </div>
  );
}
