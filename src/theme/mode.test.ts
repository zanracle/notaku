import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../lib/defaults';
import { resolveThemeMode } from './mode';

describe('resolveThemeMode', () => {
  it('uses dark by default when system mode is unknown', () => {
    expect(DEFAULT_SETTINGS.theme_mode).toBe('dark');
    expect(resolveThemeMode(undefined, null)).toBe('dark');
  });

  it('keeps an explicit light or dark preference', () => {
    expect(resolveThemeMode('light', 'dark')).toBe('light');
    expect(resolveThemeMode('dark', 'light')).toBe('dark');
  });

  it('follows system mode only when selected', () => {
    expect(resolveThemeMode('system', 'light')).toBe('light');
    expect(resolveThemeMode('system', 'dark')).toBe('dark');
  });
});
