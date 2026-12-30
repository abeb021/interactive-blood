import { Suspense, lazy, useEffect } from 'react';
import type { ReactNode } from 'react';
import { BOOK } from './book';
import { Home } from './components/Home';
import { LabPage, LabsPage } from './components/Labs';
import { SiteFooter, Topbar } from './components/Topbar';
import { CHAPTERS, LEVELS } from './data';
import { LABS } from './labs/registry';
import { routeKey, useHashRoute } from './hooks/useHashRoute';
import { useProgress } from './hooks/useProgress';
import { sound } from './lib/sound';

const ChapterPlayer = lazy(() =>
  import('./components/ChapterPlayer').then((module) => ({ default: module.ChapterPlayer })),
);

const PlaygroundPage = lazy(() =>
  import('./components/Playground').then((module) => ({ default: module.PlaygroundPage })),
);

const orderedChapters = [...CHAPTERS].sort((a, b) => a.order - b.order);

function NotFound({ message }: { message: string }) {
  return (
    <section className="page-message">
      <div className="container">
        <h1>{BOOK.notFoundTitle}</h1>
        <p>{message}</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#/">
            Chapters
          </a>
          <a className="btn btn-ghost" href="#/playground">
            Playground
          </a>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  const route = useHashRoute();
  const progress = useProgress();
  const key = routeKey(route);

  useEffect(() => {
    document.title = `${BOOK.title} — ${BOOK.tagline}`;
  }, []);

  useEffect(() => sound.attach(), []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [key]);

  let page: ReactNode;
  if (route.name === 'home') {
    page = (
      <Home
        chapters={orderedChapters}
        levels={LEVELS}
        progress={progress.state}
        onReset={progress.reset}
      />
    );
  } else if (route.name === 'lesson') {
    const chapter = orderedChapters.find((item) => item.id === route.id);
    page = chapter ? (
      <ChapterPlayer
        key={`${chapter.id}:${route.search}`}
        chapter={chapter}
        chapters={orderedChapters}
        labs={LABS}
        progress={progress.state}
        initialSearch={route.search}
        onComplete={progress.markComplete}
        onQuiz={progress.recordQuiz}
        onSetPosition={progress.setPosition}
        onSeen={progress.markSeen}
      />
    ) : (
      <div className="site-section">
        <NotFound message="There is no chapter at this address." />
      </div>
    );
  } else if (route.name === 'labs') {
    page = <LabsPage labs={LABS} levels={LEVELS} />;
  } else if (route.name === 'lab') {
    const lab = LABS[route.id];
    page = lab ? (
      <LabPage lab={lab} labs={LABS} levels={LEVELS} lessons={orderedChapters} />
    ) : (
      <NotFound message="There is no lab at this address." />
    );
  } else if (route.name === 'playground') {
    page = <PlaygroundPage />;
  } else {
    page = <NotFound message="That page does not exist." />;
  }

  if (route.name === 'lesson') {
    return (
      <>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <main id="main" className="chapter-main">
          <Suspense fallback={<div className="page-loading">Loading…</div>}>{page}</Suspense>
        </main>
      </>
    );
  }

  const wide = route.name === 'labs' || route.name === 'lab' || route.name === 'playground';
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className={`site-shell${wide ? ' is-wide' : ''}`}>
        <Topbar />
        <main id="main" className="site-main">
          <Suspense fallback={<div className="page-loading">Loading…</div>}>{page}</Suspense>
        </main>
        <SiteFooter />
      </div>
    </>
  );
}
