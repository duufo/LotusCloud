import { useEffect, useRef } from 'react';
import { useT } from '../i18n';
import type { ProgressStyle } from '../types';
import { cn } from '../utils';

/**
 * Прогресс-бар мини-плеера: «Волна» (медленная Material You синусоида),
 * «Обычный» (классическая линия) и «Точечный» (компактный матричный эквалайзер).
 * Клик и перетаскивание перематывают трек.
 */
export function WaveProgress({
  progress,
  playing,
  onSeek,
  variant = 'wave',
  className,
}: {
  progress: number;
  playing: boolean;
  onSeek: (ratio: number) => void;
  variant?: ProgressStyle;
  className?: string;
}) {
  const { t } = useT();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const variantRef = useRef(variant);
  variantRef.current = variant;
  const dragRef = useRef<number | null>(null);
  const displayRef = useRef(progress);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let frame = 0;
    let phase = 0, amplitude = 0, last = performance.now();

    const accent='#fafafa';

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const drawDots = (ratio: number) => {
      const middle = height / 2;
      const spacing = 7;
      const columns = Math.max(6, Math.floor(width / spacing));
      const rows = 5;
      const cell = 3.2;
      for (let column = 0; column < columns; column += 1) {
        const position = columns > 1 ? column / (columns - 1) : 0;
        const played = position <= ratio;
        const isHead = played && position + 1 / columns >= ratio;
        const wave = playingRef.current ? Math.sin(column * 0.42 + phase * 0.6) * 0.5 + 0.5 : 0.45;
        const active = 1 + Math.round(wave * (rows - 1));
        for (let row = 0; row < rows; row += 1) {
          const y = middle + (row - (rows - 1) / 2) * 6;
          context.beginPath();
          context.arc(2 + column * spacing, y, cell / 2, 0, Math.PI * 2);
          context.fillStyle = isHead && row < active ? '#ffffff' : played && row < active ? accent : 'rgba(140, 150, 180, 0.28)';
          context.fill();
        }
      }
    };

    const draw = () => {
      const now = performance.now();
      const dt = Math.min(.1, (now - last) / 1000);
      last = now;
      amplitude += ((playingRef.current ? 3.8 : 0) - amplitude) * (1 - Math.exp(-16 * dt));
      if (playingRef.current) phase += dt * 3.3;


      const target = dragRef.current ?? progressRef.current;
      if (dragRef.current !== null || Math.abs(target - displayRef.current) > .05) displayRef.current = target;
      else displayRef.current += (target - displayRef.current) * (1 - Math.exp(-17 * dt));
      const ratio = Math.max(0, Math.min(1, displayRef.current));
      const x = ratio * width;
      const middle = height / 2;

      context.clearRect(0, 0, width, height);
      const mode = variantRef.current;

      if(mode==='segments'){
        context.shadowBlur=0;
        for(let i=0;i<width;i+=12){
          context.fillStyle=i<x?accent:'rgba(255,255,255,.25)';
          context.beginPath();context.roundRect(i,middle-2,Math.min(9,width-i),4,2);context.fill();
        }
        frame=requestAnimationFrame(draw);return;
      }
      if (mode === 'dots') {
        drawDots(ratio);
        frame = requestAnimationFrame(draw);
        return;
      }

      context.shadowBlur = 0;
      // оставшаяся часть
      context.strokeStyle = 'rgba(140, 150, 180, 0.42)';
      context.lineWidth = mode==='slim'?1.5:3;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(Math.min(width, x + 5), middle);
      context.lineTo(width, middle);
      context.stroke();

      if (mode === 'neon') { context.shadowColor = accent; context.shadowBlur = 9; }
      // пройденная часть
      context.strokeStyle = accent;
      context.lineWidth = mode==='slim'?1.5:3.2;
      context.beginPath();
      if (mode === 'wave') {
        for (let px = 0; px <= x; px += 1.5) {
          const envelope = Math.min(1, px / 12, (x - px) / 12);
          const py = middle + Math.sin(px / 11 + phase) * amplitude * envelope;
          if (px === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        }
      } else {
        context.moveTo(0, middle);
        context.lineTo(x, middle);
      }
      context.stroke();

      context.fillStyle = accent;
      context.beginPath();
      context.arc(Math.max(6, Math.min(width - 6, x)), middle, mode==="slim"?3:6, 0, Math.PI * 2);
      context.fill();

      frame = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const ratioFromEvent = (event: React.PointerEvent<HTMLDivElement>): number => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  };

  return (
    <div
      ref={wrapRef}
      role="slider" tabIndex={0} aria-label={t('player.progress')}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}
      onKeyDown={event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        onSeek(event.key === 'Home' ? 0 : event.key === 'End' ? 1 : Math.max(0, Math.min(1, progress + (event.key === 'ArrowRight' ? .01 : -.01))));
      }}
      className={cn('cursor-pointer touch-none select-none py-1.5', className)}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = ratioFromEvent(event);
        displayRef.current = dragRef.current;
      }}
      onPointerMove={(event) => {
        if (dragRef.current === null) return;
        dragRef.current = ratioFromEvent(event);
        displayRef.current = dragRef.current;
      }}
      onPointerUp={(event) => {
        if (dragRef.current !== null) onSeek(ratioFromEvent(event));
        dragRef.current = null;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { dragRef.current = null; }}
    >
      <canvas ref={canvasRef} className="h-[22px] w-full" />
    </div>
  );
}
