import { forwardRef } from 'react';
import type { Section } from '../data/types';
import type { TranscriptBlock, WordTiming } from '../lib/timeline';

function wordClass(word: WordTiming, active: boolean, time: number): string {
  const classes = ['word'];
  if (word.bold) classes.push('is-bold');
  if (word.italic) classes.push('is-italic');
  if (word.code) classes.push('is-code');
  if (active) {
    if (time >= word.end) classes.push('is-past');
    else if (time >= word.start) classes.push('is-active');
    else classes.push('is-upcoming');
  }
  return classes.join(' ');
}

function wordState(word: WordTiming, active: boolean, time: number): string | undefined {
  if (!active) return undefined;
  if (time >= word.end) return 'past';
  if (time >= word.start) return 'active';
  return 'upcoming';
}

function Words({
  words,
  active,
  time,
  onWordClick,
}: {
  words: WordTiming[];
  active: boolean;
  time: number;
  onWordClick: (time: number) => void;
}) {
  return (
    <>
      {words.map((word, index) => (
        <span key={word.index}>
          <span
            className={wordClass(word, active, time)}
            data-word-index={word.index}
            data-state={wordState(word, active, time)}
            onClick={() => onWordClick(word.start)}
          >
            {word.text}
          </span>
          {index < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  );
}

export const TranscriptSection = forwardRef<
  HTMLElement,
  {
    section: Section;
    sectionIndex: number;
    blocks: TranscriptBlock[];
    active: boolean;
    time: number;
    onWordClick: (time: number) => void;
    onActivate: () => void;
  }
>(function TranscriptSection(
  { section, sectionIndex, blocks, active, time, onWordClick, onActivate },
  ref,
) {
  const groups: { list: boolean; blocks: TranscriptBlock[] }[] = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (last && last.list === block.listItem) last.blocks.push(block);
    else groups.push({ list: block.listItem, blocks: [block] });
  }

  return (
    <section
      ref={ref}
      id={`section-${section.id}`}
      data-section-id={section.id}
      data-kind={section.kind}
      className={`transcript-section${active ? ' is-active' : ''}`}
      aria-current={active ? 'step' : undefined}
    >
      <h2 className="transcript-title">
        <button type="button" className="transcript-heading" onClick={onActivate}>
          {section.title}
        </button>
      </h2>
      <div className="transcript-body">
        {groups.map((group, groupIndex) => {
          if (group.list) {
            return (
              <ul className="transcript-list" key={groupIndex}>
                {group.blocks.map((block) => (
                  <li key={block.index}>
                    <Words
                      words={block.words}
                      active={active}
                      time={time}
                      onWordClick={onWordClick}
                    />
                  </li>
                ))}
              </ul>
            );
          }
          return group.blocks.map((block) => (
            <p key={block.index}>
              <Words words={block.words} active={active} time={time} onWordClick={onWordClick} />
            </p>
          ));
        })}
      </div>
      <span className="sr-only">
        Section {sectionIndex + 1}. {section.title}.
      </span>
    </section>
  );
});
