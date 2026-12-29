import type { CodeCompare } from '../data/types';
import { CodeBlock } from './CodeBlock';

export function CompareBlock({ compare }: { compare: CodeCompare }) {
  return (
    <div className="compare">
      <div className="compare-grid">
        <div className="compare-pane">
          <CodeBlock block={compare.go} />
        </div>
        <div className="compare-pane">
          <CodeBlock block={compare.blood} />
        </div>
      </div>
      {compare.note && <p className="compare-note">{compare.note}</p>}
    </div>
  );
}
