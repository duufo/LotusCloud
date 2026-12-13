import { copyFileSync, existsSync } from 'node:fs';
import Store from 'electron-store';
import type { AppData, Profile, Settings } from '../types.js';

export const defaultSettings: Settings = {
  theme: 'dark',
  language: 'ru',
  sourcePriority: 'soundcloud',
  crossfade: false,
  autoplay: true,
  sidebarCollapsed: true,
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

export const defaultProfile: Profile = {
  nickname: 'Слушатель',
  avatar: '',
  banner: '',
  background: '',
  username: '',
  status: '',
  bio: '',
  color: '#D4FF33',
  headerLayout: 'avatar',
  nicknameFont: 'default',
  nicknameEffect: 'none',
  links: [],
  createdAt: Date.now(),
  role: 'user',
};

const defaultData: AppData = {
  profile: defaultProfile,
  tracks: [],
  playlists: [],
  likedIds: [],
  recentIds: [],
  stats: {
    tracksTransferred: 0,
    secondsListened: 0,
    streakDays: 0,
    lastListenDate: '',
    totalPlays: 0,
    trackPlays: {},
    artistSeconds: {},
    trackMeta: {},
  },
  settings: defaultSettings,
};

interface LegacyAccount {
  id: string;
  data?: AppData;
}

interface StoreShape {
  data?: AppData;
  /** Старая (уже удалённая) мультиаккаунтная структура — нужна только для миграции. */
  accounts?: Record<string, LegacyAccount>;
  activeAccountId?: string;
}

const store = new Store<StoreShape>({ name: 'vibecloud-data' });

/**
 * Приводит сохранённые данные к актуальной схеме (без записи на диск).
 */
function migrate(data: AppData): AppData {
  let changed = false;
  const next: AppData = { ...data };

  if (!Array.isArray(data.tracks)) { next.tracks = []; changed = true; }
  if (!Array.isArray(data.playlists)) { next.playlists = []; changed = true; }
  if (!Array.isArray(data.likedIds)) { next.likedIds = []; changed = true; }
  if (!Array.isArray(data.recentIds)) { next.recentIds = []; changed = true; }

  if (!Array.isArray(data.recentTracks)) {
    const byId = new Map(next.tracks.map(t=>[t.id,t]));
    next.recentTracks = [...new Set(next.recentIds)].map(id=>byId.get(id)).filter((t):t is AppData['tracks'][number]=>!!t).slice(0,30);
    changed = true;
  }
  if (!data.profile || typeof data.profile !== 'object') {
    next.profile = { ...defaultProfile, createdAt: Date.now() };
    changed = true;
  } else {
    const raw = data.profile as Partial<Profile>;
    const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
    const layouts = ['avatar', 'big', 'banner', 'center'];
    const profile: Profile = {
      ...raw,
      avatarShape: raw.avatarShape === 'squircle' ? 'squircle' : 'circle',
      avatarRing: raw.avatarRing ?? true,
      nickname: str(raw.nickname, 'Слушатель'),
      avatar: str(raw.avatar),
      banner: str(raw.banner),
      background: str(raw.background),
      username: str(raw.username),
      status: str(raw.status),
      bio: str(raw.bio),
      color: str(raw.color, '#D4FF33'),
      headerLayout: layouts.includes(raw.headerLayout as string) ? raw.headerLayout as Profile['headerLayout'] : 'avatar',
      nicknameFont: str(raw.nicknameFont, 'default'),
      nicknameEffect: str(raw.nicknameEffect, 'none'),
      links: Array.isArray(raw.links)
        ? raw.links.filter((link): link is Profile['links'][number] => Boolean(link) && typeof link.url === 'string' && typeof link.label === 'string')
        : [],
      createdAt: Number(raw.createdAt) || Date.now(),
      // Бейдж «Разработчик» сохраняется у владельца и не может быть выставлен из клиента.
      role: raw.role === 'developer' ? 'developer' : 'user',
    };
    if (JSON.stringify(profile) !== JSON.stringify(data.profile)) {
      next.profile = profile;
      changed = true;
    }
  }

  const rawStats = (data.stats ?? {}) as Partial<AppData['stats']> & { minutesListened?: number };
  const stats: AppData['stats'] = {
    ...rawStats,
    dailyPlays: rawStats.dailyPlays ?? {},
    tracksTransferred: Number(rawStats.tracksTransferred) || 0,
    secondsListened: rawStats.secondsListened !== undefined
      ? Math.max(0, Math.round(Number(rawStats.secondsListened) || 0))
      : Math.max(0, Math.round((Number(rawStats.minutesListened) || 0) * 60)),
    streakDays: Number(rawStats.streakDays) || 0,
    lastListenDate: typeof rawStats.lastListenDate === 'string' ? rawStats.lastListenDate : '',
    totalPlays: Number(rawStats.totalPlays) || 0,
    trackPlays: rawStats.trackPlays && typeof rawStats.trackPlays === 'object' ? rawStats.trackPlays : {},
    artistSeconds: rawStats.artistSeconds && typeof rawStats.artistSeconds === 'object' ? rawStats.artistSeconds : {},
    trackMeta: rawStats.trackMeta && typeof rawStats.trackMeta === 'object' ? rawStats.trackMeta : {},
  };
  if (JSON.stringify(stats) !== JSON.stringify(data.stats ?? {})) {
    next.stats = stats;
    changed = true;
  }

  const settings = { ...defaultSettings, ...(data.settings ?? {}) };
  for (const key of ['supabaseUrl', 'supabaseAnonKey', 'googleClientId']) {
    Reflect.deleteProperty(settings, key);
  }
  if (settings.theme !== 'dark' && settings.theme !== 'light' && settings.theme !== 'system') settings.theme = 'dark';
  if ((data.settings as { particleEffect?: string } | undefined)?.particleEffect === undefined && settings.snow) {
    settings.particleEffect = 'snow';
  }
  if (JSON.stringify(settings) !== JSON.stringify(data.settings ?? {})) {
    next.settings = settings;
    changed = true;
  }

  return changed ? next : data;
}

/**
 * Единый локальный профиль. Если на диске осталась старая мультиаккаунтная
 * структура, данные активного аккаунта переносятся в `data` без потерь
 * (плейлисты, лайки, история, настройки и бейдж «Разработчик»).
 */
function ensureData(): AppData {
  let data = store.get('data');
  // One snapshot of the installed library before the first 2.0 migration.
  const snapshot = store.path + '.before-2.0.bak';
  if ((data || store.get('accounts')) && !existsSync(snapshot)) copyFileSync(store.path, snapshot);

  if (!data) {
    const accounts = store.get('accounts');
    const activeId = store.get('activeAccountId');
    const account = accounts
      ? (activeId && accounts[activeId]) || Object.values(accounts)[0]
      : null;
    data = account?.data ?? { ...defaultData, profile: { ...defaultProfile, createdAt: Date.now() } };
    if (accounts) copyFileSync(store.path, store.path + ".before-local.bak");
    store.set('data', data);
    store.delete('accounts');
    store.delete('activeAccountId');
  }

  const migrated = migrate(data);
  if (migrated !== data) store.set('data', migrated);
  return migrated;
}

export function getData(): AppData {
  return ensureData();
}

export function setData(data: AppData): void {
  store.set('data', data);
}

export function storePath(): string {
  return store.path;
}
