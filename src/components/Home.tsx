import { useMemo } from 'react';
import { BOOK } from '../book';
import WaveField from './WaveField';
import type { Chapter, LabEntry, Level } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';

function filterHash(level: string, topic: string): string {
  const params = new URLSearchParams();
  if (level !== 'all') params.set('level', level);
  if (topic !== 'all') params.set('topic', topic);
  const query = params.toString();
  return query ? `#/?${query}` : '#/';
}

export function Home({
  chapters,
  levels,
  labs,
  progress,
  accent,
  search,
  onReset,
}: {
  chapters: Chapter[];
  levels: Level[];
  labs: Record<string, LabEntry>;
  progress: ProgressState;
  accent: string;
  search: string;
  onReset: () => void;
}) {
  const ordered = useMemo(() => [...chapters].sort((a, b) => a.order - b.order), [chapters]);
  const labList = useMemo(() => Object.values(labs), [labs]);
  const concepts = useMemo(() => {
    const seen: string[] = [];
    ordered.forEach((chapter) => {
      if (!seen.includes(chapter.concept)) seen.push(chapter.concept);
    });
    return seen;
  }, [ordered]);

  const params = new URLSearchParams(search);
  const rawLevel = params.get('level') ?? 'all';
  const rawTopic = params.get('topic') ?? 'all';
  const levelFilter = levels.some((level) => level.id === rawLevel) ? rawLevel : 'all';
  const topicFilter = concepts.includes(rawTopic) ? rawTopic : 'all';

  const completedCount = ordered.filter((chapter) => progress.completed[chapter.id]).length;
  const totalSections = ordered.reduce((sum, chapter) => sum + chapter.sections.length, 0);
  const hasProgress = Boolean(
    progress.lastPosition ||
      completedCount > 0 ||
      Object.values(progress.positions).length > 0 ||
      Object.values(progress.seen).some((entry) => Object.keys(entry ?? {}).length > 0),
  );
  const storedTarget = progress.lastPosition
    ? ordered.find((chapter) => chapter.id === progress.lastPosition?.chapterId)
    : undefined;
  const nextIncomplete =
    ordered.find((chapter) => !progress.completed[chapter.id]) ?? ordered[0] ?? null;
  const continueChapter = storedTarget ?? nextIncomplete;
  const continueSection = storedTarget
    ? storedTarget.sections.find((section) => section.id === progress.lastPosition?.sectionId)
    : undefined;
  const continueHref = continueChapter
    ? storedTarget && continueSection
      ? `#/lesson/${storedTarget.id}?section=${encodeURIComponent(continueSection.id)}&t=${Math.max(
          0,
          Math.floor(progress.lastPosition?.time ?? 0),
        )}`
      : `#/lesson/${continueChapter.id}`
    : '#/';

  const filtered = ordered.filter(
    (chapter) =>
      (levelFilter === 'all' || chapter.level === levelFilter) &&
      (topicFilter === 'all' || chapter.concept === topicFilter),
  );

  return (
    <div className="home">
      <section className="hero">
        <WaveField accent={accent} />
        <div className="hero-wave-shade" aria-hidden="true" />
        <div className="container">
          <h1 className="hero-title">Blood</h1>
          <p className="hero-sub">A guided study book for Go developers.</p>
          <p className="hero-lede">{BOOK.heroLede}</p>
          <div className="hero-actions">
            {continueChapter ? (
              <a className="btn btn-primary" href={continueHref}>
                {hasProgress ? 'Continue' : 'Start chapter 1'}
              </a>
            ) : (
              <a className="btn btn-primary" href="#/playground">
                Open playground
              </a>
            )}
            {continueChapter && (
              <a className="btn btn-ghost" href="#/playground">
                Open playground
              </a>
            )}
            <a className="btn btn-ghost" href="#/labs">
              Open labs
            </a>
          </div>
          <p className="hero-note">
            No audio: each chapter is a reading-paced transcript with synchronized code and step-driven
            demos. Play, pause, scrub or step by keyboard; progress and Continue stay in this browser.
          </p>
        </div>
      </section>

      <section className="section" id="curriculum">
        <div className="container">
          <header className="section-head">
            <h2>Chapters</h2>
            <p className="section-note">
              {completedCount} of {ordered.length} chapters complete · {totalSections} sections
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
              const items = filtered.filter((chapter) => chapter.level === level.id);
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
                    {items.map((chapter) => {
                      const done = Boolean(progress.completed[chapter.id]);
                      const seen = Object.keys(progress.seen[chapter.id] ?? {}).length;
                      const percent = done
                        ? 100
                        : Math.round((Math.min(seen, chapter.sections.length) / chapter.sections.length) * 100);
                      return (
                        <li key={chapter.id}>
                          <a className="lesson-row chapter-row" href={`#/lesson/${chapter.id}`}>
                            <span className="lesson-row-main">
                              <span className="lesson-row-title">{chapter.title}</span>
                              <span className="lesson-row-sub">
                                {chapter.concept} · {chapter.minutes} min · {seen} of{' '}
                                {chapter.sections.length} sections
                              </span>
                            </span>
                            <span className="lesson-row-side">
                              <span className={`lesson-row-meta${done ? ' is-done' : ''}`}>
                                {done ? 'Completed' : `${percent}%`}
                              </span>
                              <span
                                className="chapter-progress-track"
                                role="progressbar"
                                aria-label={`${chapter.title} progress`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={percent}
                              >
                                <span style={{ width: `${percent}%` }} />
                              </span>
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
                <p>No chapters match these filters.</p>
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

          {hasProgress && (
            <div className="progress-reset">
              <button type="button" className="btn btn-quiet" onClick={onReset}>
                Reset progress
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="section" id="labs">
        <div className="container">
          <header className="section-head">
            <h2>Labs</h2>
            <p className="section-note">Embedded in chapters and also open here as full pages.</p>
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
