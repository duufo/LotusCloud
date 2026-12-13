import {ProxyPanel} from '../components/ProxyPanel';
import { ProfileBadge } from '../components/ProfileBadge';
import { Activity, TopTracks, TopArtists } from '../components/TopStats';
import { CloseIcon } from '../components/icons';
import { useEffect, useState } from 'react';
import type {
  Animations,
  AppData,
  AudioQuality,
  BackgroundStyle,
  ColorPreset,
  CornerRadius,
  CoverSize,
  EqPreset,
  FontFamily,
  FontWeight,
  ParticleEffect,
  PlaylistInsert,
  Profile,
  ProfileLink,
  ProgressStyle,
  ResourceSaving,
  Settings,
  StorageInfo,
  SurfaceStyle,
  Theme,
} from '../types';
import { useT } from '../i18n';
import { cn } from '../utils';
import { tasteClusters,period } from '../wave';
import { AccentPicker } from '../components/AccentPicker';
import { ProfileCard } from '../components/ProfileCard';
import { TrackCover } from '../components/TrackCover';
import {
  CheckIcon,
  ClockIcon,
  DiscIcon,
  GlobeIcon,
  ImageIcon,
  InfoIcon,
  LibraryIcon,
  LotusIcon,
  MoonIcon,
  PlusIcon,
  RefreshIcon,
  SettingsIcon,
  SlidersIcon,
  SparklesIcon,
  SunIcon,
  TrashIcon,
  UserIcon,
  VolumeIcon,
} from '../components/icons';

type Category = 'proxy' | 'stats' | 'profile' | 'taste' | 'general' | 'audio' | 'storage' | 'appearance' | 'about';
type AppearanceTab = 'view' | 'player' | 'mini' | 'custom';

import { version as APP_VERSION } from '../../package.json';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 КБ';
  if (bytes >= 1073741824) return `${(bytes / 1073741824).toFixed(2)} ГБ`;
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} МБ`;
  return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (value: boolean) => void; label: string; hint?: string }) {
  return (
    <button onClick={() => onChange(!checked)} className="flex w-full items-center gap-4 rounded-2xl border border-white/[0.06] bg-panel2/60 px-4 py-3 text-left transition hover:border-lime/25">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold text-white">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-relaxed text-dim">{hint}</span>}
      </span>
      <span className={cn('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-lime' : 'bg-white/15')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-ink transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

function Slider({ label, value, display, min, max, step = 1, onChange }: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[11px] font-bold text-dim">
        {label}
        <span className="font-pixel text-[9px] text-accent">{display}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-2.5 w-full" />
    </label>
  );
}

function Segmented<T extends string>({ value, options, onChange }: {
  value: T;
  options: Array<{ key: T; label: string; icon?: React.ReactNode }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.key}
          onClick={() => onChange(option.key)}
          className={cn(
            'flex items-center gap-2 rounded-pill px-4 py-2 text-[12px] font-bold transition',
            value === option.key ? 'bg-lime text-ink shadow-glow' : 'border border-white/10 bg-panel2 text-dim hover:text-white',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 mt-7 text-[13px] font-extrabold text-white first:mt-0">{children}</h3>;
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 text-[11px] leading-relaxed text-dim">{children}</p>;
}

function Row({ icon, label, detail, active, onClick, right }: {
  icon?: React.ReactNode;
  label: string;
  detail?: string;
  active?: boolean;
  onClick?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition',
        active ? 'bg-white/[0.08] text-white' : 'text-dim hover:bg-white/[0.05] hover:text-white',
      )}
    >
      {icon && <span className={cn('shrink-0', active && 'text-accent')}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold">{label}</span>
        {detail && <span className="mt-0.5 block truncate text-[10px] text-dim">{detail}</span>}
      </span>
      {right}
      {active && !right && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />}
    </button>
  );
}

function StorageCard({ label, detail, bytes, files, color, max }: { label: string; detail: string; bytes: number; files: number; color: string; max: number }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-panel2/50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-bold text-white">{label}</p>
          <p className="mt-0.5 text-[10px] text-dim">{detail}</p>
        </div>
        <span className="shrink-0 font-pixel text-[10px] text-white">{formatBytes(bytes)}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(bytes > 0 ? 4 : 0, (bytes / Math.max(1, max)) * 100))}%`, background: color }} />
      </div>
      <p className="mt-1.5 text-[10px] text-dim">{files} файлов</p>
    </div>
  );
}

