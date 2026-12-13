import { useEffect, useMemo, useRef, useState } from 'react';
import type { SearchResponse, SourceFilter, Track } from '../types';
import { useT } from '../i18n';
import { cn, formatTime, SOURCE_META } from '../utils';
import { CloseIcon, PlusIcon, SearchIcon } from './icons';
import { PlatformIcon } from './PlatformIcon';
import { SourceBadge } from './SourceBadge';
import { TrackCover } from './TrackCover';

const PLATFORMS: Array<{ key: Exclude<SourceFilter, 'all'>; label: string }> = [
  { key: 'soundcloud', label: 'SoundCloud' },
  { key: 'itunes', label: 'iTunes (Apple Music)' },
  { key: 'spotify', label: 'Spotify' },
  { key: 'yandex', label: 'Яндекс Музыка' },
];

/**
 * Верхний выезжающий поиск: капсула с платформами и живым списком результатов.
 * Не переключает вкладку — пользователь остаётся на текущем экране.
 */
export function SearchOverlay({
  open,
  onClose,
  query,
  onQuery,
  source,
  onSource,
  onPlay,
  onAdd,
  likedIds,
  currentId,
}: {
  open: boolean;
  onClose: () => void;
  query: string;
  onQuery: (value: string) => void;
  source: SourceFilter;
  onSource: (source: SourceFilter) => void;
  onPlay: (track: Track, list: Track[]) => void;
  onAdd: (track: Track) => void;
  likedIds: string[];
  currentId: string | null;
}) {
  const { t } = useT();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestRef = useRef(0);
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Живой поиск с задержкой и отбрасыванием устаревших ответов.
  useEffect(() => {
    if (!open) return;
    const requestId = ++requestRef.current;
    const clean = query.trim();
    if (clean.length < 2) {
      setResponse(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      window.api.search(clean, source)
        .then((result) => { if (requestId === requestRef.current) setResponse(result); })
        .catch((error: unknown) => {
          if (requestId !== requestRef.current) return;
          setResponse({ results: [], errors: { [source]: error instanceof Error ? error.message : String(error) } });
        })
        .finally(() => { if (requestId === requestRef.current) setLoading(false); });
    }, 480);
    return () => { ++requestRef.current;window.clearTimeout(timer); };
  }, [query, source, open]);

  const results = response?.results ?? [];
  const errors = Object.entries(response?.errors ?? {}) as Array<[SourceFilter, string]>;

  // Серое уточнение справа от запроса: артист верхнего результата.
  const suggestion = useMemo(() => {
    const top = results[0];
    if (!top?.artist) return '';
    const normalized = query.trim().toLowerCase();
    if (!normalized || normalized.includes(top.artist.toLowerCase())) return '';
    return top.artist;
  }, [results, query]);



  const showPanel = query.trim().length >= 2;

  return (
    <div
      inert={!open}
      className={`lotus-search fixed inset-0 z-[75] ${open ? 'is-open' : ''}`}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="mx-auto w-full max-w-[690px] px-6">
        <div className="search-drop">
          {/* Капсула поиска */}
          <div className="flex island-bar h-[56px] items-center gap-3 rounded-b-[24px] bg-[#060607] px-4 shadow-xl">
            <button
              onClick={() => (query ? onQuery('') : onClose())}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white"
              aria-label={query ? t('common.clear') : t('search.close')}
            >
              {query ? <CloseIcon size={16} /> : <SearchIcon size={16} />}
            </button>

            <div className="relative min-w-0 flex-1">
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => onQuery(event.target.value)}
                placeholder="Что включить?"
                spellCheck={false}
                className="w-full bg-transparent text-[16px] font-medium text-transparent caret-white outline-none placeholder:text-dim/70"
                aria-label={t('search.title')}
              />
              {query && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap text-[16px] font-medium">
                  <span className="text-white">{query}</span>
                  {suggestion && <span className="ml-1.5 truncate text-dim">{suggestion}</span>}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {PLATFORMS.map((platform) => {
                const active = source === platform.key;
                return (
                  <button
                    key={platform.key}
                    onClick={() => onSource(active ? 'all' : platform.key)}
                    title={platform.label}
                    aria-label={platform.label}
                    aria-pressed={active}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-full transition',
                      active ? 'bg-white/[0.12] ring-1 ring-white/25' : source === 'all' ? 'opacity-80 hover:bg-white/[0.07] hover:opacity-100' : 'opacity-35 hover:opacity-80',
                    )}
                  >
                    <PlatformIcon source={platform.key} size={20} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Живые результаты */}
          {showPanel && (
            <div className="search-panel mt-3 overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#0b0b0d]/95 shadow-[0_30px_90px_rgba(0,0,0,0.6)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-dim">
                <span>{loading ? t('common.loading') : `${t('search.resultsHint').split('—')[0]?.trim() || 'Результаты'} · ${results.length}`}</span>
                <span className="normal-case tracking-normal">{source === 'all' ? t('search.source.all') : SOURCE_META[source as Exclude<SourceFilter, 'all'>].label}</span>
              </div>

              <div className="max-h-[54vh] overflow-y-auto p-2">
                {errors.map(([key, message]) => (
                  <p key={key} className="px-3 py-1.5 text-[11px] text-amber-200/80">
                    <b>{key === 'all' ? 'Все' : SOURCE_META[key as Exclude<SourceFilter, 'all'>].label}:</b> {message}
                  </p>
                ))}

                {!loading && results.length === 0 && errors.length === 0 && (
                  <p className="px-3 py-6 text-center text-[12px] text-dim">{t('search.nothing')}</p>
                )}

                {results.map((track) => (
                  <div
                    key={`${track.source}-${track.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlay(track, results)}
                    onKeyDown={(event) => { if (event.key === 'Enter') onPlay(track, results); }}
                    className={cn(
                      'group flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-white/[0.06]',
                      track.id === currentId && 'bg-lime/[0.08]',
                    )}
                  >
                    <TrackCover src={track.artwork} artist={track.artist} title={track.title} className="h-11 w-11 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className={cn('truncate text-[13px] font-bold', track.id === currentId ? 'text-accent' : 'text-white')}>{track.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-dim">{track.artist}</p>
                    </div>
                    {likedIds.includes(track.id) && <span className="shrink-0 text-[10px] text-accent">♥</span>}
                    <SourceBadge source={track.source} compact />
                    <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-dim">{formatTime(track.duration)}</span>
                    <button
                      onClick={(event) => { event.stopPropagation(); onAdd(track); }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim opacity-0 transition hover:bg-lime hover:text-ink group-hover:opacity-100"
                      title="Добавить в медиатеку"
                      aria-label="Добавить в медиатеку"
                    >
                      <PlusIcon size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
