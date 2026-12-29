import type { ReactNode } from 'react';
import type { FoodDetail } from '@/lib/types';
import { CUP_ML, describeVisual, roundMeasure, spoonLevel, TABLESPOON_ML, TEASPOON_ML, visualFor, type PieceShape, type Visual } from '@/lib/visual';

// Drawings use centimetres as SVG units, so everything in one figure is to scale.
const PX_PER_CM = { spoons: 15, cups: 10, plate: 7 };
const GOLF_BALL_CM = 4.27;
const EDGE = 0.12;

function Drawing({ width, height, scale, label, children }: { width: number; height: number; scale: number; label?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg aria-hidden width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`} className="max-w-full" strokeWidth={EDGE} strokeLinejoin="round">
        {children}
      </svg>
      {label && <span className="text-[11px] text-muted">{label}</span>}
    </div>
  );
}

/** Splits an amount into whole items plus a part-filled last one. */
const shares = (n: number) => {
  const rounded = roundMeasure(n);
  return Array.from({ length: Math.ceil(rounded) }, (_, i) => Math.min(1, rounded - i));
};

const ballCm = (ml: number) => Math.cbrt((6 * ml) / Math.PI);

function Spoon({ ml, share }: { ml: number; share: number }) {
  const r = Math.cbrt((3 * ml) / (2 * Math.PI));
  const handle = r * 1.6;
  const depth = r * spoonLevel(share);
  const half = Math.sqrt(r * r - (r - depth) ** 2);
  const x = r + EDGE;
  const bottom = r + 2 * EDGE;
  return (
    <Drawing width={2 * r + handle + 2 * EDGE} height={bottom + EDGE} scale={PX_PER_CM.spoons} label={`${ml} mL`}>
      <path d={`M${x - half} ${bottom - depth} A${r} ${r} 0 0 0 ${x + half} ${bottom - depth} Z`} className="fill-food" />
      <path d={`M${EDGE} ${2 * EDGE} A${r} ${r} 0 0 0 ${x + r} ${2 * EDGE} H${x + r + handle - EDGE}`} className="fill-none stroke-muted" strokeLinecap="round" />
    </Drawing>
  );
}

const Group = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-end gap-3">{children}</div>;

function GolfBall({ scale }: { scale: number }) {
  const r = GOLF_BALL_CM / 2;
  return (
    <Drawing width={GOLF_BALL_CM + 2 * EDGE} height={GOLF_BALL_CM + 2 * EDGE} scale={scale} label="golf ball">
      <circle cx={r + EDGE} cy={r + EDGE} r={r} className="fill-bg stroke-muted" />
      {[-1, 0, 1].flatMap((row) =>
        [-1, 0, 1].map((col) => <circle key={`${row}${col}`} cx={r + EDGE + col * 1.05 + (row ? 0.25 : 0)} cy={r + EDGE + row} r={0.18} className="fill-line" />),
      )}
    </Drawing>
  );
}

function FoodBall({ ml }: { ml: number }) {
  const size = ballCm(ml);
  return (
    <Drawing width={size} height={size} scale={PX_PER_CM.spoons} label="same amount">
      <circle cx={size / 2} cy={size / 2} r={size / 2} className="fill-food" />
    </Drawing>
  );
}

function Cup({ share }: { share: number }) {
  const width = 7.6;
  const height = CUP_ML / (Math.PI * (width / 2) ** 2);
  const rim = 0.6;
  const handle = 2;
  const bottom = rim + height;
  return (
    <Drawing width={width + handle + 2 * EDGE} height={bottom + EDGE} scale={PX_PER_CM.cups} label={`${CUP_ML} mL`}>
      <rect x={EDGE} y={bottom - height * share} width={width} height={height * share} className="fill-food" />
      <path d={`M${width + EDGE} ${rim + 0.8} h${handle - 0.6} q0.5 0 0.5 0.5 v${height - 3} q0 0.5 -0.5 0.5 h-${handle - 0.6}`} className="fill-none stroke-muted" />
      <path d={`M${EDGE} ${EDGE} V${bottom} H${width + EDGE} V${EDGE}`} className="fill-none stroke-muted" />
      {[0.25, 0.5, 0.75, 1].map((mark) => (
        <path key={mark} d={`M${EDGE} ${bottom - height * mark} h1`} className="stroke-muted" />
      ))}
    </Drawing>
  );
}

const PIECES: Record<PieceShape, { width: number; height: number; outline: string }> = {
  egg: { width: 32, height: 40, outline: 'M16 2 C25 2 30 16 30 24 A14 14 0 0 1 2 24 C2 16 7 2 16 2 Z' },
  slice: { width: 40, height: 40, outline: 'M8 2 H32 A6 6 0 0 1 38 8 V32 A6 6 0 0 1 32 38 H8 A6 6 0 0 1 2 32 V8 A6 6 0 0 1 8 2 Z' },
  long: { width: 60, height: 22, outline: 'M11 2 H49 A9 9 0 0 1 49 20 H11 A9 9 0 0 1 11 2 Z' },
  round: { width: 40, height: 40, outline: 'M20 2 A18 18 0 0 1 20 38 A18 18 0 0 1 20 2 Z' },
};

function Piece({ shape, share }: { shape: PieceShape; share: number }) {
  const { width, height, outline } = PIECES[shape];
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} strokeWidth={1.5}>
      <path d={outline} className="fill-food" style={{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0)` }} />
      <path d={outline} className="fill-none stroke-muted" />
    </svg>
  );
}

