'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { MAP_NUTRIENTS, rankGroups, type DailyTargets, type MapGroupSummary, type Measure } from '@/lib/food-map';
import { formatPct } from '@/lib/format';
import { gradeFor } from '@/lib/score';
import { DotCanvas } from './DotCanvas';
import { clusterDots } from './layout';
import { Legend } from './Legend';
import { useGroupHref } from './map-url';
import { MeasureSelect, MeasureTiles } from './MeasurePicker';
import { useReorder } from './motion';

export const CLUSTER_SIZE = 104;

function Cluster({ group, measure, targets }: { group: MapGroupSummary; measure: Measure; targets: DailyTargets }) {
  const dots = useMemo(() => clusterDots(group.foods, measure, targets, CLUSTER_SIZE), [group, measure, targets]);
  const gathered = useMemo(() => dots.map((d) => ({ ...d, x: CLUSTER_SIZE / 2, y: CLUSTER_SIZE / 2, r: 0 })), [dots]);
  const typical = group.typical[measure];
  const groupHref = useGroupHref();
  return (
    <Link href={groupHref(group.key)} className="group flex h-full flex-col items-center rounded-lg pb-2 text-center">
      <span className="transition-transform duration-200 group-hover:scale-108 motion-reduce:transition-none">
        <DotCanvas dots={dots} from={gathered} width={CLUSTER_SIZE} height={CLUSTER_SIZE} />
      </span>
      <span className="mt-1.5 text-sm leading-tight font-medium group-hover:underline">{group.name}</span>
      <span className="mt-1 text-xs tabular-nums text-muted">
        {measure === 'score' ? (
          <>
            <span className="sr-only">typical score </span>
            {Math.round(typical)} <span className="font-semibold">{gradeFor(typical)}</span>
          </>
        ) : (
          `${formatPct(typical / 100)} of a day`
        )}
      </span>
    </Link>
  );
}

export function ClusterMap({ groups, measure, targets }: { groups: readonly MapGroupSummary[]; measure: Measure; targets: DailyTargets }) {
  const ranked = useMemo(() => rankGroups(groups, measure), [groups, measure]);
  const list = useReorder<HTMLUListElement>(ranked.map((g) => g.key).join());
  return (
    <div className="space-y-5">
      <div className="sticky top-[calc(var(--safe-top)+3rem)] z-20 -mx-4 border-b border-line bg-bg px-4 py-2 sm:hidden">
        <MeasureSelect measure={measure} />
      </div>
      <div className="max-sm:hidden">
        <MeasureTiles measure={measure} />
      </div>
      <div className="space-y-2">
        <p className="max-w-prose text-sm">
          {measure === 'score' ? (
            'Each dot is a food, with the healthiest in the middle. The number is the typical score.'
          ) : (
            <>
              <strong className="mr-2 text-base font-semibold max-sm:hidden">{MAP_NUTRIENTS[measure].name}</strong>
              {MAP_NUTRIENTS[measure].fact}
            </>
          )}
        </p>
        <Legend measure={measure} />
      </div>
      <ul ref={list} data-testid="food-map" className="relative grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]">
        {ranked.map((g) => (
          <li key={g.key} data-key={g.key} className="min-w-0">
            <Cluster group={g} measure={measure} targets={targets} />
          </li>
        ))}
      </ul>
    </div>
  );
}
