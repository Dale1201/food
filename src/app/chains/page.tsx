import { Suspense } from 'react';
import { ChainsPage } from '@/components/ChainsPage';
import { Loading } from '@/components/WithDb';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ChainsPage />
    </Suspense>
  );
}
