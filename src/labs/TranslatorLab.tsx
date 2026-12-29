import { useMemo, useState } from 'react';
import { useCopy } from '../components/CodeBlock';
import { CodeText } from '../components/CodeText';
import { RichText } from '../components/RichText';
import { TRANSLATE_SAMPLES } from './translatorData';
import type { TranslateSample } from './translatorData';

function lineIndex(source: string, match: string): number {
  const lines = source.split('\n');
  const idx = lines.findIndex((line) => line.includes(match));
  return idx >= 0 ? idx : 0;
}

function CodePane({
  title,
  source,
  activeLine,
  tone,
}: {
  title: string;
  source: string;
  activeLine: number;
  tone: 'go' | 'blood';
}) {
  const lines = source.split('\n');
  return (
    <div className={`tl-pane tl-pane--${tone}`}>
      <div className="tl-pane-head">
        <span className="mono">{title}</span>
      </div>
      <pre className="tl-code" aria-label={`${title} code`}>
        <code>
          {lines.map((line, index) => (
            <span key={index} className={`tl-line${index === activeLine ? ' is-active' : ''}`}>
              <span className="tl-ln" aria-hidden="true">
                {index + 1}
              </span>
              <span className="tl-src">
                <CodeText code={line || ' '} lang={tone} />
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

export function TranslatorLab() {
  const [sampleId, setSampleId] = useState(TRANSLATE_SAMPLES[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const sample: TranslateSample =
    TRANSLATE_SAMPLES.find((item) => item.id === sampleId) ?? TRANSLATE_SAMPLES[0];
  const step = sample.steps[Math.min(stepIndex, sample.steps.length - 1)];
  const { copied, copy } = useCopy();

  const goLine = useMemo(() => lineIndex(sample.go, step.goMatch), [sample, step]);
  const bloodLine = useMemo(() => lineIndex(sample.blood, step.bloodMatch), [sample, step]);

  const chooseSample = (id: string) => {
    setSampleId(id);
    setStepIndex(0);
  };

  return (
    <div className="lab translator">
      <div className="lab-bar">
        <label className="select-field">
          <span>Go pattern</span>
          <select value={sampleId} onChange={(event) => chooseSample(event.target.value)}>
            {TRANSLATE_SAMPLES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-quiet" onClick={() => void copy(sample.blood)}>
          {copied ? 'Copied' : 'Copy Blood'}
        </button>
      </div>

      <div className="tl-grid">
        <CodePane title="Go" source={sample.go} activeLine={goLine} tone="go" />
        <CodePane title="Blood" source={sample.blood} activeLine={bloodLine} tone="blood" />
      </div>

      <div className="tl-steps">
        <div className="tl-step-list" role="tablist" aria-label="Translation steps">
          {sample.steps.map((item, index) => (
            <button
              key={item.title}
              type="button"
              role="tab"
              aria-selected={index === stepIndex}
              className={`tl-step${index === stepIndex ? ' is-active' : ''}`}
              onClick={() => setStepIndex(index)}
            >
              {item.title}
            </button>
          ))}
        </div>
        <div className="tl-step-body" role="tabpanel">
          <h3>{step.title}</h3>
          <p>
            <RichText text={step.body} />
          </p>
          <div className="lab-nav">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
              disabled={stepIndex === 0}
            >
              Back
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setStepIndex((value) => Math.min(sample.steps.length - 1, value + 1))}
              disabled={stepIndex >= sample.steps.length - 1}
            >
              Next step
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
