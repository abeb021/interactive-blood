import { useEffect, useRef } from 'react';

interface Pulse {
  x: number;
  y: number;
  born: number;
}

const SPACING = 18;
const DOT = 2;
const DURATION = 4200;
const MAX_RADIUS = 320;
const WAVE_WIDTH = 42;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/** Subtle ambient dot lattice, adapted from Effect Institute's cover background. */
export function DotGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pulses: Pulse[] = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let timer = 0;
    let running = false;
    let lastSpawn = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running) draw(performance.now());
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const active = pulses.filter((pulse) => now - pulse.born < DURATION);
      pulses.length = 0;
      pulses.push(...active);
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          const x = col * SPACING;
          const y = row * SPACING;
          let influence = 0;
          for (const pulse of active) {
            const progress = (now - pulse.born) / DURATION;
            if (progress >= 1) continue;
            const dx = x - pulse.x;
            const dy = y - pulse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const radius = easeOutExpo(progress) * MAX_RADIUS;
            const distFromWave = dist - radius;
            const sigma = WAVE_WIDTH * (0.4 + progress * 0.6);
            const wave = Math.exp(-(distFromWave * distFromWave) / (2 * sigma * sigma));
            const damping = Math.exp(-3 * progress);
            influence = Math.max(influence, wave * damping * 0.75);
          }
          const alpha = 0.075 + influence * 0.2;
          ctx.fillStyle = `rgba(241, 239, 232, ${alpha})`;
          ctx.fillRect(x - DOT / 2, y - DOT / 2, DOT, DOT);
        }
      }
    };

    const tick = (now: number) => {
      draw(now);
      if (pulses.length > 0) {
        raf = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (reduced || running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };

    const onClick = (event: MouseEvent) => {
      if (reduced) return;
      const rect = canvas.getBoundingClientRect();
      pulses.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, born: performance.now() });
      wake();
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('click', onClick);
    if (!reduced) {
      timer = window.setInterval(() => {
        const now = performance.now();
        if (now - lastSpawn > 2300) {
          lastSpawn = now;
          pulses.push({
            x: width * (0.25 + Math.random() * 0.5),
            y: height * (0.3 + Math.random() * 0.45),
            born: now,
          });
          wake();
        }
      }, 2300);
    }

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('click', onClick);
      window.clearInterval(timer);
      cancelAnimationFrame(raf);
    };
  }, []);

  return <canvas ref={canvasRef} className="dot-grid" aria-hidden="true" />;
}
