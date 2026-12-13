import type { ImportResponse } from '../types';
import { useT } from '../i18n';
import { formatTime } from '../utils';
import { CloseIcon, ImportIcon } from './icons';
import { PlatformIcon } from './PlatformIcon';
import { SourceBadge } from './SourceBadge';
import { TrackCover } from './TrackCover';

/** Встроенная панель импорта по ссылке (открывается из Медиатеки и Главной). */
export function ImportModal({
  url,
  onUrl,
  progress,
  onParse,
  onSave,
  onClose,
  loading,
  preview,
}: {
  url: string;
  onUrl: (value: string) => void;
  progress?: {done:number;total:number};
  onParse: () => void;
  onSave: () => void;
  onClose: () => void;
  loading: boolean;
  preview: ImportResponse | null;
}) {
  const { t } = useT();

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fade-up flex max-h-[82vh] w-full max-w-[620px] flex-col overflow-hidden rounded-card border border-white/10 bg-panel shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime text-ink"><ImportIcon size={17} /></span>
            <h3 className="text-[15px] font-extrabold text-white">Импорт по ссылке</h3>
            <PlatformIcon source="soundcloud"/><PlatformIcon source="spotify"/><PlatformIcon source="yandex"/>
          </div>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white" aria-label="Закрыть">
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <p className="mb-3 text-[11px] leading-relaxed text-dim">
            Вставьте ссылку на трек или плейлист SoundCloud, Spotify или Яндекс Музыки.
          </p>
          <form
            className="flex gap-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (url.trim()) onParse();
            }}
          >
            <input
              value={url}
              onChange={(event) => onUrl(event.target.value)}
              autoFocus
              placeholder="https://music.yandex.ru/album/…"
              className="min-w-0 flex-1 rounded-pill border border-white/[0.07] bg-page/70 px-5 py-3 text-sm text-white outline-none placeholder:text-dim/70 focus:border-lime/50"
            />
            <button disabled={loading || !url.trim()} className="rounded-pill bg-lime px-5 text-[12px] font-extrabold text-ink transition hover:shadow-glow disabled:opacity-50">
              {loading ? t('common.loading') : 'Разобрать'}
            </button>
          </form>

          {loading && (
            <div className="mt-5 space-y-2">
              {progress ? <><div className="text-sm">Импортировано {progress.done} из {progress.total} треков…</div>
              <progress className="w-full accent-lime" max={progress.total} value={progress.done}/></> : [0, 1, 2].map((item) => <div key={item} className="h-[58px] animate-pulse rounded-row bg-panel2/80" />)}
            </div>
          )}

          {!loading && preview && (
            <div className="mt-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold text-white">{preview.name}</p>
                  <p className="mt-0.5 text-[10px] text-dim">{preview.tracks.length} треков готово к импорту</p>
                </div>
                <SourceBadge source={preview.source} />
              </div>
              {preview.warning && <p className="mb-3 rounded-xl bg-amber-400/10 px-3 py-2 text-[10px] text-amber-200">{preview.warning}</p>}
              <div className="max-h-[34vh] space-y-1.5 overflow-y-auto pr-1">
                {preview.tracks.map((track, index) => (
                  <div key={`${track.id}-${index}`} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-2.5 py-2">
                    <span className="w-4 shrink-0 text-center font-pixel text-[8px] text-dim">{index + 1}</span>
                    <TrackCover src={track.artwork} artist={track.artist} title={track.title} className="h-9 w-9 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold text-white">{track.title}</span>
                      <span className="block truncate text-[10px] text-dim">{track.artist}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-dim">{track.duration ? formatTime(track.duration) : '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {preview && !loading && (
          <div className="flex shrink-0 justify-end gap-2.5 border-t border-white/[0.06] px-5 py-4">
            <button onClick={onClose} className="rounded-pill border border-white/10 px-5 py-2.5 text-[12px] font-bold text-dim transition hover:text-white">
              {t('common.cancel')}
            </button>
            <button onClick={onSave} className="rounded-pill bg-lime px-5 py-2.5 text-[12px] font-extrabold text-ink transition hover:shadow-glow">
              Сохранить в медиатеку
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