function Plate({ areaCm2 }: { areaCm2: number }) {
  const size = 27;
  const c = size / 2;
  const ry = Math.sqrt(areaCm2 / (Math.PI * 1.4));
  return (
    <>
      <Drawing width={size} height={size} scale={PX_PER_CM.plate} label="dinner plate">
        <circle cx={c} cy={c} r={c - EDGE} className="fill-bg stroke-muted" />
        <circle cx={c} cy={c} r={c - 2.6} className="fill-none stroke-line" />
        <ellipse cx={c} cy={c} rx={ry * 1.4} ry={ry} className="fill-food" />
      </Drawing>
      <Drawing width={6.3 + 2 * EDGE} height={8.8 + 2 * EDGE} scale={PX_PER_CM.plate} label="playing card">
        <rect x={EDGE} y={EDGE} width={6.3} height={8.8} rx={0.4} className="fill-bg stroke-muted" />
        <path d="M3.27 3.1 l1.1 1.42 -1.1 1.42 -1.1 -1.42 Z" className="fill-muted" />
      </Drawing>
    </>
  );
}

function Picture({ visual: v }: { visual: Visual }) {
  switch (v.type) {
    case 'spoons':
      return (
        <>
          <Group>
            {shares(v.count).map((share, i) => (
              <Spoon key={i} ml={v.size === 'tablespoon' ? TABLESPOON_ML : TEASPOON_ML} share={share} />
            ))}
          </Group>
          <Group>
            <FoodBall ml={v.ml} />
            <GolfBall scale={PX_PER_CM.spoons} />
          </Group>
        </>
      );
    case 'cups':
      return (
        <>
          {shares(v.cups).map((share, i) => (
            <Cup key={i} share={share} />
          ))}
          <GolfBall scale={PX_PER_CM.cups} />
        </>
      );
    case 'pieces':
      return shares(v.count).map((share, i) => <Piece key={i} shape={v.shape} share={share} />);
    case 'plate':
      return <Plate areaCm2={v.areaCm2} />;
  }
}

export function VisualContent({ visual }: { visual: Visual }) {
  return (
    <>
      <figcaption className="text-sm font-medium">{describeVisual(visual)}</figcaption>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Picture visual={visual} />
      </div>
    </>
  );
}

export function ServingVisual({ food, grams }: { food: FoodDetail; grams: number }) {
  const visual = visualFor(food, grams);
  if (!visual) return null;
  return (
    <figure className="rounded-lg border border-line bg-surface p-5" data-testid="serving-visual">
      <VisualContent visual={visual} />
    </figure>
  );
}
