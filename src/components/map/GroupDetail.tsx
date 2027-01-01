'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { averageParts, bestNutrients, MAP_NUTRIENTS, rankGroups, type DailyTargets, type MapFood, type MapGroupSummary, type MapNutrient, type Measure } from '@/lib/food-map';
import { inSentence } from '@/lib/format';
import { foodHref } from '@/lib/routes';
import { gradeFor, type ScorePart } from '@/lib/score';
import { FoodScale, measureText } from './FoodScale';
import { mostFirst } from './layout';
import { GradeLegend } from './Legend';
import { groupHref } from './map-url';
import { MeasureTiles } from './MeasurePicker';

const PART_NAME: Record<ScorePart, string> = {
  micros: 'Vitamins and minerals',
  protein: 'Protein',
  fibre: 'Fibre',
  omega3: 'Omega-3',
  unsaturated: 'Unsaturated fat',
  evidence: 'Long-term diet studies',
  saturated: 'Saturated fat',
  trans: 'Trans fat',
  sugar: 'Free sugars',
  sodium: 'Sodium',
  alcohol: 'Alcohol',
  starch: 'White starch',
};

const listed = new Intl.ListFormat('en-AU');
const sourceNames = (keys: readonly MapNutrient[]) => listed.format(keys.map((key) => inSentence(MAP_NUTRIENTS[key].name)));

export const goodSourceText = (group: MapGroupSummary, count: number) => {
  const best = bestNutrients(group, count);
  return best.length ? `Good source of ${sourceNames(best)}` : null;
};

function ScoreReasons({ foods }: { foods: readonly MapFood[] }) {
  const parts = useMemo(() => averageParts(foods), [foods]);
  const most = Math.max(...parts.map((p) => Math.abs(p.points)));
  const total = parts.reduce((sum, p) => sum + p.points, 0);
  return (
    <section>
      <h2 className="font-medium">What makes the score</h2>
      <p className="mt-1 text-sm text-muted">Average points for one serve. They add up to {Math.round(total)}, and an A needs 15.</p>
      <ul className="mt-3 space-y-1.5 text-sm" data-testid="score-reasons">
        {parts.map(({ part, points }) => (
          <li key={part} className="grid grid-cols-[9.5rem_1fr_2.25rem] items-center gap-2">
            <span>{PART_NAME[part]}</span>
            <span aria-hidden className="grid h-3 grid-cols-2">
              <span className="flex justify-end border-r border-muted">
                {points < 0 && <span className="h-full rounded-l bg-(--grade-e)" style={{ width: `${(-points / most) * 100}%` }} />}
              </span>
              <span>{points > 0 && <span className="block h-full rounded-r bg-(--grade-a)" style={{ width: `${(points / most) * 100}%` }} />}</span>
            </span>
            <span className="text-right tabular-nums">
              {points > 0 ? '+' : '−'}
              {Math.round(Math.abs(points))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const SHORT_LIST = 10;

function FoodList({ foods, measure, targets }: { foods: readonly MapFood[]; measure: Measure; targets: DailyTargets }) {
  const [lowest, setLowest] = useState(false);
  const [all, setAll] = useState(false);
  const ordered = useMemo(() => {
    const most = mostFirst(foods, measure, targets);
    return lowest ? most.reverse() : most;
  }, [foods, measure, targets, lowest]);
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">Foods</h2>
        <div role="group" aria-label="Order" className="flex gap-1 rounded-md border border-line p-0.5 text-sm">
          {[false, true].map((low) => (
            <button key={String(low)} type="button" aria-pressed={lowest === low} onClick={() => setLowest(low)} className={`rounded px-3 py-1 ${lowest === low ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'}`}>
              {low ? 'Lowest' : 'Highest'}
            </button>
          ))}
        </div>
      </div>
      <ol className="mt-2 divide-y divide-line text-sm" data-testid="group-foods">
        {(all ? ordered : ordered.slice(0, SHORT_LIST)).map((food) => (
          <li key={food.id} className="flex items-center gap-3 py-2">
            <Link href={foodHref(food.id)} className="line-clamp-2 min-w-0 flex-1 hover:underline">
              {food.plainName}
            </Link>
            <span className="shrink-0 tabular-nums text-muted">{measureText(food, measure, targets)}</span>
            <span className="w-4 shrink-0 text-center font-semibold text-muted" title="Health grade">
              {food.grade}
            </span>
          </li>
        ))}
      </ol>
      {!all && ordered.length > SHORT_LIST && (
        <button type="button" onClick={() => setAll(true)} className="mt-2 text-sm text-accent hover:underline">
          Show all {ordered.length} foods
        </button>
      )}
    </section>
  );
}

export function GroupDetail({ group, groups, measure, targets }: { group: MapGroupSummary; groups: readonly MapGroupSummary[]; measure: Measure; targets: DailyTargets }) {
  const ranked = useMemo(() => rankGroups(groups, measure), [groups, measure]);
  const place = ranked.indexOf(group);
  const source = goodSourceText(group, 5);
  const score = Math.round(group.typical.score);
  return (
    <article className="space-y-8">
      <header>
        <Link href={groupHref(measure, null)} className="inline-block py-1 text-sm text-muted hover:text-ink">
          ‹ Food map
        </Link>
        <div className="mt-2 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight">{group.name}</h1>
            <p className="mt-1 text-sm text-muted">{group.examples}</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="text-3xl leading-none font-semibold">{score}</span> <span className="text-xl font-semibold text-muted">{gradeFor(score)}</span>
            <span className="mt-1 block text-xs text-muted">typical score</span>
          </p>
        </div>
      </header>

      <section>
        <h2 className="font-medium">In one serve, about {Math.round(group.grams / 5) * 5} g</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{source ? `${source}. ` : ''}A full tile is a whole day.{group.note && ` ${group.note}`}</p>
        <MeasureTiles measure={measure} percents={group.typical} />
      </section>

      <section>
        <h2 className="font-medium">{measure === 'score' ? `${group.foods.length} foods by health score` : `${MAP_NUTRIENTS[measure].name} in ${group.foods.length} foods`}</h2>
        <p className="mt-1 mb-3 text-sm text-muted">{measure === 'score' ? 'Pick a nutrient above to see which foods have the most.' : MAP_NUTRIENTS[measure].fact}</p>
        {measure !== 'score' && <GradeLegend />}
        <div className="mt-3">
          <FoodScale foods={group.foods} measure={measure} targets={targets} />
        </div>
      </section>

      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <FoodList foods={group.foods} measure={measure} targets={targets} />
        <ScoreReasons foods={group.foods} />
      </div>

      <nav aria-label="Other groups" className="flex justify-between gap-4 border-t border-line pt-4 text-sm">
        {[ranked[place - 1], ranked[place + 1]].map((other, i) =>
          other ? (
            <Link key={other.key} href={groupHref(measure, other.key)} className={`py-2 hover:underline ${i ? 'text-right' : ''}`}>
              {i ? `${other.name} ›` : `‹ ${other.name}`}
            </Link>
          ) : (
            <span key={i} />
          ),
        )}
      </nav>
    </article>
  );
}
