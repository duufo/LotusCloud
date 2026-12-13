import {PlatformIcon} from './PlatformIcon';
import type { SourceFilter } from '../types';
import { useT } from '../i18n';
import { cn } from '../utils';
import { SearchIcon } from './icons';

export function SearchBar({
  value,
  source,
  onChange,
  onSourceChange,
  onSubmit,
  placeholder,
  autoFocus = false,
}: {
  value: string;
  source: SourceFilter;
  onChange: (value: string) => void;
  onSourceChange: (source: SourceFilter) => void;
  onSubmit: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { t } = useT();
  const sources: Array<{ key: SourceFilter; label: string }> = [
    { key: 'all', label: t('common.all') },
    { key: 'soundcloud', label: 'SoundCloud' },
    { key: 'itunes', label: 'iTunes' },
    { key: 'spotify', label: 'Spotify' },
    { key: 'yandex', label: t('search.source.yandex') },
  ];

  return (
    <form
      className="flex min-w-0 items-center gap-3 rounded-pill border border-white/[0.06] bg-panel px-4 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <SearchIcon size={19} className="shrink-0 text-dim" />
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? t('search.placeholder')}
        className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-dim/70"
      />
      <div className="flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-3">
        {sources.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onSourceChange(item.key)}
            className={cn(
              'whitespace-nowrap rounded-pill px-3 py-1.5 text-[11px] font-bold transition',
              source === item.key
                ? 'bg-lime text-ink shadow-glow'
                : 'text-dim hover:bg-white/[0.07] hover:text-white',
            )}
          >
            {item.key!=='all'&&<PlatformIcon source={item.key} size={15} className="mr-1 inline-block"/>}{item.label}
          </button>
        ))}
      </div>
    </form>
  );
}
