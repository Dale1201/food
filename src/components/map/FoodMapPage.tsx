'use client';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import type { Db } from '@/lib/db';
import { dailyTargets, loadMapFoods, summarise } from '@/lib/food-map';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { useStore } from '@/lib/store';
import { WithDb } from '../WithDb';
import { ClusterMap } from './ClusterMap';
import { GroupDetail } from './GroupDetail';
import { parseMapState, showMixing } from './map-url';
import { MixTable } from './MixTable';

export function FoodMapPage() {
  return <WithDb>{(db) => <FoodMap db={db} />}</WithDb>;
}

function FoodMap({ db }: { db: Db }) {
  const search = useSearchParams().toString();
  const { group: key, measure, mixing, mix } = useMemo(() => parseMapState(new URLSearchParams(search)), [search]);
  const [profile] = useStore('profile', parseProfile);
  const foods = useMemo(() => loadMapFoods(db), [db]);
  const targets = useMemo(() => dailyTargets(profile), [profile]);
  const groups = useMemo(() => summarise(foods, targets), [foods, targets]);

  const group = groups.find((g) => g.key === key);
  if (group) return <GroupDetail key={group.key} group={group} groups={groups} measure={measure} targets={targets} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Food map</h1>
        <div role="group" aria-label="View" className="flex gap-1 rounded-md border border-line p-0.5 text-sm">
          {[false, true].map((mixed) => (
            <button key={String(mixed)} type="button" aria-pressed={mixing === mixed} onClick={() => showMixing(mixed)} className={`rounded px-3 py-1.5 ${mixing === mixed ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'}`}>
              {mixed ? 'Mix and match' : 'Groups'}
            </button>
          ))}
        </div>
      </div>
      {mixing ? <MixTable groups={groups} measure={measure} mix={mix} energyTarget={targetsFor(profile).energy_kj!.amount} /> : <ClusterMap groups={groups} measure={measure} targets={targets} />}
    </div>
  );
}
