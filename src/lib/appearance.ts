export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export function parseAppearance(raw: unknown): Appearance {
  return APPEARANCES.find((a) => a === raw) ?? 'system';
}

/** Runs in <head> before first paint, so a saved choice never flashes the other theme. */
export const APPEARANCE_SCRIPT =
  "try{var a=JSON.parse((window.NutriStorage||localStorage).getItem('food:appearance'));if(a==='light'||a==='dark')document.documentElement.dataset.theme=a}catch(e){}";
