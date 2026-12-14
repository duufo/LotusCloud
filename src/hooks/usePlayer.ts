import {hz,levels,speed} from '../tone';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioQuality, SourcePriority, Track } from '../types';

export type RepeatMode = 'off' | 'all' | 'one';

type Notify = (text: string, type?: 'success' | 'error' | 'info') => void;

export interface PlayerOptions {
  tempo?: number;
  eqBands?: number[];
  analyse?: boolean;
  onListen?: (artist:string, seconds:number)=>void;
  wave?: boolean;
  signal?: (track: Track, value: 2 | 4 | -3, history?: Track[]) => Track[] | void;
  autoplay: boolean;
  crossfade: boolean;
  priority: SourcePriority;
  quality: AudioQuality;
  normalizeVolume: boolean;
  gapless: boolean;
  audioDeviceId: string;
  /** 3-полосный эквалайзер, дБ (-12..12). */
  eqBass: number;
  eqVocal: number;
  eqTreble: number;
}

const DEFAULT_OPTIONS: PlayerOptions = {
  autoplay: true,
  crossfade: false,
  priority: 'soundcloud',
  quality: 'high',
  normalizeVolume: false,
  gapless: false,
  audioDeviceId: '',
  eqBass: 0,
  eqVocal: 0,
  eqTreble: 0,
};

interface Normalizer {
  context: AudioContext;
  source: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
  bands: BiquadFilterNode[];
  compressor: DynamicsCompressorNode;
  gain: GainNode;
}

