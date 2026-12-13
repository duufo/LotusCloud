import type { ImportResponse } from '../types';
import { useT } from '../i18n';
import { formatTime, SOURCE_META } from '../utils';
import { AlertIcon, ImportIcon, LibraryIcon, SparklesIcon } from '../components/icons';
import { SourceBadge } from '../components/SourceBadge';
import { TrackCover } from '../components/TrackCover';

export function ImportView({
  url,
  onUrl,
  onParse,
  onSave,
  onCancel,
  onOpenLibrary,
  loading,
  preview,
}: {
  url: string;
  onUrl: (value: string) => void;
  onParse: () => void;
  onSave: () => void;
  onCancel: () => void;
  onOpenLibrary: () => void;
  loading: boolean;
  preview: (ImportResponse & { warning?: string }) | null;
}) {
  const { t } = useT();
  return (
    <div className="relative h-full overflow-y-auto px-8 pb-36 pt-2">
      <div className="aurora" style={{ ['--aurora-a' as string]: '#4b2384', ['--aurora-b' as string]: '#123d7a' }} />

      <div className="relative z-10 mx-auto max-w-[980px]">
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-accent">
            <SparklesIcon size={15} /> Перенос музыки
          </div>
          <h1 className="text-[52px] font-extrabold leading-none tracking-[-0.04em] text-white">{t('import.title')}</h1>
          <p className="mt-3 max-w-xl text-sm text-dim">
            {t('import.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {(['spotify', 'yandex', 'soundcloud'] as const).map((source) => (
            <div key={source} className="rounded-card border border-white/[0.06] bg-panel p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-white">{SOURCE_META[source].label}</span>
                <span className="h-3 w-3 rounded-full" style={{ background: SOURCE_META[source].color }} />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-dim">
                {source === 'spotify'
                  ? 'open.spotify.com/track/… или /playlist/…'
                  : source === 'yandex'
                    ? 'music.yandex.ru/album/…/track/…'
                    : 'soundcloud.com/…/… или /sets/…'}
              </p>
            </div>
          ))}
        </div>

        <form
          className="mt-6 flex gap-3 rounded-card border border-white/[0.07] bg-panel/70 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            onParse();
          }}
        >
          <input
            autoFocus
            value={url}
            onChange={(event) => onUrl(event.target.value)}
            placeholder={t('home.quickImportPlaceholder')}
            className="min-w-0 flex-1 rounded-pill border border-white/[0.07] bg-page/70 px-5 py-3.5 text-sm text-white outline-none placeholder:text-dim/70 focus:border-lime/50"
          />
          <button disabled={loading || !url.trim()} className="flex items-center gap-2 rounded-pill bg-lime px-6 text-sm font-extrabold text-ink transition disabled:opacity-40">
            <ImportIcon size={17} /> {loading ? t('common.loading') : t('home.transfer')}
          </button>
        </form>

        {preview && (
          <div className="mt-6 rounded-card border border-lime/20 bg-panel/80 p-6 fade-up">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold text-white">{preview.name}</h2>
                  <SourceBadge source={preview.source} />
                </div>
                <p className="mt-1 text-[12px] text-dim">{t('import.found', { count: preview.tracks.length })}</p>
              </div>
              <button onClick={onOpenLibrary} className="flex items-center gap-2 text-[12px] text-dim hover:text-accent">
                <LibraryIcon size={16} /> {t('import.openLibrary')}
              </button>
            </div>

            {preview.warning && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[12px] text-amber-100/80">
                <AlertIcon size={16} className="mt-0.5 shrink-0 text-amber-300" />
                {preview.warning}
              </div>
            )}

            <div className="max-h-[280px] space-y-1.5 overflow-y-auto pr-1">
              {preview.tracks.map((track, index) => (
                <div key={track.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2">
                  <span className="w-5 text-center font-pixel text-[9px] text-dim">{String(index + 1).padStart(2, '0')}</span>
                  <TrackCover src={track.artwork} artist={track.artist} title={track.title} className="h-9 w-9 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-white">{track.title}</span>
                    <span className="block truncate text-[11px] text-dim">{track.artist} · {formatTime(track.duration)}</span>
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex gap-3">
              <button onClick={onSave} className="flex-1 rounded-xl bg-lime py-3 text-sm font-extrabold text-ink transition hover:shadow-glow">
                {t('import.save')}
              </button>
              <button onClick={onCancel} className="rounded-xl border border-white/10 px-5 text-sm text-dim hover:text-white">{t('common.cancel')}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
