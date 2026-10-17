'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { parseSavedList, readStore } from '@/lib/store';

export function CompareLoader() {
  const router = useRouter();
  useEffect(() => {
    const ids = readStore('compare', parseSavedList).map((f) => f.id);
    if (ids.length) router.replace(`/compare?ids=${ids.map(encodeURIComponent).join(',')}`);
  }, [router]);
  return <p className="text-muted">Add foods with &ldquo;+ Compare&rdquo; on any food page (up to 4).</p>;
}
