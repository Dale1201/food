'use client';
import { useSearchParams } from 'next/navigation';
import { parseCustomFoods } from '@/lib/custom-foods';
import { MEALS } from '@/lib/day';
import { useIsClient, useStore } from '@/lib/store';
import { CustomFoodForm } from './CustomFoodForm';
import { NotFound } from './NotFound';

export function CustomFoodPage() {
  const params = useSearchParams();
  const isClient = useIsClient();
  const [foods] = useStore('customFoods', parseCustomFoods);
  if (!isClient) return null;
  const id = params.get('id');
  const food = foods.find((f) => f.id === id);
  if (id && !food) return <NotFound message="That food does not exist." href="/" link="Back to search" />;
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{food ? 'Edit food' : 'Add a food from its label'}</h1>
        <p className="mt-1 text-sm text-muted">Take a photo of the Nutrition Information Panel, or type it in. Saved on this device only.</p>
      </header>
      <CustomFoodForm key={id} food={food} name={params.get('name') ?? ''} meal={MEALS.find((m) => m.id === params.get('meal'))} />
    </div>
  );
}
