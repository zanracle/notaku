import { useColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark';

const light = {
  mode: 'light' as ThemeMode,
  bg: '#F5F0E6',
  bgDeep: '#ECE3D3',
  card: '#FFFFFF',
  cardAlt: '#EFE7D8',
  text: '#101A16',
  textMuted: '#6B7A72',
  border: '#E3D9C8',
  primary: '#0E7C5F',
  primaryDeep: '#07231C',
  onPrimary: '#FFFFFF',
  accent: '#D98A45',
  accentSoft: '#F8E8D5',
  mint: '#DCEFE7',
  danger: '#B5401F',
  dangerSoft: '#FBE4DC',
  success: '#0E7C5F',
  successSoft: '#DCEFE7',
  warning: '#9A5B12',
  warningSoft: '#F8E8D5',
  overlay: 'rgba(6,20,16,0.55)',
  shadow: '0 12px 28px rgba(10,26,20,0.10)',
  gradientHero: ['#07231C', '#0E5C48'] as [string, string],
  gradientAccent: ['#F0A86A', '#D9813C'] as [string, string],
  glow: 'rgba(45,212,191,0.18)',
};

const dark: typeof light = {
  mode: 'dark',
  bg: '#07120F',
  bgDeep: '#040C09',
  card: '#0F1F1A',
  cardAlt: '#162A23',
  text: '#EDF4EF',
  textMuted: '#8FA79C',
  border: '#1E352C',
  primary: '#2DD4BF',
  primaryDeep: '#04100C',
  onPrimary: '#052E26',
  accent: '#E8A15C',
  accentSoft: '#2A1D10',
  mint: '#123B31',
  danger: '#F58B6B',
  dangerSoft: '#3A1B12',
  success: '#2DD4BF',
  successSoft: '#123B31',
  warning: '#E8A15C',
  warningSoft: '#2A1D10',
  overlay: 'rgba(0,0,0,0.66)',
  shadow: '0 14px 34px rgba(0,0,0,0.45)',
  gradientHero: ['#04140F', '#0B4436'] as [string, string],
  gradientAccent: ['#F2B37A', '#C9772F'] as [string, string],
  glow: 'rgba(45,212,191,0.22)',
};

export type Theme = typeof light;

export const radii = { sm: 10, md: 14, lg: 20, xl: 24, xxl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 36 };

export const categoryColors = ['#F0A83C', '#E4572E', '#4C8DF6', '#2DD4BF', '#A78BFA', '#22C7C7'];
export const walletColors = ['#E4572E', '#4C8DF6', '#2DD4BF', '#E8A15C', '#A78BFA', '#22C7C7'];

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? dark : light;
}

/** Warna stabil per kategori, bukan acak, supaya chart tidak berubah tiap render. */
export function colorForCategory(category: string): string {
  let hash = 0;
  for (let i = 0; i < category.length; i++) hash = (hash * 31 + category.charCodeAt(i)) % 9973;
  return categoryColors[hash % categoryColors.length];
}
