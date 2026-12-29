import { Suspense } from 'react';
import { CustomFoodPage } from '@/components/CustomFoodPage';

export default function Page() {
  return (
    <Suspense>
      <CustomFoodPage />
    </Suspense>
  );
}