export function usePlayer(
  onTrackPlayed: (track: Track) => void,
  notify: Notify,
  options: PlayerOptions = DEFAULT_OPTIONS,
) {
  const pendingTrack = useRef<Track|null>(null);
  const session = useRef<{track:Track; heard:number; last:number; rewarded:boolean} | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(-1);
  const repeatRef = useRef<RepeatMode>('off');
  const shuffleRef = useRef(false);
  const alternatesRef = useRef<string[]>([]);
  const retry=useRef<null|(()=>Promise<void>)>(null);
  const fallbackRef = useRef(0);
  const requestRef = useRef(0);
  const playedRef = useRef(onTrackPlayed);
  const notifyRef = useRef(notify);
  const goToRef = useRef<(index: number, autoplay: boolean) => Promise<void>>(async () => {});
  const optionsRef = useRef(options);
  const finishFade=useRef<(()=>void)|null>(null);
  const fadeRef = useRef<number | null>(null);
  const normalizerRef = useRef<Normalizer | null>(null);

  playedRef.current = onTrackPlayed;
  notifyRef.current = notify;
  optionsRef.current = options;

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [loading, setLoading] = useState(false);
  const [via, setVia] = useState('');
  const [alternates, setAlternates] = useState<string[]>([]);
  const lastVolumeRef = useRef(0.8);
  const volumeRef = useRef(0.8);
  volumeRef.current = volume;
  const [sleepMode, setSleepModeState] = useState<'off' | '15' | '30' | '60' | 'track'>('off');
  const sleepRef = useRef<'off' | '15' | '30' | '60' | 'track'>('off');
  const sleepTimeoutRef = useRef<number | null>(null);
  const sleepEndRef = useRef<() => void>(() => {});
  sleepEndRef.current = () => { sleepRef.current = 'off'; setSleepModeState('off'); };

  const current = index >= 0 ? queue[index] ?? null : null;
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const fadeTo = useCallback((audio: HTMLAudioElement, target: number, ms: number) => new Promise<void>((resolve) => {    if (fadeRef.current) window.clearInterval(fadeRef.current);
    finishFade.current?.();
    finishFade.current=resolve;
    const from = audio.volume;
    const steps = Math.max(1, Math.round(ms / 40));
    let step = 0;
    fadeRef.current = window.setInterval(() => {
      step += 1;
      audio.volume = Math.max(0, Math.min(1, from + ((target - from) * step) / steps));
      if (step >= steps) {
        if (fadeRef.current) window.clearInterval(fadeRef.current);
        fadeRef.current = null;
        finishFade.current=null;
        resolve();
      }
    }, 40);
  }), []);

  const [analysable, setAnalysable] = useState(false);
  const readPosition = useCallback(() => audioRef.current?.currentTime, []);
  const getAnalyser = useCallback(() => normalizerRef.current?.analyser ?? null, []);
  const directAudio = useRef<() => HTMLAudioElement>(() => audioRef.current!);
  const detachRef = useRef<(() => void) | null>(null);

  // Создаёт <audio> с обработчиками. Вынесено отдельно, чтобы можно было
  // заменить элемент, если Web Audio окажется несовместим с потоком.
  const createAudio = useCallback((): HTMLAudioElement => {
    const audio = window.lotusNative?.audio() ?? new Audio();
    audio.preload = 'auto';
    audio.volume = volumeRef.current;

    const onTime = () => {
      setCurrentTime(audio.currentTime);
      const entry = session.current;
      if (!entry) return;
      const delta = audio.currentTime - entry.last;
      entry.last = audio.currentTime;
      if (!audio.seeking && delta>0 && delta<2) {
        entry.heard += delta;
        optionsRef.current.onListen?.(entry.track.artist, delta/(audio.playbackRate||1));
      }
      if (!entry.rewarded && audio.duration>0 && entry.heard > .8*audio.duration) {
        entry.rewarded = true;
        optionsRef.current.signal?.(entry.track,2);
      }
    };
    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onPlay = () => {
      setIsPlaying(true);
      const track = pendingTrack.current;
      if (!track) return;
      pendingTrack.current = null;
      session.current = {track,heard:0,last:0,rewarded:false};
      playedRef.current(track);
    };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      session.current = null;
      // Таймер сна «до конца трека»: не идём дальше по очереди.
      if (sleepRef.current === 'track') {
        sleepEndRef.current();
        setIsPlaying(false);
        return;
      }
      const mode = repeatRef.current;
      const list = queueRef.current;
      const at = indexRef.current;
      if (mode === 'one' && at >= 0) {
        pendingTrack.current = list[at] ?? null;
        if(list[at])optionsRef.current.signal?.(list[at],4);
        audio.currentTime = 0;
        void audio.play().catch(() => setIsPlaying(false));
        return;
      }
      if (at < 0 || !list.length) return;
      if (at < list.length - 1) {
        if (optionsRef.current.wave || optionsRef.current.autoplay || mode === 'all') void goToRef.current(at + 1, true);
        else setIsPlaying(false);
      } else if (mode === 'all') {
        void goToRef.current(0, true);
      } else {
        setIsPlaying(false);
      }
    };
    const onError = () => {
      if(audio!==audioRef.current||!audio.src)return;
      const mediaError = audio.error;
      const url = audio.currentSrc || audio.src;
      void window.api.logAudioError({
        message: `audio.onerror: ${mediaError ? `${mediaError.code} ${mediaError.message ?? ''}`.trim() : 'неизвестная ошибка'}`,
        url,
        code: mediaError?.code,
      });
      // Retry an anonymous network request directly if the CDN changed its CORS policy.
      if (audio.crossOrigin === 'anonymous' && /^https?:/.test(url)) {
        const direct = directAudio.current();
        direct.removeAttribute('crossorigin');
        direct.src = url;
        void direct.play().catch(() => setIsPlaying(false));
        return;
      }
      const alternatives = alternatesRef.current;
      if (fallbackRef.current < alternatives.length) {
        const nextUrl = alternatives[fallbackRef.current++]!;
        const position=audio.currentTime;
        const direct=window.lotusNative||nextUrl.startsWith('media://')?audio:directAudio.current();
        if(nextUrl.startsWith('media://'))direct.crossOrigin='anonymous';
        else direct.removeAttribute('crossorigin');
        direct.src=nextUrl;
        void direct.play().then(()=>{if(window.lotusNative&&direct.src===nextUrl&&position>0)direct.currentTime=position}).catch(() => setIsPlaying(false));
        return;
      }
      const recover=retry.current;
      if(recover){retry.current=null;void recover();return}
      setIsPlaying(false);
      notifyRef.current('Аудиопоток недоступен. Попробуйте другой трек.', 'error');
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('playing', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    if(!window.lotusNative){
      audio.preservesPitch=true;
      audio.defaultPlaybackRate=audio.playbackRate=speed(optionsRef.current.tempo);
    }
    if(window.lotusNative)audio.playbackRate=speed(optionsRef.current.tempo);
    audioRef.current = audio;
    detachRef.current = () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('playing', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    return audio;
  }, []);

  useEffect(() => {
    createAudio();
    return () => {
      const audio = audioRef.current;
      detachRef.current?.();
      detachRef.current = null;
      audio?.pause();
      if (audio) audio.src = '';
      audioRef.current = null;
      if (sleepTimeoutRef.current !== null) window.clearTimeout(sleepTimeoutRef.current);
      if(fadeRef.current!==null)window.clearInterval(fadeRef.current);
      finishFade.current?.();
      const node = normalizerRef.current;
      normalizerRef.current = null;
      try { void node?.context.close(); } catch { /* контекст мог быть уже закрыт */ }
    };
  }, [createAudio]);

  // Для потока без CORS нужен элемент, не привязанный к MediaElementSource.
  const resetGraph = useCallback(() => {
    const old = audioRef.current!;
    setAnalysable(false);
    if (!normalizerRef.current) return old;
    detachRef.current?.();
    detachRef.current = null;
    try {
      old.pause();
      old.removeAttribute('src');
      old.load();
    } catch { /* элемент мог быть уже разрушен */ }

    const node = normalizerRef.current;
    normalizerRef.current = null;
    if (node) {
      try {
        node.source.disconnect();
        node.compressor.disconnect();
        node.gain.disconnect();
        void node.context.close();
      } catch { /* ignore */ }
    }

    const fresh = createAudio();
    fresh.volume = volumeRef.current;
    void (fresh as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> })
      .setSinkId?.(optionsRef.current.audioDeviceId || '')
      .catch(() => {});
    return fresh;
  }, [createAudio]);
  directAudio.current = resetGraph;


  const resumeAudio = useCallback(() => {
    void normalizerRef.current?.context.resume().catch(() => {});
  }, []);

  // Таймер сна: плавно гасим звук и ставим на паузу (15/30/60 минут или до конца трека).
  const fadeOutAndPause = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    await fadeTo(audio, 0, 2500);
    audio.pause();
    audio.volume = volumeRef.current;
  }, [fadeTo]);

  const setSleepMode = useCallback((mode: 'off' | '15' | '30' | '60' | 'track') => {
    sleepRef.current = mode;
    setSleepModeState(mode);
    if (sleepTimeoutRef.current !== null) {
      window.clearTimeout(sleepTimeoutRef.current);
      sleepTimeoutRef.current = null;
    }
    if (mode === '15' || mode === '30' || mode === '60') {
      sleepTimeoutRef.current = window.setTimeout(() => {
        void fadeOutAndPause().then(() => sleepEndRef.current());
      }, Number(mode) * 60000);
    }
  }, [fadeOutAndPause]);

  // Вывод звука на выбранное устройство (setSinkId).
  useEffect(() => {
    const audio = audioRef.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (!audio?.setSinkId) return;
    audio.setSinkId(options.audioDeviceId || '').catch((error: Error) => {
      void window.api.logAudioError({ message: `setSinkId: ${error.message}`, code: 'sink' });
    });
  }, [options.audioDeviceId]);

  // The analyser shares the EQ chain, including when EQ and normalization are off.
  // Тумблер лишь плавно меняет параметры, не разрывая поток и не обнуляя gain.
  useEffect(()=>{
    const audio=audioRef.current;
    if(audio){if(!window.lotusNative)audio.defaultPlaybackRate=speed(options.tempo);audio.playbackRate=speed(options.tempo)}
  },[options.tempo]);
  useEffect(()=>{
    if(window.lotusNative)Object.assign(audioRef.current??{},{equalizer:levels(options)});
  },[options.eqBands,options.eqBass,options.eqVocal,options.eqTreble]);
  const eqActive=levels(options).some(Boolean);
  const needsGraph = !window.lotusNative && analysable && (options.normalizeVolume || eqActive || options.analyse);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // Пока ни нормализация, ни эквалайзер не включены и граф не создан, звук идёт напрямую.
    if (!needsGraph && !normalizerRef.current) return;
    let node = normalizerRef.current;
    if (!node) {
      try {
        const context = new AudioContext();
        const source = context.createMediaElementSource(audio);
        const analyser = context.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = .72;
        analyser.maxDecibels = -18;
        const bands=hz.map((freq,i)=>{
          const band=context.createBiquadFilter();
          band.type=i===0?'lowshelf':i===hz.length-1?'highshelf':'peaking';
          band.frequency.value=Math.min(freq,context.sampleRate*.47);
          band.Q.value=1.35;
          return band;
        });
        const compressor = context.createDynamicsCompressor();
        const gain = context.createGain();
        // Источник → анализатор → бас → вокал → высокие → компрессор → громкость → выход.
        source.connect(analyser);
        analyser.connect(bands[0]);
        bands.forEach((band,i)=>band.connect(bands[i+1]??compressor));
        compressor.connect(gain);
        gain.connect(context.destination);
        // Нейтральное состояние по умолчанию — звук никогда не пропадает.
        compressor.threshold.value = 0;
        compressor.knee.value = 0;
        compressor.ratio.value = 1;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.25;
        gain.gain.value = 1;
        node = { context, source, analyser, bands, compressor, gain };
        normalizerRef.current = node;
      } catch (error) {
        void window.api.logAudioError({ message: `normalization: ${error instanceof Error ? error.message : String(error)}`, code: 'normalize' });
        return;
      }
    }

    const output = node.context as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    void output.setSinkId?.(options.audioDeviceId || '').catch(() => {});
    const now = node.context.currentTime;
    const ramp = (param: AudioParam, target: number) => {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(target, now + 0.35);
    };

    if (node.context.state !== 'running') void node.context.resume().catch(() => {});

    const gains=levels(options);
    node.bands.forEach((band,i)=>ramp(band.gain,gains[i]));

    if (options.normalizeVolume) {
      ramp(node.compressor.threshold, -18);
      ramp(node.compressor.knee, 12);
      ramp(node.compressor.ratio, 4);
      ramp(node.compressor.attack, 0.01);
      ramp(node.compressor.release, 0.25);
      ramp(node.gain.gain, 1.15); // makeupGain после компрессии
    } else {
      ramp(node.compressor.threshold, 0);
      ramp(node.compressor.ratio, 1);
      ramp(node.gain.gain, 1);
    }
  }, [needsGraph, options.eqBands, options.audioDeviceId, options.normalizeVolume, options.eqBass, options.eqVocal, options.eqTreble]);


  // Gapless: заранее резолвим следующий трек, чтобы переход был мгновенным.
  useEffect(() => {
    if (!options.gapless) return;
    const nextTrack = queue[index + 1];
    if (!nextTrack) return;
    void window.api.resolveStream(nextTrack, options.priority, options.quality).catch(() => {});
  }, [options.gapless, options.priority, options.quality, index, queue]);

  const loadTrack = useCallback(async (track: Track, autoplay: boolean) => {
    retry.current=null;
    if(audioRef.current){
      audioRef.current.pause();
      if(window.lotusNative)audioRef.current.src='';
      else audioRef.current.removeAttribute('src');
      setIsPlaying(false);
    }
    const requestId = ++requestRef.current;
    const audio = audioRef.current;
    setLoading(true);
    setCurrentTime(0);
    setDuration(track.duration || 0);
    setAlternates([]);
    alternatesRef.current = [];
    fallbackRef.current = 0;

    try {
      const result = await window.api.resolveStream(track, optionsRef.current.priority, optionsRef.current.quality);
      if (requestId !== requestRef.current || !audioRef.current) return;
      setVia(result.via);
      setAlternates(result.alternates);
      alternatesRef.current = result.alternates;
      // Локальный media:// отдаётся с CORS-заголовками, поэтому его можно
      // безопасно пропускать через Web Audio (нормализацию).
      const safe = result.url.startsWith('media://') || Boolean(result.cors);
      if (safe) audioRef.current.crossOrigin = 'anonymous';
      else resetGraph().removeAttribute('crossorigin');
      setAnalysable(safe);
      pendingTrack.current = track;
      retry.current=async()=>{
        const position=audioRef.current?.currentTime||0;
        setLoading(true);
        try{
          const other=await window.api.resolveStream(track,/SoundCloud/i.test(result.via)?'youtube':'soundcloud',optionsRef.current.quality,true);
          const target=audioRef.current;
          if(!target||requestId!==requestRef.current)return;
          setVia(other.via);
          alternatesRef.current=other.alternates;
          fallbackRef.current=0;
          setAlternates(other.alternates);
          window.lotusNative?.configure(track,!!other.hls,!!optionsRef.current.normalizeVolume);
          target.src=other.url;
          target.load();
          if(position>0&&!window.lotusNative)target.currentTime=position;
          await target.play();
          if(position>0&&window.lotusNative)target.currentTime=position;
        }catch{
          if(requestId===requestRef.current)notifyRef.current('Не удалось восстановить аудиопоток','error');
        }finally{
          if(requestId===requestRef.current)setLoading(false);
        }
      };
      window.lotusNative?.configure(track,!!result.hls,!!optionsRef.current.normalizeVolume);
      audioRef.current.src = result.url;
      audioRef.current.load();
      if (autoplay) {
        resumeAudio();
        if (optionsRef.current.crossfade) {
          audioRef.current.volume = 0;
          await audioRef.current.play();
          void fadeTo(audioRef.current, volumeRef.current, 700);
        } else {
          audioRef.current.volume = volumeRef.current;
          await audioRef.current.play();
        }
      }

    } catch (error) {
      if (requestId !== requestRef.current || (audioRef.current?.src&&audioRef.current.error)) return;
      setIsPlaying(false);
      const message = error instanceof Error ? error.message : 'Не удалось загрузить трек';
      void window.api.logAudioError({ message: `resolveStream: ${message}`, code: 'resolve' });
      notifyRef.current(message, 'error');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [fadeTo, resetGraph, resumeAudio]);

  const transitionId=useRef(0);
  const goTo = useCallback(async (nextIndex: number, autoplay: boolean, newList=false) => {
    const transition=++transitionId.current;
    let track = queueRef.current[nextIndex];
    const entry = session.current;
    pendingTrack.current = null;
    session.current = null;
    if (entry && track && track.id !== entry.track.id && !entry.rewarded && entry.heard < 15) {
      const revised=optionsRef.current.signal?.(entry.track,-3,
        !newList && optionsRef.current.wave && nextIndex===indexRef.current+1 ? queueRef.current.slice(0,nextIndex) : undefined);
      if(revised?.length){
        queueRef.current=[...queueRef.current.slice(0,nextIndex),...revised];
        setQueue(queueRef.current);
        track=revised[0];
      }
      if (!newList && optionsRef.current.wave && nextIndex === indexRef.current + 1) {
        const tail = queueRef.current.slice(nextIndex).filter(t=>t.artist.toLowerCase() !== entry.track.artist.toLowerCase());
        if (tail.length) {
          queueRef.current = [...queueRef.current.slice(0,nextIndex),...tail];
          setQueue(queueRef.current);
          track=tail[0];
        }
      }
    }
    if (!track) return;
    const audio = audioRef.current;
    if (optionsRef.current.crossfade && audio && !audio.paused) {
      await fadeTo(audio, 0, 250);
    }
    if(transition!==transitionId.current)return;
    indexRef.current = nextIndex;
    setIndex(nextIndex);
    await loadTrack(track, autoplay);
  }, [loadTrack, fadeTo]);

  goToRef.current = goTo;

  const playTrack = useCallback(async (track: Track, list?: Track[], position?: number) => {
    const target = list && list.length > 0 ? list : [track];
    const found = position !== undefined && target[position]?.id===track.id ? position : target.findIndex((item) => item.id === track.id);
    // Если контекст не содержит выбранный трек, ставим его первым, а не подменяем другим.
    const finalList = found >= 0 ? target : [track, ...target];
    queueRef.current = finalList;
    setQueue(finalList);
    await goTo(found >= 0 ? found : 0, true, true);
  }, [goTo]);

  const playAt = useCallback(async (target: number) => {
    if (target < 0 || target >= queueRef.current.length) return;
    await goTo(target, true);
  }, [goTo]);

  /** Меняет порядок треков в очереди (drag & drop), сохраняя текущий трек. */
  const moveInQueue = useCallback((from: number, to: number) => {
    const list = [...queueRef.current];
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const [item] = list.splice(from, 1);
    if (!item) return;
    list.splice(to, 0, item);
    queueRef.current = list;
    setQueue(list);
    let next = indexRef.current;
    if (next === from) next = to;
    else if (from < next && to >= next) next -= 1;
    else if (from > next && to <= next) next += 1;
    indexRef.current = next;
    setIndex(next);
  }, []);

  /** Очищает очередь, оставляя играющий трек (или всё, если ничего не играет). */
  const clearQueue = useCallback(() => {
    const currentTrack = queueRef.current[indexRef.current] ?? null;
    const list = currentTrack ? [currentTrack] : [];
    queueRef.current = list;
    setQueue(list);
    indexRef.current = currentTrack ? 0 : -1;
    setIndex(indexRef.current);
  }, []);

  const replaceTail=useCallback((at:number,id:string,tracks:Track[])=>{
    if(at!==indexRef.current||queueRef.current[at]?.id!==id)return;
    const updated=[...queueRef.current.slice(0,at+1),...tracks];
    queueRef.current=updated;
    setQueue(updated);
  },[]);

  /** Дописывает треки в очередь (используется «Моей волной»). */
  const append = useCallback((tracks: Track[]) => {
    if (!tracks.length) return;
    const existing = new Set(queueRef.current.map((item) => item.id));
    const fresh = tracks.filter((item) => !existing.has(item.id));
    if (!fresh.length) return;
    const merged = [...queueRef.current, ...fresh];
    queueRef.current = merged;
    setQueue(merged);
  }, []);

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (indexRef.current < 0 && queueRef.current.length > 0) {
      await goTo(0, true);
      return;
    }
    if (!current) return;
    if (audio.paused) {
      resumeAudio();
      if (!audio.src || audio.error) await loadTrack(current, true);
      else await audio.play().catch(() => notifyRef.current('Не удалось начать воспроизведение', 'error'));
    } else {
      audio.pause();
    }
  }, [current, goTo, loadTrack, resumeAudio]);

  const next = useCallback(async () => {
    const list = queueRef.current;
    if (!list.length) return;
    if (!optionsRef.current.wave && shuffleRef.current && list.length > 1) {
      let random = indexRef.current;
      while (random === indexRef.current) random = Math.floor(Math.random() * list.length);
      await goTo(random, true);
      return;
    }
    const at = indexRef.current + 1;
    if (at >= list.length) {
      if (repeatRef.current === 'all') await goTo(0, true);
      else audioRef.current?.pause();
      return;
    }
    await goTo(at, true);
  }, [goTo]);

  const previous = useCallback(async () => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      if (session.current) session.current.last=0;
      audio.currentTime = 0;
      return;
    }
    const at = indexRef.current - 1;
    await goTo(at < 0 ? Math.max(0, queueRef.current.length - 1) : at, true);
  }, [goTo]);

  const seek = useCallback((ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(0.999, ratio)) * audio.duration;
    if (session.current) session.current.last=audio.currentTime;
    setCurrentTime(audio.currentTime);
  }, []);

  const setVolume = useCallback((value: number) => {
    const safe = Math.max(0, Math.min(1, value));
    setVolumeState(safe);
    if (safe > 0) {
      lastVolumeRef.current = safe;
      setMuted(false);
    }
    if (audioRef.current) audioRef.current.volume = safe;
  }, []);

  const toggleMute = useCallback(() => {
    if (muted) {
      setMuted(false);
      setVolume(lastVolumeRef.current || 0.8);
    } else {
      lastVolumeRef.current = volume || lastVolumeRef.current;
      setMuted(true);
      setVolumeState(0);
      if (audioRef.current) audioRef.current.volume = 0;
    }
  }, [muted, volume]);

  const toggleShuffle = useCallback(() => {
    setShuffle((value) => {
      shuffleRef.current = !value;
      return !value;
    });
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((value) => {
      const nextMode: RepeatMode = value === 'off' ? 'all' : value === 'all' ? 'one' : 'off';
      repeatRef.current = nextMode;
      return nextMode;
    });
  }, []);

  return {
    readPosition,
    getAnalyser,
    current,
    queue,
    index,
    isPlaying,
    loading,
    currentTime,
    duration,
    progress,
    volume,
    muted,
    shuffle,
    repeat,
    via,
    alternates,
    playTrack,
    playAt,
    append,
    replaceTail,
    moveInQueue,
    clearQueue,
    sleepMode,
    setSleepMode,
    toggle,
    next,
    previous,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
  };
}

export type PlayerApi = ReturnType<typeof usePlayer>;
