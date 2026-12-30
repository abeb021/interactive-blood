import { useMemo } from 'react';
import type { Chapter, Level } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';
import { ChapterProgressRing } from './ChapterProgressRing';
import WaveField from './WaveField';
import { HeroBadge } from './HeroBadge';

export function Home({
  chapters,
  levels,
  progress,
  onReset,
}: {
  chapters: Chapter[];
  levels: Level[];
  progress: ProgressState;
  onReset: () => void;
}) {
  const ordered = useMemo(() => [...chapters].sort((a, b) => a.order - b.order), [chapters]);
  const orderedLevels = useMemo(() => [...levels].sort((a, b) => a.order - b.order), [levels]);

  const completedCount = ordered.filter((chapter) => progress.completed[chapter.id]).length;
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
    ordered.find((chapter) => !progress.completed[chapter.id]) ?? null;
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
    : null;
  const continueLabel = hasProgress ? 'Continue' : 'Get started';

  return (
    <div className="home-page">
      <section className="home-hero" aria-label="Blood study book">
        <WaveField accent="#dc1f3a" />
        <div className="hero-wave-shade" aria-hidden="true" />
        <div className="home-hero-badge">
          <HeroBadge />
        </div>
      </section>

      <div className="welcome-banner">
        <p>Learn Blood by reading a little and watching the code change.</p>
        <p>Scroll the text to read; the code follows. Free, open source, saved in your browser.</p>
      </div>

      <div className="chapter-list-head">
        <h1>Chapters</h1>
        {continueHref ? (
          <a className="continue-link" href={continueHref}>
            <span>{continueLabel}</span>
            <span aria-hidden="true">→</span>
          </a>
        ) : (
          <span className="continue-link is-done">
            <span>All caught up</span>
            <span aria-hidden="true">✓</span>
          </span>
        )}
      </div>

      <div className="chapter-list">
        {orderedLevels.map((level) => {
          const items = ordered.filter((chapter) => chapter.level === level.id);
          if (!items.length) return null;
          return (
            <section className="level-group" key={level.id} aria-label={level.name}>
              <h2 className="level-heading">{level.name}</h2>
              {items.map((chapter) => {
                const seen = Object.keys(progress.seen[chapter.id] ?? {}).length;
                const total = chapter.sections.length;
                const done = Boolean(progress.completed[chapter.id]);
                return (
                  <a
                    key={chapter.id}
                    className="lesson-row chapter-row"
                    href={`#/lesson/${chapter.id}`}
                    aria-label={`${chapter.title}. ${chapter.subtitle} ${seen} of ${total} sections.`}
                  >
                    <span className="chapter-row-main">
                      <span className="lesson-row-title">{chapter.title}</span>
                      <span className="chapter-row-desc">{chapter.subtitle}</span>
                    </span>
                    <span className="chapter-row-progress">
                      <span className="chapter-row-count">
                        {done ? 'Done' : `${seen}/${total}`}
                      </span>
                      <ChapterProgressRing completed={done ? total : seen} total={total} size={16} />
                    </span>
                  </a>
                );
              })}
            </section>
          );
        })}
      </div>

      {hasProgress && (
        <div className="home-reset">
          <button type="button" className="reset-link" onClick={onReset}>
            Reset progress
          </button>
        </div>
      )}
    </div>
  );
}
