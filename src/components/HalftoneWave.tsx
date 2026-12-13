import { useEffect, useRef } from 'react';

/* ---- Компактный 2D simplex noise (Gustavson), детерминированный ---- */
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const PERM = new Uint8Array(512);
{
  const base = new Uint8Array(256);
  for (let index = 0; index < 256; index += 1) base[index] = index;
  let seed = 1337;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let index = 255; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [base[index], base[swap]] = [base[swap]!, base[index]!];
  }
  for (let index = 0; index < 512; index += 1) PERM[index] = base[index & 255]!;
}
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

function noise2(x: number, y: number): number {
  const skew = (x + y) * F2;
  const i = Math.floor(x + skew);
  const j = Math.floor(y + skew);
  const unskew = (i + j) * G2;
  const x0 = x - (i - unskew);
  const y0 = y - (j - unskew);
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;
  const ii = i & 255;
  const jj = j & 255;

  const corner = (gx: number, gy: number, dx: number, dy: number): number => {
    const attenuation = 0.5 - dx * dx - dy * dy;
    if (attenuation <= 0) return 0;
    const gradient = GRAD[PERM[gx + PERM[gy]]! % 8]!;
    return attenuation * attenuation * attenuation * (gradient[0] * dx + gradient[1] * dy);
  };

  return 70 * (
    corner(ii, jj, x0, y0)
    + corner(ii + i1, jj + j1, x1, y1)
    + corner(ii + 1, jj + 1, x2, y2)
  );
}

function fbm(x: number, y: number, time: number): number {
  return noise2(x + time * 0.35, y - time * 0.22) * 0.65
    + noise2(x * 2.1 - time * 0.28, y * 2.1 + time * 0.31) * 0.35;
}

/**
 * Полутоновая матрица точек: органический «блоб» из белых точек разного диаметра,
 * живущий на шуме. Реагирует на воспроизведение и на позицию курсора (параллакс с инерцией).
 */
export function HalftoneWave({
  active,
  animate = true,
  pointerRef,
  className,
}: {
  active: boolean;
  animate?: boolean;
  pointerRef: { current: { x: number; y: number } };
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let frame = 0;
    let time = 0;
    let offsetX = 0;
    let offsetY = 0;

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(()=>{ resize(); if(!animate) draw(); });
    observer.observe(canvas);

    const spacing = 5;
    let last = performance.now();
    const draw = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt * (activeRef.current ? 1.05 : 0.62);
      const ease = 1 - Math.exp(-5 * dt);
      offsetX += (pointerRef.current.x * 32 - offsetX) * ease;
      offsetY += (pointerRef.current.y * 16 - offsetY) * ease;
      context.clearRect(0, 0, width, height);
      const cx = width * .54 + offsetX, cy = height / 2 + offsetY;
      const ry = Math.min(height * .362, width * .204) * (1 + .044 * Math.sin(time * 1.7));
      const rx = ry * (1.47 + .13 * Math.cos(time));
      context.fillStyle = '#fff';
      // A single positive radial contour keeps all lobes connected.
      for (let y = 2.5; y < height; y += spacing) {
        for (let x = 2.5; x < width; x += spacing) {
          const u = (x - cx) / rx, v = (y - cy) / ry;
          const r = Math.hypot(u, v);
          if (r > 1.36) continue;
          const d = Math.max(.45, r);
          const edge = 1 + .32 * fbm(u / d * .86, v / d * .86, time);
          const f = Math.max(0, Math.min(1, (edge - r) / .56));
          if (!f) continue;
          const intensity = f * f * (3 - 2 * f);
          context.globalAlpha = .12 + .88 * Math.sqrt(intensity);
          context.beginPath();
          context.arc(x, y, .28 + 1.86 * Math.sqrt(intensity), 0, Math.PI * 2);
          context.fill();
        }
      }
      if (animate) frame = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pointerRef,animate]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
