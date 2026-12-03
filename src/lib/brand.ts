export type StampShape = 'rectangle' | 'oval' | 'circle';

const SAFE_SIGNATURE_PATH = /^[0-9MmLlQqCc, .+\-\s]+$/;
const SIGNATURE_LIMIT = 12;
const PATH_LIMIT = 20_000;
const STAMP_COLORS = new Set(['#D98A45', '#78C4A0', '#C65A45', '#6D79A8', '#222222']);

export function parseSignaturePaths(raw: string | null | undefined): string[] {
  if (!raw || raw.length > 250_000) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, SIGNATURE_LIMIT)
      .filter((path): path is string => typeof path === 'string' && path.length <= PATH_LIMIT && SAFE_SIGNATURE_PATH.test(path));
  } catch {
    return [];
  }
}

export function normalizeStampShape(value: string | null | undefined): StampShape {
  return value === 'oval' || value === 'circle' ? value : 'rectangle';
}

export function normalizeStampColor(value: string | null | undefined): string {
  const color = value?.toUpperCase();
  return color && STAMP_COLORS.has(color) ? color : '#D98A45';
}
