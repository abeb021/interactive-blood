import { BOOK } from '../book';

export function Topbar({
  contentsOpen,
  onToggleContents,
}: {
  contentsOpen: boolean;
  onToggleContents: () => void;
}) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#/" aria-label="Blood study book, cover">
          Blood <span>study book</span>
        </a>
        <nav className="topnav" aria-label="Primary">
          <a href="#/playground">Playground</a>
          <a className="hide-sm" href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <button
            type="button"
            className="contents-trigger"
            onClick={onToggleContents}
            aria-expanded={contentsOpen}
            aria-controls="contents-sheet"
          >
            Contents
          </button>
        </nav>
      </div>
    </header>
  );
}
