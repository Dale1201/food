const STYLES = {
  afcd: ['AFCD', 'bg-accent/10 text-accent'],
  ausnut: ['AUSNUT', 'bg-accent/10 text-accent'],
  usda: ['USDA (US)', 'bg-line text-muted'],
  chain: ['AU menu', 'bg-accent/10 text-accent'],
  custom: ['Your food', 'bg-food/25 text-ink'],
  official: ['official', 'bg-accent/10 text-accent'],
  label: ['label', 'bg-food/25 text-ink'],
  reported: ['3rd-party', 'bg-line text-muted'],
  estimated: ['estimated', 'bg-warn/15 text-warn'],
} as const;

export type BadgeKind = keyof typeof STYLES;

export function Badge({ kind, label }: { kind: BadgeKind; label?: string }) {
  const [text, cls] = STYLES[kind];
  return (
    <span className={`inline-block shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium leading-none ${cls}`}>
      {label ?? text}
    </span>
  );
}
