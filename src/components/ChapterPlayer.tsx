import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Chapter, LabEntry, Section } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { detectBloodMode, runBlood } from '../lib/bloodRuntime';
import type { BloodRunResult } from '../lib/bloodRuntime';
import { openInPlayground } from '../lib/playground';
import {
  activeStepAt,
  buildTimeline,
  formatTime,
  nextStepTime,
  previousStepTime,
} from '../lib/timeline';
import type { Timeline } from '../lib/timeline';
import { AnimatedCode } from './AnimatedCode';
import { BloodOutput } from './BloodOutput';
import { SoundToggle } from './SoundToggle';
import { Celebration } from './Celebration';
import { CheckpointPanel } from './CheckpointPanel';
import { useCopy } from './CodeBlock';
import { sound } from '../lib/sound';
import { CodeText } from './CodeText';
import { RichText } from './RichText';
import { SectionDots } from './SectionDots';
import { TranscriptSection } from './Transcript';
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconHome,
  IconKeyboard,
  IconPause,
  IconPlay,
  IconRestart,
} from './icons';

function resolveInitialPosition(
  chapter: Chapter,
  timelines: Timeline[],
  progress: ProgressState,
  search: string,
): { index: number; time: number } {
  const params = new URLSearchParams(search);
  const requestedSection = params.get('section');
  const requestedTime = Number(params.get('t'));
  const stored = progress.positions[chapter.id];
  const sectionId = requestedSection || stored?.sectionId;
  let index = sectionId ? chapter.sections.findIndex((section) => section.id === sectionId) : -1;
  if (index < 0) index = 0;
  let time = 0;
  if (requestedSection && requestedSection === chapter.sections[index]?.id && Number.isFinite(requestedTime)) {
    time = requestedTime;
  } else if (stored && stored.sectionId === chapter.sections[index]?.id) {
    time = stored.time;
  }
  const duration = timelines[index]?.duration ?? 0;
  if (time >= duration - 0.1) time = 0;
  return { index, time: Math.max(0, time) };
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  if (target.closest('.lab, .playground, .quiz, .embedded-lab, a')) return true;
  return false;
}

