'use client';
import type { ReactNode } from 'react';
import type { Db } from '@/lib/db';
import { useDb } from '@/lib/useDb';

export function DbError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <p className="flex items-center gap-3 rounded-md border border-danger/40 bg-danger/10 px-4 py-2 text-sm">
      {message}
      <button onClick={retry} className="font-medium text-danger underline">
        Retry
      </button>
    </p>
  );
}

export function Loading() {
  return <p className="text-muted">Loading food data…</p>;
}

export function WithDb({ children }: { children: (db: Db) => ReactNode }) {
  const state = useDb();
  switch (state.status) {
    case 'loading':
      return <Loading />;
    case 'failed':
      return <DbError message="Couldn't load the food data." retry={state.retry} />;
    case 'ready':
      return children(state.db);
  }
}
