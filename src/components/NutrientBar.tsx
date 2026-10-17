export function NutrientBar({ fraction, tone = 'accent' }: { fraction: number | null; tone?: 'accent' | 'warn' | 'danger' }) {
  const pct = fraction === null ? 0 : Math.min(100, fraction * 100);
  const color = { accent: 'bg-accent', warn: 'bg-warn', danger: 'bg-danger' }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line" role="presentation">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
