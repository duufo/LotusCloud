import { useEffect, useRef, useState } from 'react';
import type { AppData, Track } from '../types';
import { useT } from '../i18n';
import { cn, formatTime } from '../utils';
import { defaultWaveTags, WAVE_VIBES, type WaveTags } from '../wave';
import { HalftoneWave } from '../components/HalftoneWave';
import { Recommendations } from '../components/Recommendations';
import { LotusIcon, ImportIcon, PauseIcon, PlayIcon, SlidersIcon, SparklesIcon } from '../components/icons';
import { SourceBadge } from '../components/SourceBadge';
import { TrackCover } from '../components/TrackCover';
import { ArtistAvatar } from '../components/ArtistAvatar';

export function HomeView({
  data,
  onStatistics,
  onImport,
  onPlayList,
  waveActive,
  waveTags,
  waveStarting,
  isPlaying,
  currentWaveTrack,
  onStartWave,
  onStopWave,
  animationsEnabled = true,
}: {
  data: AppData;
  onStatistics: () => void;
  onImport: (url: string) => void;
  onPlayList: (tracks: Track[], index: number) => void;
  waveActive: boolean;
  waveTags: WaveTags;
  waveStarting: boolean;
  isPlaying: boolean;
  currentWaveTrack: Track | null;
  onStartWave: (tags: WaveTags) => void;
  onStopWave: () => void;
  animationsEnabled?: boolean;
}) {
  const { t,lang } = useT();
  const hour=new Date().getHours();
  const greeting=hour<5?'ночная':hour<12?'утренняя':hour<18?'дневная':'вечерняя';
  const [expanded,setExpanded]=useState(false);
  const [url, setUrl] = useState('');
  const [tags, setTags] = useState<WaveTags>(waveTags ?? defaultWaveTags);
  const { stats } = data;
  const ru=lang==="ru";

  const choose = (patch: Partial<WaveTags>) => {
    const next = { ...tags, ...patch };
    setTags(next);
    if (waveActive) onStartWave(next);
  };

  const pointerRef = useRef({ x: 0, y: 0 });
  const glowRef = useRef<HTMLDivElement | null>(null);
  const [tagsOpen, setTagsOpen] = useState(false);

  // Закрываем поповер волны кликом мимо него.
  useEffect(() => {
    if (!tagsOpen) return;
    const close = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-wave-popover]') && !target.closest('[data-wave-settings]')) setTagsOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [tagsOpen]);

  const handlePointerMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    pointerRef.current = { x, y };
    if (glowRef.current) glowRef.current.style.transform = `translate3d(${x * 26}px, ${y * 16}px, 0)`;
  };
  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
    if (glowRef.current) glowRef.current.style.transform = 'translate3d(0, 0, 0)';
  };

  const moodOptions: Array<{ key: WaveTags['vibe']; label: string }> = WAVE_VIBES.map((vibe) => ({
    key: vibe,
    label: t(`home.wave.vibe.${vibe}`),
  }));
  const languageOptions: Array<{ key: WaveTags['language']; label: string }> = (['any', 'ru', 'foreign'] as const).map((language) => ({
    key: language,
    label: t(`home.wave.lang.${language}`),
  }));

  const recent = data.recentTracks ?? [];

  return (
    <div className="home-v2 relative h-full overflow-y-auto">
      <div className="relative mx-auto max-w-[1580px]">
        <div className="ph-logo hidden"><LotusIcon size={38}/></div>
        <div
          onMouseMove={handlePointerMove}
          onMouseLeave={handlePointerLeave}
          className={cn(
            'hero-v2 relative mb-6 flex flex-col transition-colors',
            waveActive && isPlaying && 'is-playing',
          )}
        >
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-card">
            <div ref={glowRef} className="absolute inset-0 transition-transform duration-300 ease-out">
              <div className="absolute -left-16 top-1/2 h-60 w-60 -translate-y-1/2 rounded-full bg-lime/[0.045] blur-3xl" />
              <div className="absolute bottom-0 right-1/3 h-40 w-64 rounded-full bg-violet-500/[0.05] blur-3xl" />
            </div>
            <HalftoneWave
              animate={animationsEnabled && typeof window!=="undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches}
              active={waveActive && isPlaying && animationsEnabled}
              pointerRef={pointerRef}
              className="absolute inset-y-0 right-0 h-full w-[45%]"
            />
          </div>

          <div className="relative z-10 flex min-w-0 flex-col">
            <h1 className="ph-wave-title hidden">{tags.vibe==="flow"&&ru?(hour<5?"Ночь":hour<12?"Утро":hour<18?"День":"Вечер")+" в оттенках вашего вкуса":t(`home.wave.title.${tags.vibe}`)}</h1>
            <h1>{t(`home.wave.title.${tags.vibe}`)}<br/>
              <span>{tags.vibe==='flow' && lang==='ru'? greeting+' версия':t(`home.wave.sub.${tags.vibe}`)}</span>
            </h1>
            <p className="mt-3 text-sm font-bold text-dim">{t('home.wave.caption')}</p>
            {waveActive && currentWaveTrack && (
              <p className="mt-2 flex max-w-[360px] items-center gap-2 text-[11px]">
                <span className="shrink-0 font-bold text-accent">{isPlaying ? t('home.wave.playing') : t('home.wave.paused')}</span>
                <span className="truncate text-white/70">{currentWaveTrack.artist} — {currentWaveTrack.title}</span>
              </p>
            )}
          </div>

          <div className="relative z-10 mt-auto flex items-center gap-3 pt-5">
            <button
              onClick={() => (waveActive ? onStopWave() : onStartWave(tags))}
              aria-label={waveActive?t("home.wave.stop"):t("home.wave.listen")} disabled={waveStarting}
              className="flex items-center gap-2 rounded-pill bg-white px-6 py-3 text-sm font-extrabold text-black transition hover:bg-lime disabled:opacity-60"
            >
              {waveStarting
                ? <span className="spin-slow h-4 w-4 rounded-full border-2 border-black/20 border-t-black" />
                : waveActive ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
              {waveStarting ? t('common.loading') : waveActive ? t('home.wave.stop') : t('home.wave.listen')}
            </button>
            <button
              onClick={() => setTagsOpen((value) => !value)}
              data-wave-settings
              aria-label={t('home.wave.settings')}
              aria-expanded={tagsOpen}
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-full transition',
                tagsOpen ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-white hover:bg-white/15',
              )}
            >
              <SlidersIcon size={18} />
            </button>
          </div>

          {tagsOpen && (
            <div data-wave-popover className="fade-up absolute left-6 top-[calc(100%-6px)] z-30 w-[460px] max-w-[calc(100%-48px)] rounded-card border border-white/10 bg-panel p-4 shadow-card">
              <p className="text-[12px] font-extrabold text-white">{t('home.wave.moodQuestion')}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {moodOptions.map((option) => (
                  <button
                    key={option.key}
                    onClick={() => choose({ vibe: option.key })}
                    className={cn('rounded-pill px-3.5 py-1.5 text-[11px] font-bold transition', tags.vibe === option.key ? 'bg-lime text-ink' : 'border border-white/10 bg-white/[0.04] text-dim hover:text-white')}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[12px] font-extrabold text-white">{t('home.wave.languageQuestion')}</p>
              <div className="mt-2.5 flex gap-2">
                {languageOptions.map((option) => (
                  <button
                    key={option.key}
                    onClick={() => choose({ language: option.key })}
                    className={cn('rounded-pill px-4 py-1.5 text-[11px] font-bold transition', tags.language === option.key ? 'bg-lime text-ink' : 'border border-white/10 bg-white/[0.04] text-dim hover:text-white')}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mb-8">
          <Recommendations data={data} tags={tags} onPlayList={onPlayList} />
        </div>

        <div className="recent-v2 mt-7">
          <div className="mb-4 flex items-center justify-between">
            <button className="text-2xl font-extrabold tracking-tight" disabled={recent.length<=6} onClick={()=>setExpanded(!expanded)}>{t('home.recent')} {recent.length>6 && (expanded?'⌃':'›')}</button>
            <span className="text-[11px] text-dim">{recent.length} / 30</span>
          </div>
          {recent.length === 0 ? (
            <div className="rounded-card border border-dashed border-white/10 px-6 py-10 text-center">
              <p className="text-lg font-bold text-white">{ru?'Пока нет прослушиваний':'No recent plays'}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-dim">{ru?'Запустите трек из поиска или медиатеки.':'Play a song from search or your library.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-8 gap-y-1">
              {recent.slice(0,expanded?30:6).map((track,index) => (
                <button
                  key={track.id}
                  onClick={() => onPlayList(recent,index)}
                  className="flex w-full items-center gap-3 rounded-row border border-white/[0.05] bg-panel/70 p-2.5 text-left hover:bg-panel2"
                >
                  <TrackCover src={track.artwork} artist={track.artist} title={track.title} className="h-11 w-11 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-white">{track.title}</span>
                    <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-dim">
                      <ArtistAvatar name={track.artist} size={14} />
                      <span className="truncate">{track.artist}</span>
                    </span>
                  </span>
                  <SourceBadge source={track.source} compact />
                  <span className="w-10 text-right text-xs tabular-nums text-dim">{formatTime(track.duration)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="listening-link" onClick={onStatistics}>
          <span><b>{t('title.stats')}</b><small>{ru?'Время прослушивания':'Listening time'} · {Math.floor(stats.secondsListened/60)} {ru?'мин':'min'}</small></span>
          <span aria-hidden="true" className="spark-strip">{Object.entries(stats.dailyPlays??{}).sort().slice(-28).map(([key,n])=>
            <i key={key} style={{height:Math.min(100,12+Math.sqrt(n)*12)+'%'}}/>)}</span>
          <span aria-hidden="true">›</span>
        </button>

        <div className="mt-7 rounded-card border border-dashed border-white/10 bg-panel/40 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-white">{t('home.quickImport')}</h2>
            <span className="text-[11px] text-dim">Spotify · Яндекс Музыка · SoundCloud</span>
          </div>
          <form
            className="flex gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (url.trim()) {
                onImport(url.trim());
                setUrl('');
              }
            }}
          >
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={t('home.quickImportPlaceholder')}
              className="min-w-0 flex-1 rounded-pill border border-white/[0.07] bg-page/70 px-5 py-3.5 text-sm text-white outline-none placeholder:text-dim/70 focus:border-lime/50"
            />
            <button className="flex items-center gap-2 rounded-pill bg-lime px-6 text-sm font-extrabold text-ink transition hover:shadow-glow">
              <ImportIcon size={17} /> {t('home.transfer')}
            </button>
          </form>
        </div>


      </div>
    </div>
  );
}
