import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { resolveThemeMode, type ThemeMode } from './mode';

export type { ThemeMode } from './mode';
export type ThemePreference = ThemeMode | 'system';

const light = {
  mode: 'light' as ThemeMode,
  bg: '#F4EDDF',
  bgDeep: '#E8DDC9',
  card: '#FFFCF5',
  cardAlt: '#EFE5D3',
  text: '#19231C',
  textMuted: '#69766D',
  border: '#D8CEBC',
  primary: '#0E7C5F',
  primaryDeep: '#07231C',
  onPrimary: '#FFFFFF',
  accent: '#D98A45',
  accentSoft: '#F8E8D5',
  mint: '#DDEBE1',
  danger: '#B5401F',
  dangerSoft: '#FBE4DC',
  success: '#0E7C5F',
  successSoft: '#DCEFE7',
  warning: '#9A5B12',
  warningSoft: '#F8E8D5',
  overlay: 'rgba(6,20,16,0.55)',
  shadow: '0 12px 28px rgba(10,26,20,0.10)',
};

const dark: typeof light = {
  mode: 'dark',
  bg: '#0A0D0B',
  bgDeep: '#050806',
  card: '#121714',
  cardAlt: '#1A201B',
  text: '#F2E9D8',
  textMuted: '#A6A091',
  border: '#2A312B',
  primary: '#78C4A0',
  primaryDeep: '#09110D',
  onPrimary: '#07120D',
  accent: '#D98A45',
  accentSoft: '#2B2117',
  mint: '#173328',
  danger: '#F58B6B',
  dangerSoft: '#3A1B12',
  success: '#78C4A0',
  successSoft: '#173328',
  warning: '#D98A45',
  warningSoft: '#2B2117',
  overlay: 'rgba(0,0,0,0.66)',
  shadow: '0 14px 34px rgba(0,0,0,0.45)',
};

export type Theme = typeof light;

export const radii = { sm: 10, md: 14, lg: 20, xl: 24, xxl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 36 };

export const categoryColors = ['#F0A83C', '#E4572E', '#4C8DF6', '#2DD4BF', '#A78BFA', '#22C7C7'];
export const walletColors = ['#E4572E', '#4C8DF6', '#2DD4BF', '#E8A15C', '#A78BFA', '#22C7C7'];

const ThemeContext = createContext<Theme | null>(null);

export function AppThemeProvider({ preference, children }: { preference?: string; children: ReactNode }) {
  const systemScheme = useColorScheme();
  const mode = resolveThemeMode(preference, systemScheme === 'light' ? 'light' : systemScheme === 'dark' ? 'dark' : null);
  return createElement(ThemeContext.Provider, { value: mode === 'dark' ? dark : light }, children);
}

export function useTheme(): Theme {
  const selected = useContext(ThemeContext);
  const systemScheme = useColorScheme();
  if (selected) return selected;
  return resolveThemeMode('system', systemScheme === 'light' ? 'light' : systemScheme === 'dark' ? 'dark' : null) === 'dark'
    ? dark
    : light;
}

/** Warna stabil per kategori, bukan acak, supaya chart tidak berubah tiap render. */
export function colorForCategory(category: string): string {
  let hash = 0;
  for (let i = 0; i < category.length; i++) hash = (hash * 31 + category.charCodeAt(i)) % 9973;
  return categoryColors[hash % categoryColors.length];
}
