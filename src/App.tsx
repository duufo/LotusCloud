import { flushSync } from 'react-dom';
import {PhoneNav} from './mobile/PhoneNav';
import {PhonePlayer} from './mobile/PhonePlayer';
import {PhoneSearch} from './mobile/PhoneSearch';
import {PhoneProfile} from './mobile/PhoneProfile';
import * as PhoneIcons from './components/icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, CacheInfo, ImportResponse, Playlist, Profile, SearchResponse, Settings, SourceFilter, StorageInfo, ToastMessage, Track, View } from './types';
import { ensureAccentContrast, parseRgbTriplet, uid } from './utils';
import { I18nContext, translate } from './i18n';
import { instantWave, songKey, played, type Direction, learn, buildWave, defaultWaveTags, newWaveSeed, type WaveTags } from './wave';
import { usePlayer } from './hooks/usePlayer';
import { StatisticsView } from './views/StatisticsView';
import { addListening, dayKey } from './listening';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MiniPlayer } from './components/MiniPlayer';
import { FullPlayer, type PlayerAction } from './components/FullPlayer';
import { ToastStack, type ToastItem } from './components/ToastStack';
import { PlaylistModal } from './components/PlaylistModal';
import { Snowfall } from './components/Snowfall';
import { LyricsModal } from './components/LyricsModal';
import { SearchOverlay } from './components/SearchOverlay';
import { ImportModal } from './components/ImportModal';
import type { RowAction } from './components/TrackRow';
import { LotusIcon } from './components/icons';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { SearchView } from './views/SearchView';
import { ImportView } from './views/ImportView';
import { ProfileView } from './views/ProfileView';
import { SettingsView } from './views/SettingsView';

type Modal = { type: 'create' } | { type: 'add'; track: Track } | null;

const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  language: 'ru',
  sourcePriority: 'soundcloud',
  crossfade: false,
  autoplay: true,
  sidebarCollapsed: false,
  background: 'classic',
  backgroundImage: '',
  backgroundBlur: 12,
  backgroundDim: 45,
  glow: true,
  glowIntensity: 18,
  snow: false,
  animations: 'fade',
  audioDeviceId: '',
  audioQuality: 'high',
  normalizeVolume: false,
  gapless: false,
  accentColor: '#D4FF33',
  tasteBoosts: {},
  colorPreset: 'lime',
  fontFamily: 'google',
  customFont: '',
  fontWeight: 'auto',
  fontSize: 16,
  cornerRadius: 'medium',
  progressStyle: 'wave',
  playlistInsert: 'end',
  autoStart: false,
  minimizeToTray: false,
  resourceSaving: 'off',
  customCover: '',
  customCoverEnabled: false,
  customVisualizer: '',
  customVisualizerEnabled: false,
  customCursor: '',
  customCursorEnabled: false,
  customSliderThumb: '',
  customSliderThumbEnabled: false,
  surfaceStyle: 'solid',
  surfaceBlur: 14,
  cardBorderWidth: 1,
  coverSize: 'standard',
  shelfColumns: 5,
  particleEffect: 'off',
  particleSpeed: 1,
  particleDensity: 40,
  customCss: '',
  eqPreset: 'flat',
  eqBass: 0,
  eqVocal: 0,
  eqTreble: 0,
};

function shuffleTracks(tracks: Track[]): Track[] {
  const copy = [...tracks];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const random = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[random]] = [copy[random]!, copy[index]!];
  }
  return copy;
}

/** Средний цвет обложки для динамического фона. */
function useArtworkColor(artwork: string | undefined, enabled: boolean): string {
  const [color, setColor] = useState('');
  useEffect(() => {
    setColor('');
    if (!enabled || !artwork) return;
    let cancelled = false;
    let retried = false;

    const extract = (url: string) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        if (cancelled) return;
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 24;
          canvas.height = 24;
          const context = canvas.getContext('2d');
          if (!context) return;
          context.drawImage(image, 0, 0, 24, 24);
          const { data } = context.getImageData(0, 0, 24, 24);
          let red = 0;
          let green = 0;
          let blue = 0;
          let count = 0;
          for (let index = 0; index < data.length; index += 4) {
            if ((data[index + 3] ?? 0) < 128) continue;
            red += data[index] ?? 0;
            green += data[index + 1] ?? 0;
            blue += data[index + 2] ?? 0;
            count += 1;
          }
          if (count) setColor(`${Math.round(red / count)}, ${Math.round(green / count)}, ${Math.round(blue / count)}`);
        } catch {
          // canvas «испорчен» кросс-доменной обложкой: кэшируем локально
          // (media:// отдаёт CORS) и пробуем извлечь цвет ещё раз.
          if (retried) return;
          retried = true;
          window.api.cacheCover({ url })
            .then((cached) => { if (!cancelled && cached && cached !== url) extract(cached); })
            .catch(() => { /* остаёмся на текущем цвете */ });
        }
      };
      image.onerror=()=>{
        if(cancelled||retried||!/^https?:/.test(url))return;
        retried=true;
        void window.api.cacheCover({url}).then(local=>{if(local&&!cancelled)extract(local)}).catch(()=>{});
      };
      image.src = url;
    };
    extract(artwork);
    return () => { cancelled = true; };
  }, [artwork, enabled]);
  return color;
}

