import { BOOK } from '../book';
import { SoundToggle } from './SoundToggle';

export function Topbar() {
  return (
    <header className="site-nav">
      <a className="site-brand" href="#/" aria-label="Blood study book home">
        Blood
      </a>
      <nav className="site-nav-links" aria-label="Primary">
        <a href="#/">Chapters</a>
        <a href="#/labs">Labs</a>
        <a href="#/playground">Playground</a>
        <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        <SoundToggle />
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>
        By {BOOK.author}. Unofficial guide to Blood {BOOK.bloodVersion}.
      </span>
      <nav aria-label="Sources">
        <a href="https://blood-lang-book.netlify.app/" target="_blank" rel="noopener noreferrer">
          Blood Book
        </a>
        <a href="https://github.com/anomalyco/blood" target="_blank" rel="noopener noreferrer">
          Blood repo
        </a>
        <a href={BOOK.repoUrl} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        <SoundToggle />
      </nav>
    </footer>
  );
}
