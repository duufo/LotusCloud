import { useMemo } from 'react';

const COLS = 72;
const ROWS = 7;

function seedFrom(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
}

export function Waveform({
  trackId,
  progress,
  onSeek,
}: {
  trackId: string;
  progress: number;
  onSeek: (ratio: number) => void;
}) {
  const shape = useMemo(() => {
    let seed = seedFrom(trackId);
    return Array.from({ length: COLS }, (_, column) =>
      Array.from({ length: ROWS }, (_, row) => {
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        const noise = (seed >>> 12) % 100;
        const wave = Math.sin((column / COLS) * Math.PI * 4 + row * 0.6) * 18;
        return noise > 30 - wave + Math.abs(row - 3) * 2;
      }),
    );
  }, [trackId]);

  const playedColumn = Math.floor(progress * COLS);

  return (
    <div
      className="dot-grid w-full cursor-pointer py-1"
      role="slider"
      aria-label="Прогресс воспроизведения"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      tabIndex={0}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') onSeek(Math.min(1, progress + 0.05));
        if (event.key === 'ArrowLeft') onSeek(Math.max(0, progress - 0.05));
      }}
    >
      {shape.map((column, columnIndex) =>
        column.map((visible, rowIndex) => {
          const played = columnIndex <= playedColumn;
          const head = columnIndex === playedColumn && (rowIndex === 3 || rowIndex === 4);
          return (
            <span
              key={`${columnIndex}-${rowIndex}`}
              className={head ? 'dot is-head' : played ? 'dot is-played' : 'dot'}
              style={{ opacity: visible ? 1 : 0.25 }}
            />
          );
        }),
      )}
    </div>
  );
}