export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const previousView = useRef<View>('home');
  const [phone,setPhone]=useState(()=>!!window.lotusNative || (!window.api?.applyRoute&&window.matchMedia('(max-width:767px)').matches));
  useEffect(()=>{
    const mq=window.matchMedia('(max-width:767px)');
    const resize=()=>setPhone(!!window.lotusNative||(!window.api?.applyRoute&&mq.matches));
    mq.addEventListener('change',resize);
    return ()=>mq.removeEventListener('change',resize);
  },[]);
  const [view, setView] = useState<View>('home');
  const drawer = useRef<HTMLDialogElement>(null);
  const miniShell = useRef<HTMLDivElement>(null);
  const [settingsMounted, setSettingsMounted] = useState(false);
  const openSettings = () => {
    setSettingsMounted(true);
    drawer.current?.showModal();
  };
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState<SourceFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<ImportResponse | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [cacheInfo, setCacheInfo] = useState<CacheInfo>({ files: 0, bytes: 0 });
  const [storage, setStorage] = useState<StorageInfo>({
    userData: '',
    cacheDir: '',
    cache: { files: 0, bytes: 0 },
    downloads: { files: 0, bytes: 0 },
    artwork: { files: 0, bytes: 0 },
    other: { files: 0, bytes: 0 },
    total: 0,
  });
  const [docVisible, setDocVisible] = useState(true);
  const [windowFocused, setWindowFocused] = useState(true);
  const [waveActive, setWaveActive] = useState(false);
  const [waveTags, setWaveTags] = useState<WaveTags>(defaultWaveTags);
  const [waveStarting, setWaveStarting] = useState(false);
  function changeStage(change:()=>void) {
    if (!document.startViewTransition || window.lotusNative || matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('[data-motion="none"]')) return change();
    document.startViewTransition(()=>flushSync(change));
  }
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const toastId = useRef(0);
  const [loadError,setLoadError]=useState(false);
  const loaded = useRef(false);
  const artistPendingRef = useRef(new Map<string,number>());
  const recordAudio = useCallback((artist:string,seconds:number)=>{
    const tally = artistPendingRef.current;
    tally.set(artist, (tally.get(artist)??0)+seconds);
  },[]);

  const settings = data?.settings ?? DEFAULT_SETTINGS;
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  const isLight = settings.theme === 'light' || (settings.theme === 'system' && !systemDark);
  const lang = settings.language;
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const handler = () => setSystemDark(media.matches);
    media.addEventListener?.('change', handler);
    return () => media.removeEventListener?.('change', handler);
  }, []);

  const notify = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    const id = ++toastId.current;
    setToasts((items) => [...items.slice(-3), { id, text, type }]);
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 5500);
  }, []);

  const refreshStorage = useCallback(async () => {
    try {
      setStorage(await window.api.getStorageInfo());
      setCacheInfo(await window.api.getCacheInfo());
    } catch { /* хранилище может быть недоступно */ }
  }, []);

  // Экономия ресурсов: отключаем тяжёлые анимации, когда окно свернуто или в фоне.
  useEffect(() => {
    const onVisibility = () => setDocVisible(!document.hidden);
    const onFocus = () => setWindowFocused(true);
    const onBlur = () => setWindowFocused(false);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const saveHistory = useRef(false);
  const handleTrackPlayed = useCallback((track: Track) => {
    saveHistory.current = true;
    setData((previous) => {
      if (!previous) return previous;
      const today = dayKey();
      const last = new Date();
      last.setDate(last.getDate()-1);
      const yesterday = dayKey(last);
      const stats = { ...previous.stats };
      if (stats.lastListenDate !== today) {
        stats.streakDays = stats.lastListenDate === yesterday ? stats.streakDays + 1 : 1;
        stats.lastListenDate = today;
      }
      stats.totalPlays += 1;
      stats.dailyPlays = {...stats.dailyPlays,[today]:(stats.dailyPlays?.[today]??0)+1};
      stats.trackPlays = { ...(stats.trackPlays ?? {}), [track.id]: (stats.trackPlays?.[track.id] ?? 0) + 1 };
      stats.trackMeta = { ...(stats.trackMeta ?? {}), [track.id]: { title: track.title, artist: track.artist, artwork: track.artwork } };
      return {
        ...previous,
        stats,
        waveLast: played(previous.waveLast,track),
        recentIds: [track.id, ...previous.recentIds.filter((id) => id !== track.id)].slice(0, 30),
        recentTracks: [track,...(previous.recentTracks ?? []).filter(t=>t.id!==track.id)].slice(0,30),
      };
    });
  }, []);

  const [revision,rebuild]=useState(0);
  const steering=useRef<Direction>({});
  const skippedAt=useRef(-1);
  const playerOptions = useMemo(
    () => ({
      autoplay: settings.autoplay,
      crossfade: settings.crossfade,
      priority: settings.sourcePriority,
      quality: settings.audioQuality,
      normalizeVolume: settings.normalizeVolume,
      gapless: settings.gapless,
      audioDeviceId: settings.audioDeviceId,
      eqBands:settings.eqBands,tempo:settings.tempo,
      eqBass: settings.eqBass,
      eqVocal: settings.eqVocal,
      eqTreble: settings.eqTreble,
      onListen: recordAudio,
      analyse: view==='home' || view==='player' || lyricsOpen || settings.miniLayout === 'studio',
      wave: waveActive,
      signal: (track:Track,value:2|4|-3,history?:Track[])=>{
        const current=dataRef.current;
        if(!current||current.settings.hiddenWave?.[songKey(track)])return;
        setData(prev=>prev ? learn(prev,track,value) : prev);
        if(value!==-3||!history){skippedAt.current=-1;return}
        if(skippedAt.current===history.length-1){
          skippedAt.current=-1;
          steering.current={avoid:track};
          return instantWave(learn(current,track,value),waveTagsRef.current,history,steering.current);
        }
        skippedAt.current=history.length;
      },
    }),
    [settings.eqBands,settings.tempo,view, settings.miniLayout, waveActive, lyricsOpen, settings.autoplay, settings.crossfade, settings.sourcePriority, settings.audioQuality, settings.normalizeVolume, settings.gapless, settings.audioDeviceId, settings.eqBass, settings.eqVocal, settings.eqTreble],
  );
  const player = usePlayer(handleTrackPlayed, notify, playerOptions);
  const playerRef = useRef(player);
  playerRef.current = player;
  useEffect(()=>{
    const next=()=>void playerRef.current.next(),prev=()=>void playerRef.current.previous();
    window.addEventListener('lotus-next',next);
    window.addEventListener('lotus-prev',prev);
    return ()=>{window.removeEventListener('lotus-next',next);window.removeEventListener('lotus-prev',prev)};
  },[]);
  useEffect(()=>{
    if(!phone)return;
    const back=()=>{
      if(modal)return setModal(null);
      if(importOpen)return setImportOpen(false);
      const close=document.querySelector<HTMLElement>('.ph-shade')??document.querySelector<HTMLElement>('.ph-full header button')??document.querySelector<HTMLElement>('.ph-detail header button, .library-screen>button:has(svg),[data-phone-detail]');
      if(close)return close.click();
      if(view==='home')window.lotusNative?.minimize();
      else setView(view==='stats'?'profile':'home');
    };
    window.addEventListener('lotus-back',back);
    return ()=>window.removeEventListener('lotus-back',back);
  },[phone,modal,importOpen,view]);

  const artworkColor = useArtworkColor(
    (settings.customCoverEnabled&&settings.customCover)||player.current?.artwork,
    settings.phoneBackground==='color' || settings.miniFill==='color' || (settings.glow&&settings.glowSource==='artwork') || settings.colorPreset === 'track' || (!isLight && settings.background === 'dynamic'),
  );

  const dataRef = useRef<AppData | null>(data);
  dataRef.current = data;
  const waveRef = useRef(false);
  waveRef.current = waveActive;
  const waveTagsRef = useRef<WaveTags>(waveTags);
  waveTagsRef.current = waveTags;
  const waveRequest = useRef(0);
  const startWave = useCallback(async (tags: WaveTags, seedTrack?: Track) => {
    const current = dataRef.current;
    if (!current) return;
    const request = ++waveRequest.current;
    skippedAt.current=-1;
    steering.current=seedTrack?{focus:seedTrack}:{};
    setWaveTags(tags);
    waveTagsRef.current = tags;
    setWaveActive(true);
    waveRef.current = true;
    setWaveStarting(true);
    try {
      // «Волна по треку»: артист выбранного трека резко поднимается в весах,
      // поэтому подборка строится вокруг его звучания, а сам трек исключается.
      const boosts = { ...current.settings.tasteBoosts };
      if (seedTrack) boosts[seedTrack.artist] = (boosts[seedTrack.artist] ?? 0) + 12;
      const list = await buildWave(current, tags, seedTrack ? [seedTrack.id] : [], boosts, newWaveSeed(),[],steering.current);
      if (!waveRef.current || request!==waveRequest.current) return;
      if (!list.length) {
        notify(t('home.wave.empty'), 'info');
        setWaveActive(false);
        waveRef.current = false;
        return;
      }
      await player.playTrack(list[0]!, list);
    } catch (error) {
      notify(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      if (request===waveRequest.current) setWaveStarting(false);
    }
  }, [player, notify, t]);

  const stopWave = useCallback(() => {
    waveRequest.current++;
    setWaveStarting(false);
    setWaveActive(false);
    waveRef.current = false;
  }, []);

  // Replace only unplayed rows. A stale network response must not overwrite a newer choice.
  useEffect(()=>{
    const current=dataRef.current;
    const at=player.index;
    const track=player.queue[at];
    if(!waveActive||waveStarting||!current||!track)return;
    const history=player.queue.slice(0,at+1);
    const request=++waveRequest.current;
    let cancelled=false;
    const direction=steering.current;
    const update=(tail:Track[])=>{
      if(!cancelled&&waveRef.current&&request===waveRequest.current){
        playerRef.current.replaceTail(at,track.id,tail);
      }
    };
    const immediate=instantWave(current,waveTagsRef.current,history,direction);
    update(immediate);
    void buildWave(current,waveTagsRef.current,history.slice(-120).map(t=>t.id),current.settings.tasteBoosts,newWaveSeed(),history,direction)
      .then(tail=>{
        if(tail.length)update(tail);
        if(!cancelled&&direction===steering.current)steering.current={};
      }).catch(()=>{ /* Continue with local candidates. */ });
    return ()=>{cancelled=true};
  },[waveActive,waveStarting,player.index,revision,settings.shadeLevels,settings.hiddenWave,settings.tasteBoosts]);



  useEffect(() => {
    const flush = () => {
      const elapsed = new Map<string,number>();
      for (const [artist,time] of artistPendingRef.current) {
        if (time<1) continue;
        elapsed.set(artist, Math.floor(time));
        artistPendingRef.current.set(artist, time-Math.floor(time));
      }
      if (!elapsed.size) return;
      setData(previous=>{
        if (!previous) return previous;
        return {...previous,stats:addListening(previous.stats,elapsed)};
      });
    };
    if (!player.isPlaying) { flush(); return; }
    const timer=window.setInterval(flush,5000);
    document.addEventListener('visibilitychange',flush);
    return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',flush)};
  },[player.isPlaying]);

  // Акцентный цвет: перекрашивает лаймовые элементы и текстовые акценты через CSS-переменные.
  useEffect(() => {
    const hex = /^#[0-9a-fA-F]{6}$/.test(settings.accentColor) ? settings.accentColor : '#D4FF33';
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    const root = document.documentElement;
    root.style.setProperty('--lime', hex);
    root.style.setProperty('--c-lime', `${red} ${green} ${blue}`);
    const factor = isLight ? 0.62 : 1;
    root.style.setProperty('--c-accent', `${Math.round(red * factor)} ${Math.round(green * factor)} ${Math.round(blue * factor)}`);
  }, [settings.accentColor, isLight,settings.colorPreset,artworkColor]);

  // Палитра «Под трек» красит акцент в доминирующий цвет обложки.
  // --c-lime обязан быть в формате "r g b" (без запятых), иначе rgb(... / alpha) невалиден
  // и кнопки становились прозрачными. Темный цвет автоматически осветляется.
  useEffect(() => {
    if (settings.colorPreset !== 'track'||!artworkColor) return;
    const [red, green, blue] = ensureAccentContrast(...parseRgbTriplet(artworkColor));
    const root = document.documentElement;
    root.style.setProperty('--lime', `rgb(${red} ${green} ${blue})`);
    root.style.setProperty('--c-lime', `${red} ${green} ${blue}`);
    const factor = isLight ? 0.62 : 1;
    root.style.setProperty('--c-accent', `${Math.round(red * factor)} ${Math.round(green * factor)} ${Math.round(blue * factor)}`);
  }, [settings.colorPreset, artworkColor, isLight,settings.accentColor]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', isLight);
    root.classList.toggle('system', settings.theme === 'system');
    root.classList.toggle('oled', settings.background === 'oled' && !isLight);
  }, [isLight, settings.theme, settings.background]);

  // Типографика и скругление углов.
  useEffect(() => {
    const root = document.documentElement;
    const families: Record<string, string> = {
      'Verdana': "'Verdana'",
      'Tahoma': "'Tahoma'",
      'Trebuchet MS': "'Trebuchet MS'",
      'Georgia': "'Georgia'",
      'Cambria': "'Cambria'",
      'Consolas': "'Consolas'",
      'Courier New': "'Courier New'",
      'Calibri': "'Calibri'",
      'Impact': "'Impact'",
      google: "'Google Sans Flex'",
      inter: "'Inter'",
      roboto: "'Roboto'",
      mono: "'JetBrains Mono'",
      serif: "'Playfair Display', 'Lora'",
      arial: 'Arial',
      segoe: "'Segoe UI'",
      custom: "'LotusCustom'",
    };
    const family = settings.fontFamily === 'custom' && !settings.customFont ? families.google! : families[settings.fontFamily] ?? families.google!;
    root.style.setProperty('--app-font', `${family}, 'Google Sans Flex', 'Segoe UI', sans-serif`);
    root.style.setProperty('--app-font-weight', settings.fontWeight === 'auto' ? 'normal' : settings.fontWeight);
    const factors: Record<string, string> = { none: '0', small: '0.5', medium: '1', large: '1.5' };
    root.style.setProperty('--radius-factor', factors[settings.cornerRadius] ?? '1');
  }, [settings.fontFamily, settings.customFont, settings.fontWeight, settings.cornerRadius]);

  useEffect(() => {
    if (settings.fontFamily !== 'custom' || !settings.customFont) return;
    const style = document.createElement('style');
    style.textContent = `@font-face{font-family:'LotusCustom';src:url("${settings.customFont}") format('truetype');font-display:swap;}`;
    document.head.appendChild(style);
    return () => { style.remove(); };
  }, [settings.fontFamily, settings.customFont]);

  // Размер шрифта: масштабирует всё приложение через zoom рендерера.
  useEffect(() => {
    try { window.api.setZoom(settings.fontSize / 16); } catch { /* старый preload без setZoom */ }
  }, [settings.fontSize]);

  // Глубокая кастомизация поверхностей, плотности и витрин.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--surface-blur', `${settings.surfaceBlur}px`);
    root.style.setProperty('--card-border-width', `${settings.cardBorderWidth}px`);
    root.classList.toggle('surface-glass', settings.surfaceStyle === 'glass');
    const covers: Record<string, string> = { compact: '42px', standard: '48px', large: '60px' };
    root.style.setProperty('--row-cover', covers[settings.coverSize] ?? '48px');
    const widths: Record<number, string> = { 3: '280px', 4: '252px', 5: '224px', 6: '198px' };
    root.style.setProperty('--shelf-card-width', widths[settings.shelfColumns] ?? '224px');
  }, [settings.surfaceStyle, settings.surfaceBlur, settings.cardBorderWidth, settings.coverSize, settings.shelfColumns]);

  // Кастомные ассеты: визуализатор, курсор и ползунок.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--custom-visualizer', settings.customVisualizerEnabled && settings.customVisualizer ? `url("${settings.customVisualizer}")` : 'none');
    root.style.setProperty('--custom-thumb', settings.customSliderThumbEnabled && settings.customSliderThumb ? `url("${settings.customSliderThumb}")` : 'none');
    document.body.classList.toggle('custom-cursor', settings.customCursorEnabled && Boolean(settings.customCursor));
    if (settings.customCursorEnabled && settings.customCursor) document.body.style.setProperty('--custom-cursor', `url("${settings.customCursor}")`);
  }, [settings.customVisualizerEnabled, settings.customVisualizer, settings.customSliderThumbEnabled, settings.customSliderThumb, settings.customCursorEnabled, settings.customCursor]);

  // Автозапуск и трей применяются в main-процессе только после загрузки данных.
  useEffect(() => {
    if (!loaded.current || !data) return;
    void window.api.applySystemSettings({ autoStart: settings.autoStart, minimizeToTray: settings.minimizeToTray }).catch(() => {});
  }, [settings.autoStart, settings.minimizeToTray, Boolean(data)]);

  useEffect(() => {
    void window.api.getData()
      .then((value) => {
        setData(value);
        loaded.current = true;
      })
      .catch(error => {setLoadError(true); window.lotusError?.(error)});
    void window.api.getCacheInfo().then(setCacheInfo).catch(() => {});
    void refreshStorage();
    const unsubscribeToast = window.api.onToast((message) => notify(message.text, message.type));
    const unsubscribeTray = window.api.onTrayToggle(() => void playerRef.current.toggle());
    return () => { unsubscribeToast(); unsubscribeTray(); };
  }, [notify, refreshStorage]);

  useEffect(() => {
    if (!data || !loaded.current) return;
    if (saveHistory.current) {
      saveHistory.current=false;
      void window.api.setData(data).catch(()=>notify(translate(data.settings.language,'toast.dataSave'),'error'));
      return;
    }
    if(window.lotusNative){void window.api.setData(data).catch(()=>notify(translate(data.settings.language,'toast.dataSave'),'error'));return}
    const timer = setTimeout(() => {
      void window.api.setData(data).catch(() => notify(translate(data.settings.language, 'toast.dataSave'), 'error'));
    }, 250);
    return () => clearTimeout(timer);
  }, [data, notify]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (drawer.current?.open) return;
      const target = event.target as HTMLElement | null;
      if(event.repeat || target?.closest('input,textarea,select,[contenteditable=true],[role=slider]'))return;
      const keys={play:'Space',next:'ArrowRight',prev:'ArrowLeft',search:'Ctrl+KeyK',...settings.keys};
      const code=(event.ctrlKey||event.metaKey?'Ctrl+':'')+(event.altKey?'Alt+':'')+(event.shiftKey?'Shift+':'')+event.code;
      if(code==='Space' && target?.closest('button:focus-visible'))return;
      if(code===keys.search)setSearchOpen(value=>!value);
      else if(code===keys.play)void player.toggle();
      else if(code===keys.next)void player.next();
      else if(code===keys.prev)void player.previous();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [player,settings.keys]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((previous) => previous ? { ...previous, settings: { ...previous.settings, ...patch } } : previous);
  }, []);

  useEffect(() => {
    // The debounce and the audio timer may both still be pending at shutdown.
    const save = (event: BeforeUnloadEvent) => {
      const current=dataRef.current;
      if (!current || !loaded.current) return;
      if (!window.api.saveOnExit({...current,stats:addListening(current.stats,artistPendingRef.current)})) {
        event.preventDefault();
        event.returnValue=true;
        notify(translate(current.settings.language,'toast.dataSave'),'error');
      }
    };
    window.addEventListener('beforeunload',save);
    return ()=>window.removeEventListener('beforeunload',save);
  },[notify]);

  const resetSettings = useCallback(() => {
    void window.api.applyRoute?.({mode:'system',host:'',port:8080});
    setData((previous) => previous ? { ...previous, settings: DEFAULT_SETTINGS } : previous);
    notify(t('settings.saved'), 'success');
  }, [notify, t]);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setData((previous) => previous ? { ...previous, profile: { ...previous.profile, ...patch } } : previous);
  }, []);

  const doSearch = useCallback(async () => {
    const query = searchQuery.trim();
    if (!query) return;
    setSearching(true);
    setSearched(true);
    try {
      setSearchResponse(await window.api.search(query, searchSource));
    } catch (error) {
      const message = error instanceof Error ? error.message : t('toast.searchError');
      setSearchResponse({ results: [], errors: { [searchSource]: message } });
      notify(message, 'error');
    } finally {
      setSearching(false);
    }
  }, [searchQuery, searchSource, notify, t]);

  const [importProgress,setImportProgress] = useState<{done:number;total:number}>();
  useEffect(() => window.api.onImportProgress(setImportProgress), []);
  const doImport = useCallback(async (url: string) => {
    if (importing) return;
    setImportProgress(undefined);
    setImportUrl(url);
    setImportOpen(true);
    setImporting(true);
    setPreview(null);
    try {
      const result = await window.api.importLink(url);
      setPreview(result);
      if (result.warning) notify(result.warning, 'info');
      else notify(t('import.found', { count: result.tracks.length }), 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : t('toast.importError');
      notify(message, 'error');
    } finally {
      setImporting(false);
    }
  }, [importing, notify, t]);

  const saveImport = useCallback(() => {
    if (!preview) return;
    const result = preview;
    const cover = result.cover || result.tracks[result.tracks.length - 1]?.artwork || '';
    setData((previous) => {
      if (!previous) return previous;
      const byId = new Map(previous.tracks.map((track) => [track.id, track]));
      let added = 0;
      for (const track of result.tracks) {
        if (!byId.has(track.id)) {
          byId.set(track.id, track);
          added += 1;
        }
      }
      const playlist: Playlist = {
        id: uid('pl'),
        name: result.name,
        artwork: cover,
        trackIds: result.tracks.map((track) => track.id),
        createdAt: Date.now(),
        source: result.source === 'itunes' || result.source === 'local' ? undefined : result.source,
      };
      return {
        ...previous,
        tracks: [...byId.values()],
        playlists: [...previous.playlists, playlist],
        stats: { ...previous.stats, tracksTransferred: previous.stats.tracksTransferred + added },
      };
    });
    notify(t('toast.playlistSaved', { name: result.name }), 'success');
    setPreview(null);
    setImportOpen(false);
    setView('library');
  }, [preview, notify, t]);

  /**
   * Единый надежный стор лайков: при лайке полный объект трека попадает в
   * data.tracks, поэтому карточка сразу появляется в «Медиатека → Любимые».
   * Счетчик и список всегда берутся из одного массива likedIds.
   */
  const toggleLike = useCallback((track: Track) => {
    if(waveRef.current && playerRef.current.current?.id===track.id){
      steering.current=dataRef.current?.likedIds.includes(track.id)?{}:{focus:track};
      skippedAt.current=-1;
      rebuild(n=>n+1);
    }
    setData((previous) => {
      if (!previous) return previous;
      const liked = previous.likedIds.includes(track.id);
      if (liked) {
        return { ...previous, likedIds: previous.likedIds.filter((item) => item !== track.id) };
      }
      const inLibrary = previous.tracks.some((item) => item.id === track.id);
      return {
        ...previous,
        tracks: inLibrary ? previous.tracks : [track, ...previous.tracks],
        likedIds: [...previous.likedIds, track.id],
        stats: {
          ...previous.stats,
          trackMeta: {
            ...(previous.stats.trackMeta ?? {}),
            [track.id]: { title: track.title, artist: track.artist, artwork: track.artwork },
          },
        },
      };
    });
  }, []);

  const removeTrack = useCallback((track: Track) => {
    setData((previous) => {
      if (!previous) return previous;
      return {
        ...previous,
        tracks: previous.tracks.filter((item) => item.id !== track.id),
        likedIds: previous.likedIds.filter((id) => id !== track.id),
        recentIds: previous.recentIds.filter((id) => id !== track.id),
        recentTracks: previous.recentTracks?.filter(item=>item.id!==track.id),
        playlists: previous.playlists.map((playlist) => ({
          ...playlist,
          trackIds: playlist.trackIds.filter((id) => id !== track.id),
        })),
      };
    });
    notify(t('toast.trackRemoved'), 'info');
  }, [notify, t]);

  const downloadTrack = useCallback(async (track: Track) => {
    try {
      const result = await window.api.saveTrack(track);
      if (result.saved) setData(d=>d ? {...d, downloadedIds:[...new Set([...(d.downloadedIds ?? []),track.id])],tracks:d.tracks.some(t=>t.id===track.id)?d.tracks:[track,...d.tracks]}:d);
      notify(result.saved ? t('toast.saved') : t('toast.saveCanceled'), result.saved ? 'success' : 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : t('toast.saveCanceled'), 'error');
    }
  }, [notify, t]);

  const hideTrack=useCallback((track:Track)=>{
    const key=songKey(track);
    setData(d=>d?{...d,settings:{...d.settings,hiddenWave:{...d.settings.hiddenWave,[key]:{artist:track.artist,title:track.title}}}}:d);
    const api=playerRef.current;
    if(api.current?.id===track.id){
      if(api.queue.length===1){if(api.isPlaying)void api.toggle()}
      else void api.next();
    }
    notify('Трек скрыт из рекомендаций','info');
  },[notify]);

  const handleRowAction = useCallback((action: RowAction, track: Track) => {
    switch (action) {
      case 'hide': hideTrack(track); break;
      case 'wave': void startWave(waveTagsRef.current, track); break;
      case 'like': toggleLike(track); break;
      case 'playlist': setModal({ type: 'add', track }); break;
      case 'remove': removeTrack(track); break;
      case 'download': void downloadTrack(track); break;
      case 'open':
        if (track.sourceUrl) void window.api.openExternal(track.sourceUrl);
        else notify(t('toast.noSourceLink'), 'info');
        break;
    }
  }, [hideTrack, toggleLike, removeTrack, downloadTrack, notify, t, startWave]);

  const handlePlayerAction = useCallback((action: PlayerAction, track: Track) => {
    switch (action) {
      case 'hide': hideTrack(track); break;
      case 'wave': void startWave(waveTags, track); break;
      case 'like': toggleLike(track); break;
      case 'download': void downloadTrack(track); break;
      case 'lyrics': changeStage(()=>setLyricsOpen(true)); break;
      case 'source':
        if (track.sourceUrl) void window.api.openExternal(track.sourceUrl);
        else notify(`Источник: ${player.via || 'гибридный поиск'}`, 'info');
        break;
      case 'playlist': setModal({ type: 'add', track }); break;
      case 'share':
        void navigator.clipboard?.writeText(track.sourceUrl ?? `${track.artist} — ${track.title}`)
          .then(() => notify(t('toast.linkCopied'), 'success'))
          .catch(() => notify(t('toast.linkCopyError'), 'error'));
        break;
    }
  }, [hideTrack, toggleLike, downloadTrack, player.via, notify, t, startWave, waveTags]);

  const createPlaylist = useCallback((name: string, cover: string) => {
    setData((previous) => previous ? {
      ...previous,
      playlists: [...previous.playlists, { id: uid('pl'), name, artwork: cover, trackIds: [], createdAt: Date.now() }],
    } : previous);
    setModal(null);
    setView('library');
    notify(t('toast.playlistCreated', { name }), 'success');
  }, [notify, t]);

  const addToPlaylist = useCallback((playlistId: string) => {
    if (modal?.type !== 'add') return;
    const track = modal.track;
    setData((previous) => {
      if (!previous) return previous;
      // Трек обязан быть в медиатеке, иначе он не отрисуется внутри плейлиста.
      const inLibrary = previous.tracks.some((item) => item.id === track.id);
      return {
        ...previous,
        tracks: inLibrary ? previous.tracks : [track, ...previous.tracks],
        playlists: previous.playlists.map((playlist) => {
          if (playlist.id !== playlistId || playlist.trackIds.includes(track.id)) return playlist;
          const trackIds = previous.settings.playlistInsert === 'start'
            ? [track.id, ...playlist.trackIds]
            : [...playlist.trackIds, track.id];
          return { ...playlist, trackIds, artwork: playlist.artwork || track.artwork };
        }),
      };
    });
    setModal(null);
    notify(t('toast.trackInPlaylist'), 'success');
  }, [modal, notify, t]);

  const playFromSearch = useCallback((track: Track) => {
    const list = searchResponse?.results ?? [];
    stopWave();
    void player.playTrack(track, list);
  }, [searchResponse, player]);

  const playList = useCallback((tracks: Track[], index: number) => {
    const track = tracks[index];
    if (track) { stopWave(); void player.playTrack(track, tracks, index); }
  }, [player,stopWave]);

  const shuffleAndPlay = useCallback((tracks: Track[]) => {
    if (!tracks.length) return;
    stopWave();
    const shuffled = shuffleTracks(tracks);
    void player.playTrack(shuffled[0]!, shuffled);
  }, [player]);

  const addSearchResult = useCallback((track: Track) => {
    setData((previous) => previous && !previous.tracks.some((item) => item.id === track.id)
      ? { ...previous, tracks: [track, ...previous.tracks] }
      : previous);
    notify(t('toast.trackAdded'), 'success');
  }, [notify, t]);

  const clearCache = useCallback(async () => {
    try {
      setCacheInfo(await window.api.clearCache());
      void refreshStorage();
      notify(t('toast.cacheCleared'), 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : t('toast.cacheError'), 'error');
    }
  }, [notify, t, refreshStorage]);

  const chooseCacheFolder = useCallback(async () => {
    try {
      const folder = await window.api.chooseCacheFolder();
      if (folder) {
        notify(t('toast.cacheFolderChanged'), 'success');
        void refreshStorage();
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : String(error), 'error');
    }
  }, [notify, t, refreshStorage]);

  const animationsEnabled = settings.resourceSaving === 'off'
    || (settings.resourceSaving === 'minimized' && docVisible)
    || (settings.resourceSaving === 'background' && docVisible && windowFocused);
  const customCover = settings.customCoverEnabled ? settings.customCover : '';

  if (!data && loadError) return <div className="flex h-screen flex-col bg-page">
    <TopBar title="Lotus"/>
    <section className="m-auto text-center"><h1 className="text-xl font-bold">{t('toast.dataLoad')}</h1>
      <button className="mt-4 rounded-full bg-lime px-5 py-3 text-ink" onClick={()=>location.reload()}>Повторить</button>
    </section>
  </div>;
  if (!data) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-5 bg-page text-white">
        <span className="flex h-20 w-20 animate-pulse items-center justify-center rounded-3xl bg-lime text-ink shadow-glow"><LotusIcon size={46} /></span>
        <span className="text-lg font-extrabold tracking-tight">Lotus</span>
        <span className="font-pixel text-[10px] text-dim">LOADING…</span>
      </div>
    );
  }

  const page = view==='player' ? previousView.current : view;
  const content = (() => {
    switch (page) {
      case 'home':
        return (
          <HomeView getAnalyser={player.getAnalyser}
            onStatistics={()=>setView('stats')}
            data={data}
            onImport={(url) => void doImport(url)}
            onPlayList={playList}
            waveActive={waveActive}
            waveTags={waveTags}
            waveStarting={waveStarting}
            isPlaying={player.isPlaying}
            currentWaveTrack={player.current}
            onStartWave={(tags) => void startWave(tags)}
            onStopWave={() => {stopWave(); if(player.isPlaying) void player.toggle();}}
            animationsEnabled={animationsEnabled && view!=='player' && settings.animations!=='none'}
          />
        );
      case 'library':
        return (
          <LibraryView
            onLocal={window.api.importAudio?track=>setData(d=>d?{...d,tracks:[track,...d.tracks],downloadedIds:[track.id,...(d.downloadedIds??[])]}:d):undefined}
            data={data}
            onImport={() => { setImportUrl(''); setPreview(null); setImportOpen(true); }}
            onPlayList={playList}
            onShufflePlay={shuffleAndPlay}
            onQueue={tracks => {
              if (!player.current && tracks[0]) void player.playTrack(tracks[0],tracks);
              else player.append(tracks);
              notify('Очередь обновлена','success');
            }}
            onRename={(id,name)=>setData(d=>d?{...d,playlists:d.playlists.map(p=>p.id===id?{...p,name}:p)}:d)}
            onRowAction={handleRowAction}
            onCreatePlaylist={() => setModal({ type: 'create' })}
            onDeletePlaylist={(id) => setData((previous) => previous ? { ...previous, playlists: previous.playlists.filter((playlist) => playlist.id !== id) } : previous)}
            currentId={player.current?.id ?? null}
            isPlaying={player.isPlaying}
          />
        );
      case 'search':
        if(phone)return <PhoneSearch play={playList} add={addSearchResult} query={searchQuery} setQuery={setSearchQuery} source={searchSource} setSource={setSearchSource} importUrl={url=>void doImport(url)}/>;
        return (
          <SearchView
            query={searchQuery}
            source={searchSource}
            onQuery={setSearchQuery}
            onSource={setSearchSource}
            onSubmit={() => void doSearch()}
            response={searchResponse}
            loading={searching}
            searched={searched}
            onPlay={playFromSearch}
            onAdd={addSearchResult}
            onRowAction={handleRowAction}
            onImport={(url) => void doImport(url)}
            likedIds={data.likedIds}
            currentId={player.current?.id ?? null}
            isPlaying={player.isPlaying}
          />
        );
      case 'import':
        return (
          <ImportView
            url={importUrl}
            onUrl={setImportUrl}
            onParse={() => void doImport(importUrl)}
            onSave={saveImport}
            onCancel={() => setPreview(null)}
            onOpenLibrary={() => setView('library')}
            loading={importing}
            preview={preview}
          />
        );
      case 'stats':
        return <StatisticsView data={data} onPlayList={playList}/>;
      case 'profile':
        if(phone)return <PhoneProfile data={data} settings={settings} storageInfo={storage} onClose={()=>setView('home')} stats={()=>setView('stats')} onUpdateProfile={updateProfile} onChange={updateSettings} onReset={resetSettings} onClearCache={clearCache} onChooseCacheFolder={chooseCacheFolder} onRefreshStorage={refreshStorage}/>;
        return (
          <ProfileView
            data={data}
            onUpdateProfile={(patch) => {
              updateProfile(patch);
              notify(t('profile.saved'), 'success');
            }}
            onOpenSettings={openSettings}
          />
        );


    }
  })();

  const animationClass = settings.animations === 'slide' ? 'anim-slide' : settings.animations === 'none' ? 'anim-none' : 'anim-fade';
  const glowColor=settings.glowSource==='artwork'&&artworkColor
    ? 'rgb('+ensureAccentContrast(...parseRgbTriplet(artworkColor)).join(' ')+')'
    : settings.glowSource==='custom'&&settings.glowColor?settings.glowColor:'var(--lime)';
  const rootStyle = {
    '--mobile-height':Math.min(86,settings.miniHeight??68)+'px',
    ...(phone&&{fontFamily:settings.fontFamily==='inter'?"'Inter Variable'":settings.fontFamily==='serif'?'serif':settings.fontFamily==='mono'?'monospace':settings.fontFamily==='roboto'?'sans-serif':'var(--app-font)'}),
    '--glow-color':glowColor,
    '--art-rgb':artworkColor||'50,50,54',
    '--dock-height': (player.current && view!=='player' ? settings.miniHeight??96 : 0)+'px',
    '--border-tint': settings.borderTint || 'rgb(var(--c-white) / .075)',
    '--row-gap': settings.density === 'compact'?'3px':settings.density === 'airy'?'14px':'8px', '--glow': settings.glow ? settings.glowIntensity : 0 } as React.CSSProperties;

  return (
    <I18nContext.Provider value={{ lang, t }}>
      <div data-spectrum={settings.spectrum} data-rail={settings.rail} data-phone={phone?"true":undefined} data-tabs={settings.phoneTabs} data-platforms={settings.showPlatforms?"yes":"no"} className="lotus-window relative h-screen w-screen overflow-hidden bg-page text-white" style={rootStyle} data-motion={settings.animations}>
        <dialog ref={drawer} aria-label={t('settings.title')} className="settings-drawer bg-page text-white"
          onTransitionEnd={event => {
            if (event.target === event.currentTarget && !event.currentTarget.open) setSettingsMounted(false);
          }}
          onClick={event => { if (event.target === event.currentTarget && event.clientX >= event.currentTarget.getBoundingClientRect().right) drawer.current?.close(); }}>
          {settingsMounted && (
          <SettingsView onClose={() => drawer.current?.close()}
            data={data}
            settings={data.settings}
            storageInfo={storage}
            onChange={updateSettings}
            onClearCache={() => void clearCache()}
            onChooseCacheFolder={() => void chooseCacheFolder()}
            onRefreshStorage={() => void refreshStorage()}
            onReset={resetSettings}
            onUpdateProfile={(patch) => {
              updateProfile(patch);
              notify(t('profile.saved'), 'success');
            }}
          />
          )}
        </dialog>
        <div className="lotus-stage relative flex h-full w-full overflow-hidden bg-page">
        {settings.customCss ? <style>{settings.customCss}</style> : null}
        {(phone||!isLight) && settings.background === 'image' && settings.backgroundImage && (
          <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
            <img
              src={settings.backgroundImage}
              alt=""
              className="h-full w-full object-cover"
              style={{ filter: `blur(${settings.backgroundBlur}px)`, transform: 'scale(1.1)' }}
            />
            <div className="absolute inset-0" style={{ background: `rgba(0, 0, 0, ${settings.backgroundDim / 100})` }} />
          </div>
        )}
        {!isLight && settings.background === 'dynamic' && (
          <div
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              background: `radial-gradient(1100px 700px at 22% -8%, rgba(${artworkColor||'80,80,85'}, 0.42), transparent 65%), radial-gradient(900px 620px at 92% 8%, rgba(${artworkColor||'80,80,85'}, 0.2), transparent 60%)`,
            }}
          />
        )}

        {!phone && <Sidebar
          view={view}
          onView={next=>{
            if (next==='settings') return openSettings();
            if (next==='player' && view!=='player') previousView.current=view;
            setView(next);
          }}
          profile={data.profile}
          miniShell={miniShell}
          miniLayout={view !== 'player' && player.current ? settings.miniLayout ?? 'classic' : undefined}
          onSearch={() => setSearchOpen(true)}
        />}
        <main className="relative z-10 flex min-w-0 flex-1 flex-col">
          {!phone&&<TopBar title=""/>}
          {phone&&view==='stats'&&<button className="ph-item" onClick={()=>setView('profile')}><PhoneIcons.ChevronLeftIcon/>Профиль</button>}
          <div key={page} hidden={view==='player'} className={`relative min-h-0 flex-1 ${animationClass}`}>{content}</div>
          {view==='player' && <div className={`relative min-h-0 flex-1 ${animationClass}`}><FullPlayer settings={settings} player={player} liked={player.current ? data.likedIds.includes(player.current.id) : false} customCover={customCover} likedIds={data.likedIds} onCollapse={() => setView(player.current ? previousView.current : "library")} onAction={handlePlayerAction} /></div>}
        </main>

        <Snowfall
          effect={animationsEnabled ? settings.particleEffect : 'off'}
          speed={settings.particleSpeed}
          density={settings.particleDensity}
        />

        {phone&&<>
          <PhoneNav view={view} go={setView}/>
          {player.current&&<PhonePlayer player={player} settings={settings} liked={data.likedIds.includes(player.current.id)} action={handlePlayerAction}/>}
        </>}
        {!phone && view !== 'player' && player.current && (
          <MiniPlayer settings={settings} shellRef={miniShell}
            player={player}
            liked={data.likedIds.includes(player.current.id)}
            onToggleLike={() => player.current && toggleLike(player.current)}
            onOpenFull={() => changeStage(()=>{ previousView.current=view; setView('player'); })}
            onLyrics={() => changeStage(()=>setLyricsOpen(true))}
            progressStyle={settings.progressStyle}
            customCover={customCover}
            disliked={!!settings.hiddenWave?.[songKey(player.current)]}
            onDislike={()=>{
              const song=player.current;
              if(!song)return;
              const key=songKey(song);
              if(!settings.hiddenWave?.[key])return hideTrack(song);
              const hiddenWave={...settings.hiddenWave};
              delete hiddenWave[key];
              updateSettings({hiddenWave});
              notify('Трек снова доступен в рекомендациях','info');
            }}
            onEq={updateSettings}
          />
        )}
        {lyricsOpen && player.current && (
          <LyricsModal settings={settings} key={player.current.id}
            track={player.current}
            currentTime={player.currentTime}
            duration={player.duration || player.current.duration}
            onSeek={player.seek}
            onClose={() => changeStage(()=>setLyricsOpen(false))}
            player={player}
            liked={data.likedIds.includes(player.current.id)}
            onToggleLike={() => toggleLike(player.current!)}
            onAddToPlaylist={() => { if (player.current) setModal({ type: 'add', track: player.current }); }}
            customCover={customCover}
            visualizer={settings.customVisualizerEnabled ? settings.customVisualizer : ''}
          />
        )}
        <SearchOverlay
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          query={searchQuery}
          onQuery={setSearchQuery}
          source={searchSource}
          onSource={setSearchSource}
          onPlay={(track, list) => { stopWave(); void player.playTrack(track, list); }}
          onAdd={addSearchResult}
          likedIds={data.likedIds}
          currentId={player.current?.id ?? null}
        />

        {importOpen && (
          <ImportModal progress={importProgress}
            url={importUrl}
            onUrl={setImportUrl}
            onParse={() => void doImport(importUrl)}
            onSave={saveImport}
            onClose={() => { setImportOpen(false); setPreview(null); }}
            loading={importing}
            preview={preview}
          />
        )}
        {modal?.type === 'create' && <PlaylistModal mode="create" playlists={data.playlists} onClose={() => setModal(null)} onCreate={createPlaylist} />}
        {modal?.type === 'add' && <PlaylistModal mode="add" playlists={data.playlists} onClose={() => setModal(null)} onAdd={addToPlaylist} />}
        </div>
        <ToastStack toasts={toasts} onDismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))} />
      </div>
    </I18nContext.Provider>
  );
}
