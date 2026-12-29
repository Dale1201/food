import { patchParams, type FinderPatch } from '@/lib/finder';

// Unlike router.replace, this updates window.location at once, so two changes in a row both survive.
export function applyFinder(patch: FinderPatch) {
  window.history.replaceState(null, '', `?${patchParams(new URLSearchParams(window.location.search), patch)}`);
}
