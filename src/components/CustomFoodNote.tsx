'use client';
import Link from 'next/link';
import { useState } from 'react';
import { labelWarnings, parseCustomFoods } from '@/lib/custom-foods';
import { deleteCustomFood } from '@/lib/custom-foods-store';
import { editFoodHref } from '@/lib/routes';
import { useStore } from '@/lib/store';
import { LabelWarnings } from './LabelWarnings';
import { toast } from './Toaster';

const button = 'grid place-items-center rounded-md border border-line px-3 py-1.5 text-sm max-sm:min-h-10';

export function CustomFoodNote({ id }: { id: string }) {
  const [foods] = useStore('customFoods', parseCustomFoods);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const food = foods.find((f) => f.id === id);
  if (!food) return null;
  const remove = () => {
    if (deleteCustomFood(id)) toast(`Deleted ${food.name}`);
    else setFailed(true);
  };
  return (
    <div className="mt-2 space-y-3">
      {food.serving.unit === 'mL' && <p className="text-xs text-muted">1&nbsp;mL is counted as 1&nbsp;g.</p>}
      <LabelWarnings warnings={labelWarnings(food)} />
      {confirming ? (
        <div className="space-y-2 text-sm" role="group" aria-label="Confirm delete">
          <p>Delete this food? It will have no data in My day and saved meals.</p>
          {failed && <p role="alert" className="text-danger">Not deleted: storage on this device is unavailable.</p>}
          <div className="flex gap-2">
            <button onClick={remove} className="rounded-md bg-danger px-3 py-1.5 font-medium text-bg">
              Delete
            </button>
            <button autoFocus onClick={() => setConfirming(false)} className={button}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Link href={editFoodHref(id)} className={`${button} hover:border-accent`}>
            Edit
          </Link>
          <button onClick={() => setConfirming(true)} className={`${button} hover:border-danger hover:text-danger`}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
