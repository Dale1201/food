import { isLimitMeasure, measureOf, type DailyTargets, type MapFood, type Measure } from '@/lib/food-map';
import type { Dot } from './DotCanvas';

/** Half a day in one serve is as strong as the colour gets. */
const FULL_COLOUR = 50;
const STEPS = 12;

export function dotColor(food: MapFood, measure: Measure, targets: DailyTargets): string {
  if (measure === 'score') return `var(--grade-${food.grade.toLowerCase()})`;
  const level = Math.min(1, measureOf(food, measure, targets) / FULL_COLOUR);
  return `color-mix(in oklab, var(${isLimitMeasure(measure) ? '--grade-e' : '--yolk'}) ${Math.round((Math.round(level * STEPS) / STEPS) * 100)}%, var(--dot-empty))`;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const MAX_SPACING = 7.5;

export const mostFirst = (foods: readonly MapFood[], measure: Measure, targets: DailyTargets) =>
  [...foods].sort((a, b) => measureOf(b, measure, targets) - measureOf(a, measure, targets) || b.score - a.score || a.id.localeCompare(b.id));

/** Packs foods like the seeds of a sunflower, with the most of the measure in the middle. */
export function clusterDots(foods: readonly MapFood[], measure: Measure, targets: DailyTargets, size: number): Dot[] {
  const spacing = Math.min(MAX_SPACING, size / 2 / (Math.sqrt(foods.length) + 0.85));
  return mostFirst(foods, measure, targets).map((food, i) => {
    const distance = spacing * Math.sqrt(i + 0.5);
    const angle = i * GOLDEN_ANGLE;
    return { key: food.id, x: size / 2 + distance * Math.cos(angle), y: size / 2 + distance * Math.sin(angle), r: spacing * 0.8, color: dotColor(food, measure, targets) };
  });
}

export interface Scale {
  /** The value at the right edge. Foods above it sit on the edge. */
  max: number;
  ticks: number[];
  clipped: boolean;
}

const STEPS_PERCENT = [5, 10, 25, 50, 100, 250, 500, 1000];

/** 0 to 100 for a score. For a nutrient, far enough for all but the most extreme foods. */
export function scaleFor(values: readonly number[], measure: Measure): Scale {
  if (measure === 'score') return { max: 100, ticks: [0, 20, 40, 60, 80, 100], clipped: false };
  const sorted = [...values].sort((a, b) => a - b);
  const high = Math.max(10, sorted[Math.floor((sorted.length - 1) * 0.96)]);
  const step = STEPS_PERCENT.find((s) => high / s <= 5) ?? 1000;
  const max = Math.ceil(high / step) * step;
  return { max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step), clipped: sorted[sorted.length - 1] > max };
}

const RADII = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.6];
const TALLEST = 230;
const GAP = 1;
const COLUMN_GAP = 2;
/** Fine columns while the dots stay easy to see, then wider columns, then the smallest dots. */
const FITS = [
  { columns: 25, r: 2.5 },
  { columns: 10, r: 2 },
  { columns: 10, r: 1.6 },
];

interface Grid {
  r: number;
  columns: number;
  /** Dots side by side in one column. */
  across: number;
}

/** Column counts are a multiple of the gaps between ticks, so no column straddles a tick. */
function grids(width: number, gaps: number): Grid[] {
  return FITS.flatMap((fit) =>
    RADII.filter((r) => r >= fit.r).flatMap((r) => {
      const found: Grid[] = [];
      for (let across = 1; ; across++) {
        const columns = Math.floor(width / (across * (2 * r + GAP) + COLUMN_GAP) / gaps) * gaps;
        if (columns < fit.columns) return found;
        found.push({ r, columns, across });
      }
    }),
  );
}

/** Stacks foods in columns along the scale, with dots as large as the height allows. */
export function stackDots(foods: readonly MapFood[], measure: Measure, targets: DailyTargets, width: number, { max, ticks }: Scale): { dots: Dot[]; height: number } {
  const ordered = mostFirst(foods, measure, targets).reverse();
  const options = grids(width, ticks.length - 1);
  for (const grid of options) {
    const { r, columns, across } = grid;
    const pitch = 2 * r + GAP;
    const counts = new Map<number, number>();
    const places = ordered.map((food) => {
      const column = Math.min(columns - 1, Math.floor((measureOf(food, measure, targets) / max) * columns));
      const before = counts.get(column) ?? 0;
      counts.set(column, before + 1);
      return { food, column, slot: before % across, level: Math.floor(before / across) };
    });
    const height = Math.ceil(Math.max(...counts.values()) / across) * pitch + 4;
    if (height > TALLEST && grid !== options.at(-1)) continue;
    const columnWidth = width / columns;
    const inset = (columnWidth - across * pitch + GAP) / 2;
    const dots = places.map(({ food, column, slot, level }) => ({
      key: food.id,
      x: column * columnWidth + inset + r + slot * pitch,
      y: height - 2 - r - level * pitch,
      r,
      color: dotColor(food, 'score', targets),
    }));
    return { dots, height };
  }
  return { dots: [], height: 0 };
}
