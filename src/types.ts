export type Source = 'soundcloud' | 'spotify' | 'yandex' | 'itunes' | 'local';
export type SourceFilter = 'all' | 'soundcloud' | 'spotify' | 'yandex' | 'itunes';
export type View = 'home' | 'stats' | 'library' | 'search' | 'import' | 'profile' | 'settings' | 'player';
export type Theme = 'dark' | 'light' | 'system';
export type Language = 'ru' | 'en';
export type SourcePriority = 'soundcloud' | 'youtube';
export type BackgroundStyle = 'classic' | 'oled' | 'dynamic' | 'image';
export type Animations = 'fade' | 'slide' | 'none';
export type AudioQuality = 'low' | 'medium' | 'high';
export type ColorPreset = 'track' | 'neutral' | 'amoled' | 'crimson' | 'lime' | 'custom';
export type FontFamily = 'Verdana' | 'Tahoma' | 'Trebuchet MS' | 'Georgia' | 'Cambria' | 'Consolas' | 'Courier New' | 'Calibri' | 'Impact' | 'google' | 'inter' | 'roboto' | 'mono' | 'serif' | 'arial' | 'segoe' | 'custom';
export type FontWeight = 'auto' | '400' | '500' | '600' | '700';
export type CornerRadius = 'none' | 'small' | 'medium' | 'large';
export type ProgressStyle = 'wave' | 'line' | 'dots' | 'segments' | 'slim' | 'neon';
export type PlaylistInsert = 'start' | 'end';
export type ResourceSaving = 'off' | 'minimized' | 'background';
export type SurfaceStyle = 'solid' | 'glass';
export type CoverSize = 'compact' | 'standard' | 'large';
export type ParticleEffect = 'off' | 'snow' | 'dust' | 'petals';
export type EqPreset = 'flat' | 'bass' | 'vocal' | 'night' | 'custom';

