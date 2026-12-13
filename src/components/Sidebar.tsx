import { Avatar } from './ProfileCard';
import { useEffect, useRef } from 'react';
import type { Profile, Settings, View } from '../types';
import { useT } from '../i18n';
import { cn } from '../utils';
import { HomeIcon, LibraryIcon, PlayIcon, LotusIcon, SearchIcon, SettingsIcon } from './icons';

/**
 * Узкая панель только с иконками: логотип сверху, навигация строго по центру,
 * настройки и профиль снизу. Подписи появляются тултипами при наведении.
 */
export function Sidebar({
  view,
  onView,
  profile,
  miniShell,
  miniLayout,
  onSearch,
}: {
  view: View;
  onView: (view: View) => void;
  profile: Profile;
  miniShell: React.RefObject<HTMLDivElement | null>;
  miniLayout: Settings['miniLayout'];
  onSearch: () => void;
}) {
  const { t } = useT();
  const sidebar = useRef<HTMLElement>(null);
  const controls = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = sidebar.current;
    const group = controls.current;
    const player = miniShell.current;
    if (!rail || !group || !player || !miniLayout) return;

    const measure = () => {
      const bounds = rail.getBoundingClientRect();
      const buttons = group.getBoundingClientRect();
      const bar = player.getBoundingClientRect();
      // The settings drawer scales both elements. Convert the gap back to CSS pixels.
      const scale = bounds.height / rail.offsetHeight || 1;
      const overlaps = buttons.right + 8 * scale > bar.left && buttons.left < bar.right;
      const clearance = overlaps ? (bounds.bottom - bar.top) / scale + 14 : 0;
      rail.style.setProperty('--player-clearance', Math.ceil(clearance) + 'px');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(player, { box: 'border-box' });
    observer.observe(group);
    if (rail.parentElement) observer.observe(rail.parentElement);
    player.addEventListener('transitionend', measure);
    return () => {
      observer.disconnect();
      player.removeEventListener('transitionend', measure);
      rail.style.removeProperty('--player-clearance');
    };
  }, [miniLayout, miniShell]);
  const nav: Array<{ key: View; label: string; icon: React.ReactNode; action: () => void }> = [
    { key: 'home', label: t('nav.home'), icon: <HomeIcon size={21} />, action: () => onView('home') },
    ...(miniLayout||view==='player'?[{key:'player' as const,label:t('player.nowPlaying'),icon:<PlayIcon size={20}/>,action:()=>onView('player')}]:[]),
    { key: 'search', label: t('nav.search'), icon: <SearchIcon size={21} />, action: onSearch },
    { key: 'library', label: t('nav.library'), icon: <LibraryIcon size={21} />, action: () => onView('library') },
    { key: 'stats', label:t('title.stats'), action:()=>onView('stats'), icon:
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M4 18V11M10 18V4M16 18V8M22 18V2M3 22H22"/>
      </svg> },
  ];

  const tip = (text: string) => (
    <span className="side-tooltip">{text}</span>
  );

  return (
    <aside
      ref={sidebar}
      className="lotus-sidebar relative z-10 flex h-full w-[78px] shrink-0 flex-col items-center border-r border-white/[0.05] bg-panel/95 pt-6"
    >
      <button
        onClick={() => onView('home')}
        className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime text-ink shadow-glow transition hover:scale-105"
        aria-label="Lotus"
      >
        <LotusIcon size={38} />
        {tip('Lotus')}
      </button>

      {/* Навигация строго по вертикальному центру панели. */}
      <nav className="flex flex-1 flex-col items-center justify-center gap-3">
        {nav.map((item) => (
          <button
            key={item.key}
            onClick={item.action}
            aria-current={view===item.key?'page':undefined}
            aria-label={item.label}
            className={cn(
              'group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200',
              view === item.key
                ? 'bg-lime/15 text-accent'
                : 'text-dim hover:bg-white/[0.06] hover:text-white',
            )}
          >
            {item.icon}
            {tip(item.label)}
          </button>
        ))}
      </nav>

      <div ref={controls} className="flex shrink-0 flex-col items-center gap-3">
        <button
          onClick={() => onView('settings')}
          aria-label={t('nav.settings')}
          className={cn(
            'group relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-200',
            view === 'settings' ? 'bg-lime/15 text-accent' : 'text-dim hover:bg-white/[0.06] hover:text-white',
          )}
        >
          <SettingsIcon size={20} />
          {tip(t('nav.settings'))}
        </button>

        <button
          onClick={() => onView('profile')}
          aria-label={profile.nickname || t('home.listener')}
          className="group relative h-11 w-11 rounded-full text-sm font-bold text-white transition hover:scale-105"
        >
          <Avatar profile={profile} size={44} />
          {tip(profile.nickname || t('home.listener'))}
        </button>
      </div>
    </aside>
  );
}
