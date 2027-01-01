'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { measureOf, type DailyTargets, type MapFood, type Measure } from '@/lib/food-map';
import { formatPct } from '@/lib/format';
import { foodHref } from '@/lib/routes';
import { CLUSTER_SIZE } from './ClusterMap';
import { DotCanvas, type Dot } from './DotCanvas';
import { clusterDots, scaleFor, stackDots } from './layout';

const GRADES = ['E', 'D', 'C', 'B', 'A'];
const TOOLTIP_WIDTH = 220;

export const measureText = (food: MapFood, measure: Measure, targets: DailyTargets) =>
  measure === 'score' ? String(Math.round(food.score)) : `${formatPct(measureOf(food, measure, targets) / 100)} of a day`;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    // A hidden page has no width. The dots keep their places until it is shown again.
    const observer = new ResizeObserver(([entry]) => setWidth((known) => Math.floor(entry.contentRect.width) || known));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function nearest(dots: readonly Dot[], x: number, y: number, reach: number): Dot | null {
  let best: Dot | null = null;
  let least = reach;
  for (const dot of dots) {
    const distance = Math.hypot(dot.x - x, dot.y - y);
    if (distance < least) [best, least] = [dot, distance];
  }
  return best;
}

/** Every food of one group, placed along the measure. Colour stays the health grade, so a rich source that is not healthy still shows. */
export function FoodScale({ foods, measure, targets }: { foods: readonly MapFood[]; measure: Measure; targets: DailyTargets }) {
  const [box, width] = useWidth();
  // A tapped or clicked food stays, so its link can be reached.
  const [picked, setPicked] = useState<{ id: string; held: boolean } | null>(null);
  const scale = useMemo(() => scaleFor(foods.map((f) => measureOf(f, measure, targets)), measure), [foods, measure, targets]);
  const { dots, height } = useMemo(() => stackDots(foods, measure, targets, width, scale), [foods, measure, targets, width, scale]);
  const cluster = useMemo(
    () => clusterDots(foods, 'score', targets, CLUSTER_SIZE).map((d) => ({ ...d, x: d.x + (width - CLUSTER_SIZE) / 2, y: d.y + height - CLUSTER_SIZE })),
    [foods, targets, width, height],
  );

  const at = (e: PointerEvent, reach: number) => {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    return nearest(dots, e.clientX - left, e.clientY - top, reach);
  };
  const dot = picked && dots.find((d) => d.key === picked.id);
  const food = picked && foods.find((f) => f.id === picked.id);

  return (
    <div ref={box} className="relative" data-testid="food-scale">
      {width > 0 && (
        <div
          className="relative touch-pan-y"
          style={{ height }}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse' || picked?.held) return;
            const hit = at(e, 20);
            setPicked(hit && { id: hit.key, held: false });
          }}
          onPointerLeave={() => setPicked((p) => (p?.held ? p : null))}
          onPointerUp={(e) => {
            if (e.target instanceof Element && e.target.closest('a')) return;
            const hit = at(e, 32);
            setPicked(hit && { id: hit.key, held: true });
          }}
        >
          <DotCanvas dots={dots} from={cluster} width={width} height={height} />
          {dot && food && (
            <>
              <span aria-hidden className="pointer-events-none absolute rounded-full border-2 border-ink" style={{ left: dot.x - dot.r - 3, top: dot.y - dot.r - 3, width: 2 * dot.r + 6, height: 2 * dot.r + 6 }} />
              <div
                className={`absolute z-10 rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-sm ${picked.held ? '' : 'pointer-events-none'}`}
                style={{ width: TOOLTIP_WIDTH, left: Math.min(Math.max(0, dot.x - TOOLTIP_WIDTH / 2), width - TOOLTIP_WIDTH), bottom: height - dot.y + dot.r + 8 }}
              >
                <Link href={foodHref(food.id)} className="font-medium hover:underline">
                  {food.plainName}
                </Link>
                <p className="mt-0.5 text-xs text-muted">{measure === 'score' ? `Score ${measureText(food, measure, targets)}, grade ${food.grade}` : `${measureText(food, measure, targets)}, grade ${food.grade}`}</p>
              </div>
            </>
          )}
        </div>
      )}
      <div aria-hidden className="relative mt-1 h-9 border-t border-line text-xs tabular-nums text-muted">
        {scale.ticks.map((tick, i) => {
          const last = i === scale.ticks.length - 1;
          return (
            <span key={tick} className={`absolute top-1.5 whitespace-nowrap ${i === 0 ? '' : last ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: `${(tick / scale.max) * 100}%` }}>
              {measure === 'score' ? tick : `${tick}%${last && scale.clipped ? '+' : ''}`}
            </span>
          );
        })}
        {measure === 'score' &&
          GRADES.map((grade, i) => (
            <span key={grade} className="absolute top-1.5 -translate-x-1/2 font-semibold text-ink" style={{ left: `${i * 20 + 10}%` }}>
              {grade}
            </span>
          ))}
      </div>
    </div>
  );
}
