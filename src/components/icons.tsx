import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 16, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    ...props,
  };
}

export function IconHome(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 7.5 8 2.5l5.5 5" />
      <path d="M4 7v6h8V7" />
      <path d="M6.5 13V9.5h3V13" />
    </svg>
  );
}

export function IconPlay(props: IconProps) {
  return (
    <svg {...base({ ...props, fill: 'currentColor', stroke: 'none' })}>
      <path d="M4 2.8v10.4L13 8 4 2.8Z" />
    </svg>
  );
}

export function IconPause(props: IconProps) {
  return (
    <svg {...base({ ...props, fill: 'currentColor', stroke: 'none' })}>
      <rect x="3.2" y="2.8" width="3.2" height="10.4" rx="0.4" />
      <rect x="9.6" y="2.8" width="3.2" height="10.4" rx="0.4" />
    </svg>
  );
}

export function IconRestart(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3 8a5 5 0 1 0 1.6-3.7" />
      <path d="M3 2.8v2.8h2.8" />
    </svg>
  );
}

export function IconChevronLeft(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9.8 3.2 5 8l4.8 4.8" />
    </svg>
  );
}

export function IconChevronRight(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6.2 3.2 11 8l-4.8 4.8" />
    </svg>
  );
}

export function IconArrowUp(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 13V3.2" />
      <path d="M4.2 7 8 3.2 11.8 7" />
    </svg>
  );
}

export function IconArrowDown(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 3v9.8" />
      <path d="M4.2 9 8 12.8 11.8 9" />
    </svg>
  );
}

export function IconKeyboard(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="2" y="3.5" width="12" height="9" rx="1" />
      <path d="M4.5 6.5h.01M7 6.5h.01M9.5 6.5h.01M12 6.5h.01M4.5 9.5h.01M12 9.5h.01" />
      <path d="M6.5 9.5h3" />
    </svg>
  );
}

export function IconCursorPointer(props: IconProps) {
  return (
    <svg {...base({ ...props, fill: 'currentColor', stroke: 'none' })}>
      <path d="M4 1.8 12.2 8l-3.7.6 2 3.8-1.6.8-2-3.9L4 12.4V1.8Z" />
    </svg>
  );
}
