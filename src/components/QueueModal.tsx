import {Rail} from '../components/Rail';
import { WaveProgress } from './WaveProgress';
import { useState } from 'react';
import type { Track } from '../types';
import type { PlayerApi } from '../hooks/usePlayer';
import { useT } from '../i18n';
import { cn, formatTime } from '../utils';
import {
  CloseIcon,
  HeartIcon,
  MoreIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  SettingsIcon,
  ShuffleIcon,
  SourceIcon,
  TrashIcon,
  VolumeIcon,
  VolumeMuteIcon,
} from './icons';
import { SourceBadge } from './SourceBadge';
import { TrackCover } from './TrackCover';

/**
 * Экран очереди по референсу: сверху текущий трек с крупной обложкой,
 * прогрессом, управлением и громкостью, снизу единая панель со списком.
 */
export function QueueModal({
  player,
  liked,
  onToggleLike,
  onAddToPlaylist,
  onOpenSettings,
  onClose,
}: {
  player: PlayerApi;
  liked: boolean;
  onToggleLike: () => void;
  onAddToPlaylist: (track: Track) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const current = player.current;
  if (!current) return null;

  const total = player.duration || current.duration || 0;
  const upcoming = player.queue
    .map((track, index) => ({ track, index }))
    .filter((item) => item.index > player.index);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-5 backdrop-blur-sm" onClick={onClose}>
      <div
        className="fade-up flex h-[90vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0b0d] shadow-card"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Верхняя половина: обложка слева, управление справа. */}
        <div className="flex shrink-0 flex-col gap-6 p-6 lg:flex-row">
          <div className="relative mx-auto aspect-square w-full max-w-[320px] shrink-0 overflow-hidden rounded-[24px] shadow-[0_24px_70px_rgba(0,0,0,0.5)] lg:mx-0">
            <TrackCover src={current.artwork} artist={current.artist} title={current.title} alt={current.title} className="h-full w-full" />
            <div className="absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/10" />
            <button
              onClick={() => onAddToPlaylist(current)}
              className="absolute bottom-4 left-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition hover:bg-black/65"
              aria-label={t('common.playlist')}
            >
              <PlusIcon size={21} />
            </button>
            <button
              onClick={onToggleLike}
              className={cn('absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-md transition hover:bg-black/65', liked ? 'text-accent' : 'text-white')}
              aria-label={t('common.like')}
            >
              <HeartIcon size={21} filled={liked} className={liked ? 'heart-pop' : undefined} />
            </button>
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 key={current.id} className="track-enter truncate text-[30px] font-extrabold leading-tight text-white">{current.title}</h2>
                <p className="mt-1 flex items-center gap-2 truncate text-[14px] text-dim">
                  <SourceIcon size={14} /> {current.artist}
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white"
                aria-label="Закрыть очередь"
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div className="mt-6">
              <WaveProgress key={current.id} playing={player.isPlaying} progress={player.progress} onSeek={player.seek} />
              <div className="mt-1 flex justify-between font-pixel text-[10px] text-dim">
                <span>{formatTime(player.currentTime)}</span>
                <span>{formatTime(total)}</span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-center gap-8">
              <button onClick={player.cycleRepeat} className={cn('flex h-10 w-10 items-center justify-center rounded-full text-white/75 transition hover:text-white', player.repeat !== 'off' && 'text-accent')} aria-label={t('common.repeat')}>
                <RepeatIcon size={21} />
              </button>
              <button onClick={() => void player.previous()} className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-110" aria-label={t('common.previous')}>
                <PrevIcon size={25} />
              </button>
              <button
                onClick={() => void player.toggle()}
                className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-white text-[#161618] shadow-[0_10px_36px_rgba(0,0,0,0.45)] transition hover:scale-105 active:scale-95"
                aria-label={player.isPlaying ? t('common.pause') : t('common.play')}
              >
                {player.loading ? <span className="spin-slow h-6 w-6 rounded-full border-[3px] border-black/20 border-t-black" /> : player.isPlaying ? <PauseIcon size={25} /> : <PlayIcon size={25} />}
              </button>
              <button onClick={() => void player.next()} className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-110" aria-label={t('common.next')}>
                <NextIcon size={25} />
              </button>
              <button onClick={player.toggleShuffle} className={cn('flex h-10 w-10 items-center justify-center rounded-full text-white/75 transition hover:text-white', player.shuffle && 'text-accent')} aria-label={t('common.shuffle')}>
                <ShuffleIcon size={21} />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
              <button onClick={player.toggleMute} className="shrink-0 text-dim transition hover:text-white" aria-label={player.muted ? t('common.unmute') : t('common.mute')}>
                {player.muted ? <VolumeMuteIcon size={17} /> : <VolumeIcon size={17} />}
              </button>
              <Rail
                min={0}
                max={1}
                step={0.01}
                value={player.muted ? 0 : player.volume}
                onChange={(event) => player.setVolume(Number(event.target.value))}
                className="min-w-0 flex-1"
                aria-label={t('common.volume')}
              />
              <button onClick={() => { onClose(); onOpenSettings(); }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white" aria-label="Настройки">
                <SettingsIcon size={16} />
              </button>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime/15 text-accent" aria-label={t('common.queue')}>
                <QueueIcon size={16} />
              </span>
            </div>
          </div>
        </div>

        {/* Нижняя половина: единая панель со списком. */}
        <div className="mx-4 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-[#151517]">
          <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-dim">{t('queue.upNext', { count: upcoming.length })}</span>
            <div className="flex items-center gap-2">
              <span className="hidden text-[10px] text-dim sm:block">{t('queue.dragHint')}</span>
              <button
                onClick={() => player.clearQueue()}
                className="flex items-center gap-1.5 rounded-pill border border-white/10 px-3 py-1.5 text-[10px] font-bold text-dim transition hover:border-red-400/40 hover:text-red-400"
              >
                <TrashIcon size={12} /> {t('queue.clear')}
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {/* Текущий трек — подсвеченная плашка. */}
            <div className="flex items-center gap-4 rounded-xl bg-white/[0.08] px-3 py-3">
              <TrackCover src={current.artwork} artist={current.artist} title={current.title} className="h-[56px] w-[56px] shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-bold text-white">{current.title}</p>
                <p className="mt-0.5 truncate text-[12px] text-dim">{current.artist}</p>
              </div>
              <span className="shrink-0 text-accent"><span className="eq-bar-group flex h-4 items-end gap-[3px]"><span className="eq-bar" /><span className="eq-bar" /><span className="eq-bar" /></span></span>
              <SourceBadge source={current.source} compact />
              <button
                onClick={() => onAddToPlaylist(current)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white"
                aria-label={t('common.playlist')}
              >
                <PlusIcon size={17} />
              </button>
              <div className="relative shrink-0">
                <button
                  onClick={() => setMenuOpen((value) => !value)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-white"
                  aria-label="Действия с очередью"
                >
                  <MoreIcon size={17} />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 top-9 z-30 w-52 overflow-hidden rounded-2xl border border-white/10 bg-panel2 py-1.5 shadow-card">
                      <button onClick={() => { player.clearQueue(); setMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[12px] text-white/80 hover:bg-white/[0.07] hover:text-white">
                        <TrashIcon size={14} className="text-red-400" /> {t('queue.clear')}
                      </button>
                      <button onClick={() => { setMenuOpen(false); onClose(); }} className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-[12px] text-white/80 hover:bg-white/[0.07] hover:text-white">
                        <CloseIcon size={14} className="text-accent" /> Закрыть
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Следующие треки: крупные строки, drag & drop. */}
            {upcoming.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-dim">{t('queue.empty')}</p>
            ) : (
              <div className="mt-1 space-y-0.5">
                {upcoming.map(({ track, index }) => (
                  <div
                    key={`${track.id}-${index}`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(event) => { event.preventDefault(); setOverIndex(index); }}
                    onDragLeave={() => setOverIndex((value) => (value === index ? null : value))}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (dragIndex !== null) player.moveInQueue(dragIndex, index);
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
                    onClick={() => void player.playAt(index)}
                    className={cn(
                      'track-enter group flex cursor-grab items-center gap-4 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:bg-white/[0.05] active:cursor-grabbing',
                      overIndex === index && dragIndex !== null && dragIndex !== index && 'border-t-2 border-t-lime',
                      dragIndex === index && 'opacity-40',
                    )}
                  >
                    <TrackCover src={track.artwork} artist={track.artist} title={track.title} className="h-[52px] w-[52px] shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold text-white">{track.title}</p>
                      <p className="mt-0.5 truncate text-[12px] text-dim">{track.artist}</p>
                    </div>
                    <SourceBadge source={track.source} compact />
                    <span className="w-10 shrink-0 text-right text-[12px] tabular-nums text-dim">{formatTime(track.duration)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
