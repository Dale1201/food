import Link from 'next/link';
import { PHOTO_LABELS, photoSrc, type PhotoType } from '@/lib/photo-types';
import { photoCreditHref } from '@/lib/routes';

export function FoodPhoto({ photo }: { photo: PhotoType }) {
  return (
    <Link href={photoCreditHref(photo)} title="Photo credit" className="group w-20 shrink-0 text-center sm:w-28" data-testid="food-photo">
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export has no image optimiser */}
      <img
        src={photoSrc(photo)}
        alt={`Example of this type of food: ${PHOTO_LABELS[photo]}`}
        width={112}
        height={112}
        decoding="async"
        className="aspect-square w-full rounded-lg bg-line/50 object-cover"
      />
      <span className="mt-1 block text-[11px] leading-tight text-muted group-hover:underline">Example photo</span>
    </Link>
  );
}
