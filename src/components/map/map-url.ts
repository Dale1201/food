import { formatMix, isMeasure, parseMapGroup, parseMix, type Measure, type Mix } from '@/lib/food-map';
import type { MapGroup } from '@/lib/food-map-groups';

/** `g` opens a group, `m` is what the map shows, `v=mix` opens the mix, and `p` is what is in it. */
type MapPatch = Partial<Record<'g' | 'm' | 'v' | 'p', string>>;

export interface MapState {
  group: MapGroup | null;
  measure: Measure;
  mixing: boolean;
  mix: Mix;
}

export function parseMapState(params: URLSearchParams): MapState {
  const m = params.get('m');
  return { group: parseMapGroup(params.get('g')), measure: isMeasure(m) ? m : 'score', mixing: params.get('v') === 'mix', mix: parseMix(params.get('p')) };
}

function mapHref(search: string, patch: MapPatch): string {
  const next = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next.size ? `/map?${next}` : '/map';
}

const apply = (patch: MapPatch) => window.history.replaceState(null, '', mapHref(window.location.search, patch));

export const showMeasure = (measure: Measure) => apply({ m: measure === 'score' ? '' : measure });
export const showMix = (mix: Mix) => apply({ p: formatMix(mix) });
export const showMixing = (mixing: boolean) => apply({ v: mixing ? 'mix' : '' });
export const groupHref = (measure: Measure, group: MapGroup | null) => mapHref('', { g: group ?? '', m: measure === 'score' ? '' : measure });
