export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

export function resolveThemeMode(
  preference: string | null | undefined,
  systemMode: ThemeMode | null | undefined,
): ThemeMode {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemMode ?? 'dark';
}
