import Link from 'next/link';
import { PHOTO_CREDITS, PHOTO_LICENCES, photoSource } from '@/lib/photo-credits';
import { PHOTO_LABELS, photoSrc, type PhotoType } from '@/lib/photo-types';

const link = 'underline hover:text-ink';

export default function PhotoCreditsPage() {
  const types = (Object.keys(PHOTO_CREDITS) as PhotoType[]).sort((a, b) => PHOTO_LABELS[a].localeCompare(PHOTO_LABELS[b], 'en-AU'));
  return (
    <div className="space-y-6">
      <header className="max-w-prose space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Photo credits</h1>
        <p className="text-sm text-muted">
          Each photo is an example of a type of food, not the exact food or serving. All come from Wikimedia Commons and were cropped or padded to a square and made smaller. The
          photographers do not endorse this app.
        </p>
        <Link href="/profile" className="inline-block py-2.5 text-sm text-accent underline">
          Back to Profile
        </Link>
      </header>
      <ul className="-mx-2 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3" data-testid="photo-credits">
        {types.map((type) => {
          const { file, author, licence } = PHOTO_CREDITS[type];
          return (
            <li key={type} id={type} className="flex scroll-mt-[calc(var(--safe-top)+5rem)] gap-3 rounded-md p-2 text-xs text-muted target:bg-accent/10 target:ring-1 target:ring-accent">
              {/* eslint-disable-next-line @next/next/no-img-element -- a static export has no image optimiser */}
              <img src={photoSrc(type)} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-14 shrink-0 rounded-md bg-line/50 object-cover" />
              <div className="min-w-0 space-y-0.5 wrap-anywhere">
                <p className="text-sm font-medium text-ink">{PHOTO_LABELS[type]}</p>
                <p>
                  <a className={link} href={photoSource(file)} target="_blank" rel="noreferrer">
                    {file.replace(/\.\w+$/, '')}
                  </a>
                </p>
                <p>
                  {author},{' '}
                  <a className={link} href={PHOTO_LICENCES[licence]} target="_blank" rel="noreferrer">
                    {licence}
                  </a>
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
