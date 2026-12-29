import { BOOK } from '../book';

/** Store code for the Playground and navigate to its route. */
export function openInPlayground(code: string): void {
  try {
    sessionStorage.setItem(BOOK.playgroundKey, code);
  } catch {
    // storage unavailable — the playground will open with its default preset
  }
  if (window.location.hash === '#/playground') {
    window.dispatchEvent(new CustomEvent('blood:playground-code', { detail: code }));
  } else {
    window.location.hash = '#/playground';
  }
}

export function consumePlaygroundCode(): string | null {
  try {
    const code = sessionStorage.getItem(BOOK.playgroundKey);
    if (code !== null) sessionStorage.removeItem(BOOK.playgroundKey);
    return code;
  } catch {
    return null;
  }
}
