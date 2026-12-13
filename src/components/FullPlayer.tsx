import {Rail} from '../components/Rail';
import {WaveVisualizer} from './WaveVisualizer';
import { useEffect, useRef } from 'react';
import { Equalizer } from './Equalizer';
import { VolumeIcon, VolumeMuteIcon, PlusIcon, QueueIcon } from './icons';
import { WaveProgress } from './WaveProgress';
import type { Track } from '../types';
import type { PlayerApi } from '../hooks/usePlayer';
import { useT } from '../i18n';
import { cn, formatTime, SOURCE_META } from '../utils';
import {
  MinusIcon, ChevronDownIcon,
  DownloadIcon,
  HeartIcon,
  MicIcon,

  NextIcon,
  PauseIcon,
  PlayIcon,

  PrevIcon,
  RepeatIcon,
  ShareIcon,
  ShuffleIcon,
  SourceIcon,
  SparklesIcon,
} from './icons';

import { SourceBadge } from './SourceBadge';
import { TrackCover } from './TrackCover';
import { ArtistAvatar } from './ArtistAvatar';

export type PlayerAction = 'hide' | 'download' | 'playlist' | 'share' | 'source' | 'like' | 'lyrics' | 'wave';

export function FullPlayer({
  settings,
  player,
  liked,
  likedIds,
  onCollapse,
  onAction,
  customCover = '',
}: {
  settings: import('../types').Settings;
  player: PlayerApi;
  liked: boolean;
  likedIds: string[];
  onCollapse: () => void;
  onAction: (action: PlayerAction, track: Track) => void;
  customCover?: string;
}) {
  const { t } = useT();
  const track = player.current;

  const focused=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    focused.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  },[player.index,track?.id]);
  if (!track) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-panel text-accent"><PlayIcon size={40} /></div>
        <h2 className="text-2xl font-extrabold">{t('player.nothing')}</h2>
        <p className="max-w-sm text-sm text-dim">{t('player.nothingHint')}</p>
        <button onClick={onCollapse} className="rounded-pill bg-lime px-6 py-3 text-sm font-bold text-ink">{t('player.toLibrary')}</button>
      </div>
    );
  }

  const sourceLabel = player.via || SOURCE_META[track.source].label;
  const total=player.duration || track.duration;
  return <div className="now-view" data-deck={settings.deck} data-playing={player.isPlaying} data-align={settings.titleAlign}>
    <div className="now-top">
      <div className="now-art">
        <button className="open-song" aria-label={t("common.lyrics")} onClick={()=>onAction("lyrics",track)} />
        <TrackCover src={customCover||track.artwork} artist={track.artist} title={track.title} className="h-full w-full"/>
        <div className="visualizer-overlay pointer-events-none absolute inset-0"/>
        <button aria-label={t('common.playlist')} onClick={()=>onAction('playlist',track)}><PlusIcon size={22}/></button>
        <button aria-label={t('common.like')} aria-pressed={liked} onClick={()=>onAction('like',track)}><HeartIcon filled={liked} size={20}/></button>
      </div>
      <div className="now-info">
        <div className="relative flex items-center justify-center">
          <button className="absolute left-0 p-2 text-dim" aria-label={t('player.collapse')} onClick={onCollapse}><ChevronDownIcon size={21}/></button>
          <button className="now-count" onClick={()=>focused.current?.scrollIntoView({block:'nearest',behavior:'smooth'})}>
            <QueueIcon size={15}/>{t('common.queue')} <b>{player.queue.length}</b>
          </button>
        </div>
        <div className="min-w-0 text-center">
          <h1 className="track-enter truncate" key={track.id}>{track.title}</h1>
          <div className="mt-1 flex items-center justify-center gap-2 text-dim">
            <ArtistAvatar name={track.artist} size={22}/><span className="truncate">{track.artist}</span>
            <button title={sourceLabel} onClick={()=>onAction('source',track)}><SourceBadge source={track.source} compact/></button>
          </div>
        </div>
        <div>
          <WaveVisualizer playing={player.isPlaying} getAnalyser={player.getAnalyser} height={48} className="w-full"/>
          <WaveProgress variant={settings.progressStyle} key={track.id} playing={player.isPlaying} progress={player.progress} onSeek={player.seek}/>
          <div className="flex justify-between font-pixel text-[9px] text-dim"><span>{formatTime(player.currentTime)}</span><span>{formatTime(total)}</span></div>
        </div>
        <div className="deck-controls"><div className="transport-v2">
          <button
            onClick={player.toggleShuffle}
            className={cn('flex h-10 w-10 items-center justify-center rounded-full transition', player.shuffle ? 'text-accent' : 'text-dim hover:text-white')}
            aria-label={t('common.shuffle')}
          >
            <ShuffleIcon size={22} />
          </button>
          <button onClick={() => void player.previous()} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:text-accent" aria-label={t('common.previous')}>
            <PrevIcon size={22} />
          </button>
          <button
            onClick={() => void player.toggle()}
            className="btn-glow flex h-12 w-12 items-center justify-center rounded-full bg-lime text-ink shadow-glow transition hover:scale-105 active:scale-95"
            aria-label={player.isPlaying ? t('common.pause') : t('common.play')}
          >
            {player.loading ? <span className="spin-slow h-7 w-7 rounded-full border-[3px] border-ink/20 border-t-ink" /> : player.isPlaying ? <PauseIcon size={23} /> : <PlayIcon size={23} />}
          </button>
          <button onClick={() => void player.next()} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:text-accent" aria-label={t('common.next')}>
            <NextIcon size={22} />
          </button>
          <button
            onClick={player.cycleRepeat}
            className={cn(
              'relative flex h-10 w-10 items-center justify-center rounded-full transition',
              player.repeat !== 'off' ? 'text-accent' : 'text-dim hover:text-white',
            )}
            aria-label={t('common.repeat')}
          >
            <RepeatIcon size={22} />
            {player.repeat === 'one' && <span className="absolute -right-0.5 -top-1 font-pixel text-[9px] text-accent">1</span>}
          </button>

        </div>
        <div className="volume-v2">
          <button aria-label={t('common.volume')} onClick={player.toggleMute}>{player.muted?<VolumeMuteIcon size={17}/>:<VolumeIcon size={17}/>}</button>
          <Rail min={0} max={1} step={.01} aria-label={t('common.volume')} value={player.muted?0:player.volume} onChange={e=>player.setVolume(Number(e.target.value))}/>
          {([
            ['wave','Моя волна',SparklesIcon],['lyrics',t('common.lyrics'),MicIcon],['download',t('common.download'),DownloadIcon],
            ['hide','Не рекомендовать',MinusIcon],['share',t('common.share'),ShareIcon],['source',t('common.source'),SourceIcon],
          ] as const).map(([action,label,Icon])=><button key={action} aria-label={label} title={label} onClick={()=>onAction(action,track)}><Icon size={17}/></button>)}
        </div>
      </div>
    </div></div>
    <div className="now-queue"><h2 className="px-3 py-2 text-sm font-bold">{t('common.queue')}</h2>
      {player.queue.map((item,index)=>{
        const active=index===player.index;
        const heart=likedIds.includes(item.id);
        return <div className="now-row" key={item.id+':'+index} ref={active?focused:null} aria-current={active?'true':undefined}>
          <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={()=>active?void player.toggle():void player.playAt(index)}>
            <TrackCover src={item.artwork} title={item.title} artist={item.artist} className="h-12 w-12 shrink-0 rounded-xl"/>
            <span className="min-w-0"><b className="block truncate text-sm">{item.title}</b><span className="block truncate text-xs text-dim">{item.artist}</span></span>
          </button>
          <button className="p-3" aria-label={t('common.like')} aria-pressed={heart} onClick={()=>onAction('like',item)}><HeartIcon size={15} filled={heart}/></button>
          <span className="flex w-12 justify-end text-xs tabular-nums text-dim">{active&&player.isPlaying?<Equalizer/>:formatTime(item.duration)}</span>
        </div>;
      })}
    </div>
  </div>;
}
