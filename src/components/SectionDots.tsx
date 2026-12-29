import type { Section } from '../data/types';

export function SectionDots({
  sections,
  activeIndex,
  seen,
  flash,
}: {
  sections: Section[];
  activeIndex: number;
  seen: Record<string, true> | undefined;
  flash: { id: string; key: number } | null;
}) {
  return (
    <div className="section-dots" aria-hidden="true">
      {sections.map((section, index) => {
        const isCurrent = index === activeIndex;
        const isSeen = Boolean(seen?.[section.id]);
        const isFlashing = flash?.id === section.id;
        return (
          <span
            key={section.id}
            className={`section-dot${isCurrent ? ' is-current' : ''}${isSeen ? ' is-seen' : ''}`}
            data-section-dot={section.id}
          >
            {isFlashing && flash && <span key={flash.key} className="section-dot-ring" />}
          </span>
        );
      })}
    </div>
  );
}
