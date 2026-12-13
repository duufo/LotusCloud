import {createPortal} from 'react-dom';
import {TonePanel} from './TonePanel';
import {DislikeIcon} from './icons';
import {Rail} from '../components/Rail';
import type { Settings } from '../types';
import { WaveVisualizer } from './WaveVisualizer';
import { useState } from 'react';
import type { EqPreset, ProgressStyle } from '../types';
import type { PlayerApi } from '../hooks/usePlayer';
import { useT } from '../i18n';
import { cn, formatTime } from '../utils';
import { TrackCover } from './TrackCover';
import { ArtistAvatar } from './ArtistAvatar';
import {
  ExpandIcon,
  HeartIcon,
  MicIcon,
  MoonIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SlidersIcon,
  SourceIcon,
  VolumeIcon,
  VolumeMuteIcon,
} from './icons';
import { WaveProgress } from './WaveProgress';

export function MiniPlayer({
  shellRef,
  settings,
  player,
  liked,
  onToggleLike,
  onOpenFull,
  onLyrics,
  progressStyle = 'wave',
  customCover = '',
  disliked, onDislike,
  onEq,
}: {
  shellRef?: React.Ref<HTMLDivElement>;
  settings: Settings;
  player: PlayerApi;
  liked: boolean;
  onToggleLike: () => void;
  onOpenFull: () => void;
  onLyrics: () => void;
  progressStyle?: ProgressStyle;
  customCover?: string;
  disliked?:boolean;onDislike:()=>void;
  onEq:(patch:Partial<Settings>)=>void;
}) {
  const { t } = useT();
  const visible=(id:import('../miniButtons').MiniButton)=>settings.miniButtons?.[id]!==false;
  const width=settings.miniWidth??(settings.miniLayout==='classic'||settings.miniLayout==='studio'?100:94);
  const controls=(['shuffle','previous','play','next','repeat'] as const).filter(visible).length;
  const tools=(['lyrics','queue','source','sleep','tone','mute','expand'] as const).filter(visible).length;
  const minimum=162+Number(visible('like'))*38+Number(visible('dislike'))*32+Math.max(146,controls*42)+tools*38+Number(visible('volume'))*70;
  const [panel, setPanel] = useState<'sleep' | 'eq' | null>(null);
  const track = player.current;
  if (!track) return null;

  const total = player.duration || track.duration || 0;
  const artwork = customCover || track.artwork;

  return (
    <>
      <div ref={shellRef} data-fill={settings.miniFill} data-round={settings.miniRound} className="mini-shell fixed bottom-0 z-40" data-layout={settings.miniLayout??'classic'} data-playing={player.isPlaying}
        style={{
          width:'min(100%, max('+minimum+'px, '+width+'%))',
          '--mini-h': (settings.miniHeight ?? 96)+'px',
          '--mini-r': (settings.miniRadius ?? (settings.miniLayout==='classic'||!settings.miniLayout?0:36))+'px',
          '--mini-alpha': (settings.miniOpacity??86)/100,
          '--mini-glass':settings.miniBlur===false?'none':'blur(20px) saturate(160%)',
        } as React.CSSProperties}>
        {settings.miniFill==='blur'&&<div className="dock-art"><TrackCover src={artwork} title={track.title} artist={track.artist} className="h-full w-full"/></div>}
        {settings.miniProgress&&<div className="dock-fill" style={{clipPath:'inset(0 '+(100-player.progress*100)+'% 0 0)'}}/>}
        {settings.miniLayout==='studio' && <WaveVisualizer playing={player.isPlaying} getAnalyser={player.getAnalyser} height={settings.miniHeight??96} className="pointer-events-none absolute inset-0 w-full opacity-50"/>}
        <div className="mini-inner relative flex items-center gap-5 px-5">
          {/* Левая колонка: обложка, трек, артист, лайк */}
          <div className="flex w-[30%] min-w-0 max-w-[360px] items-center gap-3">
            <button onClick={onOpenFull} className="cover-glow h-[58px] w-[58px] shrink-0 overflow-hidden rounded-xl" aria-label={t('common.expand')}>
              <TrackCover key={track.id} src={artwork} artist={track.artist} title={track.title} className="h-full w-full" />
            </button>
            <div className="min-w-0 flex-1">
              <button key={track.id} onClick={onOpenFull} className="track-enter block w-full truncate text-left text-[14px] font-extrabold text-white">{track.title}</button>
              <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-dim">
                <ArtistAvatar name={track.artist} size={15} />
                <span className="truncate">{track.artist}</span>
              </span>
            </div>
            {visible("dislike") && <button
              onClick={onDislike} aria-pressed={disliked} className="mini-dislike" title={disliked?'Вернуть в рекомендации':'Не нравится'} aria-label="Не нравится"><DislikeIcon size={18}/></button>}
            {visible("like") && <button onClick={onToggleLike}
              className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition', liked ? 'text-accent' : 'text-dim hover:text-white')}
              aria-label={t('common.like')}
            >
              <HeartIcon size={19} filled={liked} className={liked ? 'heart-pop' : undefined} />
            </button>}
          </div>

          {/* Центральная колонка: управление + волнистый прогресс */}
          <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
            <div className="flex items-center gap-4">
              {visible("shuffle") && <button
                onClick={player.toggleShuffle}
                className={cn('relative flex h-9 w-9 items-center justify-center rounded-full transition', player.shuffle ? 'text-accent' : 'text-dim hover:text-white')}
                aria-label={t('common.shuffle')}
              >
                <ShuffleIcon size={18} />
                {player.shuffle && <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-lime" />}
              </button>}
              {visible("previous") && <button onClick={() => void player.previous()} className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:text-accent" aria-label={t('common.previous')}>
                <PrevIcon size={22} />
              </button>}
              {visible("play") && <button
                onClick={() => void player.toggle()}
                className="btn-glow flex h-11 w-11 items-center justify-center rounded-full bg-lime text-ink shadow-glow transition hover:scale-105 active:scale-95"
                aria-label={player.isPlaying ? t('common.pause') : t('common.play')}
              >
                {player.loading
                  ? <span className="spin-slow h-5 w-5 rounded-full border-[2.5px] border-ink/20 border-t-ink" />
                  : player.isPlaying ? <PauseIcon size={21} /> : <PlayIcon size={21} />}
              </button>}
              {visible("next") && <button onClick={() => void player.next()} className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:text-accent" aria-label={t('common.next')}>
                <NextIcon size={22} />
              </button>}
              {visible("repeat") && <button
                onClick={player.cycleRepeat}
                className={cn('relative flex h-9 w-9 items-center justify-center rounded-full transition', player.repeat !== 'off' ? 'text-accent' : 'text-dim hover:text-white')}
                aria-label={t('common.repeat')}
              >
                <RepeatIcon size={18} />
                {player.repeat === 'one' && <span className="absolute -right-0.5 -top-1 font-pixel text-[8px] text-accent">1</span>}
              </button>}
            </div>

            <div className="flex w-full max-w-[620px] items-center gap-2.5">
              <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-dim">{formatTime(player.currentTime)}</span>
              <WaveProgress
                progress={player.progress}
                playing={player.isPlaying}
                onSeek={player.seek}
                variant={progressStyle}
                className="min-w-0 flex-1"
              />
              <span className="w-10 shrink-0 text-[10px] tabular-nums text-dim">{formatTime(total)}</span>
            </div>
          </div>

          {/* Правая колонка: текст, очередь, источник, громкость, полный плеер */}
          <div className="flex w-[30%] min-w-0 max-w-[400px] items-center justify-end gap-1">
            {visible("lyrics") && <button onClick={onLyrics} className="flex h-9 w-9 items-center justify-center rounded-full text-dim transition hover:text-white" aria-label={t('common.lyrics')} title={t('common.lyrics')}>
              <MicIcon size={18} />
            </button>}
            {visible("queue") && <button onClick={onOpenFull} className="flex h-9 w-9 items-center justify-center rounded-full text-dim transition hover:text-white" aria-label={t('player.nowPlaying')} title={t('player.nowPlaying')}>
              <QueueIcon size={18} />
            </button>}
            {visible("source") && <button
              onClick={() => track.sourceUrl && void window.api.openExternal(track.sourceUrl)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-dim transition hover:text-white"
              aria-label={t('common.source')}
              title={`${t('common.source')}: ${player.via || track.source}`}
            >
              <SourceIcon size={18} />

            </button>}
            {/* Таймер сна */}
            {visible("sleep") && <div className="relative">
              <button
                onClick={() => setPanel(panel === 'sleep' ? null : 'sleep')}
                className={cn('relative flex h-9 w-9 items-center justify-center rounded-full transition hover:text-white', player.sleepMode !== 'off' ? 'text-accent' : 'text-dim')}
                aria-label="Таймер сна"
                title="Таймер сна"
              >
                <MoonIcon size={18} />
                {player.sleepMode !== 'off' && (
                  <span className="absolute right-0 top-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-lime px-1 font-pixel text-[7px] text-ink">
                    {player.sleepMode === 'track' ? '∞' : player.sleepMode}
                  </span>
                )}
              </button>
              {panel === 'sleep' && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setPanel(null)} />
                  <div className="absolute bottom-[calc(100%+10px)] right-0 z-50 w-[210px] rounded-2xl border border-white/10 bg-panel p-2 shadow-card">
                    <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-dim">Таймер сна</p>
                    {([
                      { key: 'off', label: 'Выключен' },
                      { key: '15', label: '15 минут' },
                      { key: '30', label: '30 минут' },
                      { key: '60', label: '60 минут' },
                      { key: 'track', label: 'До конца трека' },
                    ] as const).map((option) => (
                      <button
                        key={option.key}
                        onClick={() => { player.setSleepMode(option.key); setPanel(null); }}
                        className={cn('flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-[12px] font-bold transition', player.sleepMode === option.key ? 'bg-lime/15 text-accent' : 'text-dim hover:bg-white/[0.06] hover:text-white')}
                      >
                        {option.label}
                        {player.sleepMode === option.key && <span className="h-1.5 w-1.5 rounded-full bg-lime" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>}

            {/* Эквалайзер */}
            {visible("tone") && <div className="relative">
              <button
                onClick={() => setPanel(panel === 'eq' ? null : 'eq')}
                className={cn('flex h-9 w-9 items-center justify-center rounded-full transition hover:text-white', (settings.tempo??1)!==1 || settings.eqBands?.some(Boolean) || settings.eqBass || settings.eqVocal || settings.eqTreble ? 'text-accent' : 'text-dim')}
                aria-label="Эквалайзер и темп"
                title="Эквалайзер и темп"
              >
                <SlidersIcon size={18} />
              </button>
              {panel==='eq'&&createPortal(<div className="tone-layer" onClick={()=>setPanel(null)} onKeyDown={e=>{if(e.key==='Escape')setPanel(null)}}>
                <section role="dialog" aria-label="Эквалайзер и темп" onClick={e=>e.stopPropagation()}>
                  <button autoFocus className="tone-close" aria-label="Закрыть" onClick={()=>setPanel(null)}>×</button>
                  <TonePanel settings={settings} onChange={onEq}/>
                </section>
              </div>,document.body)}
            </div>}

            {visible("mute") && <button onClick={player.toggleMute} className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-dim transition hover:text-white" aria-label={player.muted ? t('common.unmute') : t('common.mute')}>
              {player.muted ? <VolumeMuteIcon size={18} /> : <VolumeIcon size={18} />}
            </button>}
            {visible("volume") && <Rail
              min={0}
              max={1}
              step={0.01}
              value={player.muted ? 0 : player.volume}
              onChange={(event) => player.setVolume(Number(event.target.value))}
              className="h-1 w-20 shrink-0"
              aria-label={t('common.volume')}
            />}
            {visible("expand") && <button onClick={onOpenFull} className="ml-1 flex h-9 w-9 items-center justify-center rounded-full text-dim transition hover:text-white" aria-label={t('common.expand')} title={t('common.expand')}>
              <ExpandIcon size={18} />
            </button>}
          </div>
        </div>
      </div>


    </>
  );
}