export function ChapterPlayer({
  chapter,
  chapters,
  labs,
  progress,
  initialSearch = '',
  onComplete,
  onQuiz,
  onSetPosition,
  onSeen,
}: {
  chapter: Chapter;
  chapters: Chapter[];
  labs: Record<string, LabEntry>;
  progress: ProgressState;
  initialSearch?: string;
  onComplete: (id: string) => void;
  onQuiz: (id: string, choice: number) => void;
  onSetPosition: (chapterId: string, sectionId: string, time: number) => void;
  onSeen: (chapterId: string, sectionId: string) => void;
}) {
  const timelines = useMemo(
    () =>
      chapter.sections.map((section) =>
        buildTimeline(section.transcript, section.code?.flow ?? []),
      ),
    [chapter],
  );
  const [initial] = useState(() =>
    resolveInitialPosition(chapter, timelines, progress, initialSearch),
  );
  const [activeIndex, setActiveIndex] = useState(initial.index);
  const [time, setTime] = useState(initial.time);
  const [playing, setPlaying] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [showGo, setShowGo] = useState(false);
  const [flash, setFlash] = useState<{ id: string; key: number } | null>(null);
  const [confettiKey, setConfettiKey] = useState<number | null>(null);
  const [runPhase, setRunPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [runResult, setRunResult] = useState<BloodRunResult | null>(null);
  const reducedMotion = useReducedMotion();
  const { copied, copy } = useCopy();

  const activeIndexRef = useRef(activeIndex);
  const timeRef = useRef(time);
  const playingRef = useRef(playing);
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const proseScrollRef = useRef<HTMLDivElement>(null);
  const lastScrolledIndex = useRef(initial.index > 0 ? -1 : initial.index);
  const autoScrollUntil = useRef(0);
  const skipAutoScroll = useRef(false);
  const scrollRaf = useRef<number | null>(null);
  const completedSectionsRef = useRef(new Set<string>());
  activeIndexRef.current = activeIndex;
  playingRef.current = playing;

  const sections = chapter.sections;
  const activeSection = sections[activeIndex] ?? sections[0];
  const timeline = timelines[activeIndex] ?? timelines[0];
  const stepTimes = timeline?.stepTimes ?? [];
  const activeStep = activeStepAt(time, stepTimes);
  const flowLength = activeSection?.code?.flow.length ?? 0;
  const chapterIndex = chapters.findIndex((item) => item.id === chapter.id);
  const previousChapter = chapterIndex > 0 ? chapters[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex >= 0 && chapterIndex < chapters.length - 1 ? chapters[chapterIndex + 1] : null;
  const lab = activeSection?.kind === 'lab' && activeSection.labId ? labs[activeSection.labId] : undefined;
  const LabComponent = lab?.component;
  const seenCount = Object.keys(progress.seen[chapter.id] ?? {}).length;
  const completed = Boolean(progress.completed[chapter.id]);
  const recordedChoice = progress.quiz[chapter.id];

  const commitPosition = useCallback(() => {
    const index = activeIndexRef.current;
    const section = chapter.sections[index];
    if (section) onSetPosition(chapter.id, section.id, timeRef.current);
  }, [chapter, onSetPosition]);

  const seekTo = useCallback(
    (rawTime: number, commit = true) => {
      const duration = timelines[activeIndexRef.current]?.duration ?? 0;
      const next = Math.max(0, Math.min(duration, rawTime));
      timeRef.current = next;
      setTime(next);
      if (commit) commitPosition();
    },
    [timelines, commitPosition],
  );

  const jumpToSection = useCallback(
    (rawIndex: number, rawTime = 0) => {
      const nextIndex = Math.max(0, Math.min(chapter.sections.length - 1, rawIndex));
      const duration = timelines[nextIndex]?.duration ?? 0;
      const nextTime = Math.max(0, Math.min(duration, rawTime));
      activeIndexRef.current = nextIndex;
      timeRef.current = nextTime;
      setActiveIndex(nextIndex);
      setTime(nextTime);
      setOutlineOpen(false);
      setKeysOpen(false);
      onSetPosition(chapter.id, chapter.sections[nextIndex].id, nextTime);
    },
    [chapter, timelines, onSetPosition],
  );

  useEffect(() => {
    const section = sections[activeIndex];
    if (!section) return;
    onSeen(chapter.id, section.id);
    onSetPosition(chapter.id, section.id, timeRef.current);
    const nextHash = `#/lesson/${chapter.id}?section=${encodeURIComponent(section.id)}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, [activeIndex, chapter.id, sections, onSeen, onSetPosition]);

  useEffect(() => {
    setShowGo(false);
    setRunPhase('idle');
    setRunResult(null);
  }, [activeSection?.id]);

  useEffect(() => {
    if (skipAutoScroll.current) {
      skipAutoScroll.current = false;
      lastScrolledIndex.current = activeIndex;
      return;
    }
    if (lastScrolledIndex.current === activeIndex) return;
    lastScrolledIndex.current = activeIndex;
    const section = sections[activeIndex];
    const container = proseScrollRef.current;
    const element = section ? sectionRefs.current.get(section.id) : undefined;
    if (!container || !element) return;
    const top =
      container.scrollTop + element.getBoundingClientRect().top - container.getBoundingClientRect().top - 8;
    autoScrollUntil.current = performance.now() + (reducedMotion ? 120 : 700);
    container.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [activeIndex, sections, reducedMotion]);

  // Scrolling the transcript is reading: it drives the active block, word highlight and code steps.
  useEffect(() => {
    const container = proseScrollRef.current;
    if (!container) return;
    const stopPlayback = () => {
      autoScrollUntil.current = 0;
      setPlaying(false);
    };
    const onScroll = () => {
      if (performance.now() < autoScrollUntil.current) return;
      if (scrollRaf.current !== null) return;
      scrollRaf.current = window.requestAnimationFrame(() => {
        scrollRaf.current = null;
        if (performance.now() < autoScrollUntil.current) return;
        const containerRect = container.getBoundingClientRect();
        const readingLine = Math.min(72, container.clientHeight * 0.18);
        let index = 0;
        let top = 0;
        let height = 1;
        sections.forEach((sec, i) => {
          const element = sectionRefs.current.get(sec.id);
          if (!element) return;
          const rect = element.getBoundingClientRect();
          const elTop = container.scrollTop + rect.top - containerRect.top;
          if (elTop <= container.scrollTop + readingLine + 1) {
            index = i;
            top = elTop;
            height = Math.max(1, rect.height);
          }
        });
        const duration = timelines[index]?.duration ?? 0;
        const progress = Math.max(
          0,
          Math.min(1, (container.scrollTop - top) / Math.max(1, height - readingLine)),
        );
        const nextTime = Math.max(0, Math.min(duration, progress * duration));
        if (index !== activeIndexRef.current) {
          skipAutoScroll.current = true;
          activeIndexRef.current = index;
          timeRef.current = nextTime;
          setActiveIndex(index);
          setTime(nextTime);
        } else if (Math.abs(nextTime - timeRef.current) > 0.01) {
          timeRef.current = nextTime;
          setTime(nextTime);
        }
      });
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    container.addEventListener('wheel', stopPlayback, { passive: true });
    container.addEventListener('touchstart', stopPlayback, { passive: true });
    container.addEventListener('pointerdown', stopPlayback, { passive: true });
    return () => {
      container.removeEventListener('scroll', onScroll);
      container.removeEventListener('wheel', stopPlayback);
      container.removeEventListener('touchstart', stopPlayback);
      container.removeEventListener('pointerdown', stopPlayback);
      if (scrollRaf.current !== null) window.cancelAnimationFrame(scrollRaf.current);
    };
  }, [chapter.id, sections, timelines]);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = Math.min(0.12, (now - last) / 1000);
      last = now;
      setTime((previous) => {
        const duration = timelines[activeIndexRef.current]?.duration ?? 1;
        const next = Math.min(duration, previous + delta);
        timeRef.current = next;
        return next;
      });
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [playing, reducedMotion, timelines]);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const duration = timelines[activeIndex]?.duration ?? 0;
    if (time < duration - 0.001) return;
    if (activeIndex < sections.length - 1) {
      jumpToSection(activeIndex + 1, 0);
    } else {
      playingRef.current = false;
      setPlaying(false);
      commitPosition();
    }
  }, [time, playing, reducedMotion, activeIndex, timelines, sections.length, jumpToSection, commitPosition]);

  // Effect-style synth cues: navigation tick on block change, pentatonic step note on animation change.
  const soundSectionRef = useRef<string | undefined>(activeSection?.id);
  const soundStepRef = useRef(activeStep);
  useEffect(() => {
    if (soundSectionRef.current !== activeSection?.id) {
      soundSectionRef.current = activeSection?.id;
      soundStepRef.current = activeStep;
      sound.play('nav');
      return;
    }
    if (soundStepRef.current !== activeStep) {
      soundStepRef.current = activeStep;
      sound.play('step');
    }
  }, [activeStep, activeSection?.id]);

  // Section completion: small ring at the section dot, plus a checkpoint confetti burst.
  useEffect(() => {
    const duration = timeline?.duration ?? 0;
    const section = sections[activeIndex];
    if (!section || duration <= 0 || time < duration - 0.03) return;
    if (completedSectionsRef.current.has(section.id)) return;
    completedSectionsRef.current.add(section.id);
    sound.play('complete');
    if (reducedMotion) return;
    setFlash((previous) => ({
      id: section.id,
      key: (previous?.key ?? 0) + 1,
    }));
  }, [time, activeIndex, sections, timeline, reducedMotion]);

  useEffect(() => {
    if (confettiKey === null) return;
    const timeout = window.setTimeout(() => setConfettiKey(null), 1750);
    return () => window.clearTimeout(timeout);
  }, [confettiKey]);

  const persistRef = useRef(commitPosition);
  persistRef.current = commitPosition;
  useEffect(() => {
    const save = () => persistRef.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') save();
    };
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', save);
      document.removeEventListener('visibilitychange', onVisibility);
      save();
    };
  }, []);

  const togglePlay = useCallback(() => {
    if (reducedMotion) return;
    if (playingRef.current) {
      playingRef.current = false;
      setPlaying(false);
      commitPosition();
      return;
    }
    const index = activeIndexRef.current;
    const duration = timelines[index]?.duration ?? 0;
    if (timeRef.current >= duration - 0.05) {
      if (index < chapter.sections.length - 1) {
        const next = index + 1;
        activeIndexRef.current = next;
        timeRef.current = 0;
        setActiveIndex(next);
        setTime(0);
      } else {
        timeRef.current = 0;
        setTime(0);
      }
    }
    playingRef.current = true;
    setPlaying(true);
  }, [reducedMotion, timelines, chapter.sections.length, commitPosition]);

  const restart = useCallback(() => {
    seekTo(0, true);
  }, [seekTo]);

  const stepForward = useCallback(() => {
    const next = nextStepTime(timeRef.current, stepTimes);
    seekTo(next ?? (timelines[activeIndexRef.current]?.duration ?? 0), true);
  }, [stepTimes, seekTo, timelines]);

  const stepBack = useCallback(() => {
    const previous = previousStepTime(timeRef.current, stepTimes);
    seekTo(previous ?? 0, true);
  }, [stepTimes, seekTo]);

  const previousSection = useCallback(() => {
    if (activeIndexRef.current > 0) jumpToSection(activeIndexRef.current - 1, 0);
  }, [jumpToSection]);

  const nextSection = useCallback(() => {
    if (activeIndexRef.current < chapter.sections.length - 1) {
      jumpToSection(activeIndexRef.current + 1, 0);
    }
  }, [chapter.sections.length, jumpToSection]);

  const firstSection = useCallback(() => jumpToSection(0, 0), [jumpToSection]);
  const lastSection = useCallback(
    () => jumpToSection(chapter.sections.length - 1, 0),
    [chapter.sections.length, jumpToSection],
  );

  useEffect(() => {
    let lastG = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.body.classList.contains('sheet-open')) return;
      if (event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (key === 'Escape') {
        if (outlineOpen || keysOpen) {
          event.preventDefault();
          setOutlineOpen(false);
          setKeysOpen(false);
        }
        return;
      }
      if (isInteractiveTarget(event.target)) return;
      if (event.altKey) {
        if (key === 'ArrowRight' || key === 'ArrowDown') {
          event.preventDefault();
          stepForward();
        } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
          event.preventDefault();
          stepBack();
        }
        return;
      }
      if (key === ' ') {
        event.preventDefault();
        togglePlay();
        lastG = 0;
        return;
      }
      if ((key === 'r' || key === 'R') && !event.shiftKey) {
        event.preventDefault();
        restart();
        lastG = 0;
        return;
      }
      if (key === 'ArrowRight') {
        event.preventDefault();
        stepForward();
        lastG = 0;
        return;
      }
      if (key === 'ArrowLeft') {
        event.preventDefault();
        stepBack();
        lastG = 0;
        return;
      }
      if (key === 'j' || key === 'ArrowDown') {
        event.preventDefault();
        nextSection();
        lastG = 0;
        return;
      }
      if (key === 'k' || key === 'ArrowUp') {
        event.preventDefault();
        previousSection();
        lastG = 0;
        return;
      }
      if (key === 'g' && !event.shiftKey) {
        event.preventDefault();
        const now = Date.now();
        if (now - lastG < 800) {
          lastG = 0;
          firstSection();
        } else {
          lastG = now;
        }
        return;
      }
      if (key === 'G') {
        event.preventDefault();
        lastG = 0;
        lastSection();
        return;
      }
      if (key === 'h' || key === 'H') {
        const now = Date.now();
        if (now - lastG < 800) {
          event.preventDefault();
          lastG = 0;
          window.location.hash = '#/';
        }
        return;
      }
      if (key === 'Home') {
        event.preventDefault();
        firstSection();
        return;
      }
      if (key === 'End') {
        event.preventDefault();
        lastSection();
        return;
      }
      lastG = 0;
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    outlineOpen,
    keysOpen,
    stepForward,
    stepBack,
    togglePlay,
    restart,
    nextSection,
    previousSection,
    firstSection,
    lastSection,
  ]);

  const handleWordClick = (sectionIndex: number, wordTime: number) => {
    if (sectionIndex !== activeIndexRef.current) {
      jumpToSection(sectionIndex, wordTime);
    } else {
      seekTo(wordTime, true);
    }
  };

  const runCode = async () => {
    const code = activeSection.code;
    if (!code?.runnable || code.lang !== 'blood' || runPhase === 'running') return;
    setRunPhase('running');
    setRunResult(null);
    const result = await runBlood(code.source, detectBloodMode(code.source));
    setRunResult(result);
    setRunPhase('done');
  };

  const handleCheckpointComplete = (id: string) => {
    onComplete(id);
    sound.play('success');
    if (!reducedMotion) setConfettiKey((previous) => (previous ?? 0) + 1);
  };

  const canStepBack = stepTimes.length > 0 && time > 0.05;
  const canStepForward =
    stepTimes.length > 0 && (nextStepTime(time, stepTimes) !== null || time < timeline.duration - 0.05);
  const canGoPrevious = activeIndex > 0;
  const canGoNext = activeIndex < sections.length - 1;
  const isContent = activeSection.kind === 'content';
  const code = activeSection.code;
  const compare = activeSection.compare;
  const showingGo = Boolean(compare && showGo);
  const topbarLabel = showingGo
    ? compare?.go.label ?? 'main.go'
    : activeSection.kind === 'checkpoint'
      ? 'checkpoint'
      : activeSection.kind === 'lab'
        ? 'lab'
        : code?.label ?? '';

  return (
    <div
      className="chapter-page"
      data-step={activeStep}
      data-flow={flowLength}
      data-section-kind={activeSection.kind}
    >
      {outlineOpen && (
        <>
          <button
            type="button"
            className="popover-backdrop"
            aria-label="Close outline"
            onClick={() => setOutlineOpen(false)}
          />
          <nav className="chapter-outline" id="chapter-outline" aria-label="Chapter outline">
            <div className="outline-head">
              <span>Outline</span>
              <span className="outline-count">
                {activeIndex + 1} / {sections.length}
              </span>
            </div>
            <ol className="outline-list">
              {sections.map((section, index) => {
                const seen = Boolean(progress.seen[chapter.id]?.[section.id]);
                return (
                  <li key={section.id}>
                    <button
                      type="button"
                      className={`outline-row${index === activeIndex ? ' is-current' : ''}${
                        seen ? ' is-seen' : ''
                      }`}
                      aria-current={index === activeIndex ? 'step' : undefined}
                      onClick={() => jumpToSection(index, 0)}
                    >
                      <span className="outline-dot" aria-hidden="true" />
                      <span className="outline-title">{section.title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </>
      )}

      {keysOpen && (
        <>
          <button
            type="button"
            className="popover-backdrop"
            aria-label="Close keyboard shortcuts"
            onClick={() => setKeysOpen(false)}
          />
          <aside className="keys-panel" role="dialog" aria-label="Keyboard shortcuts">
            <div className="outline-head">
              <span>Keys</span>
              <span className="outline-count">{reducedMotion ? 'reduced motion' : 'shortcuts'}</span>
            </div>
            <dl className="keys-list">
              <div>
                <dt>Space</dt>
                <dd>Play or pause</dd>
              </div>
              <div>
                <dt>← / →</dt>
                <dd>Animation step back or forward</dd>
              </div>
              <div>
                <dt>↑ / ↓</dt>
                <dd>Previous or next block</dd>
              </div>
              <div>
                <dt>j / k</dt>
                <dd>Next or previous block</dd>
              </div>
              <div>
                <dt>r</dt>
                <dd>Restart block</dd>
              </div>
              <div>
                <dt>gg / G</dt>
                <dd>First or last block</dd>
              </div>
              <div>
                <dt>gh</dt>
                <dd>Cover</dd>
              </div>
            </dl>
            {reducedMotion && (
              <p className="keys-note">Autoplay is off with reduced motion. Step manually.</p>
            )}
          </aside>
        </>
      )}

      <div className="chapter-split">
        <section className="chapter-pane chapter-pane-left" aria-label="Lesson transcript">
          <div className="pane-bar">
            <a className="bar-icon" href="#/" aria-label="Go home" title="gh">
              <IconHome size={15} />
            </a>
            <button
              type="button"
              className="bar-title"
              aria-label={`Outline: ${chapter.title}`}
              aria-expanded={outlineOpen}
              aria-controls="chapter-outline"
              onClick={() => {
                setOutlineOpen((open) => !open);
                setKeysOpen(false);
              }}
            >
              {chapter.title}
            </button>
            <div className="bar-spacer" />
            <SectionDots
              sections={sections}
              activeIndex={activeIndex}
              seen={progress.seen[chapter.id]}
              flash={flash}
            />
            <SoundToggle className="bar-icon" />
            <button
              type="button"
              className={`bar-icon${keysOpen ? ' is-active' : ''}`}
              aria-label="Keyboard shortcuts"
              aria-expanded={keysOpen}
              title="Keys"
              onClick={() => {
                setKeysOpen((open) => !open);
                setOutlineOpen(false);
              }}
            >
              <IconKeyboard size={15} />
            </button>
          </div>
          <div className="chapter-prose-scroll" ref={proseScrollRef}>
            <div className="chapter-prose">
              {sections.map((section, index) => (
                <TranscriptSection
                  key={section.id}
                  ref={(element) => {
                    if (element) sectionRefs.current.set(section.id, element);
                    else sectionRefs.current.delete(section.id);
                  }}
                  section={section}
                  sectionIndex={index}
                  blocks={timelines[index]?.blocks ?? []}
                  active={index === activeIndex}
                  time={index === activeIndex ? time : 0}
                  onWordClick={(wordTime) => handleWordClick(index, wordTime)}
                  onActivate={() => {
                    if (index !== activeIndexRef.current) jumpToSection(index, 0);
                  }}
                />
              ))}
              <nav className="chapter-nav" aria-label="Chapter navigation">
                {previousChapter ? (
                  <a className="chapter-nav-link" href={`#/lesson/${previousChapter.id}`}>
                    <span className="chapter-nav-label">Previous</span>
                    <span>{previousChapter.title}</span>
                  </a>
                ) : (
                  <a className="chapter-nav-link" href="#/">
                    <span className="chapter-nav-label">Back</span>
                    <span>Chapters</span>
                  </a>
                )}
                {nextChapter ? (
                  <a className="chapter-nav-link chapter-nav-next" href={`#/lesson/${nextChapter.id}`}>
                    <span className="chapter-nav-label">Next</span>
                    <span>{nextChapter.title}</span>
                  </a>
                ) : (
                  <a className="chapter-nav-link chapter-nav-next" href="#/labs">
                    <span className="chapter-nav-label">Next</span>
                    <span>Labs</span>
                  </a>
                )}
              </nav>
            </div>
          </div>
        </section>

        <aside className="chapter-pane chapter-pane-right" aria-label="Synchronized code and demo">
          <div className="pane-bar">
            <span className="bar-file">{topbarLabel}</span>
            {isContent && compare && (
              <div className="compare-switch" role="group" aria-label="Code language">
                <button
                  type="button"
                  className={!showGo ? 'is-active' : ''}
                  aria-pressed={!showGo}
                  onClick={() => setShowGo(false)}
                >
                  Blood
                </button>
                <button
                  type="button"
                  className={showGo ? 'is-active' : ''}
                  aria-pressed={showGo}
                  onClick={() => setShowGo(true)}
                >
                  Go
                </button>
              </div>
            )}
            <div className="bar-spacer" />
            {isContent && code && (
              <div className="bar-actions">
                {code.runnable && code.lang === 'blood' && (
                  <>
                    <button
                      type="button"
                      className="bar-action is-run"
                      onClick={() => void runCode()}
                      disabled={runPhase === 'running'}
                      title="Run the full example in a throwaway browser worker"
                    >
                      {runPhase === 'running' ? 'Running…' : 'Run'}
                    </button>
                    <button
                      type="button"
                      className="bar-action"
                      onClick={() => openInPlayground(code.source)}
                      title="Open the full example in the Playground"
                    >
                      Edit
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="bar-action"
                  onClick={() => void copy(code.source)}
                  aria-live="polite"
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>
          <div className="chapter-stage-scroll">
            <div
              className={`stage-panel${activeSection.kind === 'lab' ? ' is-lab' : ''}${
                isContent ? ' is-code' : ''
              }`}
              key={activeSection.id}
            >
              {isContent && code && !showingGo && <AnimatedCode code={code} step={activeStep} />}
              {isContent && showingGo && compare && (
                <div className="compare-panel">
                  <pre className="compare-code" tabIndex={0} aria-label="Go comparison code">
                    <code>
                      <CodeText code={compare.go.source} lang={compare.go.lang} />
                    </code>
                  </pre>
                  {compare.note && (
                    <p className="compare-note">
                      <RichText text={compare.note} />
                    </p>
                  )}
                </div>
              )}
              {isContent && activeSection.compare?.note && !showingGo && (
                <p className="compare-note compare-note--blood">
                  <RichText text={activeSection.compare.note} />
                </p>
              )}
              {runResult && !showingGo && (
                <div className="code-output">
                  <BloodOutput result={runResult} />
                </div>
              )}
              {activeSection.kind === 'checkpoint' && (
                <CheckpointPanel
                  chapter={chapter}
                  completed={completed}
                  recordedChoice={recordedChoice}
                  onComplete={handleCheckpointComplete}
                  onQuiz={onQuiz}
                />
              )}
              {activeSection.kind === 'lab' && lab && LabComponent && (
                <div className="embedded-lab">
                  <div className="embedded-lab-head">
                    <span>{lab.title}</span>
                    <a href={`#/labs/${lab.id}`}>Open full lab</a>
                  </div>
                  <LabComponent />
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      <div className="chapter-transport" role="group" aria-label="Playback controls">
        <div className="transport-group transport-left">
          <button
            type="button"
            className="transport-icon"
            aria-label="Restart section"
            title="Restart (r)"
            onClick={restart}
          >
            <IconRestart size={15} />
          </button>
          <button
            type="button"
            className="transport-icon is-primary"
            aria-label={playing ? 'Pause' : 'Play'}
            title={reducedMotion ? 'Autoplay is off with reduced motion' : 'Play or pause (Space)'}
            onClick={togglePlay}
            disabled={reducedMotion}
          >
            {playing ? <IconPause size={14} /> : <IconPlay size={14} />}
          </button>
          <button
            type="button"
            className="transport-icon"
            aria-label="Previous animation step"
            title="Animation step back (←)"
            onClick={stepBack}
            disabled={!canStepBack}
          >
            <IconChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="transport-icon"
            aria-label="Next animation step"
            title="Animation step forward (→)"
            onClick={stepForward}
            disabled={!canStepForward}
          >
            <IconChevronRight size={15} />
          </button>
        </div>
        <div className="transport-scrub">
          <input
            type="range"
            aria-label="Scrub section"
            min={0}
            max={Math.max(0.1, timeline.duration)}
            step={0.05}
            value={Math.min(time, timeline.duration)}
            onChange={(event) => seekTo(Number(event.target.value), false)}
            onPointerUp={() => commitPosition()}
            onKeyUp={() => commitPosition()}
            onBlur={() => commitPosition()}
          />
          <span className="transport-time">
            {formatTime(time)} / {formatTime(timeline.duration)}
          </span>
        </div>
        <div className="transport-group transport-right">
          <button
            type="button"
            className="transport-icon"
            aria-label="Previous section"
            title="Previous block (↑ or k)"
            onClick={previousSection}
            disabled={!canGoPrevious}
          >
            <IconArrowUp size={15} />
          </button>
          <span className="transport-count" aria-live="polite">
            {activeIndex + 1} / {sections.length}
          </span>
          <button
            type="button"
            className="transport-icon"
            aria-label="Next section"
            title="Next block (↓ or j)"
            onClick={nextSection}
            disabled={!canGoNext}
          >
            <IconArrowDown size={15} />
          </button>
        </div>
      </div>

      {confettiKey !== null && !reducedMotion && <Celebration burstKey={confettiKey} />}
      <span className="sr-only" aria-live="polite">
        Section {activeIndex + 1} of {sections.length}: {activeSection.title}. {seenCount} seen.
      </span>
    </div>
  );
}
