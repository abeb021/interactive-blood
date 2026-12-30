import { useEffect, useState } from 'react';
import type { Chapter } from '../data/types';
import { RichText } from './RichText';
import { sound } from '../lib/sound';

export function CheckpointPanel({
  chapter,
  completed,
  recordedChoice,
  onComplete,
  onQuiz,
}: {
  chapter: Chapter;
  completed: boolean;
  recordedChoice?: number;
  onComplete: (id: string) => void;
  onQuiz: (id: string, choice: number) => void;
}) {
  const checkpoint = chapter.checkpoint;
  const [selected, setSelected] = useState<number | null>(() =>
    typeof recordedChoice === 'number' ? recordedChoice : completed ? checkpoint.answer : null,
  );
  const [checked, setChecked] = useState(completed);

  useEffect(() => {
    if (completed) setChecked(true);
  }, [completed]);

  useEffect(() => {
    if (typeof recordedChoice === 'number') setSelected(recordedChoice);
  }, [recordedChoice]);

  const choose = (index: number) => {
    if (checked && selected === checkpoint.answer) return;
    setSelected(index);
    setChecked(false);
    onQuiz(chapter.id, index);
  };

  const checkAnswer = () => {
    if (selected === null) return;
    setChecked(true);
    if (selected === checkpoint.answer) onComplete(chapter.id);
    else sound.play('error');
  };

  const correct = selected === checkpoint.answer;

  return (
    <div className="checkpoint-panel">
      <section className="checkpoint" id="checkpoint" aria-label="Checkpoint">
        <fieldset className="quiz">
          <legend>
            <RichText text={checkpoint.question} />
          </legend>
          <div className="quiz-options">
            {checkpoint.options.map((option, index) => {
              const isSelected = selected === index;
              const showCorrect = checked && isSelected && correct;
              const showWrong = checked && isSelected && !correct;
              const revealAnswer = checked && correct && index === checkpoint.answer;
              return (
                <label
                  key={index}
                  className={`quiz-option${isSelected ? ' is-selected' : ''}${
                    showCorrect ? ' is-correct' : ''
                  }${showWrong ? ' is-wrong' : ''}${revealAnswer ? ' is-correct' : ''}`}
                >
                  <input
                    type="radio"
                    name={`checkpoint-${chapter.id}`}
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
              Not quite. Review the chapter and try another option.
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
              <RichText text={checkpoint.explanation} />
            </p>
          </div>
        )}
      </section>

      {chapter.commands && chapter.commands.length > 0 && (
        <details className="command-section">
          <summary>Commands</summary>
          <div className="command-list">
            {chapter.commands.map((item) => (
              <div className="command-row" key={item.command}>
                <span className="command-label">{item.label}</span>
                <code>{item.command}</code>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
