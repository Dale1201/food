import { Suspense } from 'react';
import { ComparePage } from '@/components/ComparePage';
import { Loading } from '@/components/WithDb';

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Compare</h1>
      <Suspense fallback={<Loading />}>
        <ComparePage />
      </Suspense>
    </div>
  );
}
