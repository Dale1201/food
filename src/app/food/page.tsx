import { Suspense } from 'react';
import { FoodPage } from '@/components/FoodPage';
import { Loading } from '@/components/WithDb';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FoodPage />
    </Suspense>
  );
}
