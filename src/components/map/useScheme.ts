'use client';
import { useSyncExternalStore } from 'react';

const DARK = '(prefers-color-scheme: dark)';

function subscribe(listener: () => void) {
  const media = matchMedia(DARK);
  const theme = new MutationObserver(listener);
  media.addEventListener('change', listener);
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => {
    media.removeEventListener('change', listener);
    theme.disconnect();
  };
}

/** Changes whenever the page's colours do. A canvas has to be drawn again then. */
export const useScheme = () =>
  useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme ?? (matchMedia(DARK).matches ? 'dark' : 'light'),
    () => 'light',
  );
