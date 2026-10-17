'use client';
import { useEffect, useReducer, useState } from 'react';
import type { FoodDetail } from './types';

// undefined = not loaded yet, null = no longer in the database
const cache = new Map<string, FoodDetail | null>();
const CHUNK = 100;

export function useFoodDetails(ids: string[]) {
  const key = [...new Set(ids)].sort().join(',');
  const [attempt, retry] = useReducer((n: number) => n + 1, 0);
  const [failedAttempt, setFailedAttempt] = useState<number | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const missing = key.split(',').filter((id) => id && !cache.has(id));
    if (!missing.length) return;
    let alive = true;
    const chunks = Array.from({ length: Math.ceil(missing.length / CHUNK) }, (_, i) => missing.slice(i * CHUNK, (i + 1) * CHUNK));
    Promise.all(
      chunks.map((chunk) =>
        fetch(`/api/foods?ids=${chunk.map(encodeURIComponent).join(',')}`).then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<FoodDetail[]>;
        }),
      ),
    )
      .then((results) => {
        const foods = results.flat();
        for (const id of missing) cache.set(id, foods.find((f) => f.id === id) ?? null);
        if (alive) rerender();
      })
      .catch(() => alive && setFailedAttempt(attempt));
    return () => {
      alive = false;
    };
  }, [key, attempt]);
  return {
    get: (id: string): FoodDetail | null | undefined => cache.get(id),
    failed: failedAttempt === attempt,
    retry,
  };
}
