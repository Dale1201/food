import Link from 'next/link';

const GRADES = ['a', 'b', 'c', 'd', 'e'];

/** Phones have no tab for the food map, so the home page links to it. */
export function MapLink() {
  return (
    <Link href="/map" className="flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm hover:border-accent sm:hidden">
      <span aria-hidden className="flex gap-1">
        {GRADES.map((grade) => (
          <span key={grade} className="size-2.5 rounded-full" style={{ background: `var(--grade-${grade})` }} />
        ))}
      </span>
      <span className="font-medium">Food map</span>
    </Link>
  );
}
