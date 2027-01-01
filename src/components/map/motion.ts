'use client';
import { useLayoutEffect, useRef, type RefObject } from 'react';

export const MOVE_MS = 700;

export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slides the children of a list to their new places when `order` changes. Each child needs a `data-key`. */
export function useReorder<T extends HTMLElement>(order: string): RefObject<T | null> {
  const list = useRef<T>(null);
  const places = useRef(new Map<string, { left: number; top: number }>());
  useLayoutEffect(() => {
    const still = prefersStill();
    for (const child of list.current?.children ?? []) {
      if (!(child instanceof HTMLElement) || !child.dataset.key) continue;
      const { offsetLeft: left, offsetTop: top } = child;
      const before = places.current.get(child.dataset.key);
      places.current.set(child.dataset.key, { left, top });
      if (!before || still || (before.left === left && before.top === top)) continue;
      child.animate([{ transform: `translate(${before.left - left}px, ${before.top - top}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
    }
  }, [order]);
  return list;
}
