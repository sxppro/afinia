import { getStartOfDay } from '@/lib/dateTime';
import { getSpendingByCategory } from '@/lib/db/spending';
import { categoryColourVar } from '@/lib/ui';
import { endOfMonth, startOfMonth, type Interval } from 'date-fns';
import { connection } from 'next/server';
import type { CSSProperties } from 'react';

/** Strength of each category colour, mixed with transparent */
const COLOUR_MIX = '45%';
/** Overhang percent so each layer's sway animation does not reveal an edge */
const OVERHANG = 4;
/**
 * Layers of the 'diffused light', stacked top to bottom.
 * `centre` is the layer's vertical position (percent of height),
 * `blend` controls horizontal blending within a layer by
 * +/- percent of width of the transition between
 * neighbouring colours
 */
const LAYERS = [
  { centre: 0, blend: 6 },
  { centre: 22, blend: 13 },
  { centre: 55, blend: 19 },
  { centre: 100, blend: 27 },
] as const;

export type StripSegment = { id: string; share: number };

/**
 * Create category segments like category bar,
 * from highest spending to lowest
 * @returns null if there is no categorised spending
 */
export const buildSegments = (
  rows: { id: string; value: number }[]
): StripSegment[] | null => {
  // Remove uncategorised and sort from highest spending
  const categorised = rows
    .filter(({ id, value }) => id !== 'uncategorised' && value > 0)
    .toSorted((a, b) => b.value - a.value);
  const total = categorised.reduce((sum, { value }) => sum + value, 0);

  if (total <= 0) return null;

  return categorised.map(({ id, value }) => ({ id, share: value / total }));
};

/**
 * Horizontal gradient of segment colours
 * @param blend percent either side of segment boundary to blend
 */
export const buildGradientStrip = (segments: StripSegment[], blend: number) => {
  // Map a strip position onto the wider, overhanging layer
  const toLayer = (x: number) =>
    `${(((x + OVERHANG) / (100 + OVERHANG * 2)) * 100).toFixed(2)}%`;
  let start = 0;

  const stops = segments.flatMap(({ id, share }, i) => {
    const end = start + share * 100;
    const middle = (start + end) / 2;
    const from = i === 0 ? start : Math.min(middle, start + blend);
    const to = i === segments.length - 1 ? end : Math.max(middle, end - blend);
    const colour = `color-mix(in oklab, ${categoryColourVar(id)} ${COLOUR_MIX}, transparent)`;
    start = end;

    return [`${colour} ${toLayer(from)}`, `${colour} ${toLayer(to)}`];
  });

  return `linear-gradient(to right, ${stops.join(', ')})`;
};

/**
 * Vertical blending between layers
 */
const buildLayerMask = (index: number) => {
  const { centre } = LAYERS[index];
  const above = LAYERS[index - 1]?.centre;
  const below = LAYERS[index + 1]?.centre;

  return `linear-gradient(to bottom, ${[
    above === undefined ? '#000 0%' : `transparent ${above}%`,
    `#000 ${centre}%`,
    below === undefined ? '#000 100%' : `transparent ${below}%`,
  ].join(', ')})`;
};

/**
 * Ambient light behind the top of the home page, diffusing downward.
 * Pass the same `range` object other components on the page use, so the
 * cached spending query is shared
 * @param range defaults to the current calendar month
 */
const SpendingGlow = async ({ range }: { range?: Interval<Date, Date> }) => {
  // Retrieve spending by category for this month
  await connection();
  const today = getStartOfDay();
  const rows = await getSpendingByCategory(
    range ?? { start: startOfMonth(today), end: endOfMonth(today) }
  );
  const segments = buildSegments(rows);

  if (!segments) return null;

  return (
    <div
      aria-hidden
      className="spending-glow motion-safe:animate-in motion-safe:fade-in pointer-events-none absolute -inset-x-3 -top-3 -z-10 h-[40svh] min-h-72 overflow-hidden opacity-70 motion-safe:duration-1000"
    >
      <div className="spending-glow-light absolute inset-0">
        {LAYERS.map(({ blend }, i) => {
          const mask = buildLayerMask(i);

          return (
            <i
              key={i}
              className="spending-glow-layer absolute inset-y-0"
              style={
                {
                  left: `-${OVERHANG}%`,
                  right: `-${OVERHANG}%`,
                  background: buildGradientStrip(segments, blend),
                  maskImage: mask,
                  WebkitMaskImage: mask,
                  '--sway': `${(i * 0.8).toFixed(1)}%`,
                  '--duration': `${13 + i * 4}s`,
                  '--delay': `${-i * 3}s`,
                } as CSSProperties
              }
            />
          );
        })}
      </div>
    </div>
  );
};

export default SpendingGlow;
