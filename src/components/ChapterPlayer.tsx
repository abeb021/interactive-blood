import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Chapter, LabEntry, Level, Section } from '../data/types';
import type { ProgressState } from '../hooks/useProgress';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  activeStepAt,
  buildTimeline,
  formatTime,
  nextStepTime,
  previousStepTime,
} from '../lib/timeline';
import type { Timeline } from '../lib/timeline';
import { AnimatedCode } from './AnimatedCode';
import { CheckpointPanel } from './CheckpointPanel';
import { CodeBlock } from './CodeBlock';
import { RichText } from './RichText';
import { TranscriptSection } from './Transcript';
import { Diagram2D } from '../visuals/Diagram2D';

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
  // A finished checkpoint or lab has no clock left to resume; start its reading timeline again.
  if (time >= duration - 0.1) time = 0;
  return { index, time: Math.max(0, time) };
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  if (target.closest('.lab, .playground, .quiz, .embedded-lab, .code-actions, #contents-sheet')) return true;
  if (target.closest('a')) return true;
  if (target.closest('.topbar')) return true;
  return false;
}

export function ChapterPlayer({
  chapter,
  chapters,
  levels,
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
  levels: Level[];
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
  const reducedMotion = useReducedMotion();

  const activeIndexRef = useRef(activeIndex);
  const timeRef = useRef(time);
  const playingRef = useRef(playing);
  const sectionRefs = useRef(new Map<string, HTMLElement>());
  const proseRef = useRef<HTMLElement>(null);
  const lastScrolledIndex = useRef(initial.index > 0 ? -1 : initial.index);
  activeIndexRef.current = activeIndex;
  playingRef.current = playing;

  const sections = chapter.sections;
  const activeSection = sections[activeIndex] ?? sections[0];
  const timeline = timelines[activeIndex] ?? timelines[0];
  const stepTimes = timeline?.stepTimes ?? [];
  const activeStep = activeStepAt(time, stepTimes);
  const flowLength = activeSection?.code?.flow.length ?? 0;
  const level = levels.find((item) => item.id === chapter.level);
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
      onSetPosition(chapter.id, chapter.sections[nextIndex].id, nextTime);
    },
    [chapter, timelines, onSetPosition],
  );

  // Announce the active section, remember placement and mirror it into the hash for reloads.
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
    if (lastScrolledIndex.current === activeIndex) return;
    lastScrolledIndex.current = activeIndex;
    const section = sections[activeIndex];
    const container = proseRef.current;
    const element = section ? sectionRefs.current.get(section.id) : undefined;
    if (!container || !element) return;
    const top =
      container.scrollTop +
      element.getBoundingClientRect().top -
      container.getBoundingClientRect().top -
      8;
    container.scrollTo({
      top: Math.max(0, top),
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [activeIndex, sections, reducedMotion]);

  // Frame timer: deterministic reading clock, no audio and no speech synthesis.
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

  // Finish the section: keep playing into the next one, or stop at the end of the chapter.
  useEffect(() => {
    if (!playing) return;
    const duration = timelines[activeIndex]?.duration ?? 0;
    if (time < duration - 0.001) return;
    if (activeIndex < sections.length - 1) {
      jumpToSection(activeIndex + 1, 0);
    } else {
      playingRef.current = false;
      setPlaying(false);
      commitPosition();
    }
  }, [time, playing, activeIndex, timelines, sections.length, jumpToSection, commitPosition]);

  // Persist position on tab close / hide / unmount.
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
      if (isInteractiveTarget(event.target)) return;

      const key = event.key;
      if (key === 'Escape' && outlineOpen) {
        setOutlineOpen(false);
        return;
      }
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

  const canStepBack = stepTimes.length > 0 && time > 0.05;
  const canStepForward = stepTimes.length > 0 && (nextStepTime(time, stepTimes) !== null || time < timeline.duration - 0.05);
  const canGoPrevious = activeIndex > 0;
  const canGoNext = activeIndex < sections.length - 1;
  const displayStep = Math.min(activeStep + 1, flowLength + 1);

  return (
    <div className="chapter-page">
      <header className="chapter-head">
        <div className="chapter-head-main">
          <a className="chapter-back" href="#/" aria-label="Go home">
            All chapters
          </a>
          <h1>{chapter.title}</h1>
          <p className="chapter-meta">
            Chapter {chapter.order} of {chapters.length}. {chapter.minutes} minutes.
            {level ? ` ${level.name}.` : ''} {seenCount} of {sections.length} sections visited.
            {completed ? ' Completed.' : ''}
          </p>
        </div>
        <div className="chapter-head-actions">
          <button
            type="button"
            className="btn btn-quiet chapter-outline-toggle"
            aria-expanded={outlineOpen}
            aria-controls="chapter-outline"
            onClick={() => setOutlineOpen((open) => !open)}
          >
            {outlineOpen ? 'Close outline' : 'Outline'}
          </button>
        </div>
      </header>

      {outlineOpen && (
        <nav className="chapter-outline" id="chapter-outline" aria-label="Chapter outline">
          <div className="outline-head">
            <h2>Outline</h2>
            <span className="outline-count">
              {activeIndex + 1} of {sections.length}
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
                    <span className="outline-number">{index + 1}</span>
                    <span className="outline-title">{section.title}</span>
                    <span className="outline-state">
                      {index === activeIndex ? 'Now' : seen ? 'Visited' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="outline-keys">
            <h3>Keyboard</h3>
            <dl>
              <div>
                <dt>Space</dt>
                <dd>Play or pause</dd>
              </div>
              <div>
                <dt>↑ / ↓ or j / k</dt>
                <dd>Next or previous block</dd>
              </div>
              <div>
                <dt>← / →</dt>
                <dd>Next or previous animation step</dd>
              </div>
              <div>
                <dt>r</dt>
                <dd>Restart section</dd>
              </div>
              <div>
                <dt>gg / G</dt>
                <dd>First or last section</dd>
              </div>
              <div>
                <dt>gh</dt>
                <dd>Go home</dd>
              </div>
            </dl>
          </div>
        </nav>
      )}

      <div className="chapter-layout">
        <section ref={proseRef} className="chapter-prose" aria-label="Lesson transcript">
          <div className="chapter-intro">
            <p className="chapter-subtitle">
              <RichText text={chapter.subtitle} />
            </p>
            {chapter.objectives.length > 0 && (
              <ul className="objectives" aria-label="What you will learn">
                {chapter.objectives.map((objective, index) => (
                  <li key={index}>
                    <RichText text={objective} />
                  </li>
                ))}
              </ul>
            )}
          </div>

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

          <nav className="lesson-nav" aria-label="Chapter navigation">
            <div className="lesson-nav-inner">
              {previousChapter ? (
                <a className="lesson-nav-link" href={`#/lesson/${previousChapter.id}`}>
                  <span className="nav-label">Previous chapter</span>
                  <span>{previousChapter.title}</span>
                </a>
              ) : (
                <a className="lesson-nav-link" href="#/">
                  <span className="nav-label">Back</span>
                  <span>All chapters</span>
                </a>
              )}
              {nextChapter ? (
                <a className="lesson-nav-link lesson-nav-next" href={`#/lesson/${nextChapter.id}`}>
                  <span className="nav-label">Next chapter</span>
                  <span>{nextChapter.title}</span>
                </a>
              ) : (
                <a className="lesson-nav-link lesson-nav-next" href="#/labs">
                  <span className="nav-label">Next</span>
                  <span>Labs</span>
                </a>
              )}
            </div>
          </nav>
        </section>

        <aside className="chapter-stage" aria-label="Synchronized code and demo">
          <div className="stage-panel" key={activeSection.id}>
            <header className="stage-head">
              <div>
                <h2>{activeSection.title}</h2>
                <p className="stage-meta">
                  Section {activeIndex + 1} of {sections.length}
                  {activeSection.kind === 'content' && flowLength > 0
                    ? `. Step ${displayStep} of ${flowLength + 1}.`
                    : '.'}
                </p>
              </div>
            </header>

            {activeSection.kind === 'content' && (
              <>
                {activeSection.code && (
                  <AnimatedCode
                    key={activeSection.id}
                    code={activeSection.code}
                    step={activeStep}
                  />
                )}
                {activeSection.compare && (
                  <details className="go-compare">
                    <summary>
                      Go comparison · {activeSection.compare.go.label ?? 'main.go'}
                    </summary>
                    <CodeBlock block={activeSection.compare.go} />
                    {activeSection.compare.note && (
                      <p className="compare-note">
                        <RichText text={activeSection.compare.note} />
                      </p>
                    )}
                  </details>
                )}
                {chapter.diagram && (
                  <details className="concept-map">
                    <summary>Concept map</summary>
                    <Diagram2D
                      diagram={chapter.diagram}
                      step={activeSection.sceneIndex ?? 0}
                    />
                  </details>
                )}
              </>
            )}

            {activeSection.kind === 'checkpoint' && (
              <CheckpointPanel
                chapter={chapter}
                completed={completed}
                recordedChoice={recordedChoice}
                onComplete={onComplete}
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
        </aside>
      </div>

      <div className="chapter-transport" role="group" aria-label="Playback controls">
        <div className="transport-buttons">
          <a className="transport-btn" href="#/" aria-label="Go home" title="gh">
            Home
          </a>
          <button
            type="button"
            className="transport-btn"
            aria-label="First section"
            title="gg"
            onClick={firstSection}
            disabled={!canGoPrevious}
          >
            First
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Previous section"
            title="↑ or k"
            onClick={previousSection}
            disabled={!canGoPrevious}
          >
            ↑ Prev
          </button>
          <button
            type="button"
            className="transport-btn is-primary"
            aria-label={playing ? 'Pause' : 'Play'}
            title={reducedMotion ? 'Autoplay is off with reduced motion' : 'Space'}
            onClick={togglePlay}
            disabled={reducedMotion}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Next section"
            title="↓ or j"
            onClick={nextSection}
            disabled={!canGoNext}
          >
            ↓ Next
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Last section"
            title="G"
            onClick={lastSection}
            disabled={!canGoNext}
          >
            Last
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Restart section"
            title="r"
            onClick={restart}
          >
            Restart
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Previous animation step"
            title="←"
            onClick={stepBack}
            disabled={!canStepBack}
          >
            ← Step
          </button>
          <button
            type="button"
            className="transport-btn"
            aria-label="Next animation step"
            title="→"
            onClick={stepForward}
            disabled={!canStepForward}
          >
            Step →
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
        {reducedMotion && (
          <p className="transport-note">Reduced motion: autoplay is off. Use Step, Next and Prev.</p>
        )}
      </div>
    </div>
  );
}
