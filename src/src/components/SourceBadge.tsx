import type { Source } from '../types';
import { SOURCE_META } from '../utils';
import { PLATFORM_ICONS, PlatformIcon } from './PlatformIcon';

export function SourceBadge({ source, compact = false }: { source: Source; compact?: boolean }) {
  const meta = SOURCE_META[source];

  // Для известных платформ показываем оригинальный логотип вместо текстового чипа.
  if (PLATFORM_ICONS[source]) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5" title={meta.label}>
        <PlatformIcon source={source} size={compact ? 18 : 16} />
        {!compact && <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: meta.color }}>{meta.label}</span>}
      </span>
    );
  }

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md border font-bold uppercase tracking-wide"
      style={{
        color: meta.color,
        borderColor: `${meta.color}55`,
        backgroundColor: `${meta.color}14`,
        fontSize: compact ? 8 : 9,
        lineHeight: 1,
        padding: compact ? '3px 5px' : '4px 7px',
      }}
      title={meta.label}
    >
      {compact ? meta.short : meta.label}
    </span>
  );
}
