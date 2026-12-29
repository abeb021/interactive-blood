import { useMemo, useState } from 'react';
import { useCopy } from '../components/CodeBlock';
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
  subtitle,
  source,
  activeLine,
  tone,
}: {
  title: string;
  subtitle: string;
  source: string;
  activeLine: number;
  tone: 'go' | 'blood';
}) {
  const lines = source.split('\n');
  return (
    <div className={`tl-pane tl-pane--${tone}`}>
      <div className="tl-pane-head">
        <span className="tl-pane-tag">
          <i className={`compare-dot compare-dot--${tone === 'go' ? 'go' : 'blood'}`} aria-hidden="true" />
          <span className="anno">{title}</span>
        </span>
        <span className="anno anno-weak">{subtitle}</span>
      </div>
      <pre className="tl-code" aria-label={`${title} code`}>
        <code>
          {lines.map((line, index) => (
            <span
              key={index}
              className={`tl-line${index === activeLine ? ' is-active' : ''}`}
            >
              <span className="tl-ln" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="tl-src">{line || ' '}</span>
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
    <div className="lab-translator">
      <div className="tl-head">
        <div>
          <div className="anno anno-weak">pick a Go pattern</div>
          <div className="filter-chips tl-samples" role="group" aria-label="Go to Blood samples">
            {TRANSLATE_SAMPLES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chip${item.id === sampleId ? ' is-active' : ''}`}
                onClick={() => chooseSample(item.id)}
                aria-pressed={item.id === sampleId}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="tl-sample-meta">
          <span className="anno">{sample.tagline}</span>
          <button
            type="button"
            className="lab-action lab-action--ghost"
            onClick={() => void copy(sample.blood)}
          >
            {copied ? 'copied ✓' : 'copy Blood'}
          </button>
        </div>
      </div>

      <div className="tl-grid">
        <CodePane title="GO" subtitle="what you write today" source={sample.go} activeLine={goLine} tone="go" />
        <CodePane title="BLOOD" subtitle="the same job, translated" source={sample.blood} activeLine={bloodLine} tone="blood" />
      </div>

      <div className="tl-steps">
        <div className="tl-step-tabs" role="tablist" aria-label="Translation steps">
          {sample.steps.map((item, index) => (
            <button
              key={item.title}
              type="button"
              role="tab"
              aria-selected={index === stepIndex}
              className={`tl-step-tab${index === stepIndex ? ' is-active' : ''}`}
              onClick={() => setStepIndex(index)}
            >
              <span className="tl-step-n">{String(index + 1).padStart(2, '0')}</span>
              <span>{item.title}</span>
            </button>
          ))}
        </div>
        <div className="tl-step-body" role="tabpanel" aria-live="polite">
          <div className="anno tl-step-kicker">
            step {String(stepIndex + 1).padStart(2, '0')} / {String(sample.steps.length).padStart(2, '0')} · {step.title}
          </div>
          <p>
            <RichText text={step.body} />
          </p>
          <div className="tl-step-nav">
            <button
              type="button"
              className="lab-action lab-action--ghost"
              onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
              disabled={stepIndex === 0}
            >
              ← previous
            </button>
            <button
              type="button"
              className="lab-action lab-action--primary"
              onClick={() =>
                setStepIndex((value) => Math.min(sample.steps.length - 1, value + 1))
              }
              disabled={stepIndex >= sample.steps.length - 1}
            >
              next step →
            </button>
          </div>
        </div>
      </div>

      <p className="lab-footnote">
        Go samples are illustrative; the Blood side targets Blood 0.0.25. Many Blood samples are runnable in
        the <a href="#/playground">Playground</a> presets.
      </p>
    </div>
  );
}
