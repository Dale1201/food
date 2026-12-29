import { Suspense } from 'react';
import { FinderPage } from '@/components/FinderPage';
import { Loading } from '@/components/WithDb';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FinderPage />
    </Suspense>
  );
}
