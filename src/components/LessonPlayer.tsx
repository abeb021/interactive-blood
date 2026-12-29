import { useEffect, useMemo, useState } from 'react';
import type { LabEntry, Lesson, Level } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';
import { CodeBlock } from './CodeBlock';
import { CompareBlock } from './CompareBlock';
import { RichText } from './RichText';
import { SceneVisual } from './SceneVisual';

export function LessonPlayer({
  lesson,
  lessons,
  levels,
  labs,
  progress,
  onComplete,
  onQuiz,
  onLast,
}: {
  lesson: Lesson;
  lessons: Lesson[];
  levels: Level[];
  labs: Record<string, LabEntry>;
  progress: ProgressState;
  onComplete: (id: string) => void;
  onQuiz: (id: string, choice: number) => void;
  onLast: (id: string) => void;
}) {
  const total = lesson.scenes.length;
  const [step, setStep] = useState(0);
  const completed = Boolean(progress.completed[lesson.id]);
  const [selected, setSelected] = useState<number | null>(() =>
    completed ? (progress.quiz[lesson.id] ?? lesson.checkpoint.answer) : null,
  );
  const [checked, setChecked] = useState(completed);
  const scene = lesson.scenes[Math.min(step, total - 1)];
  const level = levels.find((item) => item.id === lesson.level);
  const lab = lesson.labId ? labs[lesson.labId] : undefined;
  const currentIndex = lessons.findIndex((item) => item.id === lesson.id);
  const prevLesson = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;
  const commands = useMemo(() => lesson.commands ?? [], [lesson.commands]);

  useEffect(() => {
    onLast(lesson.id);
  }, [lesson.id, onLast]);

  useEffect(() => {
    if (step >= total) setStep(Math.max(0, total - 1));
  }, [step, total]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.body.classList.contains('sheet-open')) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setStep((value) => Math.min(total - 1, value + 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setStep((value) => Math.max(0, value - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [total]);

  const goTo = (next: number) => {
    setStep(Math.max(0, Math.min(total - 1, next)));
  };

  const choose = (index: number) => {
    if (checked && selected === lesson.checkpoint.answer) return;
    setSelected(index);
    setChecked(false);
    onQuiz(lesson.id, index);
  };

  const checkAnswer = () => {
    if (selected === null) return;
    setChecked(true);
    if (selected === lesson.checkpoint.answer) onComplete(lesson.id);
  };

  const correct = selected === lesson.checkpoint.answer;

  return (
    <article className="lesson-page">
      <header className="lesson-head">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="#/">All lessons</a>
          </nav>
          <h1 className="lesson-title">{lesson.title}</h1>
          <p className="lesson-lede">
            <RichText text={lesson.subtitle} />
          </p>
          <p className="lesson-meta">
            Lesson {lesson.order} of {lessons.length}. {lesson.minutes} minutes.
            {level ? ` ${level.name}.` : ''}
            {completed ? ' Completed.' : ''}
          </p>
          {lesson.objectives.length > 0 && (
            <ul className="objectives" aria-label="What you will learn">
              {lesson.objectives.map((objective, index) => (
                <li key={index}>
                  <RichText text={objective} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>

      <section className="lesson-workspace" aria-label="Lesson">
        <div className="container lesson-grid">
          <div className="lesson-stage">
            <div className="stage-tabs" role="tablist" aria-label="Steps">
              {lesson.scenes.map((item, index) => (
                <button
                  key={index}
                  type="button"
                  role="tab"
                  aria-selected={index === step}
                  className={`stage-tab${index === step ? ' is-active' : ''}`}
                  onClick={() => goTo(index)}
                >
                  {item.title}
                </button>
              ))}
            </div>

            <SceneVisual diagram={lesson.diagram} step={step} />

            <div className="stage-foot">
              <span className="stage-count">
                Step {step + 1} of {total}
              </span>
              <div className="stage-nav">
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => goTo(step + 1)}
                  disabled={step >= total - 1}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <div className="lesson-scene">
            <h2>{scene.title}</h2>
            <div className="scene-body">
              {scene.body.map((paragraph, index) => (
                <p key={index}>
                  <RichText text={paragraph} />
                </p>
              ))}
            </div>

            {scene.compare && <CompareBlock compare={scene.compare} />}
            {scene.code && <CodeBlock block={scene.code} />}

            {scene.keyPoints && scene.keyPoints.length > 0 && (
              <ul className="points">
                {scene.keyPoints.map((point, index) => (
                  <li key={index}>
                    <RichText text={point} />
                  </li>
                ))}
              </ul>
            )}

            {scene.note && (
              <aside className="scene-note">
                <p>
                  <span className="scene-note-label">Under the hood.</span>{' '}
                  <RichText text={scene.note} />
                </p>
              </aside>
            )}
          </div>
        </div>
      </section>

      {commands.length > 0 && (
        <section className="lesson-extra">
          <div className="container">
            <h2>Commands</h2>
            <div className="command-list">
              {commands.map((item) => (
                <div className="command-row" key={item.command}>
                  <span className="command-label">{item.label}</span>
                  <code>{item.command}</code>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {lab && (
        <section className="lesson-extra">
          <div className="container practice-row">
            <div>
              <h2>Practice</h2>
              <p>{lab.blurb}</p>
            </div>
            <a className="btn btn-ghost" href={`#/labs/${lab.id}`}>
              Open {lab.title}
            </a>
          </div>
        </section>
      )}

      <section className="checkpoint" id="checkpoint">
        <div className="container checkpoint-inner">
          <h2>Checkpoint</h2>
          <fieldset className="quiz">
            <legend>
              <RichText text={lesson.checkpoint.question} />
            </legend>
            <div className="quiz-options">
              {lesson.checkpoint.options.map((option, index) => {
                const isSelected = selected === index;
                const showCorrect = checked && isSelected && correct;
                const showWrong = checked && isSelected && !correct;
                const revealAnswer = checked && correct && index === lesson.checkpoint.answer;
                return (
                  <label
                    key={index}
                    className={`quiz-option${isSelected ? ' is-selected' : ''}${
                      showCorrect ? ' is-correct' : ''
                    }${showWrong ? ' is-wrong' : ''}${revealAnswer ? ' is-correct' : ''}`}
                  >
                    <input
                      type="radio"
                      name={`checkpoint-${lesson.id}`}
                      value={index}
                      checked={isSelected}
                      onChange={() => choose(index)}
                      disabled={checked && correct}
                    />
                    <span className="quiz-text">
                      <RichText text={option} />
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="checkpoint-actions">
            {!(checked && correct) && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={checkAnswer}
                disabled={selected === null}
              >
                Check answer
              </button>
            )}
            {checked && !correct && selected !== null && (
              <p className="feedback is-wrong" role="status">
                Not quite. Review the lesson and try another option.
              </p>
            )}
            {checked && correct && (
              <p className="feedback is-correct" role="status">
                Correct. Lesson complete.
              </p>
            )}
          </div>

          {checked && correct && (
            <div className="explanation" role="status">
              <p>
                <RichText text={lesson.checkpoint.explanation} />
              </p>
            </div>
          )}
        </div>
      </section>

      <nav className="lesson-nav" aria-label="Lesson navigation">
        <div className="container lesson-nav-inner">
          {prevLesson ? (
            <a className="lesson-nav-link" href={`#/lesson/${prevLesson.id}`}>
              <span className="nav-label">Previous lesson</span>
              <span>{prevLesson.title}</span>
            </a>
          ) : (
            <a className="lesson-nav-link" href="#/">
              <span className="nav-label">Back</span>
              <span>All lessons</span>
            </a>
          )}
          {nextLesson ? (
            <a className="lesson-nav-link lesson-nav-next" href={`#/lesson/${nextLesson.id}`}>
              <span className="nav-label">Next lesson</span>
              <span>{nextLesson.title}</span>
            </a>
          ) : (
            <a className="lesson-nav-link lesson-nav-next" href="#/labs">
              <span className="nav-label">Next</span>
              <span>Labs</span>
            </a>
          )}
        </div>
      </nav>
    </article>
  );
}
