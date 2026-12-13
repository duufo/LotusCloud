import {Rail} from '../components/Rail';
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { cn } from '../utils';

const PRESETS = ['#D4FF33', '#7CF7D4', '#6EE7F9', '#8AB4FF', '#B69CFF', '#FF8AD8', '#FFB35C', '#FF7A7A'];

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = ((h % 360) + 360) % 360 / 60;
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
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const value = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#D4FF33';
  const r = parseInt(value.slice(1, 3), 16) / 255;
  const g = parseInt(value.slice(3, 5), 16) / 255;
  const b = parseInt(value.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s, l };
}

/** Круглое цветовое колесо: угол = оттенок, радиус = насыщенность. */
export function AccentPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { t } = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hsl, setHsl] = useState(() => hexToHsl(value));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const size = canvas.width;
    const radius = size / 2;
    const image = context.createImageData(size, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x - radius + 0.5;
        const dy = y - radius + 0.5;
        const distance = Math.hypot(dx, dy);
        const offset = (y * size + x) * 4;
        if (distance > radius) { image.data[offset + 3] = 0; continue; }
        const hue = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
        const saturation = Math.min(1, distance / radius);
        const [r, g, b] = hslToRgb(hue, saturation, 0.5);
        image.data[offset] = r;
        image.data[offset + 1] = g;
        image.data[offset + 2] = b;
        image.data[offset + 3] = distance > radius - 1.5 ? Math.round(255 * ((radius - distance) / 1.5)) : 255;
      }
    }
    context.putImageData(image, 0, 0);
  }, []);

  const apply = (patch: Partial<{ h: number; s: number; l: number }>) => {
    const merged = { ...hsl, ...patch };
    setHsl(merged);
    onChange(rgbToHex(...hslToRgb(merged.h, merged.s, merged.l)));
  };

  return (
    <div className="flex flex-wrap items-center gap-6">
      <canvas
        ref={canvasRef}
        width={144}
        height={144}
        className="h-36 w-36 cursor-crosshair rounded-full border border-white/10"
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * 144 - 72;
          const y = ((event.clientY - rect.top) / rect.height) * 144 - 72;
          const distance = Math.hypot(x, y);
          if (distance > 72) return;
          apply({ h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, s: Math.min(1, distance / 72) });
        }}
      />
      <div className="min-w-[220px] flex-1 space-y-4">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-full border border-white/15" style={{ background: value }} />
          <span className="font-pixel text-[10px] text-white">{value.toUpperCase()}</span>
        </div>
        <label className="block">
          <span className="flex items-center justify-between text-[11px] font-bold text-dim">
            {t('settings.accentLightness')}
            <span className="font-pixel text-[9px] text-accent">{Math.round(hsl.l * 100)}%</span>
          </span>
          <Rail min={0.25} max={0.75} step={0.01} value={hsl.l} onChange={(event) => apply({ l: Number(event.target.value) })} className="mt-2 w-full" />
        </label>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              onClick={() => { setHsl(hexToHsl(preset)); onChange(preset); }}
              className={cn(
                'h-7 w-7 rounded-full border-2 transition hover:scale-110',
                value.toLowerCase() === preset.toLowerCase() ? 'border-white' : 'border-transparent',
              )}
              style={{ background: preset }}
              aria-label={preset}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
