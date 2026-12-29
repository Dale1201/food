'use client';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useEffect } from 'react';
import { parseAppearance, type Appearance } from '@/lib/appearance';
import { useIsClient, useStore } from '@/lib/store';

const BAR_STYLE: Record<Appearance, SystemBarsStyle> = {
  system: SystemBarsStyle.Default,
  light: SystemBarsStyle.Light,
  dark: SystemBarsStyle.Dark,
};

export function AppearanceSync() {
  const isClient = useIsClient();
  const [appearance] = useStore('appearance', parseAppearance);
  useEffect(() => {
    if (!isClient) return;
    if (appearance === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = appearance;
    if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: BAR_STYLE[appearance] }).catch(console.error);
  }, [isClient, appearance]);
  return null;
}
