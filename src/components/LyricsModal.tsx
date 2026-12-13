import { WaveProgress } from './WaveProgress';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Track } from '../types';
import type { PlayerApi } from '../hooks/usePlayer';
import { SOURCE_META, cn, formatTime } from '../utils';
import { useT } from '../i18n';
import {
  ChevronDownIcon,
  HeartIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  PrevIcon,
  RepeatIcon,
  ShuffleIcon,
  SourceIcon,
} from './icons';
import { WaveVisualizer } from './WaveVisualizer';
import { TrackCover } from './TrackCover';
import { ArtistAvatar } from './ArtistAvatar';

interface Line {
  time: number;
  text: string;
}

export function parseLrc(raw: string): Line[] {
  const lines: Line[] = [];
  const seen = new Set<string>();
  for (const row of raw.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text = row.replace(/\[[^\]]*\]/g, '').trim();
    if (!text) continue;
    for (const stamp of stamps) {
      const fraction = stamp[3] ? Number(`0.${stamp[3].padEnd(3, '0')}`) : 0;
      const time = Number(stamp[1]) * 60 + Number(stamp[2]) + fraction;
      // Дубли одной строки с тем же временем давали двойную подсветку.
      const key = `${time.toFixed(2)}|${text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({ time, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Единственный активный индекс: последняя строка с time <= currentTime
 * (следующая при этом гарантированно позже currentTime).
 */
export function findActiveLine(lines: Line[], time: number): number {
  let active = -1;
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index]!.time <= time) active = index;
    else break;
  }
  return active;
}

/** Обычный текст без таймкодов равномерно раскладывается по длительности трека. */
function plainToLines(plain: string, duration: number): Line[] {
  const rows = plain.split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
  const intro = 4;
  const end = Math.max(intro + rows.length, duration - 2);
  const step = (end - intro) / Math.max(1, rows.length);
  return rows.map((text, index) => ({ time: intro + index * step, text }));
}

/**
 * Точный индекс активной строки: между обновлениями currentTime (4 раза в
 * секунду) время интерполируется локально через rAF, поэтому строка
 * переключается ровно в такт песне, без запаздывания и перескоков.
 */
function useSmoothActiveIndex(lines: Line[], currentTime: number, playing: boolean): number {
  const [active, setActive] = useState(-1);
  const anchorRef = useRef({ value: currentTime, at: performance.now() });

  useEffect(() => {
    anchorRef.current = { value: currentTime, at: performance.now() };
  }, [currentTime]);

  useEffect(() => {
    setActive(-1);
    if (!lines.length) return;
    let frame = 0;
    let last = -2;
    const tick = () => {
      const anchor = anchorRef.current;
      const extra = playing ? Math.min(2, (performance.now() - anchor.at) / 1000) : 0;
      const time = anchor.value + extra;
      const next = findActiveLine(lines, time);
      if (next !== last) {
        last = next;
        setActive(next);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines, playing]);

  return active;
}

export function LyricsModal({
  track,
  currentTime,
  duration,
  onSeek,
  onClose,
  player,
  liked,
  onToggleLike,
  onAddToPlaylist,
  customCover = '',
  visualizer = '',
}: {
  track: Track;
  currentTime: number;
  duration: number;
  onSeek: (ratio: number) => void;
  onClose: () => void;
  player: PlayerApi;
  liked: boolean;
  onToggleLike: () => void;
  onAddToPlaylist: () => void;
  customCover?: string;
  visualizer?: string;
}) {
  const { t } = useT();
  const [state, setState] = useState<{ loading: boolean; synced: string | null; plain: string | null; source: string }>({
    loading: true, synced: null, plain: null, source: '',
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const autoScrollRef = useRef(true);
  const wheelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, synced: null, plain: null, source: '' });
    window.api.getLyrics(track)
      .then((result) => { if (!cancelled) setState({ loading: false, ...result }); })
      .catch(() => { if (!cancelled) setState({ loading: false, synced: null, plain: null, source: '' }); });
    return () => { cancelled = true; };
  }, [track]);

  const lines = useMemo(() => {
    if (state.synced) return parseLrc(state.synced);
    if (state.plain) return plainToLines(state.plain, duration || track.duration || 180);
    return [];
  }, [state.synced, state.plain, duration, track.duration]);

  const activeIndex = useSmoothActiveIndex(lines, currentTime, player.isPlaying);

  // Плавное центрирование активной строки в колонке.
  useEffect(() => {
    const container = containerRef.current;
    if (activeIndex < 0 || !container || !autoScrollRef.current) return;
    const node = container.querySelector<HTMLElement>(`[data-line="${activeIndex}"]`);
    if (!node) return;
    const top = node.offsetTop - container.clientHeight / 2 + node.offsetHeight / 2;
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, [activeIndex]);

  useEffect(() => () => {
    if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
  }, []);

  const onWheel = useCallback(() => {
    autoScrollRef.current = false;
    if (wheelTimerRef.current !== null) window.clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = window.setTimeout(() => { autoScrollRef.current = true; }, 4000);
  }, []);

  const artwork = customCover || track.artwork;
  const total = duration || track.duration || 0;
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0;
  const hasLyrics = lines.length > 0;
  const sourceLabel = SOURCE_META[track.source]?.label ?? track.source;

  const coverBlock = (
    <div className="relative aspect-square w-full overflow-hidden rounded-[28px] shadow-[0_30px_90px_rgba(0,0,0,0.55)]">
      <TrackCover src={artwork} artist={track.artist} title={track.title} alt={track.title} className="h-full w-full" />
      {visualizer && (
        <div className="visualizer-overlay pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: `url("${visualizer}")` }} />
      )}
      <div className="absolute inset-0 rounded-[28px] ring-1 ring-inset ring-white/10" />
      <button
        onClick={onAddToPlaylist}
        className="absolute bottom-4 left-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition hover:bg-black/60"
        aria-label={t('common.playlist')}
      >
        <PlusIcon size={22} />
      </button>
      <button
        onClick={onToggleLike}
        className={cn('absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-black/40 backdrop-blur-md transition hover:bg-black/60', liked ? 'text-accent' : 'text-white')}
        aria-label={t('common.like')}
      >
        <HeartIcon size={22} filled={liked} className={liked ? 'heart-pop' : undefined} />
      </button>
    </div>
  );

  const progressBlock = (
    <div className="w-full">
              <WaveProgress key={track.id} playing={player.isPlaying} progress={progress} onSeek={onSeek} />
      <div className="mt-1 flex justify-between font-pixel text-[10px] text-white/60">
        <span>{formatTime(currentTime)}</span>
        <span>{formatTime(total)}</span>
      </div>
    </div>
  );

  const controlsBlock = (
    <div className="flex items-center justify-center gap-7">
      <button onClick={player.toggleShuffle} className={cn('flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition hover:text-white', player.shuffle && 'text-accent')} aria-label={t('common.shuffle')}>
        <ShuffleIcon size={20} />
      </button>
      <button onClick={() => void player.previous()} className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-110" aria-label={t('common.previous')}>
        <PrevIcon size={24} />
      </button>
      <button
        onClick={() => void player.toggle()}
        className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-white text-[#161618] shadow-[0_10px_40px_rgba(0,0,0,0.4)] transition hover:scale-105 active:scale-95"
        aria-label={player.isPlaying ? t('common.pause') : t('common.play')}
      >
        {player.loading ? <span className="spin-slow h-6 w-6 rounded-full border-[3px] border-black/20 border-t-black" /> : player.isPlaying ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
      </button>
      <button onClick={() => void player.next()} className="flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:scale-110" aria-label={t('common.next')}>
        <NextIcon size={24} />
      </button>
      <button onClick={player.cycleRepeat} className={cn('flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition hover:text-white', player.repeat !== 'off' && 'text-accent')} aria-label={t('common.repeat')}>
        <RepeatIcon size={20} />
      </button>
    </div>
  );

  return (
    <div
      className="karaoke-bg fixed inset-0 z-[80] overflow-hidden"
      style={{ ['--karaoke-cover' as string]: `url("${artwork}")` }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="karaoke-vignette" />

      <button
        onClick={onClose}
        className="absolute left-6 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        aria-label={t('lyrics.close')}
      >
        <ChevronDownIcon size={20} />
      </button>

      {!state.loading && hasLyrics ? (
        /* Караоке: слева плеер, справа синхронный текст. */
        <div className="relative z-10 mx-auto grid h-full max-w-[1500px] grid-cols-1 items-center gap-8 px-10 py-10 lg:grid-cols-[minmax(340px,470px)_1fr] lg:gap-20">
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[440px]">{coverBlock}</div>
            <div className="mt-6 w-full max-w-[440px]">
              <h2 key={track.id} className="track-enter truncate text-center text-[26px] font-extrabold leading-tight text-white lg:text-left">{track.title}</h2>
              <p className="mt-1.5 flex items-center justify-center gap-2 text-[14px] text-white/70 lg:justify-start">
                <ArtistAvatar name={track.artist} size={18} /> <SourceIcon size={14} /> {track.artist} <span className="text-white/35">· {sourceLabel}</span>
              </p>
              {state.source && <p className="mt-1 text-center text-[10px] text-dim lg:text-left">{state.source}</p>}
            </div>
            <div className="mt-5 w-full max-w-[440px]">{progressBlock}</div>
            <div className="mt-5">{controlsBlock}</div>
            <WaveVisualizer getAnalyser={player.getAnalyser} playing={player.isPlaying} height={44} className="mt-2 w-full max-w-[440px]" />
          </div>

          <div className="flex h-full min-h-0 flex-col">
            <div className="mb-4 flex h-8 items-center gap-1.5 text-white/60">
              <span className="h-2 w-2 rounded-full bg-current" />
              <span className="h-2 w-2 rounded-full bg-current" />
              <span className="h-2 w-2 rounded-full bg-current" />
            </div>
            <div ref={containerRef} onWheel={onWheel} className="karaoke-lyrics relative min-h-0 flex-1 overflow-y-auto pr-6">
              {lines.map((line, index) => {
                // Строго одна активная строка: все остальные приглушены до 0.35.
                const isActive = index === activeIndex;
                return (
                  <button
                    key={`${line.time}-${index}`}
                    data-line={index}
                    data-active={isActive ? 'true' : 'false'}
                    onClick={() => { if (total > 0) onSeek(line.time / total); }}
                    style={{ opacity: isActive ? 1 : 0.35 }}
                    className={cn(
                      // Opacity без transition: в любой момент яркая ровно одна строка.
                      'block w-full py-3 text-left text-[30px] font-extrabold leading-[1.25] text-white transition-transform duration-300 xl:text-[38px]',
                      isActive ? 'translate-x-1 drop-shadow-[0_2px_18px_rgba(0,0,0,0.5)]' : 'translate-x-0',
                    )}
                  >
                    {line.text}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Текста нет (или он ещё ищется) — центрированный полноэкранный плеер. */
        <div key={state.loading ? 'loading' : 'player'} className="fade-up relative z-10 flex h-full flex-col items-center justify-center gap-5 px-6">
          <div className="w-[min(44vh,400px)]">{coverBlock}</div>

          <div className="w-full max-w-[420px] text-center">
            <h2 className="truncate text-[24px] font-extrabold leading-tight text-white">{track.title}</h2>
            <p className="mt-1.5 flex items-center justify-center gap-2 text-[13px] text-white/70">
              <ArtistAvatar name={track.artist} size={17} /> <SourceIcon size={14} /> {track.artist} <span className="text-white/35">· {sourceLabel}</span>
            </p>
            {state.loading && <p className="mt-2 text-[11px] text-dim">{t('lyrics.searching')}</p>}
          </div>

          <div className="w-full max-w-[420px]">{progressBlock}</div>
          {controlsBlock}
          <WaveVisualizer getAnalyser={player.getAnalyser} playing={player.isPlaying} height={56} className="mt-1 w-full max-w-[520px] opacity-80" />
        </div>
      )}
    </div>
  );
}
