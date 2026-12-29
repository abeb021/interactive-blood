import { useMemo } from 'react';
import type { Chapter, LabEntry, Level } from '../data/types';

export function LabsPage({
  labs,
  levels,
}: {
  labs: Record<string, LabEntry>;
  levels: Level[];
}) {
  const labList = useMemo(() => Object.values(labs), [labs]);
  return (
    <div className="page">
      <header className="page-head">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="#/">All lessons</a>
          </nav>
          <h1>Labs</h1>
          <p className="page-lede">Short exercises for the rules the compiler enforces.</p>
        </div>
      </header>
      <div className="container">
        <ul className="lab-list">
          {labList.map((lab) => {
            const level = levels.find((item) => item.id === lab.level);
            return (
              <li key={lab.id}>
                <a className="lab-row" href={`#/labs/${lab.id}`}>
                  <span className="lab-row-title">{lab.title}</span>
                  <span className="lab-row-desc">
                    {level ? `Level ${level.order}. ` : ''}
                    {lab.blurb}
                  </span>
                  <span className="lab-row-arrow" aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function LabPage({
  lab,
  labs,
  levels,
  lessons,
}: {
  lab: LabEntry;
  labs: Record<string, LabEntry>;
  levels: Level[];
  lessons: Chapter[];
}) {
  const labList = useMemo(() => Object.values(labs), [labs]);
  const index = labList.findIndex((item) => item.id === lab.id);
  const prev = index > 0 ? labList[index - 1] : null;
  const next = index >= 0 && index < labList.length - 1 ? labList[index + 1] : null;
  const level = levels.find((item) => item.id === lab.level);
  const related = lessons.filter((lesson) => lesson.labId === lab.id);
  const Component = lab.component;
  return (
    <div className="page">
      <header className="page-head">
        <div className="container">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href="#/">All lessons</a>
            <span aria-hidden="true">/</span>
            <a href="#/labs">Labs</a>
          </nav>
          <h1>{lab.title}</h1>
          <p className="page-lede">{lab.blurb}</p>
          <p className="lab-meta">
            {level ? `Level ${level.order}. ` : ''}
            {related.length > 0 && (
              <>
                Used in{' '}
                {related.map((lesson, i) => (
                  <span key={lesson.id}>
                    {i > 0 && ' and '}
                    <a href={`#/lesson/${lesson.id}`}>{lesson.title}</a>
                  </span>
                ))}
                .
              </>
            )}
          </p>
        </div>
      </header>

      <section className="lab-stage container" aria-label={lab.title}>
        <Component />
      </section>

      <nav className="lesson-nav" aria-label="Lab navigation">
        <div className="container lesson-nav-inner">
          {prev ? (
            <a className="lesson-nav-link" href={`#/labs/${prev.id}`}>
              <span className="nav-label">Previous lab</span>
              <span>{prev.title}</span>
            </a>
          ) : (
            <a className="lesson-nav-link" href="#/labs">
              <span className="nav-label">Back</span>
              <span>All labs</span>
            </a>
          )}
          {next ? (
            <a className="lesson-nav-link lesson-nav-next" href={`#/labs/${next.id}`}>
              <span className="nav-label">Next lab</span>
              <span>{next.title}</span>
            </a>
          ) : (
            <a className="lesson-nav-link lesson-nav-next" href="#/">
              <span className="nav-label">Next</span>
              <span>All lessons</span>
            </a>
          )}
        </div>
      </nav>
    </div>
  );
}
