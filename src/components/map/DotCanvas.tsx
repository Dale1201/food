'use client';
import { useEffect, useRef } from 'react';
import { MOVE_MS, prefersStill } from './motion';
import { useScheme } from './useScheme';

export interface Dot {
  key: string;
  x: number;
  y: number;
  r: number;
  /** Any CSS colour, variables included. */
  color: string;
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** The last dot starts this far into the move, so a cluster flows and does not jump. */
const STAGGER = 0.3;

/** Dots that glide from where they were to where they are now. `from` is where they start the first time. */
export function DotCanvas({ dots, from, width, height }: { dots: readonly Dot[]; from?: readonly Dot[]; width: number; height: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Map<string, Dot> | null>(null);
  const scheme = useScheme();

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const scale = Math.max(2, devicePixelRatio);
    el.width = Math.round(width * scale);
    el.height = Math.round(height * scale);

    // A canvas cannot read CSS variables, so the browser works each colour out first.
    const resolved = new Map<string, string>();
    const colour = (css: string) => {
      const known = resolved.get(css);
      if (known) return known;
      el.style.color = css;
      const value = getComputedStyle(el).color;
      resolved.set(css, value);
      return value;
    };
    const circle = (x: number, y: number, r: number, css: string, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colour(css);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0, r), 0, 2 * Math.PI);
      ctx.fill();
    };

    const start = shown.current ?? new Map((from ?? dots).map((d) => [d.key, d]));
    const draw = (progress: number) => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const now = new Map<string, Dot>();
      dots.forEach((to, i) => {
        const was = start.get(to.key) ?? to;
        const t = ease(Math.min(1, Math.max(0, progress * (1 + STAGGER) - (i / dots.length) * STAGGER)));
        const mix = (a: number, b: number) => a + (b - a) * t;
        const dot = { key: to.key, x: mix(was.x, to.x), y: mix(was.y, to.y), r: mix(was.r, to.r), color: to.color };
        if (t < 1 && was.color !== to.color) circle(dot.x, dot.y, dot.r, was.color, 1);
        circle(dot.x, dot.y, dot.r, to.color, was.color === to.color ? 1 : t);
        now.set(to.key, dot);
      });
      shown.current = now;
    };

    if (prefersStill()) {
      draw(1);
      return;
    }
    let frame = 0;
    let began: number | null = null;
    const step = (time: number) => {
      began ??= time;
      const progress = Math.min(1, (time - began) / MOVE_MS);
      draw(progress);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    draw(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [dots, from, width, height, scheme]);

  return <canvas ref={canvas} aria-hidden style={{ width, height }} className="block" />;
}
