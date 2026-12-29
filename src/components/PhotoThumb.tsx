import { photoSrc, type PhotoType } from '@/lib/photo-types';

/** Decorative beside a food name. Keeps its place when there is no photo, so rows line up. */
export function PhotoThumb({ photo }: { photo: PhotoType | null }) {
  const box = 'size-10 shrink-0 rounded-md bg-line/50';
  if (!photo) {
    return (
      <svg aria-hidden viewBox="0 0 40 40" className={`${box} fill-none stroke-muted/50 stroke-[1.5]`} strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 11v5a3 3 0 0 0 6 0v-5M16 11v18M26 29V11c-2.5 1.5-4 5-4 9h4" />
      </svg>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- a static export has no image optimiser
  return <img src={photoSrc(photo)} alt="" width={40} height={40} loading="lazy" decoding="async" className={`${box} object-cover`} data-testid="photo-thumb" />;
}