export function SettingsView({
  initialCategory="general",
  onClose,
  data,
  settings,
  storageInfo,
  onChange,
  onClearCache,
  onChooseCacheFolder,
  onRefreshStorage,
  onReset,
  onUpdateProfile,
}: {
  initialCategory?: Category;
  onClose: () => void;
  data: AppData;
  settings: Settings;
  storageInfo: StorageInfo;
  onChange: (patch: Partial<Settings>) => void;
  onClearCache: () => void;
  onChooseCacheFolder: () => void;
  onRefreshStorage: () => void;
  onReset: () => void;
  onUpdateProfile: (patch: Partial<Profile>) => void;
}) {
  const { t } = useT();
  const [category, setCategory] = useState<Category>(initialCategory);
  const [appearanceTab, setAppearanceTab] = useState<AppearanceTab>('view');
  const [nickname, setNickname] = useState(data.profile.nickname);
  const [confirmReset, setConfirmReset] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => { setNickname(data.profile.nickname); }, [data.profile.nickname]);

  useEffect(() => {
    const load = async () => {
      try {
        const list = await navigator.mediaDevices?.enumerateDevices?.() ?? [];
        setDevices(list.filter((device) => device.kind === 'audiooutput'));
      } catch { setDevices([]); }
    };
    void load();
    navigator.mediaDevices?.addEventListener?.('devicechange', load);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', load);
  }, []);

  const pick = async (kind: 'avatar' | 'banner' | 'background' | 'cover' | 'visualizer' | 'cursor' | 'thumb' | 'font') => {
    setUploadError('');
    try {
      const picked = kind === 'font' ? await window.api.pickFont() : await window.api.pickImage();
      if (!picked) return;
      if (kind === 'avatar') onUpdateProfile({ avatar: picked });
      else if (kind === 'banner') onUpdateProfile({ banner: picked });
      else if (kind === 'background') onChange({ backgroundImage: picked, background: 'image' });
      else if (kind === 'font') onChange({ customFont: picked, fontFamily: 'custom' });
      else if (kind === 'cover') onChange({ customCover: picked, customCoverEnabled: true });
      else if (kind === 'visualizer') onChange({ customVisualizer: picked, customVisualizerEnabled: true });
      else if (kind === 'cursor') onChange({ customCursor: picked, customCursorEnabled: true });
      else onChange({ customSliderThumb: picked, customSliderThumbEnabled: true });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : String(error));
    }
  };

  const applyPreset = (preset: ColorPreset) => {
    if (preset === 'track') onChange({ colorPreset: preset, background: 'dynamic', theme: 'dark' });
    else if (preset === 'neutral') onChange({ colorPreset: preset, accentColor: '#FFFFFF', background: 'classic' });
    else if (preset === 'amoled') onChange({ colorPreset: preset, accentColor: '#FFFFFF', theme: 'dark', background: 'oled' });
    else if (preset === 'crimson') onChange({ colorPreset: preset, accentColor: '#C24058', background: 'classic' });
    else if (preset === 'lime') onChange({ colorPreset: preset, accentColor: '#D4FF33', background: 'classic' });
    else onChange({ colorPreset: preset });
  };

  const presets: Array<{ key: ColorPreset; label: string; color: string; page: string }> = [
    { key: 'track', label: 'Под трек', color: 'linear-gradient(90deg,#8AB4FF,#D4FF33)', page: '#15161c' },
    { key: 'neutral', label: 'Neutral', color: '#ffffff', page: '#161618' },
    { key: 'amoled', label: 'AMOLED', color: '#d9d9d9', page: '#000000' },
    { key: 'crimson', label: 'Crimson', color: '#C24058', page: '#1a1013' },
    { key: 'lime', label: 'Lotus Lime', color: '#D4FF33', page: '#141417' },
    { key: 'custom', label: 'Свой', color: 'conic-gradient(#ff3b6b,#ffd23b,#46c26a,#3bd6ff,#8b5cf6,#ff3b6b)', page: '#141417' },
  ];

  // Экспорт / импорт темы: все настройки одним JSON-файлом.
  const exportTheme = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lotuscloud-theme.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyTheme = () => {
    void navigator.clipboard?.writeText(JSON.stringify(settings, null, 2));
  };

  const importTheme = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<Settings>;
      if (parsed && typeof parsed === 'object') onChange(parsed);
    } catch {
      setUploadError('Не удалось прочитать файл темы');
    }
  };

  const eqPresets: Array<{ key: EqPreset; label: string; bass: number; vocal: number; treble: number }> = [
    { key: 'flat', label: 'Flat', bass: 0, vocal: 0, treble: 0 },
    { key: 'bass', label: 'Bass Boost', bass: 8, vocal: 0, treble: 2 },
    { key: 'vocal', label: 'Vocal', bass: -2, vocal: 6, treble: 1 },
    { key: 'night', label: 'Night', bass: -4, vocal: 2, treble: -3 },
  ];


  const NICK_FONTS: Array<{ key: string; label: string }> = [
    { key: 'default', label: 'По умолчанию' },
    { key: 'caveat', label: 'Caveat' },
    { key: 'spray', label: 'Spray' },
    { key: 'beastly', label: 'Beastly' },
    { key: 'pixel', label: 'Pixel' },
    { key: 'retro', label: 'Retro' },
    { key: 'russo', label: 'Russo' },
    { key: 'monoton', label: 'Monoton' },
    { key: 'pacifico', label: 'Pacifico' },
    { key: 'orbitron', label: 'Orbitron' },
    { key: 'amatic', label: 'Amatic' },
    { key: 'lobster', label: 'Lobster' },
  ];

  const NICK_EFFECTS: Array<{ key: string; label: string }> = [
    { key: 'none', label: 'Без эффекта' },
    { key: 'gradient', label: 'Переливающийся' },
    { key: 'neon', label: 'Неон' },
    { key: 'cartoon', label: 'Мультфильм' },
    { key: 'highlight', label: 'Выделение' },
    { key: '3d', label: '3D' },
    { key: 'retro', label: 'Ретро' },
  ];

  const PROFILE_COLORS = ['#D4FF33', '#E5484D', '#F2A33A', '#E8C547', '#46C26A', '#2FB9B0', '#3E8FD8', '#4E5FD0', '#8B5CF6', '#C74FD6', '#E85D9A', '#8A8F98'];

  const HEADER_LAYOUTS: Array<{ key: Profile['headerLayout']; label: string }> = [
    { key: 'avatar', label: 'С аватаром' },
    { key: 'big', label: 'Большой ник' },
    { key: 'banner', label: 'Баннер-обложка' },
    { key: 'center', label: 'По центру' },
  ];

  const APP_FONTS: Array<{ key: FontFamily; label: string; family: string; group: 'system' | 'modern' | 'serif' | 'mono' }> = [
    { key: 'google', label: 'Стандартный', family: "'Google Sans Flex'", group: 'system' },
    { key: 'segoe', label: 'Segoe UI', family: "'Segoe UI'", group: 'system' },
    { key: 'arial', label: 'Arial', family: 'Arial', group: 'system' },
    { key: 'inter', label: 'Inter', family: "'Inter'", group: 'modern' },
    { key: 'roboto', label: 'Roboto', family: "'Roboto'", group: 'modern' },
    { key: 'serif', label: 'Playfair / Lora', family: "'Playfair Display'", group: 'serif' },
    { key: 'mono', label: 'JetBrains Mono', family: "'JetBrains Mono'", group: 'mono' },
  ];
  const [fontGroup, setFontGroup] = useState<'system' | 'modern' | 'serif' | 'mono'>('system');
  const [tasteOpen, setTasteOpen] = useState(false);

  const groups: Array<{ title: string; items: Array<{ key: Category; label: string; icon: React.ReactNode }> }> = [
    {
      title: t('settings.categories.profile'),
      items: [
        { key: 'profile', label: t('settings.cat.profile'), icon: <UserIcon size={17} /> },
        { key: 'taste', label: 'Вкус', icon: <SparklesIcon size={17} /> },
        { key: 'stats', label: settings.language === 'en' ? 'Statistics' : 'Статистика', icon: <ClockIcon size={17} /> },
      ],
    },
    {
      title: t('settings.categories.app'),
      items: [
        { key: 'general', label: t('settings.cat.general'), icon: <GlobeIcon size={17} /> },
        { key: 'audio', label: t('settings.cat.audio'), icon: <VolumeIcon size={17} /> },
        { key: 'proxy', label: settings.language==='en'?'Proxy':'Прокси', icon:<GlobeIcon size={17}/> },
        { key: 'storage', label: t('settings.cat.storage'), icon: <LibraryIcon size={17} /> },
      ],
    },
    { title: 'Интерфейс', items: [{ key: 'appearance', label: settings.language === 'en' ? 'Appearance' : 'Вид', icon: <SunIcon size={17} /> }] },
    { title: t('settings.categories.info'), items: [{ key: 'about', label: t('settings.cat.about'), icon: <InfoIcon size={17} /> }] },
  ];

  const appearanceContent = (() => {
    if (appearanceTab === 'view') return (
      <>
        <SectionTitle>{t('settings.theme')}</SectionTitle>
        <Segmented<Theme>
          value={settings.theme}
          onChange={(theme) => onChange({ theme })}
          options={[
            { key: 'dark', label: t('settings.dark'), icon: <MoonIcon size={15} /> },
            { key: 'light', label: t('settings.light'), icon: <SunIcon size={15} /> },
            { key: 'system', label: 'Системная' },
          ]}
        />

        <SectionTitle>Цвет</SectionTitle>
        <Hint>Готовые палитры, цвет обложки или свой цвет.</Hint>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3">
          {presets.map((preset) => (
            <button
              key={preset.key}
              onClick={() => applyPreset(preset.key)}
              className={cn(
                'rounded-2xl border p-1.5 transition',
                settings.colorPreset === preset.key ? 'border-lime/70' : 'border-white/[0.07] hover:border-white/25',
              )}
            >
              <span className="block rounded-xl border border-white/[0.06] p-2.5" style={{ background: preset.page }}>
                <span className="block h-1 w-7 rounded-full bg-white/30" />
                <span className="mt-1.5 block h-1.5 w-11 rounded-full" style={{ background: preset.color }} />
                <span className="mt-1.5 block h-1 w-9 rounded-full bg-white/15" />
              </span>
              <span className="mt-1.5 block truncate text-center text-[10px] font-bold text-white">{preset.label}</span>
            </button>
          ))}
        </div>
        {settings.colorPreset === 'custom' && (
          <div className="mt-4 rounded-2xl border border-white/[0.06] bg-panel2/50 p-4">
            <AccentPicker value={settings.accentColor} onChange={(accentColor) => onChange({ accentColor })} />
          </div>
        )}

        <SectionTitle>Шрифт</SectionTitle>
        <Hint>Каким шрифтом написано всё приложение. Пиксельные счётчики остаются нетронутыми.</Hint>
        <div className="mb-3 flex flex-wrap gap-2">
          {([
            { key: 'system', label: 'Система' },
            { key: 'modern', label: 'Модерн' },
            { key: 'serif', label: 'Засечки' },
            { key: 'mono', label: 'Моно' },
          ] as const).map((group) => (
            <button
              key={group.key}
              onClick={() => setFontGroup(group.key)}
              className={cn('rounded-pill px-4 py-1.5 text-[11px] font-bold transition', fontGroup === group.key ? 'bg-white text-ink' : 'border border-white/10 text-dim hover:text-white')}
            >
              {group.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {APP_FONTS.filter((font) => font.group === fontGroup).map((font) => (
            <button
              key={font.key}
              onClick={() => onChange({ fontFamily: font.key })}
              className={cn(
                'rounded-xl border px-3 py-3 text-center transition',
                settings.fontFamily === font.key ? 'border-lime/60 bg-white/[0.06]' : 'border-white/[0.07] hover:border-white/20',
              )}
            >
              <span className="block text-[24px] leading-none text-white" style={{ fontFamily: font.family }}>Aa</span>
              <span className="mt-2 block truncate text-[10px] font-bold text-white">{font.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <button onClick={() => void pick('font')} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
            <PlusIcon size={15} /> Загрузить .ttf / .otf
          </button>
          {settings.customFont && <span className="ml-3 text-[10px] text-dim">свой шрифт загружен</span>}
        </div>

        <div className="mt-6">
          <p className="text-[13px] font-extrabold text-white">Размер шрифта</p>
          <p className="mb-3 mt-0.5 text-[11px] text-dim">Текст и всё вокруг него станет крупнее или мельче</p>
          <Segmented<string>
            value={String(settings.fontSize)}
            onChange={(value) => onChange({ fontSize: Number(value) })}
            options={[12, 14, 16, 18, 20].map((size) => ({ key: String(size), label: size === 16 ? '16 Авто' : String(size) }))}
          />
        </div>

        <SectionTitle>Жирность шрифта</SectionTitle>
        <Segmented<FontWeight>
          value={settings.fontWeight}
          onChange={(fontWeight) => onChange({ fontWeight })}
          options={(['auto', '400', '500', '600', '700'] as FontWeight[]).map((key) => ({ key, label: key === 'auto' ? 'Авто' : key }))}
        />

        <SectionTitle>Скругление углов</SectionTitle>
        <Segmented<CornerRadius>
          value={settings.cornerRadius}
          onChange={(cornerRadius) => onChange({ cornerRadius })}
          options={([
            { key: 'none', label: 'Нет' },
            { key: 'small', label: 'Маленькое' },
            { key: 'medium', label: 'Среднее' },
            { key: 'large', label: 'Большое' },
          ] as Array<{ key: CornerRadius; label: string }>)}
        />

        <SectionTitle>Стиль карточек и поверхностей</SectionTitle>
        <Segmented<SurfaceStyle>
          value={settings.surfaceStyle}
          onChange={(surfaceStyle) => onChange({ surfaceStyle })}
          options={[
            { key: 'solid', label: 'Сплошной тёмный' },
            { key: 'glass', label: 'Glassmorphism' },
          ]}
        />
        <div className="mt-4 space-y-4">
          <label className="flex items-center justify-between text-xs">Цвет обводки<input type="color" value={settings.borderTint||'#39393e'} onChange={e=>onChange({borderTint:e.target.value})}/></label>
          <button className="text-xs text-accent" onClick={()=>onChange({borderTint:''})}>Автоматический цвет рамок</button>
          <SectionTitle>Плотность списка</SectionTitle>
          <Segmented<'compact'|'normal'|'airy'> value={settings.density??'normal'} onChange={density=>onChange({density})} options={[{key:'compact',label:'Плотно'},{key:'normal',label:'Обычно'},{key:'airy',label:'Свободно'}]}/>
          {settings.surfaceStyle === 'glass' && (
            <Slider label="Размытие стекла" value={settings.surfaceBlur} display={`${settings.surfaceBlur}px`} min={0} max={30} onChange={(surfaceBlur) => onChange({ surfaceBlur })} />
          )}
          <div>
            <span className="text-[11px] font-bold text-dim">Обводка карточек</span>
            <div className="mt-2">
              <Segmented<string>
                value={String(settings.cardBorderWidth)}
                onChange={(value) => onChange({ cardBorderWidth: Number(value) })}
                options={[
                  { key: '0', label: 'Нет' },
                  { key: '1', label: 'Тонкая' },
                  { key: '2', label: 'Средняя' },
                ]}
              />
            </div>
          </div>
        </div>

        <SectionTitle>Сетка и плотность</SectionTitle>
        <div className="space-y-4">
          <div>
            <span className="text-[11px] font-bold text-dim">Размер обложек в списках</span>
            <div className="mt-2">
              <Segmented<CoverSize>
                value={settings.coverSize}
                onChange={(coverSize) => onChange({ coverSize })}
                options={[
                  { key: 'compact', label: 'Компактный' },
                  { key: 'standard', label: 'Стандартный' },
                  { key: 'large', label: 'Крупный' },
                ]}
              />
            </div>
          </div>
          <div>
            <span className="text-[11px] font-bold text-dim">Карточек в витрине</span>
            <div className="mt-2">
              <Segmented<string>
                value={String(settings.shelfColumns)}
                onChange={(value) => onChange({ shelfColumns: Number(value) })}
                options={[
                  { key: '3', label: '3' },
                  { key: '4', label: '4' },
                  { key: '5', label: '5' },
                  { key: '6', label: '6' },
                ]}
              />
            </div>
          </div>
        </div>

        <SectionTitle>Эффекты на фоне</SectionTitle>
        <Segmented<ParticleEffect>
          value={settings.particleEffect}
          onChange={(particleEffect) => onChange({ particleEffect })}
          options={[
            { key: 'off', label: 'Выкл' },
            { key: 'snow', label: 'Снег' },
            { key: 'dust', label: 'Светлячки' },
            { key: 'petals', label: 'Лепестки лотоса' },
          ]}
        />
        {settings.particleEffect !== 'off' && (
          <div className="mt-4 grid grid-cols-2 gap-4">
            <Slider label="Скорость" value={settings.particleSpeed} display={`${settings.particleSpeed.toFixed(1)}×`} min={0.3} max={2.5} step={0.1} onChange={(particleSpeed) => onChange({ particleSpeed })} />
            <Slider label="Плотность" value={settings.particleDensity} display={`${settings.particleDensity}%`} min={10} max={100} onChange={(particleDensity) => onChange({ particleDensity })} />
          </div>
        )}
      </>
    );

    if (appearanceTab === 'player') return (
      <>
        <SectionTitle>{t('settings.background')}</SectionTitle>
        <Segmented<BackgroundStyle>
          value={settings.background}
          onChange={(background) => onChange({ background })}
          options={[
            { key: 'classic', label: t('settings.bg.classic') },
            { key: 'oled', label: t('settings.bg.oled') },
            { key: 'dynamic', label: t('settings.bg.dynamic') },
            { key: 'image', label: t('settings.bg.image') },
          ]}
        />
        {settings.background === 'image' && (
          <div className="mt-3 grid grid-cols-2 gap-4 rounded-2xl border border-white/[0.06] bg-panel2/50 p-4">
            <div className="flex flex-col justify-center gap-2">
              <button onClick={() => void pick('background')} className="flex w-fit items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
                <ImageIcon size={15} /> {t('settings.bg.upload')}
              </button>
              {settings.backgroundImage && <img src={settings.backgroundImage} alt="" className="h-14 w-full rounded-lg object-cover opacity-80" />}
            </div>
            <div className="space-y-4">
              <Slider label={t('settings.blur')} value={settings.backgroundBlur} display={`${settings.backgroundBlur}px`} min={0} max={30} onChange={(backgroundBlur) => onChange({ backgroundBlur })} />
              <Slider label={t('settings.dim')} value={settings.backgroundDim} display={`${settings.backgroundDim}%`} min={0} max={85} onChange={(backgroundDim) => onChange({ backgroundDim })} />
            </div>
          </div>
        )}

        <SectionTitle>{t('settings.glow')}</SectionTitle>
        <Toggle checked={settings.glow} onChange={(glow) => onChange({ glow })} label={t('settings.glow')} />
        {settings.glow&&<div className="mt-4 space-y-3">
          <Segmented<'accent'|'artwork'|'custom'> value={settings.glowSource??'accent'} options={[
            {key:'accent',label:'Акцент'},{key:'artwork',label:'Под обложку'},{key:'custom',label:'Свой цвет'}
          ]} onChange={glowSource=>onChange({glowSource})}/>
          {settings.glowSource==='custom'&&<AccentPicker value={settings.glowColor||settings.accentColor} onChange={glowColor=>onChange({glowColor})}/>}
          <Slider label={t('settings.glowIntensity')} value={settings.glowIntensity} display={`${settings.glowIntensity}%`} min={0} max={100} onChange={(glowIntensity) => onChange({ glowIntensity })} />
        </div>}

        <SectionTitle>{t('settings.snow')}</SectionTitle>
        <Toggle checked={settings.particleEffect==='snow'} onChange={(snow) => onChange({ snow, particleEffect:snow?'snow':'off' })} label={t('settings.snow')} hint={t('settings.snowHint')} />

        <SectionTitle>{t('settings.animations')}</SectionTitle>
        <Segmented<Animations>
          value={settings.animations}
          onChange={(animations) => onChange({ animations })}
          options={[
            { key: 'fade', label: t('settings.anim.fade') },
            { key: 'slide', label: t('settings.anim.slide') },
            { key: 'none', label: t('settings.anim.none') },
          ]}
        />
      </>
    );

    if (appearanceTab === 'mini') return (
      <>
        <SectionTitle>Макет мини-плеера</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {(['classic','island','vinyl','studio'] as const).map((layout,i)=>
            <button key={layout} onClick={()=>onChange({miniLayout:layout})} aria-pressed={(settings.miniLayout??'classic')===layout}
              className="rounded-2xl border border-white/10 bg-page p-4 text-left text-xs font-bold aria-pressed:border-lime">
              <span className={'mini-preview '+layout}><i/><b/><i/></span>
              {['Классика','Плавающий остров','Винил','Студия'][i]}
            </button>)}
        </div>
        <div className="mt-4 space-y-3">
          <Slider label="Высота" value={settings.miniHeight??96} min={80} max={136} display={(settings.miniHeight??96)+' px'} onChange={miniHeight=>onChange({miniHeight})}/>
          <Slider label="Радиус" value={settings.miniRadius??(!settings.miniLayout||settings.miniLayout==='classic'?0:36)} min={0} max={68} display={(settings.miniRadius??(!settings.miniLayout||settings.miniLayout==='classic'?0:36))+' px'} onChange={miniRadius=>onChange({miniRadius})}/>
          <Slider label="Непрозрачность" value={settings.miniOpacity??86} min={20} max={100} display={(settings.miniOpacity??86)+'%'} onChange={miniOpacity=>onChange({miniOpacity})}/>
          <Toggle label="Матовое стекло" checked={settings.miniBlur!==false} onChange={miniBlur=>onChange({miniBlur})}/>
        </div>
        <SectionTitle>Полоса прогресса в мини-плеере</SectionTitle>
        <Hint>Как выглядит полоса воспроизведения в нижней панели.</Hint>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {([
            { key: 'wave', label: 'Волна', hint: 'медленная плавная синусоида' },
            { key: 'line', label: 'Обычный', hint: 'классическая ровная линия' },
            { key: 'neon', label:'Неоновый', hint:'светящаяся линия' },
            { key: 'dots', label: 'Точечный', hint: 'фирменный матричный ряд' },
          ] as Array<{ key: ProgressStyle; label: string; hint: string }>).map((option) => (
            <button
              key={option.key}
              onClick={() => onChange({ progressStyle: option.key })}
              className={cn(
                'rounded-2xl border p-4 text-left transition',
                settings.progressStyle === option.key ? 'border-lime/60 bg-white/[0.06]' : 'border-white/[0.07] hover:border-white/20',
              )}
            >
              <span className="mb-3 block h-3 w-full overflow-hidden rounded-full bg-white/10">
                <span className="block h-full w-2/5 rounded-full" style={{ background: option.key === 'dots'
                  ? 'repeating-linear-gradient(90deg, var(--lime) 0 3px, transparent 3px 7px)'
                  : 'linear-gradient(90deg, var(--lime) 0 40%, transparent 40%)' }} />
              </span>
              <span className="block text-[12px] font-bold text-white">{option.label}</span>
              <span className="mt-0.5 block text-[10px] text-dim">{option.hint}</span>
            </button>
          ))}
        </div>
      </>
    );

    return (
      <>
        <SectionTitle>Кастом</SectionTitle>
        <Hint>Свои ассеты вместо стандартных. Нажмите «+», чтобы загрузить файл .png, .jpg или .gif.</Hint>
        <div className="space-y-2">
          {([
            { kind: 'background' as const, label: 'Фон', detail: 'За всем окном приложения', enabled: settings.background === 'image', value: settings.backgroundImage, toggle: () => onChange({ background: settings.background === 'image' ? 'classic' : 'image' }) },
            { kind: 'cover' as const, label: 'Обложка', detail: 'Вместо обложек треков', enabled: settings.customCoverEnabled, value: settings.customCover, toggle: () => onChange({ customCoverEnabled: !settings.customCoverEnabled }) },
            { kind: 'visualizer' as const, label: 'Визуализатор', detail: 'На обложке, пока играет музыка', enabled: settings.customVisualizerEnabled, value: settings.customVisualizer, toggle: () => onChange({ customVisualizerEnabled: !settings.customVisualizerEnabled }) },
            { kind: 'cursor' as const, label: 'Курсор', detail: 'Вместо указателя мыши', enabled: settings.customCursorEnabled, value: settings.customCursor, toggle: () => onChange({ customCursorEnabled: !settings.customCursorEnabled }) },
            { kind: 'thumb' as const, label: 'Ползунок', detail: 'На бегунке ползунков', enabled: settings.customSliderThumbEnabled, value: settings.customSliderThumb, toggle: () => onChange({ customSliderThumbEnabled: !settings.customSliderThumbEnabled }) },
          ]).map((item) => (
            <div key={item.kind} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-panel2/50 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-accent">
                {item.kind === 'background' ? <ImageIcon size={18} /> : item.kind === 'cover' ? <DiscIcon size={18} /> : item.kind === 'visualizer' ? <SlidersIcon size={18} /> : item.kind === 'cursor' ? <RefreshIcon size={18} /> : <SettingsIcon size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-white">{item.label}</span>
                <span className="mt-0.5 block truncate text-[10px] text-dim">{item.detail}</span>
              </span>
              <button
                onClick={item.toggle}
                className={cn('flex h-6 w-11 shrink-0 items-center rounded-full px-0.5 transition', item.enabled ? 'bg-lime' : 'bg-white/15')}
                aria-label={`${item.label}: ${item.enabled ? 'включено' : 'выключено'}`}
              >
                <span className={cn('h-5 w-5 rounded-full bg-ink transition', item.enabled && 'translate-x-5')} />
              </button>
              <button onClick={() => void pick(item.kind)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-dim transition hover:border-lime/40 hover:text-accent" aria-label={`Загрузить ${item.label}`}>
                <PlusIcon size={17} />
              </button>
            </div>
          ))}
        </div>
        {settings.customCover && settings.customCoverEnabled && <img src={settings.customCover} alt="" className="mt-3 h-16 w-16 rounded-xl object-cover" />}

        <SectionTitle>Тема: экспорт и импорт</SectionTitle>
        <Hint>Сохраните текущий вид в файл, перенесите на другой компьютер или вставьте свой CSS.</Hint>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportTheme} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
            <DiscIcon size={14} /> Экспорт темы
          </button>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
            <PlusIcon size={14} /> Импорт темы
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importTheme(file);
                event.target.value = '';
              }}
            />
          </label>
          <button onClick={copyTheme} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
            <RefreshIcon size={14} /> Скопировать код темы
          </button>
        </div>
        <label className="mt-4 block">
          <span className="text-[11px] font-bold text-dim">Свой CSS</span>
          <textarea
            value={settings.customCss}
            onChange={(event) => onChange({ customCss: event.target.value })}
            spellCheck={false}
            rows={6}
            placeholder={'.bg-panel { background: #101014; }'}
            className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-page/70 px-3.5 py-3 font-mono text-[11px] leading-relaxed text-white outline-none placeholder:text-dim/50 focus:border-lime/50"
          />
        </label>
      </>
    );
  })();

  const content = (() => {
    switch (category) {
      case 'stats':
        return <div className="space-y-4">
          <Activity stats={data.stats}/>
          <TopTracks stats={data.stats} tracks={data.tracks} />
          <TopArtists stats={data.stats} />
        </div>;
      case 'profile': {
        const profile = data.profile;
        const patchProfile = (patch: Partial<Profile>) => onUpdateProfile(patch);
        const addLink = (type: ProfileLink['type']) => {
          const label = type === 'telegram' ? 'Telegram' : type === 'discord' ? 'Discord' : 'Ссылка';
          patchProfile({ links: [...profile.links, { id: `ln:${Date.now().toString(36)}`, type, label, url: '' }] });
        };
        const updateLink = (id: string, patch: Partial<ProfileLink>) => patchProfile({ links: profile.links.map((link) => (link.id === id ? { ...link, ...patch } : link)) });
        const media: Array<{ key: 'avatar' | 'banner' | 'background'; label: string; value: string; field: keyof Profile }> = [
          { key: 'avatar', label: 'Аватар', value: profile.avatar, field: 'avatar' },
          { key: 'banner', label: 'Баннер', value: profile.banner, field: 'banner' },
          { key: 'background', label: 'Фон', value: profile.background, field: 'background' },
        ];
        const field = 'w-full rounded-xl border border-white/10 bg-page/70 px-3.5 py-2.5 text-[13px] text-white outline-none focus:border-lime/50';

        return (
          <>
            <SectionTitle>Превью профиля</SectionTitle>
            <ProfileCard profile={profile} compact />

            <SectionTitle>Форма аватара</SectionTitle>
            <Segmented<'circle'|'squircle'> value={profile.avatarShape??'circle'} onChange={avatarShape=>patchProfile({avatarShape})} options={[{key:'circle',label:'Круг'},{key:'squircle',label:'Скруглённый квадрат'}]}/>
            <div className="mt-5 border-t border-white/10 pt-4 pb-2"><Toggle checked={profile.avatarRing!==false} label="Акцентное кольцо" onChange={avatarRing=>patchProfile({avatarRing})}/></div>
            <SectionTitle>Картинки</SectionTitle>
            <Hint>Загрузите с компьютера или вставьте ссылку на изображение.</Hint>
            <div className="space-y-2">
              {media.map((item) => (
                <div key={item.key} className="flex items-center gap-2.5 rounded-2xl bg-white/[0.03] px-3 py-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/[0.06]">
                    {item.value ? <img src={item.value} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={15} className="text-dim" />}
                  </span>
                  <span className="w-16 shrink-0 text-[12px] font-bold text-white">{item.label}</span>
                  <input
                    value={item.value.startsWith('data:') ? '' : item.value}
                    onChange={(event) => patchProfile({ [item.field]: event.target.value } as Partial<Profile>)}
                    placeholder="Ссылка"
                    className="min-w-0 flex-1 rounded-lg bg-white/[0.05] px-3 py-2 text-[11px] text-white outline-none placeholder:text-dim/60 focus:ring-1 focus:ring-lime/40"
                  />
                  <button onClick={() => void pick(item.key)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-accent" aria-label={`Загрузить ${item.label}`}>
                    <ImageIcon size={16} />
                  </button>
                </div>
              ))}
            </div>
            {uploadError && <p className="mt-2 text-[11px] text-red-400">{uploadError}</p>}

            <SectionTitle>Цвет профиля</SectionTitle>
            <div className="flex flex-wrap items-center gap-2">
              {PROFILE_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => patchProfile({ color })}
                  className={cn('h-7 w-7 rounded-full border-2 transition hover:scale-110', profile.color === color ? 'border-white' : 'border-transparent')}
                  style={{ background: color }}
                  aria-label={color}
                />
              ))}
              <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-white/30" title="Свой цвет">
                <span className="pointer-events-none absolute inset-0" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} />
                <input type="color" value={profile.color} onChange={(event) => patchProfile({ color: event.target.value })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
            </div>

            <SectionTitle>Имя и описание</SectionTitle>
            <div className="space-y-3">
              <label className="block text-[11px] font-bold text-dim">
                Никнейм
                <input value={profile.nickname} onChange={(event) => patchProfile({ nickname: event.target.value })} maxLength={24} className={cn(field, 'mt-1.5')} />
              </label>
              <label className="block text-[11px] font-bold text-dim">
                Имя пользователя
                <span className="mt-1.5 flex items-center rounded-xl border border-white/10 bg-page/70 px-3.5 focus-within:border-lime/50">
                  <span className="text-[13px] text-dim">@</span>
                  <input value={profile.username} onChange={(event) => patchProfile({ username: event.target.value.replace(/\s/g, '').toLowerCase() })} maxLength={24} className="w-full bg-transparent py-2.5 pl-1 text-[13px] text-white outline-none" />
                </span>
              </label>
              <label className="block text-[11px] font-bold text-dim">
                Статус
                <input value={profile.status} onChange={(event) => patchProfile({ status: event.target.value })} maxLength={60} placeholder="Что у вас нового?" className={cn(field, 'mt-1.5')} />
              </label>
              <label className="block text-[11px] font-bold text-dim">
                О себе
                <textarea value={profile.bio} onChange={(event) => patchProfile({ bio: event.target.value })} rows={3} maxLength={220} className={cn(field, 'mt-1.5 resize-y')} />
              </label>
            </div>

            <SectionTitle>Ссылки</SectionTitle>
            <div className="mb-3 flex flex-wrap gap-2">
              <button onClick={() => addLink('telegram')} className="flex items-center gap-1.5 rounded-pill border border-white/10 px-3 py-1.5 text-[11px] font-bold text-dim transition hover:border-[#2AABEE]/50 hover:text-white">
                <PlusIcon size={12} /> Telegram
              </button>
              <button onClick={() => addLink('discord')} className="flex items-center gap-1.5 rounded-pill border border-white/10 px-3 py-1.5 text-[11px] font-bold text-dim transition hover:border-[#5865F2]/50 hover:text-white">
                <PlusIcon size={12} /> Discord
              </button>
              <button onClick={() => addLink('custom')} className="flex items-center gap-1.5 rounded-pill border border-white/10 px-3 py-1.5 text-[11px] font-bold text-dim transition hover:border-lime/50 hover:text-white">
                <PlusIcon size={12} /> Своя ссылка
              </button>
            </div>
            <div className="space-y-2">
              {profile.links.map((link) => (
                <div key={link.id} className="flex items-center gap-2 rounded-xl bg-white/[0.03] p-2">
                  <span className="ml-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: link.type === 'telegram' ? '#2AABEE' : link.type === 'discord' ? '#5865F2' : 'var(--lime)' }} />
                  <input value={link.label} onChange={(event) => updateLink(link.id, { label: event.target.value })} placeholder="Название" className="w-24 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-white outline-none" />
                  <input value={link.url} onChange={(event) => updateLink(link.id, { url: event.target.value })} placeholder="https://…" className="min-w-0 flex-1 rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-[11px] text-white outline-none placeholder:text-dim/50" />
                  <button onClick={() => patchProfile({ links: profile.links.filter((item) => item.id !== link.id) })} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-dim transition hover:bg-white/10 hover:text-red-400" aria-label="Удалить ссылку">
                    <TrashIcon size={13} />
                  </button>
                </div>
              ))}
              {profile.links.length === 0 && <p className="text-[11px] text-dim">Ссылок пока нет</p>}
            </div>

            <SectionTitle>Вид профиля</SectionTitle>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {HEADER_LAYOUTS.map((layout) => (
                <button
                  key={layout.key}
                  onClick={() => patchProfile({ headerLayout: layout.key })}
                  className={cn('rounded-2xl border p-2.5 text-left transition', profile.headerLayout === layout.key ? 'border-lime/60 bg-white/[0.06]' : 'border-white/[0.07] hover:border-white/20')}
                >
                  <span className="mb-2 block h-10 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] p-1.5">
                    {layout.key === 'avatar' && <span className="flex h-full items-end gap-1"><span className="h-4 w-4 rounded-full bg-white/40" /><span className="mb-1 h-1.5 w-7 rounded-full bg-white/25" /></span>}
                    {layout.key === 'big' && <span className="flex h-full flex-col justify-center gap-1"><span className="h-2.5 w-12 rounded bg-white/40" /><span className="h-1 w-8 rounded bg-white/20" /></span>}
                    {layout.key === 'banner' && <span className="flex h-full items-end gap-1"><span className="h-3 w-3 rounded-full bg-white/40" /><span className="mb-0.5 h-1 w-6 rounded bg-white/25" /></span>}
                    {layout.key === 'center' && <span className="flex h-full flex-col items-center justify-center gap-1"><span className="h-3.5 w-3.5 rounded-full bg-white/40" /><span className="h-1 w-7 rounded bg-white/25" /></span>}
                  </span>
                  <span className="block text-[11px] font-bold text-white">{layout.label}</span>
                </button>
              ))}
            </div>

            <SectionTitle>Шрифт ника</SectionTitle>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NICK_FONTS.map((font) => (
                <button
                  key={font.key}
                  onClick={() => patchProfile({ nicknameFont: font.key })}
                  className={cn('rounded-xl border px-3 py-2.5 text-left transition', profile.nicknameFont === font.key ? 'border-lime/60 bg-white/[0.06]' : 'border-white/[0.07] hover:border-white/20')}
                >
                  <span className={cn('block break-words text-[18px] text-white', `nick-font-${font.key}`)} style={{ lineHeight: 1.25, paddingTop: 4 }}>{profile.nickname || 'duufo'}</span>
                  <span className="mt-1 block text-[9px] text-dim">{font.label}</span>
                </button>
              ))}
            </div>

            <SectionTitle>Эффект ника</SectionTitle>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NICK_EFFECTS.map((effect) => (
                <button
                  key={effect.key}
                  onClick={() => patchProfile({ nicknameEffect: effect.key })}
                  className={cn('rounded-xl border px-3 py-2.5 text-left transition', profile.nicknameEffect === effect.key ? 'border-lime/60 bg-white/[0.06]' : 'border-white/[0.07] hover:border-white/20')}
                >
                  <span className={cn('block break-words text-[17px] font-extrabold', `nick-effect-${effect.key}`)} style={{ lineHeight: 1.25, paddingTop: 4 }}>{profile.nickname || 'duufo'}</span>
                  <span className="mt-1 block text-[9px] text-dim">{effect.label}</span>
                </button>
              ))}
            </div>
          </>
        );
      }

      case 'taste': {
        const {shades}=tasteClusters(data);
        const colors=['rgb(var(--c-accent))','#84bdf9','#c9a1fa','#ff977b','#ffd06a'];
        const hidden=Object.entries(settings.hiddenWave??{});
        return <>
          <div className="flex items-center justify-between"><SectionTitle>Оттенки вкуса</SectionTitle>
            <span className="rounded-full bg-white/5 px-3 py-1.5 text-xs text-dim">{period()}</span>
          </div>
          <Hint>Лайки и история определяют долю каждого направления. Выберите, как часто слышать его в «Моей волне».</Hint>
          {!shades.length && <div className="rounded-2xl bg-panel2 p-5 text-sm text-dim">Слушайте музыку и добавляйте любимые треки. Здесь появятся ваши оттенки.</div>}
          <div className="flex overflow-hidden rounded-full gap-1">{shades.map((shade,i)=>
            <span key={shade.id} className="h-2 rounded-full transition-all" style={{background:colors[i],flex:shade.percent,opacity:settings.shadeLevels?.[shade.id]===0 ? .3 : 1}}/>)}</div>
          {shades.map(({id,items,label,percent},i)=>{
            const level=settings.shadeLevels?.[id]??1;
            const names=[...new Set(items.map(t=>t.artist))];
            const collage=items.length>=4?items.slice(0,4):items.slice(0,1);
            return <section key={id} className="rounded-2xl border border-white/[.06] bg-panel2/50 p-4">
              <div className="flex items-center gap-3">
                <div className={cn("grid h-14 w-14 shrink-0 overflow-hidden rounded-xl gap-px",collage.length>1&&"grid-cols-2 grid-rows-2")}>
                  {collage.map(t=><TrackCover key={t.id} src={t.artwork} title={t.title} artist={t.artist} className="h-full w-full"/>)}
                </div>
                <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold">{label}</h3>
                  <p className="mt-1 truncate text-xs text-dim">{names.slice(0,4).join(', ')}</p></div>
                <strong className="font-pixel text-base" style={{color:colors[i]}}>{percent}%</strong>
              </div>
              <div role="group" aria-label={label} className="mt-4 grid grid-cols-4 gap-1 rounded-full bg-white/[.05] p-1">
                {(['Чаще','Средне','Реже','Нет'] as const).map((text,j)=>{
                  const value=[2,1,.4,0][j];
                  return <button key={text} aria-pressed={level===value}
                    onClick={()=>onChange({shadeLevels:{...settings.shadeLevels,[id]:value}})}
                    className={cn('rounded-full py-2 text-[11px] font-bold transition',level===value?'bg-white text-ink':'text-dim hover:text-white')}>{text}</button>
                })}
              </div>
            </section>
          })}
          {!!hidden.length&&<details className="rounded-2xl bg-panel2/50 p-4">
            <summary className="cursor-pointer font-bold text-sm">Скрытые треки · {hidden.length}</summary>
            {hidden.map(([key,t])=><div key={key} className="mt-3 flex items-center gap-3 text-xs">
              <span className="min-w-0 flex-1 truncate">{t.artist} — {t.title}</span>
              <button className="rounded-full bg-white/10 px-3 py-2" onClick={()=>{const next={...settings.hiddenWave};delete next[key];onChange({hiddenWave:next})}}>Вернуть</button>
            </div>)}
          </details>}
          {!!Object.keys(settings.tasteBoosts).length&&<button className="text-xs text-dim" onClick={()=>onChange({tasteBoosts:{}})}>Сбросить прежние настройки отдельных артистов</button>}
        </>;
      }

      case 'general':
        return (
          <>
            <SectionTitle>Горячие клавиши</SectionTitle>
            <Hint>Выберите действие и нажмите нужное сочетание.</Hint>
            {(['play','prev','next','search'] as const).map((action,i)=>{
              const keys={play:'Space',next:'ArrowRight',prev:'ArrowLeft',search:'Ctrl+KeyK',...settings.keys};
              return <div key={action} className="flex items-center justify-between py-1 text-xs">
                {['Пауза и воспроизведение','Предыдущий','Следующий','Поиск'][i]}
                <button className="rounded-xl bg-page px-4 py-2 focus:ring-1 focus:ring-lime" onKeyDown={e=>{
                  if(['Escape','Tab','Control','Meta','Shift','Alt'].includes(e.key))return;
                  e.preventDefault();
                  const code=(e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+e.code;
                  for(const k of Object.keys(keys) as (keyof typeof keys)[])if(keys[k]===code)keys[k]=keys[action];
                  onChange({keys:{...keys,[action]:code}});
                }}>{keys[action].replace('Key','')}</button>
              </div>})}
            <button className="text-xs text-accent" onClick={()=>onChange({keys:{}})}>Сбросить сочетания</button>
            <SectionTitle>{t('settings.language')}</SectionTitle>
            <Segmented<import('../types').Language>
              value={settings.language}
              onChange={(language) => onChange({ language })}
              options={[
                { key: 'ru', label: t('settings.russian') },
                { key: 'en', label: t('settings.english') },
              ]}
            />

            <SectionTitle>Медиатека</SectionTitle>
            <Hint>Куда ставить трек, добавленный в плейлист.</Hint>
            <Segmented<PlaylistInsert>
              value={settings.playlistInsert}
              onChange={(playlistInsert) => onChange({ playlistInsert })}
              options={[
                { key: 'start', label: 'В начало' },
                { key: 'end', label: 'В конец' },
              ]}
            />

            <SectionTitle>Запуск и поведение окна</SectionTitle>
            <div className="space-y-2">
              <Toggle
                checked={settings.autoStart}
                onChange={(autoStart) => onChange({ autoStart })}
                label="Автозапуск"
                hint="LotusCloud открывается сам, когда включается компьютер"
              />
              <Toggle
                checked={settings.minimizeToTray}
                onChange={(minimizeToTray) => onChange({ minimizeToTray })}
                label="Сворачивать в трей"
                hint="Крестик прячет окно в системный трей, музыка играет дальше. Выход — через меню трея"
              />
            </div>
            <div className="mt-4">
              <p className="mb-2 text-[13px] font-bold text-white">Экономия ресурсов</p>
              <Hint>Когда отключать тяжёлые анимации и снег.</Hint>
              <Segmented<ResourceSaving>
                value={settings.resourceSaving}
                onChange={(resourceSaving) => onChange({ resourceSaving })}
                options={[
                  { key: 'off', label: 'Выключено' },
                  { key: 'minimized', label: 'При сворачивании' },
                  { key: 'background', label: 'В фоне' },
                ]}
              />
            </div>
          </>
        );

      case 'audio':
        return (
          <>
            <SectionTitle>{t('settings.audioOutput')}</SectionTitle>
            <div className="space-y-1">
              <Row icon={<VolumeIcon size={17} />} label={t('settings.audioDefault')} active={settings.audioDeviceId === ''} onClick={() => onChange({ audioDeviceId: '' })} />
              {devices.map((device, index) => (
                <Row
                  key={device.deviceId || index}
                  icon={<VolumeIcon size={17} />}
                  label={device.label || t('settings.device', { n: index + 1 })}
                  active={settings.audioDeviceId === device.deviceId}
                  onClick={() => onChange({ audioDeviceId: device.deviceId })}
                />
              ))}
              {devices.length === 0 && <p className="px-3 text-[11px] text-dim">{t('settings.noDevices')}</p>}
            </div>

            <SectionTitle>{t('settings.audioQuality')}</SectionTitle>
            <div className="space-y-1">
              {([
                { key: 'low', label: t('settings.quality.low'), kbps: 128 },
                { key: 'medium', label: t('settings.quality.medium'), kbps: 256 },
                { key: 'high', label: t('settings.quality.high'), kbps: 320 },
              ] as Array<{ key: AudioQuality; label: string; kbps: number }>).map((quality) => (
                <Row
                  key={quality.key}
                  icon={<VolumeIcon size={17} />}
                  label={quality.label}
                  active={settings.audioQuality === quality.key}
                  onClick={() => onChange({ audioQuality: quality.key })}
                  right={<span className="font-pixel text-[9px] text-dim">{quality.kbps} kbps</span>}
                />
              ))}
            </div>

            <SectionTitle>{t('settings.volumeTransitions')}</SectionTitle>
            <div className="space-y-2">
              <Toggle checked={settings.normalizeVolume} onChange={(normalizeVolume) => onChange({ normalizeVolume })} label={t('settings.normalize')} hint={t('settings.normalizeHint')} />
              <Toggle checked={settings.gapless} onChange={(gapless) => onChange({ gapless })} label={t('settings.gapless')} hint={t('settings.gaplessHint')} />
              <Toggle checked={settings.crossfade} onChange={(crossfade) => onChange({ crossfade })} label={t('settings.crossfade')} hint={t('settings.crossfadeHint')} />
            </div>

            <SectionTitle>Эквалайзер</SectionTitle>
            <Hint>Три полосы поверх аудиодвижка: бас, вокал и высокие. Работает и с нормализацией, и без неё.</Hint>
            <div className="flex flex-wrap gap-1.5">
              {eqPresets.map((preset) => (
                <button
                  key={preset.key}
                  onClick={() => onChange({ eqPreset: preset.key, eqBass: preset.bass, eqVocal: preset.vocal, eqTreble: preset.treble })}
                  className={cn(
                    'rounded-pill px-3.5 py-1.5 text-[11px] font-bold transition',
                    settings.eqPreset === preset.key ? 'bg-lime text-ink' : 'border border-white/10 text-dim hover:text-white',
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              <Slider label="Бас" value={settings.eqBass} display={`${settings.eqBass > 0 ? '+' : ''}${settings.eqBass} дБ`} min={-12} max={12} onChange={(eqBass) => onChange({ eqBass, eqPreset: 'custom' })} />
              <Slider label="Вокал" value={settings.eqVocal} display={`${settings.eqVocal > 0 ? '+' : ''}${settings.eqVocal} дБ`} min={-12} max={12} onChange={(eqVocal) => onChange({ eqVocal, eqPreset: 'custom' })} />
              <Slider label="Высокие" value={settings.eqTreble} display={`${settings.eqTreble > 0 ? '+' : ''}${settings.eqTreble} дБ`} min={-12} max={12} onChange={(eqTreble) => onChange({ eqTreble, eqPreset: 'custom' })} />
            </div>
          </>
        );

      case 'proxy': return <ProxyPanel route={settings.proxy} onApply={proxy=>onChange({proxy})}/>;
      case 'storage': {
        const info = storageInfo;
        const max = Math.max(1, info.cache.bytes, info.downloads.bytes, info.artwork.bytes, info.other.bytes);
        return (
          <>
            <SectionTitle>Занятое место</SectionTitle>
            <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-white/[0.06] bg-panel2/50 p-5">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(var(--lime) 0 ${Math.round((info.cache.bytes / max) * 280)}deg, rgba(255,255,255,0.12) 0 360deg)` }}>
                <div className="flex h-[92px] w-[92px] flex-col items-center justify-center rounded-full bg-panel">
                  <span className="font-pixel text-[15px] text-white">{(info.total / 1048576).toFixed(1)}</span>
                  <span className="mt-1 text-[10px] text-dim">МБ занято</span>
                </div>
              </div>
              <div className="min-w-[220px] flex-1 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-bold text-white">Кэш аудиопотоков</span>
                  <span className="font-pixel text-[10px] text-accent">{formatBytes(info.cache.bytes)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-lime" style={{ width: `${Math.max(info.cache.bytes ? 4 : 0, (info.cache.bytes / max) * 100)}%` }} />
                </div>
                <p className="text-[10px] text-dim">{info.cache.files} файлов · папка кэша</p>
              </div>
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <StorageCard label="Скачанные треки" detail="Офлайн-медиатека" bytes={info.downloads.bytes} files={info.downloads.files} color="#8AB4FF" max={max} />
              <StorageCard label="Обложки" detail="Картинки и данные приложения" bytes={info.artwork.bytes} files={info.artwork.files} color="#B69CFF" max={max} />
              <StorageCard label="Прочее" detail="Настройки, логи, база данных" bytes={info.other.bytes} files={info.other.files} color="#7CF7D4" max={max} />
              <StorageCard label="Всего" detail="Во всех папках userData" bytes={info.total} files={info.cache.files + info.downloads.files + info.artwork.files + info.other.files} color="#D4FF33" max={max} />
            </div>

            <SectionTitle>Действия</SectionTitle>
            <div className="flex flex-wrap gap-2">
              <button onClick={onClearCache} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-red-400/40 hover:text-red-400">
                <TrashIcon size={14} /> Очистить кэш
              </button>
              <button onClick={onChooseCacheFolder} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
                <LibraryIcon size={14} /> Изменить папку кэша
              </button>
              <button onClick={() => void window.api.openAppFolder('userData')} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:border-lime/40 hover:text-accent">
                <LibraryIcon size={14} /> Открыть папку в проводнике
              </button>
              <button onClick={onRefreshStorage} className="flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-[12px] font-bold text-dim transition hover:text-white">
                <RefreshIcon size={14} /> Обновить
              </button>
            </div>
            <p className="mt-4 break-all rounded-xl bg-panel2/60 px-3 py-2 text-[10px] text-dim">{t('settings.cachePath')}: {info.cacheDir}</p>
          </>
        );
      }

      case 'appearance':
        return (
          <>
            <div className="mb-5 flex flex-wrap gap-2">
              {([
                { key: 'view', label: 'Вид' },
                { key: 'player', label: 'Плеер' },
                { key: 'mini', label: 'Мини плеер' },
                { key: 'custom', label: 'Кастом' },
              ] as Array<{ key: AppearanceTab; label: string }>).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setAppearanceTab(tab.key)}
                  className={cn(
                    'rounded-pill px-4 py-1.5 text-[11px] font-bold transition',
                    appearanceTab === tab.key ? 'bg-white text-ink' : 'border border-white/10 text-dim hover:text-white',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {appearanceContent}
          </>
        );

      case 'about':
        return (
          <>
            <div className="flex flex-col items-center py-4">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-lime text-ink shadow-glow"><LotusIcon size={46} /></span>
              <p className="mt-4 text-xl font-extrabold text-white">LotusCloud</p>
              <p className="mt-1 text-[11px] text-dim">LotusCloud · музыка без границ</p>
            </div>
            <div className="space-y-1">
              <Row icon={<InfoIcon size={17} />} label={t('settings.aboutVersion')} detail={t('settings.aboutActual')} right={<span className="font-pixel text-[10px] text-dim">{APP_VERSION}</span>} />
              <Row icon={<LibraryIcon size={17} />} label={t('settings.dataFolder')} onClick={() => void window.api.openAppFolder('userData')} right={<span className="text-dim">›</span>} />
              <Row icon={<ClockIcon size={17} />} label="app-debug.log" onClick={() => void window.api.openAppFolder('logs')} right={<span className="text-dim">›</span>} />
            </div>
            <div className="mt-5 rounded-2xl border border-white/[0.06] bg-panel2/50 p-4">
              {confirmReset ? (
                <div className="flex items-center gap-3">
                  <span className="flex-1 text-[12px] font-bold text-white">{t('settings.resetConfirm')}</span>
                  <button onClick={() => { onReset(); setConfirmReset(false); }} className="rounded-xl bg-red-500/90 px-4 py-2 text-[11px] font-extrabold text-white">{t('settings.resetYes')}</button>
                  <button onClick={() => setConfirmReset(false)} className="rounded-xl border border-white/10 px-4 py-2 text-[11px] font-bold text-dim">{t('common.cancel')}</button>
                </div>
              ) : (
                <button onClick={() => setConfirmReset(true)} className="flex items-center gap-2 text-[12px] font-bold text-dim transition hover:text-red-400">
                  <TrashIcon size={15} /> {t('settings.reset')}
                </button>
              )}
            </div>
          </>
        );
    }
  })();

  return (
    <div className="settings-grid">
      <nav className="overflow-y-auto py-4 pl-3 pr-2">
        <div className="mb-3 flex items-center rounded-2xl bg-panel p-2">
          <button onClick={() => setCategory('profile')} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-page font-bold">{data.profile.avatar ? <img className="h-full w-full object-cover" src={data.profile.avatar} alt="" /> : data.profile.nickname.slice(0,1).toUpperCase()}</span>
            <span className="min-w-0 text-xs"><b className="block truncate">{data.profile.nickname}</b>
              <span className="block truncate text-dim">@{data.profile.username || data.profile.nickname}</span>
              <ProfileBadge role={data.profile.role} withLabel className="mt-1 !text-[8px]" />
            </span>
          </button>
          <button aria-label="Закрыть" className="rounded-full p-1 text-dim hover:text-white" onClick={onClose}><CloseIcon size={16} /></button>
        </div>
            {groups.map((group) => (
              <div key={group.title} className="mb-3 last:mb-0">
                <p className="px-3 pb-1.5 pt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-dim">{group.title}</p>
                <div className="overflow-hidden rounded-2xl bg-panel">
                  {group.items.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setCategory(item.key)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[12px] font-bold transition',
                        category === item.key ? 'bg-white/[0.08] text-white' : 'text-dim hover:bg-white/[0.04] hover:text-white',
                      )}
                    >
                      <span className={cn(category === item.key && 'text-accent')}>{item.icon}</span>
                      {item.label}
                      {category === item.key && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lime" />}
                    </button>
                  ))}
                </div>
              </div>
            ))}
      </nav>
      <section key={category} className="settings-work anim-fade min-w-0 overflow-y-auto p-5">
        <h1 className="mb-4 text-2xl font-extrabold tracking-tight">{groups.flatMap(group => group.items).find(item => item.key === category)?.label}</h1>
        <div className="rounded-2xl bg-panel p-4">
            {uploadError && category !== 'profile' && <p className="mb-3 text-[11px] text-red-400">{uploadError}</p>}
            {content}
            <div className="mt-7 flex items-center gap-2 border-t border-white/[0.06] pt-4 text-[10px] text-dim">
              <CheckIcon size={13} className="text-accent" /> {t('settings.dataHint')}
            </div>
          </div>
      </section>
    </div>
  );
}
