import { MAP_NUTRIENTS, type MapNutrient } from '@/lib/food-map';

/** A nutrient's symbol in a glass that fills up to a day's target. `percent` is null where there is nothing to fill. */
export function NutrientTile({ nutrient, percent = null, caption, className = '' }: { nutrient: MapNutrient; percent?: number | null; caption?: string; className?: string }) {
  const { symbol, kind } = MAP_NUTRIENTS[nutrient];
  return (
    <span className={`relative flex flex-col items-center justify-center overflow-hidden rounded bg-dot-empty/45 leading-none ${className}`}>
      {percent !== null && percent >= 1 && (
        <span
          className={`absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-out motion-reduce:transition-none ${kind === 'limit' ? 'bg-limit-fill' : 'bg-yolk-fill'}`}
          style={{ height: `max(${caption ? 2 : 1}px, ${Math.min(100, percent)}%)` }}
        />
      )}
      <span className="relative font-medium">{symbol}</span>
      {caption && <span className="relative mt-1 whitespace-nowrap text-[10px] tabular-nums">{caption}</span>}
    </span>
  );
}
