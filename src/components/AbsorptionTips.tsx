import type { Tip } from '@/lib/absorption';

export function AbsorptionTips({ tips }: { tips: Tip[] }) {
  if (!tips.length) return null;
  return (
    <section>
      <h2 className="mb-3 font-medium">Absorption tips</h2>
      <ul className="grid gap-x-12 gap-y-3 text-sm md:grid-cols-2 md:gap-y-5" data-testid="absorption-tips">
        {tips.map((t) => (
          <li key={t.id} className="border-l-2 border-line pl-3">
            <p className="font-medium">{t.title}</p>
            <p className="mt-0.5 text-pretty">{t.text}</p>
            <a
              className="flex min-h-10 items-center text-xs text-muted underline hover:text-ink sm:mt-1 sm:min-h-0"
              href={t.source.url}
              target="_blank"
              rel="noreferrer"
            >
              {t.source.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