export type MusicRoute={embedded?:boolean;mode:'system'|'direct'|'http'|'socks5';host:string;port:number};
export interface Settings {
  karaokeDeck?: 'inherit'|'normal'|'record'|'big';
  karaokeProgress?: ProgressStyle;
  karaokeRadius?: number;
  karaokeSpectrum?: 'bars'|'mirror'|'dots'|'curve'|'off';
  karaokeVolume?: boolean;
  karaokeBlur?: number;
  karaokeMotion?: boolean;
  deck?:'normal'|'record'|'big';
  titleAlign?:'left'|'center'|'right';
  spectrum?:'bars'|'mirror'|'dots'|'curve'|'off';
  miniFill?:'theme'|'empty'|'color'|'blur';
  miniRound?:boolean;
  miniProgress?:boolean;
  rail?:'thin'|'pill'|'steps';
  proxy?:MusicRoute;
  glowSource?:'accent'|'artwork'|'custom';
  glowColor?:string;
  phonePreview?:boolean;
  phoneSwipe?:boolean;
  phoneKeepPlaying?:boolean;
  phoneClient?:string;
  phoneAutoRoute?:boolean;
  phonePiped?:string;
  phonePresets?:Record<string,Partial<Settings>>;
  phoneGallery?:string[];
  phoneStyle?: 'standard'|'vinyl'|'large';
  phoneBackground?: 'none'|'tint'|'artwork'|'color'|'combined';
  phoneImage?: string;
  showPlatforms?: boolean;
  showSmallCover?: boolean;
  phonePalette?: string;
  phoneTabs?: 'floating'|'flat';
  phoneTitle?: 'left'|'center';
  phonePlay?: 'circle'|'plain';
  phoneQueue?: 'compact'|'normal';
  miniWidth?:number;
  miniButtons?:Partial<Record<import('./miniButtons').MiniButton,boolean>>;
  miniLayout?: 'classic' | 'island' | 'vinyl' | 'studio' | 'capsule';
  miniHeight?: number;
  miniRadius?: number;
  miniOpacity?: number;
  miniBlur?: boolean;
  borderTint?: string;
  density?: 'compact' | 'normal' | 'airy';
  keys?: Partial<Record<'play'|'next'|'prev'|'search',string>>;
  theme: Theme;
  language: Language;
  sourcePriority: SourcePriority;
  crossfade: boolean;
  autoplay: boolean;
  sidebarCollapsed: boolean;
  background: BackgroundStyle;
  backgroundImage: string;
  backgroundBlur: number;
  backgroundDim: number;
  glow: boolean;
  glowIntensity: number;
  snow: boolean;
  animations: Animations;
  audioDeviceId: string;
  audioQuality: AudioQuality;
  normalizeVolume: boolean;
  gapless: boolean;
  accentColor: string;
  shadeLevels?: Record<string,number>;
  hiddenWave?: Record<string,{artist:string;title:string}>;
  tasteBoosts: Record<string, number>;
  /** Готовые палитры и динамический цвет под обложку. */
  colorPreset: ColorPreset;
  /** Основной шрифт интерфейса. */
  fontFamily: FontFamily;
  /** Свой шрифт (.ttf/.otf) в data URL. */
  customFont: string;
  fontWeight: FontWeight;
  /** Размер шрифта интерфейса (масштаб приложения). */
  fontSize: number;
  cornerRadius: CornerRadius;
  /** Стиль полосы прогресса в мини-плеере. */
  progressStyle: ProgressStyle;
  /** Куда вставлять новый трек в плейлист. */
  playlistInsert: PlaylistInsert;
  /** Автозапуск через app.setLoginItemSettings. */
  autoStart: boolean;
  /** Крестик прячет окно в трей, музыка продолжает играть. */
  minimizeToTray: boolean;
  /** Отключение тяжёлых анимаций. */
  resourceSaving: ResourceSaving;
  /** Кастомные ассеты (data URL). */
  customCover: string;
  customCoverEnabled: boolean;
  customVisualizer: string;
  customVisualizerEnabled: boolean;
  customCursor: string;
  customCursorEnabled: boolean;
  customSliderThumb: string;
  customSliderThumbEnabled: boolean;
  /** Стиль поверхностей: матовое стекло или сплошной темный. */
  surfaceStyle: SurfaceStyle;
  surfaceBlur: number;
  /** Толщина обводки карточек (px). */
  cardBorderWidth: number;
  coverSize: CoverSize;
  /** Сколько карточек помещается в витрине (влияет на ширину карточки). */
  shelfColumns: number;
  particleEffect: ParticleEffect;
  particleSpeed: number;
  particleDensity: number;
  /** Свой CSS, применяемый поверх интерфейса. */
  customCss: string;
  eqBands?: number[];
  tempo?: number;
  eqPreset: EqPreset;
  eqBass: number;
  eqVocal: number;
  eqTreble: number;
}

export interface Track {
  relatedTo?: string;
  genre?: string;
  album?: string;
  id: string;
  title: string;
  artist: string;
  artwork: string;
  duration: number;
  source: Source;
  sourceUrl?: string;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  artwork: string;
  trackIds: string[];
  createdAt: number;
  source?: SourceFilter;
}

export interface ProfileLink {
  id: string;
  type: 'telegram' | 'discord' | 'custom';
  label: string;
  url: string;
}



export interface Profile {
  avatarShape?: 'circle' | 'squircle';
  avatarRing?: boolean;
  nickname: string;
  avatar: string;
  banner: string;
  /** Персональный фон страницы профиля. */
  background: string;
  username: string;
  status: string;
  bio: string;
  /** Цвет профиля (палитра в настройках). */
  color: string;
  /** Расположение элементов в шапке профиля. */
  headerLayout: 'avatar' | 'big' | 'banner' | 'center';
  nicknameFont: string;
  nicknameEffect: string;
  links: ProfileLink[];
  createdAt: number;
  /** Роль выдаётся создателем, в интерфейсе не редактируется. */
  role: 'user' | 'developer';
}

export interface Stats {
  dailyPlays?: Record<string,number>;
  tracksTransferred: number;
  secondsListened: number;
  streakDays: number;
  lastListenDate: string;
  totalPlays: number;
  trackPlays: Record<string, number>;
  artistSeconds: Record<string, number>;
  trackMeta: Record<string, { title: string; artist: string; artwork: string }>;
}

