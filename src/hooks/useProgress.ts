import { useCallback, useEffect, useState } from 'react';
import { BOOK } from '../book';

export interface ChapterPosition {
  sectionId: string;
  time: number;
}

export interface ProgressState {
  completed: Record<string, true>;
  quiz: Record<string, number>;
  /** Last chapter id (kept for compatibility with earlier bookmarks). */
  last?: string;
  /** Furthest position reached in each chapter. */
  positions: Record<string, ChapterPosition>;
  /** Sections that have been read or reached. */
  seen: Record<string, Record<string, true>>;
  /** Where Continue should resume. */
  lastPosition?: { chapterId: string } & ChapterPosition;
}

const EMPTY: ProgressState = {
  completed: {},
  quiz: {},
  positions: {},
  seen: {},
};

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(BOOK.progressKey);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    if (!parsed || typeof parsed !== 'object') return EMPTY;
    const positions =
      parsed.positions && typeof parsed.positions === 'object'
        ? (parsed.positions as Record<string, ChapterPosition>)
        : {};
    const seen =
      parsed.seen && typeof parsed.seen === 'object'
        ? (parsed.seen as Record<string, Record<string, true>>)
        : {};
    const lastPosition =
      parsed.lastPosition &&
      typeof parsed.lastPosition === 'object' &&
      typeof parsed.lastPosition.chapterId === 'string' &&
      typeof parsed.lastPosition.sectionId === 'string'
        ? {
            chapterId: parsed.lastPosition.chapterId,
            sectionId: parsed.lastPosition.sectionId,
            time: Number(parsed.lastPosition.time) || 0,
          }
        : undefined;
    return {
      completed:
        parsed.completed && typeof parsed.completed === 'object'
          ? (parsed.completed as Record<string, true>)
          : {},
      quiz:
        parsed.quiz && typeof parsed.quiz === 'object'
          ? (parsed.quiz as Record<string, number>)
          : {},
      ...(typeof parsed.last === 'string' ? { last: parsed.last } : {}),
      positions,
      seen,
      ...(lastPosition ? { lastPosition } : {}),
    };
  } catch {
    return EMPTY;
  }
}

export function useProgress() {
  const [state, setState] = useState<ProgressState>(() => load());

  useEffect(() => {
    try {
      localStorage.setItem(BOOK.progressKey, JSON.stringify(state));
    } catch {
      // storage unavailable — progress remains in memory for this session
    }
  }, [state]);

  const markComplete = useCallback((id: string) => {
    setState((prev) =>
      prev.completed[id] ? prev : { ...prev, completed: { ...prev.completed, [id]: true } },
    );
  }, []);

  const recordQuiz = useCallback((id: string, choice: number) => {
    setState((prev) =>
      prev.quiz[id] === choice ? prev : { ...prev, quiz: { ...prev.quiz, [id]: choice } },
    );
  }, []);

  const setLast = useCallback((id: string) => {
    setState((prev) => (prev.last === id ? prev : { ...prev, last: id }));
  }, []);

  const setPosition = useCallback((chapterId: string, sectionId: string, time: number) => {
    setState((prev) => {
      const rounded = Math.max(0, Math.round(time * 10) / 10);
      const previous = prev.positions[chapterId];
      const last = prev.lastPosition;
      if (
        previous &&
        previous.sectionId === sectionId &&
        Math.abs(previous.time - rounded) < 0.05 &&
        last &&
        last.chapterId === chapterId &&
        last.sectionId === sectionId &&
        Math.abs(last.time - rounded) < 0.05 &&
        prev.last === chapterId
      ) {
        return prev;
      }
      return {
        ...prev,
        last: chapterId,
        positions: { ...prev.positions, [chapterId]: { sectionId, time: rounded } },
        lastPosition: { chapterId, sectionId, time: rounded },
      };
    });
  }, []);

  const markSeen = useCallback((chapterId: string, sectionId: string) => {
    setState((prev) => {
      if (prev.seen[chapterId]?.[sectionId]) return prev;
      return {
        ...prev,
        seen: {
          ...prev.seen,
          [chapterId]: { ...(prev.seen[chapterId] ?? {}), [sectionId]: true },
        },
      };
    });
  }, []);

  const reset = useCallback(() => setState(EMPTY), []);

  return { state, markComplete, recordQuiz, setLast, setPosition, markSeen, reset };
}
