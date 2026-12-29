import { useMemo } from 'react';
import type { CSSProperties } from 'react';

const COLORS = ['#f1efe8', '#f1efe8', '#dc1f3a', '#a8a195', '#d1bc8c'];

interface Piece {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  delay: number;
  duration: number;
  size: number;
  color: string;
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** One-shot ring and confetti for finishing a chapter; no audio. */
export function Celebration({ burstKey }: { burstKey: number }) {
  const pieces = useMemo<Piece[]>(() => {
    const rand = mulberry32(burstKey * 7919 + 13);
    return Array.from({ length: 26 }, () => {
      const angle = rand() * Math.PI * 2;
      const distance = 70 + rand() * 210;
      return {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance * 0.72 - 40,
        dx: (rand() - 0.5) * 80,
        dy: 90 + rand() * 130,
        rot: (rand() - 0.5) * 720,
        delay: rand() * 0.12,
        duration: 0.95 + rand() * 0.55,
        size: 4 + Math.floor(rand() * 4),
        color: COLORS[Math.floor(rand() * COLORS.length)],
      };
    });
  }, [burstKey]);

  return (
    <div className="confetti-layer" key={burstKey} aria-hidden="true">
      <span className="completion-flash" />
      <svg className="completion-ring-lg" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="8" />
      </svg>
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="confetti-piece"
          style={
            {
              '--x': `${piece.x}px`,
              '--y': `${piece.y}px`,
              '--dx': `${piece.dx}px`,
              '--dy': `${piece.dy}px`,
              '--rot': `${piece.rot}deg`,
              '--delay': `${piece.delay}s`,
              '--duration': `${piece.duration}s`,
              width: `${piece.size}px`,
              height: `${piece.size * 1.8}px`,
              background: piece.color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
