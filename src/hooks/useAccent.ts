import { useEffect, useState } from 'react';
import { BOOK } from '../book';

export const ACCENT_OPTIONS = [
  { value: '#dc1f3a', name: 'Blood red' },
  { value: '#FFD166', name: 'Amber' },
  { value: '#58D68D', name: 'Green' },
  { value: '#5AA9FF', name: 'Blue' },
] as const;

export const ACCENTS = ACCENT_OPTIONS.map((option) => option.value);

export function useAccent() {
  const [accent, setAccent] = useState<string>(() => {
    try {
      const stored = localStorage.getItem(BOOK.accentKey);
      if (stored && (ACCENTS as readonly string[]).includes(stored)) return stored;
    } catch {
      // storage unavailable
    }
    return BOOK.defaultAccent;
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--link', accent);
    try {
      localStorage.setItem(BOOK.accentKey, accent);
    } catch {
      // storage unavailable
    }
  }, [accent]);

  return [accent, setAccent] as const;
}
