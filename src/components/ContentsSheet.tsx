import { useEffect, useRef } from 'react';
import { BOOK } from '../book';
import type { Chapter, LabEntry, Level } from '../data/types';
import { ACCENT_OPTIONS } from '../hooks/useAccent';
import type { Route } from '../hooks/useHashRoute';

export function ContentsSheet({
  open,
  onClose,
  lessons,
  levels,
  labs,
  route,
  completed,
  accent,
  onAccent,
}: {
  open: boolean;
  onClose: () => void;
  lessons: Chapter[];
  levels: Level[];
  labs: Record<string, LabEntry>;
  route: Route;
  completed: Record<string, true>;
  accent: string;
  onAccent: (color: string) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.body.classList.toggle('sheet-open', open);
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), select:not([disabled])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('sheet-open');
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  const labList = Object.values(labs);
  const activeLesson = route.name === 'lesson' ? route.id : '';
  const activeLab = route.name === 'lab' ? route.id : '';
  const doneCount = lessons.filter((lesson) => completed[lesson.id]).length;

  return (
    <>
      <div className={`sheet-backdrop${open ? ' is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        className={`contents-sheet${open ? ' is-open' : ''}`}
        id="contents-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Contents"
        aria-hidden={!open}
      >
        <div className="contents-inner">
          <header className="contents-head">
            <div>
              <h2>Contents</h2>
              <p className="contents-progress">
                {doneCount} of {lessons.length} lessons complete
              </p>
            </div>
            <button ref={closeRef} type="button" className="btn btn-quiet" onClick={onClose}>
              Close
            </button>
          </header>

          <div className="contents-scroll">
            {levels.map((level) => {
              const items = lessons
                .filter((lesson) => lesson.level === level.id)
                .sort((a, b) => a.order - b.order);
              if (!items.length) return null;
              return (
                <section className="contents-group" key={level.id}>
                  <h3>{level.name}</h3>
                  <ul className="contents-list">
                    {items.map((lesson) => {
                      const done = Boolean(completed[lesson.id]);
                      return (
                        <li key={lesson.id}>
                          <a
                            href={`#/lesson/${lesson.id}`}
                            className={activeLesson === lesson.id ? 'is-active' : ''}
                            aria-current={activeLesson === lesson.id ? 'page' : undefined}
                            onClick={onClose}
                          >
                            <span>{lesson.title}</span>
                            <span className="contents-meta">{done ? 'Completed' : `${lesson.minutes} min`}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            <section className="contents-group">
              <h3>Practice</h3>
              <ul className="contents-list">
                <li>
                  <a
                    href="#/playground"
                    className={route.name === 'playground' ? 'is-active' : ''}
                    aria-current={route.name === 'playground' ? 'page' : undefined}
                    onClick={onClose}
                  >
                    <span>Playground</span>
                    <span className="contents-meta">Run code</span>
                  </a>
                </li>
                {labList.map((lab) => (
                  <li key={lab.id}>
                    <a
                      href={`#/labs/${lab.id}`}
                      className={activeLab === lab.id ? 'is-active' : ''}
                      aria-current={activeLab === lab.id ? 'page' : undefined}
                      onClick={onClose}
                    >
                      <span>{lab.title}</span>
                      <span className="contents-meta">Lab</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section className="contents-group">
              <h3>Accent color</h3>
              <div className="accent-row" role="group" aria-label="Accent color">
                {ACCENT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`accent-swatch${accent === option.value ? ' is-active' : ''}`}
                    style={{ background: option.value }}
                    onClick={() => onAccent(option.value)}
                    aria-label={option.name}
                    aria-pressed={accent === option.value}
                    title={option.name}
                  />
                ))}
              </div>
            </section>

            <p className="contents-foot">
              Unofficial guide to Blood {BOOK.bloodVersion}.{' '}
              <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
                Source on GitHub
              </a>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
