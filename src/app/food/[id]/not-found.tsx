import Link from 'next/link';

export default function NotFound() {
  return (
    <p className="text-muted">
      That food does not exist.{' '}
      <Link href="/" className="text-accent underline">
        Search again
      </Link>
      .
    </p>
  );
}
