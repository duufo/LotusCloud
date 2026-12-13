import type { Source } from './types';

export const cn = (...parts: Array<string | false | null | undefined>): string => parts.filter(Boolean).join(' ');

export const SOURCE_META: Record<Source, { label: string; short: string; color: string }> = {
  soundcloud: { label: 'SoundCloud', short: 'SC', color: '#FF7700' },
  spotify: { label: 'Spotify', short: 'SP', color: '#1DB954' },
  yandex: { label: 'Яндекс Музыка', short: 'ЯМ', color: '#FFD400' },
  local: {label:'На устройстве',short:'MP3',color:'#98A1B3'},
  itunes: { label: 'iTunes (Apple Music)', short: 'iT', color: '#FA243C' },
};

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function pixelCount(value: number, digits = 3): string {
  return String(Math.max(0, Math.floor(value))).padStart(digits, '0');
}

export function uid(prefix: string): string {
  return `${prefix}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** "r, g, b" (строка из canvas) → числа. */
export function parseRgbTriplet(value: string): [number, number, number] {
  const parts = value.split(',').map((part) => Number(part.trim()));
  return [
    Number.isFinite(parts[0]) ? Math.max(0, Math.min(255, parts[0]!)) : 212,
    Number.isFinite(parts[1]) ? Math.max(0, Math.min(255, parts[1]!)) : 255,
    Number.isFinite(parts[2]) ? Math.max(0, Math.min(255, parts[2]!)) : 51,
  ];
}

export function rgbToHsl(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, lightness];
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  return [hue, saturation, lightness];
}

export function hslToRgb(hue: number, saturation: number, lightness: number): [number, number, number] {
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const hp = (((hue % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) [r, g, b] = [c, x, 0];
  else if (hp < 2) [r, g, b] = [x, c, 0];
  else if (hp < 3) [r, g, b] = [0, c, x];
  else if (hp < 4) [r, g, b] = [0, x, c];
  else if (hp < 5) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const m = lightness - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/**
 * Гарантирует читаемый акцент: слишком темный цвет осветляется по HSL,
 * чтобы кнопки и текст с accent всегда были видны.
 */
export function ensureAccentContrast(red: number, green: number, blue: number): [number, number, number] {
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  if (luminance >= 0.45) return [red, green, blue];
  const [hue, saturation, lightness] = rgbToHsl(red, green, blue);
  return hslToRgb(hue, Math.max(0.5, saturation), Math.max(0.62, lightness));
}
