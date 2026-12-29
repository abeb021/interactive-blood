import { useMemo } from 'react';
import { BOOK } from '../book';
import WaveField from './WaveField';
import type { LabEntry, Lesson, Level } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';

function filterHash(level: string, topic: string): string {
  const params = new URLSearchParams();
  if (level !== 'all') params.set('level', level);
  if (topic !== 'all') params.set('topic', topic);
  const query = params.toString();
  return query ? `#/?${query}` : '#/';
}

export function Home({
  lessons,
  levels,
  labs,
  progress,
  accent,
  search,
}: {
  lessons: Lesson[];
  levels: Level[];
  labs: Record<string, LabEntry>;
  progress: ProgressState;
  accent: string;
  search: string;
}) {
  const ordered = useMemo(() => [...lessons].sort((a, b) => a.order - b.order), [lessons]);
  const labList = useMemo(() => Object.values(labs), [labs]);
  const concepts = useMemo(() => {
    const seen: string[] = [];
    ordered.forEach((lesson) => {
      if (!seen.includes(lesson.concept)) seen.push(lesson.concept);
    });
    return seen;
  }, [ordered]);

  const params = new URLSearchParams(search);
  const rawLevel = params.get('level') ?? 'all';
  const rawTopic = params.get('topic') ?? 'all';
  const levelFilter = levels.some((level) => level.id === rawLevel) ? rawLevel : 'all';
  const topicFilter = concepts.includes(rawTopic) ? rawTopic : 'all';

  const completedCount = ordered.filter((lesson) => progress.completed[lesson.id]).length;
  const nextIncomplete = ordered.find((lesson) => !progress.completed[lesson.id]) ?? null;
  const lastIncomplete = progress.last
    ? ordered.find((lesson) => lesson.id === progress.last && !progress.completed[lesson.id])
    : undefined;
  const resumeLesson = lastIncomplete ?? nextIncomplete;

  const filtered = ordered.filter(
    (lesson) =>
      (levelFilter === 'all' || lesson.level === levelFilter) &&
      (topicFilter === 'all' || lesson.concept === topicFilter),
  );

  return (
    <div className="home">
      <section className="hero">
        <WaveField accent={accent} />
        <div className="hero-wave-shade" aria-hidden="true" />
        <div className="container">
          <h1 className="hero-title">Blood</h1>
          <p className="hero-sub">A study book for Go developers.</p>
          <p className="hero-lede">{BOOK.heroLede}</p>
          <div className="hero-actions">
            {resumeLesson ? (
              <a className="btn btn-primary" href={`#/lesson/${resumeLesson.id}`}>
                {completedCount === 0 ? 'Start lesson' : 'Continue lesson'} {resumeLesson.order}
              </a>
            ) : (
              <a className="btn btn-primary" href="#/playground">
                Open playground
              </a>
            )}
            {resumeLesson && (
              <a className="btn btn-ghost" href="#/playground">
                Open playground
              </a>
            )}
            <a className="btn btn-ghost" href="#/labs">
              Open labs
            </a>
          </div>
        </div>
      </section>

      <section className="section" id="curriculum">
        <div className="container">
          <header className="section-head">
            <h2>Curriculum</h2>
            <p className="section-note">
              {completedCount} of {ordered.length} lessons complete
            </p>
          </header>

          <div className="curriculum-controls">
            <div className="tabs" role="group" aria-label="Filter by level">
              <button
                type="button"
                className={`tab${levelFilter === 'all' ? ' is-active' : ''}`}
                onClick={() => {
                  window.location.hash = filterHash('all', topicFilter);
                }}
                aria-pressed={levelFilter === 'all'}
              >
                All levels
              </button>
              {levels.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  className={`tab${levelFilter === level.id ? ' is-active' : ''}`}
                  onClick={() => {
                    window.location.hash = filterHash(level.id, topicFilter);
                  }}
                  aria-pressed={levelFilter === level.id}
                >
                  Level {level.order}
                </button>
              ))}
            </div>

            <label className="select-field">
              <span>Topic</span>
              <select
                value={topicFilter}
                onChange={(event) => {
                  window.location.hash = filterHash(levelFilter, event.target.value);
                }}
              >
                <option value="all">All topics</option>
                {concepts.map((concept) => (
                  <option key={concept} value={concept}>
                    {concept}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="curriculum-list">
            {levels.map((level) => {
              const items = filtered.filter((lesson) => lesson.level === level.id);
              if (!items.length) return null;
              return (
                <section className="level" key={level.id} aria-labelledby={`level-${level.id}`}>
                  <header className="level-head">
                    <h3 id={`level-${level.id}`}>
                      Level {level.order}: {level.name}
                    </h3>
                    <p className="level-summary">{level.summary}</p>
                  </header>
                  <ul className="lesson-list">
                    {items.map((lesson) => {
                      const done = Boolean(progress.completed[lesson.id]);
                      return (
                        <li key={lesson.id}>
                          <a className="lesson-row" href={`#/lesson/${lesson.id}`}>
                            <span className="lesson-row-title">{lesson.title}</span>
                            <span className={`lesson-row-meta${done ? ' is-done' : ''}`}>
                              {done ? 'Completed' : `${lesson.minutes} min`}
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            {filtered.length === 0 && (
              <div className="empty-state">
                <p>No lessons match these filters.</p>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    window.location.hash = '#/';
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="section" id="labs">
        <div className="container">
          <header className="section-head">
            <h2>Labs</h2>
            <p className="section-note">Short exercises for the rules the compiler enforces.</p>
          </header>
          <ul className="lab-list">
            {labList.map((lab) => (
              <li key={lab.id}>
                <a className="lab-row" href={`#/labs/${lab.id}`}>
                  <span className="lab-row-title">{lab.title}</span>
                  <span className="lab-row-desc">{lab.blurb}</span>
                  <span className="lab-row-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
