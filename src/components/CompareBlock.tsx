import type { CodeBlock as CodeBlockData, CodeCompare } from '../data/types';
import { CodeBlock } from './CodeBlock';

function sideLang(block: CodeBlockData): string {
  return block.lang.toUpperCase();
}

export function CompareBlock({ compare }: { compare: CodeCompare }) {
  return (
    <div className="compare-wrap">
      <div className="compare-head">
        <span className="anno compare-title">same job · two languages</span>
        {compare.note && <span className="compare-note">{compare.note}</span>}
      </div>
      <div className="compare-grid">
        <section className="compare-side compare-side--go" aria-label="Go version">
          <div className="compare-side-tag">
            <span className="compare-dot compare-dot--go" aria-hidden="true" />
            <span className="anno">{sideLang(compare.go)}</span>
            <span className="anno anno-weak">{compare.go.label}</span>
          </div>
          <CodeBlock block={compare.go} label={compare.go.label ?? 'Go'} compact />
        </section>
        <section className="compare-side compare-side--blood" aria-label="Blood version">
          <div className="compare-side-tag">
            <span className="compare-dot compare-dot--blood" aria-hidden="true" />
            <span className="anno">{sideLang(compare.blood)}</span>
            <span className="anno anno-weak">{compare.blood.label}</span>
          </div>
          <CodeBlock block={compare.blood} label={compare.blood.label ?? 'Blood'} compact />
        </section>
      </div>
    </div>
  );
}
