import type { Quality } from '@/lib/types';

const MARKS: Record<Exclude<Quality, 'measured'>, [text: string, cls: string, title: string]> = {
  official: ['official', 'text-accent', "From the chain's official nutrition guide"],
  label: ['label', 'text-muted', 'Typed in from a packet label'],
  reported: ['3rd-party', 'text-muted', 'From a 3rd-party nutrition database'],
  estimated: ['est.', 'text-warn', 'Estimated from a similar food'],
};

/** A quieter Badge, for places where many values sit close together. */
export function QualityMark({ quality, className = '' }: { quality: Quality | undefined; className?: string }) {
  if (!quality || quality === 'measured') return null;
  const [text, cls, title] = MARKS[quality];
  return (
    <span className={`inline-block whitespace-nowrap align-middle text-[11px] font-normal ${cls} ${className}`} title={title}>
      {text}
    </span>
  );
}
