import { Suspense, lazy, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { BOOK } from './book';
import { ContentsSheet } from './components/ContentsSheet';
import { Home } from './components/Home';
import { LabPage, LabsPage } from './components/Labs';
import { Topbar } from './components/Topbar';
import { CHAPTERS, LEVELS } from './data';
import { LABS } from './labs/registry';
import { useAccent } from './hooks/useAccent';
import { routeKey, useHashRoute } from './hooks/useHashRoute';
import { useProgress } from './hooks/useProgress';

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
            All chapters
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
  const [accent, setAccent] = useAccent();
  const progress = useProgress();
  const [contentsOpen, setContentsOpen] = useState(false);
  const key = routeKey(route);

  useEffect(() => {
    document.title = `${BOOK.title} — ${BOOK.tagline}`;
  }, []);

  useEffect(() => {
    setContentsOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [key]);

  let page: ReactNode;
  if (route.name === 'home') {
    page = (
      <Home
        chapters={orderedChapters}
        levels={LEVELS}
        labs={LABS}
        progress={progress.state}
        accent={accent}
        search={route.search}
        onReset={progress.reset}
      />
    );
  } else if (route.name === 'lesson') {
    const chapter = orderedChapters.find((item) => item.id === route.id);
    page = chapter ? (
      <ChapterPlayer
        key={chapter.id}
        chapter={chapter}
        chapters={orderedChapters}
        levels={LEVELS}
        labs={LABS}
        progress={progress.state}
        initialSearch={route.search}
        onComplete={progress.markComplete}
        onQuiz={progress.recordQuiz}
        onSetPosition={progress.setPosition}
        onSeen={progress.markSeen}
      />
    ) : (
      <NotFound message="There is no chapter at this address." />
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

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Topbar
        contentsOpen={contentsOpen}
        onToggleContents={() => setContentsOpen((open) => !open)}
      />
      <ContentsSheet
        open={contentsOpen}
        onClose={() => setContentsOpen(false)}
        lessons={orderedChapters}
        levels={LEVELS}
        labs={LABS}
        route={route}
        completed={progress.state.completed}
        accent={accent}
        onAccent={setAccent}
      />
      <main id="main">
        <Suspense
          fallback={
            <div className="container page-loading" role="status">
              Loading…
            </div>
          }
        >
          {page}
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            By {BOOK.author}. Unofficial guide to Blood {BOOK.bloodVersion}.
          </p>
          <nav aria-label="Sources">
            <a href="https://blood-lang-book.netlify.app/" target="_blank" rel="noopener noreferrer">
              Blood Book
            </a>
            <a href="https://github.com/anomalyco/blood" target="_blank" rel="noopener noreferrer">
              Blood repository
            </a>
            <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
