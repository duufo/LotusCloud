import type { Profile } from '../types';
import { cn } from '../utils';
import { ClockIcon } from './icons';
import { ProfileBadge } from './ProfileBadge';

const LINK_COLORS: Record<string, string> = {
  telegram: '#2AABEE',
  discord: '#5865F2',
  custom: 'var(--lime)',
};

/** Классы шрифта и эффекта никнейма (см. index.css). */
export function nicknameClass(profile: Profile): string {
  return cn(`nick-font-${profile.nicknameFont || 'default'}`, `nick-effect-${profile.nicknameEffect || 'none'}`);
}

export function Avatar({ profile, size }: { profile: Profile; size: number }) {
  return (
    <span className="avatar-frame relative inline-flex shrink-0" data-shape={profile.avatarShape} data-ring={profile.avatarRing!==false} style={{ width: size, height: size }}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-page bg-gradient-to-br from-violet-500 to-indigo-700 font-extrabold text-white" style={{ fontSize: size * 0.36 }}>
        {profile.avatar
          ? <img src={profile.avatar} alt="" className="h-full w-full object-cover" />
          : (profile.nickname || 'L').slice(0, 1).toUpperCase()}
      </span>
      <span className="absolute bottom-0 right-0 rounded-full border-2 border-page bg-emerald-400" style={{ width: Math.max(10, size * 0.22), height: Math.max(10, size * 0.22) }} />
    </span>
  );
}

function Links({ profile }: { profile: Profile }) {
  const links = profile.links.filter((link) => link.label || link.url);
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {links.map((link) => (
        <span
          key={link.id}
          className="flex items-center gap-1.5 rounded-pill border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[10px] font-bold text-white/80"
          title={link.url}
        >
          <span className="h-2 w-2 rounded-full" style={{ background: LINK_COLORS[link.type] ?? 'var(--lime)' }} />
          {link.label || link.type}
        </span>
      ))}
    </div>
  );
}

/**
 * Живая карточка профиля: баннер, аватар со статусом, никнейм со шрифтом
 * и эффектом, @username, дата создания и привязанные ссылки.
 * Четыре макета шапки: с аватаром, большой ник, баннер-обложка, по центру.
 */
export function ProfileCard({ profile, compact = false, showBio = true, className }: { profile: Profile; compact?: boolean; showBio?: boolean; className?: string }) {
  const created = new Date(profile.createdAt || Date.now()).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const layout = profile.headerLayout ?? 'avatar';
  const banner = profile.banner;
  const bannerStyle = banner
    ? { backgroundImage: `url("${banner}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: `linear-gradient(135deg, ${profile.color || '#D4FF33'}33, #161020 70%)` };
  const nickSize = compact ? 'text-[22px]' : layout === 'big' ? 'text-[46px]' : 'text-[30px]';
  const avatarSize = compact ? 56 : layout === 'center' ? 96 : 84;

  const nameBlock = (
    <>
      {/* Без overflow:hidden и с line-height 1.25: высокие декоративные шрифты,
          градиенты и 3D-тени не срезаются сверху и снизу. */}
      <span className="flex min-w-0 flex-wrap items-center gap-1.5" style={{ lineHeight: 1.25, paddingTop: 4 }}>
        <span className={cn('max-w-full break-words font-extrabold', nickSize, nicknameClass(profile))}>
          {profile.nickname || 'Слушатель'}
        </span>
        <ProfileBadge role={profile.role} withLabel />
      </span>
      <span className="mt-0.5 block truncate text-[12px] font-medium text-dim">@{profile.username || profile.nickname?.toLowerCase().replace(/\s+/g, '') || 'user'}</span>
    </>
  );

  const metaBlock = (
    <div className="flex flex-wrap items-center gap-2 text-[10px] text-dim">
      <span className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5">
        <ClockIcon size={12} /> {created}
      </span>
      <span className="flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1.5 font-bold">
        # {String(profile.createdAt || 0).slice(-5)}
      </span>
    </div>
  );

  return (
    <div className={cn('profile-glass overflow-hidden rounded-card border border-white/[0.07] bg-panel', className)}>
      {/* Баннер */}
      <div className={cn('relative w-full', compact ? 'h-28' : 'h-48')} style={bannerStyle}>
        <div className="absolute inset-0 bg-gradient-to-t from-panel via-transparent to-transparent" />
        {layout === 'banner' && (
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4">
            <Avatar profile={profile} size={compact ? 44 : 64} />
            <div className="min-w-0 flex-1 pb-0.5">
              {nameBlock}
            </div>
          </div>
        )}
      </div>

      <div className={cn('px-4', compact ? 'pb-4' : 'pb-5')}>
        {layout === 'avatar' && (
          <div className="-mt-9 flex items-end gap-3">
            <Avatar profile={profile} size={avatarSize} />
            <div className="min-w-0 flex-1 pb-1">{nameBlock}</div>
          </div>
        )}

        {layout === 'big' && (
          <div className="-mt-4">
            {nameBlock}
          </div>
        )}

        {layout === 'center' && (
          <div className="-mt-12 flex flex-col items-center text-center">
            <Avatar profile={profile} size={avatarSize} />
            <div className="mt-2 flex flex-col items-center">{nameBlock}</div>
          </div>
        )}

        {(layout === 'avatar' || layout === 'big') && (
          <div className="mt-3">{metaBlock}</div>
        )}

        {profile.status && (
          <div className={cn('mt-3 flex items-center gap-2 text-[12px] text-white/80', layout === 'center' && 'justify-center')}>
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            <span className="truncate">{profile.status}</span>
          </div>
        )}

        {showBio && profile.bio && (
          <p className={cn('mt-2.5 text-[12px] leading-relaxed text-dim', layout === 'center' && 'text-center')}>{profile.bio}</p>
        )}

        {profile.links.length > 0 && (
          <div className={cn('mt-3', layout === 'center' && 'flex justify-center')}>
            <Links profile={profile} />
          </div>
        )}
      </div>
    </div>
  );
}