export interface AppData {
  recentTracks?: Track[];
  waveLast?: Record<string,number>;
  waveScores?: Record<string, number>;
  waveCooldown?: Record<string, number>;
  downloadedIds?: string[];
  profile: Profile;
  tracks: Track[];
  playlists: Playlist[];
  likedIds: string[];
  recentIds: string[];
  stats: Stats;
  settings: Settings;
}

export interface SearchResponse {
  results: Track[];
  errors: Partial<Record<SourceFilter, string>>;
}

export interface StreamResponse {
  url: string;
  alternates: string[];
  via: string;
  cached: boolean;
  cors?: boolean;
  remoteUrl?: string;
  hls?: boolean;
}

export interface ImportResponse {
  name: string;
  tracks: Track[];
  source: Source;
  /** Обложка плейлиста/альбома, если сервис её отдал. */
  cover?: string;
  warning?: string;
}

export interface ToastMessage {
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface CacheInfo {
  files: number;
  bytes: number;
}

export interface StorageInfo {
  userData: string;
  cacheDir: string;
  cache: { files: number; bytes: number };
  downloads: { files: number; bytes: number };
  artwork: { files: number; bytes: number };
  other: { files: number; bytes: number };
  total: number;
}

export interface SimilarArtists {
  artists: string[];
  tracks: Track[];
}

export interface VibeApi {
  zapret?:(start:boolean)=>Promise<string>;
  proxyStatus?:()=>Promise<{state:string}>;
  applyRoute?:(route:MusicRoute)=>Promise<void>;
  testRoute?:(route:MusicRoute)=>Promise<{host:string;ms:number;status:number}[]>;
  importAudio?(file:File):Promise<Track>;
  getData(): Promise<AppData>;
  saveOnExit(data: AppData): boolean;
  setData(data: AppData): Promise<void>;
  search(query: string, source: SourceFilter): Promise<SearchResponse>;
  resolveStream(track: Track, priority?: SourcePriority, quality?: AudioQuality,retry?:boolean): Promise<StreamResponse>;
  importLink(url: string): Promise<ImportResponse>;
  getCacheInfo(): Promise<CacheInfo>;
  cacheTrack(track:Track):Promise<boolean>;
  getCachedIds(ids: string[]): Promise<string[]>;
  clearCache(): Promise<CacheInfo>;
  openExternal(url: string): Promise<void>;
  saveTrack(track: Track): Promise<{ saved: boolean; path?: string }>;
  windowControl(action: 'minimize' | 'maximize' | 'close'): Promise<void>;
  logAudioError(payload: { message: string; url?: string; code?: number | string }): Promise<void>;
  pickImage(): Promise<string | null>;
  pickFont(): Promise<string | null>;
  getLyrics(track: Track): Promise<{ synced: string | null; plain: string | null; source: string }>;
  getSimilarArtists(names: string[]): Promise<SimilarArtists>;
  getFreshReleases(names: string[]): Promise<Track[]>;
  cacheCover(payload: { url?: string; artist?: string; title?: string }): Promise<string | null>;
  getArtistPhoto(name: string): Promise<string>;
  getStorageInfo(): Promise<StorageInfo>;
  chooseCacheFolder(): Promise<string | null>;
  setCacheFolder(folder: string): Promise<void>;
  applySystemSettings(settings: { autoStart: boolean; minimizeToTray: boolean }): Promise<void>;
  setZoom(factor: number): void;
  openAppFolder(target: 'cache' | 'userData' | 'logs'): Promise<void>;
  onImportProgress(callback: (value: {done:number;total:number}) => void): () => void;
  onToast(callback: (message: ToastMessage) => void): () => void;
  onTrayToggle(callback: () => void): () => void;
}

declare global {
  interface Window {
    api: VibeApi;
    lotusNative?: {minimize:()=>void;audio:()=>HTMLAudioElement;configure:(track:Track,hls:boolean,normalize:boolean)=>void};
  }
}
