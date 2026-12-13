import {PlatformIcon} from '../components/PlatformIcon';
import type { SearchResponse, SourceFilter, Track } from '../types';
import { useT } from '../i18n';
import { pixelCount } from '../utils';
import { SearchBar } from '../components/SearchBar';
import { TrackRow, type RowAction } from '../components/TrackRow';
import { AlertIcon, ImportIcon, PlusIcon } from '../components/icons';
import { SOURCE_META } from '../utils';

export function SearchView({
  query,
  source,
  onQuery,
  onSource,
  onSubmit,
  response,
  loading,
  searched,
  onPlay,
  onAdd,
  onRowAction,
  onImport,
  likedIds,
  currentId,
  isPlaying,
}: {
  query: string;
  source: SourceFilter;
  onQuery: (value: string) => void;
  onSource: (source: SourceFilter) => void;
  onSubmit: () => void;
  response: SearchResponse | null;
  loading: boolean;
  searched: boolean;
  onPlay: (track: Track) => void;
  onAdd: (track: Track) => void;
  onRowAction: (action: RowAction, track: Track) => void;
  onImport: (url: string) => void;
  likedIds: string[];
  currentId: string | null;
  isPlaying: boolean;
}) {
  const { t } = useT();
  const results = response?.results ?? [];
  const errors = Object.entries(response?.errors ?? {}) as Array<[SourceFilter, string]>;
  const looksLikeLink = /^https?:\/\//i.test(query.trim());

  return (
    <div className="relative h-full overflow-y-auto px-8 pb-36 pt-2">
      <div className="aurora" style={{ ['--aurora-a' as string]: '#153c7d', ['--aurora-b' as string]: '#162c5c' }} />

      <div className="relative z-10 mx-auto max-w-[1100px]">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <div className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.24em] text-accent">Гибридный поиск</div>
            <h1 className="text-[52px] font-extrabold leading-none tracking-[-0.04em] text-white">{t('search.title')}</h1>
          </div>
          <span className="font-pixel text-[24px] text-accent">{pixelCount(results.length, 3)}</span>
        </div>

        <SearchBar value={query} source={source} onChange={onQuery} onSourceChange={onSource} onSubmit={onSubmit} autoFocus />

        {looksLikeLink && (
          <button
            onClick={() => onImport(query.trim())}
            className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-lime/25 bg-lime/[0.07] px-5 py-4 text-left text-sm text-white hover:bg-lime/[0.12]"
          >
            <ImportIcon size={20} className="text-accent" />
            <span className="flex-1">{t('search.importLink')}</span>
            <span className="font-bold text-accent">{t('search.import')}</span>
          </button>
        )}

        {errors.map(([sourceKey, message]) => (
          <div key={sourceKey} className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[12px] text-amber-100/80">
            <AlertIcon size={17} className="mt-0.5 shrink-0 text-amber-300" />
            <span><b>{(sourceKey === 'all' ? 'Все источники' : SOURCE_META[sourceKey].label)}:</b> {message}</span>
          </div>
        ))}

        {loading && (
          <div className="mt-6 space-y-2">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="h-[74px] animate-pulse rounded-row bg-panel/80" />
            ))}
          </div>
        )}

        {!loading && searched && results.length === 0 && errors.length === 0 && (
          <div className="mt-8 rounded-card border border-dashed border-white/10 px-6 py-16 text-center">
            <p className="text-lg font-bold text-white">{t('search.nothing')}</p>
            <p className="mt-2 text-sm text-dim">{t('search.tryOther')}</p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="mt-6">
            <div className="mb-3 flex items-center justify-between text-[11px] text-dim">
              <span>{t('search.resultsHint')}</span>
              <span>{t('search.autoSource')}</span>
            </div>
            <div className="space-y-2">
              {results.map((track) => (
                <div key={`${track.source}-${track.id}`} className="group/row relative">
                  <TrackRow
                    track={track}
                    active={track.id === currentId}
                    playing={isPlaying}
                    liked={likedIds.includes(track.id)}
                    onPlay={onPlay}
                    onAction={onRowAction}
                  />
                  <button
                    onClick={() => onAdd(track)}
                    className="absolute right-14 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-panel2 text-accent opacity-0 transition group-hover/row:opacity-100 hover:bg-lime hover:text-ink"
                    title="Добавить в медиатеку"
                    aria-label="Добавить в медиатеку"
                  >
                    <PlusIcon size={17} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {!searched && (
          <div className="mt-10 grid grid-cols-2 gap-4">
            {(['soundcloud', 'spotify', 'yandex','itunes'] as const).map((item) => (
              <button
                key={item}
                onClick={() => {
                  onSource(item);
                  onSubmit();
                }}
                className="rounded-card border border-white/[0.06] bg-panel p-5 text-left transition hover:border-lime/25"
              >
                <span className="text-sm font-extrabold text-white"><PlatformIcon source={item} className="mr-2 inline-block"/>{SOURCE_META[item].label}</span>
                <p className="mt-2 text-[11px] leading-relaxed text-dim">
                  {item === 'soundcloud' ? 'Метаданные и поток напрямую из SoundCloud' : item === 'spotify' ? 'Метаданные Spotify + гибридный аудиопоток' : item==='itunes'?'Метаданные Apple Music + гибридный поток':'Метаданные Яндекс Музыки + гибридный поток'}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
