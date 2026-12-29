'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import type { Db } from '@/lib/db';
import { getFoods } from '@/lib/queries';
import { compareHref } from '@/lib/routes';
import { forgetFoods, parseSavedList, readStore } from '@/lib/store';
import { CompareView } from './CompareView';
import { WithDb } from './WithDb';

export function ComparePage() {
  const ids = useSearchParams().get('ids') ?? '';
  return <WithDb>{(db) => <Comparison db={db} ids={ids} />}</WithDb>;
}

function Comparison({ db, ids }: { db: Db; ids: string }) {
  const router = useRouter();
  const wanted = useMemo(() => ids.split(',').filter(Boolean).slice(0, 4), [ids]);
  const foods = useMemo(() => getFoods(db, wanted), [db, wanted]);
  useEffect(() => forgetFoods(wanted.filter((id) => !foods.some((f) => f.id === id))), [wanted, foods]);
  useEffect(() => {
    if (ids) return;
    const saved = readStore('compare', parseSavedList).map((f) => f.id);
    if (saved.length) router.replace(compareHref(saved));
  }, [ids, router]);
  if (foods.length) return <CompareView foods={foods} />;
  return <p className="text-muted">Add foods with &ldquo;+ Compare&rdquo; on any food page (up to 4).</p>;
}
