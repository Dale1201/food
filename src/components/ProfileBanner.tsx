'use client';
import Link from 'next/link';
import { useIsClient, useStore } from '@/lib/store';

const isSet = (raw: unknown) => raw !== undefined;

export function ProfileBanner() {
  const isClient = useIsClient();
  const [hasProfile] = useStore('profile', isSet);
  if (!isClient || hasProfile) return null;
  return (
    <p className="rounded-md border border-line bg-surface px-4 py-2 text-sm text-muted">
      Targets use a default adult profile.{' '}
      <Link href="/profile" className="text-accent underline">
        Set yours
      </Link>{' '}
      to rank vitamins and minerals for you.
    </p>
  );
}
