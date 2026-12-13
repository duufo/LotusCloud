import { WaveVisualizer } from './WaveVisualizer';
import { Rail } from './Rail';
import { WaveProgress } from './WaveProgress';
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import type { Track, Settings } from '../types';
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

} from './icons';

import { TrackCover } from './TrackCover';
import { ArtistAvatar } from './ArtistAvatar';

interface Line {
  time: number;
  text: string;
}

export function parseLrc(raw: string): Line[] {
  const lines: Line[] = [];
  const offset = Number(raw.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1] ?? 0) / 1000;
  const seen = new Set<string>();
  for (const row of raw.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
    const text = row.replace(/<\d+:\d+(?:\.\d+)?>/g,'').replace(/\[[^\]]*\]/g, '').trim();
    if (!text) continue;
    for (const stamp of stamps) {
      const fraction = stamp[3] ? Number(`0.${stamp[3].padEnd(3, '0')}`) : 0;
      const time = Math.max(0,Number(stamp[1]) * 60 + Number(stamp[2]) + fraction - offset);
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

export function LyricsModal({
  settings,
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
  settings: Settings;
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
  const deck=settings.karaokeDeck && settings.karaokeDeck!=='inherit'?settings.karaokeDeck:settings.deck??'normal';
  const spectrum=settings.karaokeSpectrum??'bars';
  const variant=settings.karaokeProgress??'line';
  const motion=settings.karaokeMotion!==false && settings.animations!=='none';
  const [state, setState] = useState<{ loading: boolean; synced: string | null; plain: string | null; source: string }>({
    loading: true, synced: null, plain: null, source: '',
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [manual,setManual] = useState(false);
  const wheelTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, synced: null, plain: null, source: '' });
    window.api.getLyrics(track)
      .then((result) => { if (!cancelled) setState({ loading: false, ...result }); })
      .catch(() => { if (!cancelled) setState({ loading: false, synced: null, plain: null, source: '' }); });
    return () => { cancelled = true; };
  }, [track.id]);

  const lines = useMemo(() => {
    const timed = parseLrc(state.synced || "");
    if (timed.length) return timed;
    if (state.plain) return plainToLines(state.plain, duration || track.duration || 180);
    return [];
  }, [state.synced, state.plain, duration, track.duration]);


  const [activeIndex,setActive] = useState(-1);
  useLayoutEffect(() => {
    if (!lines.length) return;
    let frame=0;
    let last=-2;
    const update=()=>{
      const next=findActiveLine(lines,player.readPosition?.() ?? currentTime);
      if (next!==last) { last=next; setActive(next); }
      if(player.isPlaying) frame=requestAnimationFrame(update);
    };
    update();
    return ()=>cancelAnimationFrame(frame);
  },[lines,currentTime,player.isPlaying,player.readPosition]);

  useLayoutEffect(()=>{
    const box=containerRef.current;
    if (!box || manual) return;
    const row=box.querySelector<HTMLElement>('[data-line="'+Math.max(0,activeIndex)+'"]');
    if (!row) return;
    let scrollFrame=0;
    const center=(animate:boolean)=>{
      const top=row.offsetTop+(row.offsetHeight-box.clientHeight)/2;
      cancelAnimationFrame(scrollFrame);
      const start=box.scrollTop, distance=top-start;
      if(!animate || !motion || Math.abs(distance)>box.clientHeight || matchMedia('(prefers-reduced-motion: reduce)').matches){
        box.scrollTop=top; return;
      }
      const begin=performance.now();
      const move=(now:number)=>{
        const t=Math.min(1,Math.max(0,(now-begin)/520));
        box.scrollTop=start+distance*(1-Math.pow(1-t,4));
        if(t<1)scrollFrame=requestAnimationFrame(move);
      };
      scrollFrame=requestAnimationFrame(move);
    };
    center(true);
    let initial=true;
    const observer=new ResizeObserver(()=>{if(!initial) center(false);initial=false});
    observer.observe(box);
    observer.observe(row);
    return ()=>{observer.disconnect();cancelAnimationFrame(scrollFrame)};
  },[activeIndex,manual,lines,motion]);
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')) onClose()};
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[onClose]);
  useEffect(()=>()=>{if(wheelTimerRef.current!==null)clearTimeout(wheelTimerRef.current)},[]);
  function onWheel(){
    setManual(true);
    if(wheelTimerRef.current!==null)clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current=window.setTimeout(()=>setManual(false),3200);
  }

  const artwork = customCover || track.artwork;
  const total = duration || track.duration || 0;
  const progress = total > 0 ? Math.min(1, currentTime / total) : 0;
  const hasLyrics = lines.length > 0;
  const sourceLabel = SOURCE_META[track.source]?.label ?? track.source;

  const coverBlock = (
    <div className="stage-cover relative aspect-square w-full overflow-hidden rounded-[28px] shadow-[0_30px_90px_rgba(0,0,0,0.55)]">
      <div className="song-art"><TrackCover src={artwork} artist={track.artist} title={track.title} alt={track.title} className="h-full w-full" /></div>
      {visualizer && (
        <div className="visualizer-overlay pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: `url("${visualizer}")` }} />
      )}
      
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
              {variant==='line'||variant==='slim'
                ? <Rail className="song-rail" aria-label={t('player.progress')} min={0} max={1} step={.0001} value={progress} onChange={e=>onSeek(+e.target.value)}/>
                : <WaveProgress variant={variant} key={track.id} playing={player.isPlaying} progress={progress} onSeek={onSeek} />}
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
        className="stage-close absolute left-6 top-5 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        aria-label={t('lyrics.close')}
      >
        <ChevronDownIcon size={20} />
      </button>


      <div className="song-stage" data-ready={hasLyrics} data-cover={deck} data-variant={variant} data-live={player.isPlaying} data-smooth={motion}
        style={{['--song-radius' as string]:(settings.karaokeRadius??26)+'px'}}>
        <section className="song-console">
          {coverBlock}
          <h2 className="truncate" title={track.title}>{track.title}</h2>
          <div className="song-artist" title={sourceLabel+' · '+state.source}>
            <ArtistAvatar name={track.artist} size={17}/><span className="truncate">{track.artist}</span>
          </div>
          <div className="song-time">{progressBlock}</div>
          {spectrum!=='off'&&<WaveVisualizer className="song-spectrum" styleMode={spectrum} playing={player.isPlaying} getAnalyser={player.getAnalyser} height={32}/>}
          <div className="song-buttons">{controlsBlock}</div>
          {!hasLyrics&&<small role="status">{state.loading?t('lyrics.searching'):t('lyrics.notFound')}</small>}
        </section>
        {settings.karaokeVolume!==false&&<div className="song-volume">
          <Rail className="song-rail" min={0} max={1} step={.01} aria-label={t('common.volume')} title={Math.round(player.volume*100)+'%'} value={player.muted?0:player.volume} onChange={e=>player.setVolume(+e.target.value)}/>
        </div>}
        {hasLyrics&&<div ref={containerRef} className="karaoke-lyrics song-words" onWheel={onWheel} onTouchMove={onWheel} data-manual={manual}>
          {lines.map((line,index)=>{
            const distance=Math.abs(index-activeIndex);
            return <button key={index} data-line={index} data-active={index===activeIndex}
              aria-current={index===activeIndex?'true':undefined}
              style={{opacity:manual?0.86:[1,.62,.42,.29][distance]??.19,filter:'blur('+(manual?0:(settings.karaokeBlur??4)*Math.min(1,distance*.25))+'px)'}}
              onClick={()=>{setManual(false);if(total>0)onSeek(Math.min(1,line.time/total))}}>
              {line.text}
            </button>
          })}
        </div>}
      </div>
    </div>
  );
}
