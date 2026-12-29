import Link from 'next/link';

export function NotFound({ message, href, link }: { message: string; href: string; link: string }) {
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">{message}</h1>
      <Link href={href} className="text-accent underline">
        {link}
      </Link>
    </div>
  );
}
