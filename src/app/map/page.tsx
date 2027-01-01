import { Suspense } from 'react';
import { FoodMapPage } from '@/components/map/FoodMapPage';
import { Loading } from '@/components/WithDb';

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FoodMapPage />
    </Suspense>
  );
}
